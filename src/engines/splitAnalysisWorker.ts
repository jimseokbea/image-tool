/// <reference lib="webworker" />
import type { SplitAnalysisReply } from '../types/image'
import { scanSplitStripes } from './splitPixels'

const scope = self as unknown as DedicatedWorkerGlobalScope

scope.onmessage = async ({ data: file }: MessageEvent<File>) => {
  let bitmap: ImageBitmap | undefined
  try {
    bitmap = await createImageBitmap(file)
    const analysis = await scanSplitStripes(bitmap, bitmap.width, bitmap.height, new OffscreenCanvas(1, 1))
    const reply: SplitAnalysisReply = { type: 'done', analysis }
    scope.postMessage(reply, [analysis.whitespaceRows.buffer])
  } catch (error) {
    const message = error instanceof Error ? error.message : '이미지의 여백을 분석할 수 없습니다.'
    scope.postMessage({ type: 'error', message } satisfies SplitAnalysisReply)
  } finally {
    bitmap?.close()
  }
}
