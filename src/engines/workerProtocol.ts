import type { ImageFailure, ImageOptions, ImageResult } from '../types/image'

export type WorkerRequest = { file: File; options: ImageOptions }
export type WorkerReply = { type: 'ready' } | { type: 'unsupported' } | { type: 'done'; result: ImageResult } | { type: 'error'; failure: ImageFailure }
