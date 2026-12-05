import { compressImage } from './imageCompressor'
import type { ImageOptions, ImageResult } from '../types/image'
import type { WorkerReply, WorkerRequest } from './workerProtocol'

type Job = { id: string; file: File }
interface Controls {
  signal: AbortSignal
  disposeSignal: AbortSignal
  onStart(id: string): void
  onSuccess(id: string, result: ImageResult): void
  onFailure(id: string, message: string): void
}

export async function processBatch(jobs: readonly Job[], options: ImageOptions, controls: Controls) {
  let cursor = 0
  let fallback = false
  const retries: Job[] = []
  const { signal, disposeSignal } = controls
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
    } catch {
      fallback = true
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
        worker.onerror = worker.onmessageerror = () => resolve({ type: 'unsupported' })
        if (request) {
          try { worker.postMessage(request) }
          catch { resolve({ type: 'unsupported' }) }
        }
      })
    }
    try {
      if ((await receive()).type !== 'ready') fallback = true
      while (!fallback) {
        const job = take()
        if (!job) break
        const reply = await receive({ file: job.file, options })
        if (disposeSignal.aborted) break
        if (reply.type === 'done') controls.onSuccess(job.id, reply.result)
        else if (reply.type === 'error') controls.onFailure(job.id, reply.message)
        else {
          retries.push(job)
          fallback = true
        }
      }
    } finally {
      disposeSignal.removeEventListener('abort', stop)
      if (!disposeSignal.aborted) worker.terminate()
    }
  }

  if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined') {
    // Palette quantization needs several RGBA buffers per photo.
    const limit = options.format === 'png' ? 1 : 3
    await Promise.all(Array.from({ length: Math.min(limit, jobs.length) }, lane))
  }
  // Drain already-started retries even when a user has stopped the queue.
  while (!disposeSignal.aborted) {
    const job = retries.shift() ?? take()
    if (!job) break
    let result: ImageResult
    try {
      result = await compressImage(job.file, options)
    } catch (error) {
      if (!disposeSignal.aborted) controls.onFailure(job.id, error instanceof Error ? error.message : '이미지를 읽을 수 없습니다.')
      continue
    }
    if (!disposeSignal.aborted) controls.onSuccess(job.id, result)
    await new Promise<void>((resolve) => setTimeout(resolve, 0))
  }
}
