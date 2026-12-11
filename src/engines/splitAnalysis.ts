import type { SplitAnalysis, SplitAnalysisReply } from '../types/image'
import { loadImage } from './imageCompressor'
import { scanSplitStripes } from './splitPixels'

async function scanInWorker(file: File, signal: AbortSignal): Promise<SplitAnalysis> {
  const worker = new Worker(new URL('./splitAnalysisWorker.ts', import.meta.url), { type: 'module' })
  let onAbort: (() => void) | undefined
  try {
    return await new Promise<SplitAnalysis>((resolve, reject) => {
      onAbort = () => reject(signal.reason)
      signal.addEventListener('abort', onAbort, { once: true })
      worker.onmessage = ({ data }: MessageEvent<SplitAnalysisReply>) => {
        if (data.type === 'done') resolve(data.analysis)
        else reject(new Error(data.message))
      }
      worker.onerror = event => reject(new Error(event.message || '여백 분석 워커를 시작할 수 없습니다.'))
      worker.onmessageerror = () => reject(new Error('여백 분석 결과를 읽을 수 없습니다.'))
      worker.postMessage(file)
    })
  } finally {
    if (onAbort) signal.removeEventListener('abort', onAbort)
    worker.terminate()
  }
}

export async function analyzeSplit(file: File, signal: AbortSignal): Promise<SplitAnalysis> {
  signal.throwIfAborted()
  if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined') {
    try {
      return await scanInWorker(file, signal)
    } catch (error) {
      signal.throwIfAborted()
      console.warn('[Framekit] 메인 스레드에서 여백을 분석합니다.', error)
    }
  }

  const source = await loadImage(file)
  try {
    signal.throwIfAborted()
    return await scanSplitStripes(source.image, source.width, source.height, document.createElement('canvas'), signal)
  } finally {
    source.dispose()
  }
}
