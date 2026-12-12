import type { WebpProbes } from '../types/webp'
import { canvasToBlob } from './imageCompressor'
import { MIME_BY_FORMAT } from './imageCodec'

const PROBE_TIMEOUT_MS = 1000
const mime = MIME_BY_FORMAT.webp

function probe(encode: () => Promise<Blob | null>): Promise<boolean> {
  return new Promise(resolve => {
    const start = performance.now()
    const timeout = setTimeout(() => resolve(false), PROBE_TIMEOUT_MS)
    function finish(supported: boolean) {
      clearTimeout(timeout)
      resolve(supported && performance.now() - start < PROBE_TIMEOUT_MS)
    }
    void Promise.resolve().then(encode).then(
      blob => finish(blob?.type === mime && blob.size > 0),
      () => finish(false),
    )
  })
}

export function probeWebpSupport(): WebpProbes {
  const split = probe(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const context = canvas.getContext('2d')
    if (!context) return null
    context.fillRect(0, 0, 1, 1)
    return canvasToBlob(canvas, mime, 0.8)
  })
  if (typeof OffscreenCanvas !== 'function' || typeof OffscreenCanvas.prototype.convertToBlob !== 'function') {
    return { batch: split, split }
  }
  const batch = probe(async () => {
    const canvas = new OffscreenCanvas(1, 1)
    const context = canvas.getContext('2d')
    if (!context) return null
    context.fillRect(0, 0, 1, 1)
    return canvas.convertToBlob({ type: mime, quality: 0.8 })
  })
  return { batch, split }
}
