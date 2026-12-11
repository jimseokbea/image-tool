/// <reference lib="webworker" />
import { encodePixels, finishResult, hasValidOptions, MIME_BY_FORMAT } from './imageCodec'
import { resizeLayout, renderResize } from './resizeEngine'
import { inputFormat } from './imageCompressor'
import { asImageFailure, imageDecodeFailure, ImageProcessingError } from './imageFailure'
import type { WorkerReply, WorkerRequest } from './workerProtocol'

const scope = self as unknown as DedicatedWorkerGlobalScope
function supportsOffscreenEncoding() {
  try { const canvas = new OffscreenCanvas(1, 1); return typeof createImageBitmap === 'function' && !!canvas.getContext('2d') && typeof canvas.convertToBlob === 'function' } catch { return false }
}
function reply(message: WorkerReply) { scope.postMessage(message) }
const supported = supportsOffscreenEncoding()
reply({ type: supported ? 'ready' : 'unsupported' })

scope.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  if (!supported) { reply({ type: 'unsupported' }); return }
  const { file, options } = event.data
  const originalFormat = await inputFormat(file)
  if (!originalFormat) { reply({ type: 'error', failure: { kind: 'file', message: 'JPEG, PNG, WebP 파일만 변환할 수 있습니다.' } }); return }
  if (!hasValidOptions(options)) { reply({ type: 'error', failure: { kind: 'settings', message: '변환 옵션이 올바르지 않습니다.' } }); return }
  let bitmap: ImageBitmap | undefined
  let canvas: OffscreenCanvas | undefined
  try {
    try {
      bitmap = await createImageBitmap(file)
    } catch (error) {
      throw imageDecodeFailure(error)
    }
    if (!bitmap.width || !bitmap.height) throw new ImageProcessingError('file', '이미지 크기를 확인할 수 없습니다.')
    const layout = resizeLayout(bitmap.width, bitmap.height, options)
    const { width, height } = layout
    const resized = width !== bitmap.width || height !== bitmap.height || layout.contain
    canvas = new OffscreenCanvas(width, height)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('이미지 변환을 초기화할 수 없습니다.')
    renderResize(context, bitmap, layout, options)
    bitmap.close(); bitmap = undefined
    const mimeType = MIME_BY_FORMAT[options.format]
    let blob: Blob
    try { blob = await encodePixels(context, options, () => context.canvas.convertToBlob({ type: mimeType, quality: options.quality / 100 })) } catch (error) {
      if (options.format === 'png') throw error
      reply({ type: 'unsupported' })
      return
    }
    if (blob.type !== mimeType) { reply({ type: 'unsupported' }); return }
    const result = await finishResult(file, originalFormat, options, blob, width, height, resized)
    reply({ type: 'done', result })
  } catch (error) { reply({ type: 'error', failure: asImageFailure(error) }) }
  finally { bitmap?.close(); if (canvas) { canvas.width = 0; canvas.height = 0 } }
}
