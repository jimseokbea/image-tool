import type { ExportFormat, ImageOptions } from '../types/image'

export const MIME_BY_FORMAT: Record<ExportFormat, string> = { webp: 'image/webp', jpeg: 'image/jpeg', png: 'image/png' }
const EXTENSION_BY_FORMAT: Record<ExportFormat, string> = { webp: 'webp', jpeg: 'jpg', png: 'png' }
export type DrawingContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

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
    (options.maxWidth === 0 || options.maxWidth === 800 || options.maxWidth === 1200 || options.maxWidth === 1920) &&
    Number.isFinite(options.quality) && options.quality >= 10 && options.quality <= 100
}

export function drawImageForFormat(context: DrawingContext, image: CanvasImageSource, width: number, height: number, sourceWidth: number, sourceHeight: number, format: ExportFormat) {
  if (width !== sourceWidth || height !== sourceHeight) { context.imageSmoothingEnabled = true; context.imageSmoothingQuality = 'high' }
  if (format === 'jpeg') { context.fillStyle = '#ffffff'; context.fillRect(0, 0, width, height) }
  context.drawImage(image, 0, 0, width, height)
}
