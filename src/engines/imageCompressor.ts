import type { ExportFormat, ImageOptions, ImageResult } from '../types/image'
import { encodePixels, finishResult, hasValidOptions, MIME_BY_FORMAT, scaledSize } from './imageCodec'

function formatFromHeader(bytes: Uint8Array): ExportFormat | undefined {
  const isJpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  const isPng =
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  const isWebp =
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50

  if (isJpeg) return 'jpeg'
  if (isPng) return 'png'
  if (isWebp) return 'webp'
}

/** Checks the actual file signature instead of trusting an editable MIME type. */
export async function inputFormat(file: File): Promise<ExportFormat | undefined> {
  if (!file || file.size === 0) return undefined

  try {
    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
    return formatFromHeader(bytes)
  } catch {
    return undefined
  }
}

export async function validateInputFile(file: File): Promise<boolean> {
  return !!(await inputFormat(file))
}

async function loadImage(file: File): Promise<{ width: number; height: number; draw: (context: CanvasRenderingContext2D, width: number, height: number) => void; dispose: () => void }> {
  if (typeof createImageBitmap === 'function') {
    let bitmap: ImageBitmap
    try {
      bitmap = await createImageBitmap(file)
    } catch {
      throw new Error('이미지 파일을 읽을 수 없습니다.')
    }
    return {
      width: bitmap.width,
      height: bitmap.height,
      draw: (context, width, height) => context.drawImage(bitmap, 0, 0, width, height),
      dispose: () => bitmap.close(),
    }
  }

  if (typeof Image === 'undefined' || typeof URL === 'undefined') {
    throw new Error('이 브라우저에서는 이미지 변환을 지원하지 않습니다.')
  }

  const url = URL.createObjectURL(file)
  const image = new Image()
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('이미지 파일을 읽을 수 없습니다.'))
      image.src = url
    })
    return {
      width: image.naturalWidth,
      height: image.naturalHeight,
      draw: (context, width, height) => context.drawImage(image, 0, 0, width, height),
      dispose: () => URL.revokeObjectURL(url),
    }
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('이미지를 변환할 수 없습니다.'))
    }, mimeType, quality)
  })
}

export async function compressImage(file: File, options: ImageOptions): Promise<ImageResult> {
  const originalFormat = await inputFormat(file)
  if (!originalFormat) {
    throw new Error('JPEG, PNG, WebP 파일만 변환할 수 있습니다.')
  }
  if (!hasValidOptions(options)) {
    throw new Error('변환 옵션이 올바르지 않습니다.')
  }
  if (typeof document === 'undefined') {
    throw new Error('브라우저 환경에서만 이미지를 변환할 수 있습니다.')
  }

  const source = await loadImage(file)
  try {
    if (!source.width || !source.height) throw new Error('이미지 크기를 확인할 수 없습니다.')

    const { width, height } = scaledSize(source.width, source.height, options.maxWidth)
    const canvas = document.createElement('canvas')
    try {
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      if (!context) throw new Error('이미지 변환을 초기화할 수 없습니다.')

      if (width !== source.width || height !== source.height) {
        context.imageSmoothingEnabled = true
        context.imageSmoothingQuality = 'high'
      }

      // JPEG does not support alpha; white makes transparent pixels predictable.
      if (options.format === 'jpeg') {
        context.fillStyle = '#ffffff'
        context.fillRect(0, 0, width, height)
      }
      source.draw(context, width, height)

      const mimeType = MIME_BY_FORMAT[options.format]
      const blob = await encodePixels(context, options, () => canvasToBlob(canvas, mimeType, options.quality / 100))
      if (blob.type !== mimeType) {
        throw new Error(`${options.format.toUpperCase()} 형식은 이 브라우저에서 지원하지 않습니다.`)
      }

      return finishResult(file, originalFormat, options, blob, width, height, width !== source.width)
    } finally {
      canvas.width = 0
      canvas.height = 0
    }
  } finally {
    source.dispose()
  }
}

export async function createThumbnail(file: File): Promise<Blob> {
  const source = await loadImage(file)
  const canvas = document.createElement('canvas')
  try {
    const scale = Math.min(1, 96 / Math.max(source.width, source.height))
    canvas.width = Math.max(1, Math.round(source.width * scale))
    canvas.height = Math.max(1, Math.round(source.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('미리보기를 만들 수 없습니다.')
    source.draw(context, canvas.width, canvas.height)
    return await canvasToBlob(canvas, 'image/png', 1)
  } finally {
    source.dispose()
    canvas.width = canvas.height = 0
  }
}
