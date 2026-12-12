/// <reference lib="webworker" />
import { encodeResult, hasValidOptions, UnsupportedImageEncoding } from './imageCodec'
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
    const result = await encodeResult(file, originalFormat, options, context, resized, async (type, quality) => {
      try {
        return await context.canvas.convertToBlob({ type, quality })
      } catch (error) {
        if (options.format === 'png') throw error
        throw new UnsupportedImageEncoding(options.format)
      }
    })
    reply({ type: 'done', result: { ...result, upscaleFactor: layout.upscaleFactor } })
  } catch (error) {
    if (error instanceof UnsupportedImageEncoding) {
      reply({ type: 'unsupported' })
      return
    }
    reply({ type: 'error', failure: asImageFailure(error) })
  }
  finally { bitmap?.close(); if (canvas) { canvas.width = 0; canvas.height = 0 } }
}
