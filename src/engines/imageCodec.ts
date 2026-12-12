import { MAX_IMAGE_DIMENSION, type ExportFormat, type ImageOptions, type ImageResult } from '../types/image'
import UPNG from 'upng-js'
import { stripImageMetadata } from './imageMetadata'
import { formatBytes, isValidMaxBytes, MIN_TARGET_QUALITY } from './byteLimits'
import { ImageProcessingError } from './imageFailure'
import { encodeToTarget } from './targetSize'

export const MIME_BY_FORMAT: Record<ExportFormat, string> = { webp: 'image/webp', jpeg: 'image/jpeg', png: 'image/png' }
const EXTENSION_BY_FORMAT: Record<ExportFormat, string> = { webp: 'webp', jpeg: 'jpg', png: 'png' }
export type DrawingContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export class UnsupportedImageEncoding extends ImageProcessingError {
  constructor(format: ExportFormat) {
    super('settings', `${format === 'webp' ? 'WebP' : format.toUpperCase()} 형식은 이 브라우저에서 지원하지 않아요.`)
  }
}

function paletteSize(quality: number): number {
  if (quality === 100) return 0
  if (quality >= 80) return 256
  if (quality >= 60) return 128
  if (quality >= 40) return 64
  return 32
}

export async function encodePixels(context: DrawingContext, options: ImageOptions, nativeEncode: () => Promise<Blob>) {
  if (options.format !== 'png') return nativeEncode()
  const { width, height } = context.canvas
  const pixels = context.getImageData(0, 0, width, height)
  const colors = paletteSize(options.quality)
  let encoded = UPNG.encode([pixels.data.buffer], width, height, colors)
  if (!completePng(encoded)) return nativeEncode()
  if (colors && pixels.data.some((value, index) => index % 4 === 3 && value < 255)) {
    // Quantization can merge rare transparent pixels with an opaque color.
    const rgba = new Uint8Array(UPNG.toRGBA8(UPNG.decode(encoded))[0])
    let changed = false
    for (let i = 3; i < rgba.length; i += 4) {
      if (rgba[i] === pixels.data[i]) continue
      rgba[i] = pixels.data[i]
      changed = true
    }
    if (changed) {
      encoded = UPNG.encode([rgba.buffer], width, height, 0)
      if (!completePng(encoded)) return nativeEncode()
    }
  }
  return new Blob([encoded], { type: 'image/png' })
}

function completePng(encoded: ArrayBuffer) {
  // UPNG's fixed output buffer can truncate a small, incompressible PNG.
  const end = new DataView(encoded)
  return encoded.byteLength >= 12 && end.getUint32(encoded.byteLength - 8) === 0x49454e44 &&
    end.getUint32(encoded.byteLength - 4) === 0xae426082
}

async function originalBlob(file: File, originalFormat: ExportFormat, options: ImageOptions,
  blob: Blob, resized: boolean): Promise<Blob | undefined> {
  if (options.keepOriginal && !resized && originalFormat === options.format && blob.size > file.size) {
    try {
      const input = new Uint8Array(await file.arrayBuffer())
      const cleaned = stripImageMetadata(input, originalFormat)
      if (cleaned) return cleaned === input ? file : new Blob([cleaned], { type: MIME_BY_FORMAT[originalFormat] })
    } catch {
      return undefined
    }
  }
}

export async function encodeResult(file: File, originalFormat: ExportFormat, options: ImageOptions,
  context: DrawingContext, resized: boolean, nativeEncode: (mimeType: string, quality: number) => Promise<Blob>): Promise<ImageResult> {
  const { width, height } = context.canvas
  const { format, maxBytes, quality } = options
  const filename = outputFilename(file.name, format)
  const mimeType = MIME_BY_FORMAT[format]
  const encode = async (quality: number) => {
    const blob = await encodePixels(context, { ...options, quality }, () => nativeEncode(mimeType, quality / 100))
    if (blob.type !== mimeType) throw new UnsupportedImageEncoding(format)
    return blob
  }
  const keepOriginal = (blob: Blob) => originalBlob(file, originalFormat, options, blob, resized)

  if (maxBytes === undefined) {
    const blob = await encode(quality)
    const kept = await keepOriginal(blob)
    return kept ? { blob: kept, width, height, filename, keptOriginal: true } : { blob, width, height, filename }
  }

  const result = await encodeToTarget(format, quality, maxBytes, encode, keepOriginal)
  if ('measuredBytes' in result) {
    if (format === 'png') throw new ImageProcessingError('settings', 'PNG는 용량 맞춤을 지원하지 않아요. JPEG로 바꿔 보세요.')
    const measured = formatBytes(result.measuredBytes, { limit: maxBytes })
    const limit = formatBytes(maxBytes, { exact: true })
    throw new ImageProcessingError('settings', `품질 ${MIN_TARGET_QUALITY}%로도 ${measured}라 한도 ${limit}를 넘어요.`, 'target-size')
  }
  const qualityReduced = result.qualityUsed !== undefined && result.qualityUsed < quality
  return { ...result, width, height, filename, maxBytes, qualityReduced }
}

export function outputFilename(name: string, format: ExportFormat): string {
  const lastDot = name.lastIndexOf('.')
  const stem = lastDot > 0 ? name.slice(0, lastDot) : name
  return `${stem || 'image'}.${EXTENSION_BY_FORMAT[format]}`
}

export function scaledSize(width: number, height: number, maxWidth: ImageOptions['maxWidth']) {
  if (maxWidth === 0 || width <= maxWidth) return { width, height }
  return { width: maxWidth, height: Math.max(1, Math.round(height * (maxWidth / width))) }
}

export function hasValidOptions(options: ImageOptions): boolean {
  return (options.format === 'webp' || options.format === 'jpeg' || options.format === 'png') &&
    Number.isSafeInteger(options.maxWidth) && options.maxWidth >= 0 && options.maxWidth <= MAX_IMAGE_DIMENSION &&
    Number.isFinite(options.quality) && options.quality >= 10 && options.quality <= 100 &&
    (options.maxBytes === undefined || isValidMaxBytes(options.maxBytes) &&
      (options.format === 'png' || options.quality >= MIN_TARGET_QUALITY))
}

export function drawImageForFormat(context: DrawingContext, image: CanvasImageSource, width: number, height: number, sourceWidth: number, sourceHeight: number, format: ExportFormat) {
  if (width !== sourceWidth || height !== sourceHeight) { context.imageSmoothingEnabled = true; context.imageSmoothingQuality = 'high' }
  if (format === 'jpeg') { context.fillStyle = '#ffffff'; context.fillRect(0, 0, width, height) }
  context.drawImage(image, 0, 0, width, height)
}
