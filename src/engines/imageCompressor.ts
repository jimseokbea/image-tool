import type { ExportFormat, ImageOptions, ImageResult } from '../types/image'

const MIME_BY_FORMAT: Record<ExportFormat, string> = {
  webp: 'image/webp',
  jpeg: 'image/jpeg',
  png: 'image/png',
}

const EXTENSION_BY_FORMAT: Record<ExportFormat, string> = {
  webp: 'webp',
  jpeg: 'jpg',
  png: 'png',
}

function isSupportedImageHeader(bytes: Uint8Array): boolean {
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

  return isJpeg || isPng || isWebp
}

/** Checks the actual file signature instead of trusting an editable MIME type. */
export async function validateInputFile(file: File): Promise<boolean> {
  if (!file || file.size === 0) return false

  try {
    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
    return isSupportedImageHeader(bytes)
  } catch {
    return false
  }
}

function outputFilename(name: string, format: ExportFormat): string {
  const lastDot = name.lastIndexOf('.')
  const stem = lastDot > 0 ? name.slice(0, lastDot) : name
  return `${stem || 'image'}.${EXTENSION_BY_FORMAT[format]}`
}

function scaledSize(width: number, height: number, maxWidth: ImageOptions['maxWidth']) {
  if (maxWidth === 0 || width <= maxWidth) return { width, height }
  const scale = maxWidth / width
  return { width: maxWidth, height: Math.max(1, Math.round(height * scale)) }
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

function hasValidOptions(options: ImageOptions): boolean {
  return (
    (options.format === 'webp' || options.format === 'jpeg' || options.format === 'png') &&
    (options.maxWidth === 0 || options.maxWidth === 800 || options.maxWidth === 1200 || options.maxWidth === 1920) &&
    Number.isFinite(options.quality) &&
    options.quality >= 10 &&
    options.quality <= 100
  )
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
  if (!(await validateInputFile(file))) {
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
      const blob = await canvasToBlob(canvas, mimeType, options.quality / 100)
      if (blob.type !== mimeType) {
        throw new Error(`${options.format.toUpperCase()} 형식은 이 브라우저에서 지원하지 않습니다.`)
      }

      return { blob, width, height, filename: outputFilename(file.name, options.format) }
    } finally {
      canvas.width = 0
      canvas.height = 0
    }
  } finally {
    source.dispose()
  }
}
