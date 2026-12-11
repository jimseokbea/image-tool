import { MAX_IMAGE_DIMENSION, type ExportFormat, type ImageOptions, type ImageResult } from '../types/image'
import UPNG from 'upng-js'
import { stripImageMetadata } from './imageMetadata'

export const MIME_BY_FORMAT: Record<ExportFormat, string> = { webp: 'image/webp', jpeg: 'image/jpeg', png: 'image/png' }
const EXTENSION_BY_FORMAT: Record<ExportFormat, string> = { webp: 'webp', jpeg: 'jpg', png: 'png' }
export type DrawingContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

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

export async function finishResult(file: File, originalFormat: ExportFormat, options: ImageOptions,
  blob: Blob, width: number, height: number, resized: boolean): Promise<ImageResult> {
  const filename = outputFilename(file.name, options.format)
  const encoded = { blob, width, height, filename }
  if (options.keepOriginal && !resized && originalFormat === options.format && blob.size > file.size) {
    try {
      const input = new Uint8Array(await file.arrayBuffer())
      const cleaned = stripImageMetadata(input, originalFormat)
      if (cleaned) {
        const kept = cleaned === input ? file : new Blob([cleaned], { type: MIME_BY_FORMAT[originalFormat] })
        return { blob: kept, width, height, filename, keptOriginal: true }
      }
    } catch {
      return encoded
    }
  }
  return encoded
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
    Number.isFinite(options.quality) && options.quality >= 10 && options.quality <= 100
}

export function drawImageForFormat(context: DrawingContext, image: CanvasImageSource, width: number, height: number, sourceWidth: number, sourceHeight: number, format: ExportFormat) {
  if (width !== sourceWidth || height !== sourceHeight) { context.imageSmoothingEnabled = true; context.imageSmoothingQuality = 'high' }
  if (format === 'jpeg') { context.fillStyle = '#ffffff'; context.fillRect(0, 0, width, height) }
  context.drawImage(image, 0, 0, width, height)
}
