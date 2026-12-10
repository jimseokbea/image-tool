import type { ExportFormat, ImageResult, SplitSpec } from '../types/image'
import { canvasToBlob, inputFormat, loadImage } from './imageCompressor'
import { MIME_BY_FORMAT, outputFilename } from './imageCodec'

export function splitRows(height: number, spec: SplitSpec): { top: number; height: number }[] {
  const { value, by } = spec
  if (!Number.isSafeInteger(height) || height < 1 || !Number.isSafeInteger(value) || value < 1) {
    throw new Error('분할 기준은 1 이상의 정수로 입력해 주세요.')
  }
  if (by === 'count' && value > height) throw new Error('분할 개수가 원본 이미지의 세로 픽셀 수보다 많습니다.')
  const count = by === 'count' ? value : Math.ceil(height / value)
  if (count > 1000) throw new Error('한 번에 1,000조각까지 저장할 수 있습니다.')
  const boundary = (i: number) => by === 'count' ? Math.floor(i * height / count) : Math.min(height, i * value)
  return Array.from({ length: count }, (_, i) => ({ top: boundary(i), height: boundary(i + 1) - boundary(i) }))
}

export async function splitImage(file: File, spec: SplitSpec, format: ExportFormat, signal: AbortSignal,
  onProgress: (done: number) => void): Promise<ImageResult[]> {
  if (!await inputFormat(file)) throw new Error('JPG, PNG, WebP 이미지를 선택해 주세요.')
  const source = await loadImage(file)
  const canvas = document.createElement('canvas')
  try {
    const rows = splitRows(source.height, spec)
    const parts: ImageResult[] = []
    const base = outputFilename(file.name, format)
    const dot = base.lastIndexOf('.')
    const digits = Math.max(2, String(rows.length).length)
    canvas.width = source.width
    for (const row of rows) {
      signal.throwIfAborted()
      canvas.height = row.height
      const context = canvas.getContext('2d')
      if (!context) throw new Error('이미지를 자를 메모리가 부족합니다.')
      if (format === 'jpeg') {
        context.fillStyle = '#fff'
        context.fillRect(0, 0, source.width, row.height)
      }
      context.drawImage(source.image, 0, row.top, source.width, row.height, 0, 0, source.width, row.height)
      const blob = await canvasToBlob(canvas, MIME_BY_FORMAT[format], 0.9)
      if (blob.type !== MIME_BY_FORMAT[format]) throw new Error('이 브라우저에서 선택한 출력 포맷을 지원하지 않습니다.')
      const index = String(parts.length + 1).padStart(digits, '0')
      parts.push({ filename: base.slice(0, dot) + '_' + index + base.slice(dot), width: source.width, height: row.height, blob })
      onProgress(parts.length)
    }
    return parts
  } finally {
    source.dispose()
    canvas.width = canvas.height = 0
  }
}
