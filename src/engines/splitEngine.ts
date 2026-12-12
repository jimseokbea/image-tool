import type { ExportFormat, ImageResult, SplitRow } from '../types/image'
import { canvasToBlob, inputFormat, loadImage } from './imageCompressor'
import { MIME_BY_FORMAT, outputFilename, UnsupportedImageEncoding } from './imageCodec'

export async function splitImage(file: File, rows: readonly SplitRow[], format: ExportFormat, signal: AbortSignal,
  onProgress: (done: number) => void): Promise<ImageResult[]> {
  if (!await inputFormat(file)) throw new Error('JPG, PNG, WebP 이미지를 선택해 주세요.')
  const source = await loadImage(file)
  const canvas = document.createElement('canvas')
  try {
    const last = rows.at(-1)
    if (!last || last.top + last.height !== source.height) throw new Error('미리보기와 원본 높이가 다릅니다. 파일을 다시 선택해 주세요.')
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
      if (blob.type !== MIME_BY_FORMAT[format]) throw new UnsupportedImageEncoding(format)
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
