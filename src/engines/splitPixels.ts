import type { SplitAnalysis } from '../types/image'
import { markWhitespaceRows } from './splitLayout'

const MAX_STRIPE_ROWS = 64
const MAX_STRIPE_PIXELS = 256 * 1024

export async function scanSplitStripes(image: CanvasImageSource, width: number, height: number,
  canvas: HTMLCanvasElement | OffscreenCanvas, signal?: AbortSignal): Promise<SplitAnalysis> {
  const stripeHeight = Math.max(1, Math.min(MAX_STRIPE_ROWS, Math.floor(MAX_STRIPE_PIXELS / width)))
  canvas.width = width
  canvas.height = Math.min(stripeHeight, height)
  try {
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw new Error('이미지의 여백을 읽을 수 없습니다.')

    const whitespaceRows = new Uint8Array(height)
    for (let top = 0; top < height; top += stripeHeight) {
      signal?.throwIfAborted()
      const rows = Math.min(stripeHeight, height - top)
      context.clearRect(0, 0, width, rows)
      context.drawImage(image, 0, top, width, rows, 0, 0, width, rows)
      markWhitespaceRows(context.getImageData(0, 0, width, rows).data, width, whitespaceRows, top)
      if (signal && top + rows < height) await new Promise<void>(resolve => setTimeout(resolve, 0))
    }
    return { width, height, whitespaceRows }
  } finally {
    canvas.width = canvas.height = 0
  }
}
