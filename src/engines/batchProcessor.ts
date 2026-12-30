import { compressImage } from './imageCompressor'
import { asImageFailure } from './imageFailure'
import type { ImageFailure, ImageOptions, ImageResult } from '../types/image'
import type { WorkerReply, WorkerRequest } from './workerProtocol'

type Job = { id: string; file: File; options: ImageOptions }
interface Controls {
  signal: AbortSignal
  disposeSignal: AbortSignal
  onStart(id: string): void
  onSuccess(id: string, result: ImageResult): void
  onFailure(id: string, failure: ImageFailure): void
}

export async function processBatch(jobs: readonly Job[], controls: Controls) {
  let cursor = 0
  let fallback = false
  const retries: Job[] = []
  const { signal, disposeSignal } = controls
  function switchToFallback(reason: string, detail?: unknown) {
    if (fallback || disposeSignal.aborted) return
    fallback = true
    const message = `[Framekit] 메인 스레드에서 변환을 계속합니다. ${reason}`
    if (detail === undefined) console.warn(message)
    else console.warn(message, detail)
  }

  function take() {
    if (!signal.aborted && !disposeSignal.aborted && cursor < jobs.length) {
      const job = jobs[cursor++]
      controls.onStart(job.id)
      return job
    }
  }

  async function lane() {
    if (disposeSignal.aborted || signal.aborted || fallback) return
    let worker: Worker
    try {
      worker = new Worker(new URL('./imageWorker.ts', import.meta.url), { type: 'module' })
    } catch (error) {
      switchToFallback('이미지 워커를 시작할 수 없습니다.', error)
      return
    }
    let wake: ((reply: WorkerReply) => void) | undefined
    const stop = () => {
      worker.terminate()
      wake?.({ type: 'unsupported' })
    }
    disposeSignal.addEventListener('abort', stop, { once: true })
    function receive(request?: WorkerRequest) {
      return new Promise<WorkerReply>((resolve) => {
        wake = resolve
        worker.onmessage = (event: MessageEvent<WorkerReply>) => resolve(event.data)
        worker.onerror = (event) => {
          switchToFallback('이미지 워커에서 실행 오류가 발생했습니다.', event.message || event.type)
          resolve({ type: 'unsupported' })
        }
        worker.onmessageerror = () => {
          switchToFallback('이미지 워커의 메시지를 읽을 수 없습니다.')
          resolve({ type: 'unsupported' })
        }
        if (request) {
          try { worker.postMessage(request) }
          catch (error) {
            switchToFallback('이미지 워커로 작업을 보낼 수 없습니다.', error)
            resolve({ type: 'unsupported' })
          }
        }
      })
    }
    try {
      if ((await receive()).type !== 'ready') switchToFallback('이미지 워커가 변환을 준비하지 못했습니다.')
      while (!fallback) {
        const job = take()
        if (!job) break
        const reply = await receive({ file: job.file, options: job.options })
        if (disposeSignal.aborted) break
        if (reply.type === 'done') controls.onSuccess(job.id, reply.result)
        else if (reply.type === 'error') controls.onFailure(job.id, reply.failure)
        else {
          retries.push(job)
          switchToFallback('이미지 워커가 변환을 계속할 수 없습니다.')
        }
      }
    } finally {
      disposeSignal.removeEventListener('abort', stop)
      if (!disposeSignal.aborted) worker.terminate()
    }
  }

  if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined') {
    // Palette quantization needs several RGBA buffers per photo.
    const limit = jobs.some(job => job.options.format === 'png') ? 1 : 3
    await Promise.all(Array.from({ length: Math.min(limit, jobs.length) }, lane))
  } else if (jobs.length && !signal.aborted) {
    switchToFallback('이 브라우저는 Worker 또는 OffscreenCanvas를 지원하지 않습니다.')
  }
  // Drain already-started retries even when a user has stopped the queue.
  while (!disposeSignal.aborted) {
    const job = retries.shift() ?? take()
    if (!job) break
    let result: ImageResult
    try {
      result = await compressImage(job.file, job.options)
    } catch (error) {
      if (!disposeSignal.aborted) controls.onFailure(job.id, asImageFailure(error))
      continue
    }
    if (!disposeSignal.aborted) controls.onSuccess(job.id, result)
    await new Promise<void>((resolve) => setTimeout(resolve, 0))
  }
}
