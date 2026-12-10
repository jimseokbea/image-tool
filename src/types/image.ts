export type ExportFormat = 'webp' | 'jpeg' | 'png'

export type ResizeSpec =
  | { preset: 'store'; upscale: boolean }
  | { preset: 'square' }
  | { preset: 'blog' }
  | { preset: 'custom'; axis: 'width' | 'height'; pixels: number }

export type SplitSpec = { by: 'count' | 'height'; value: number }

export interface ImageOptions {
  resize?: ResizeSpec
  keepOriginal: boolean
  format: ExportFormat
  quality: number
  maxWidth: 0 | 800 | 1200 | 1920
}

export interface ImageResult {
  keptOriginal?: boolean
  blob: Blob
  width: number
  height: number
  filename: string
}

export interface ImageItem {
  id: string
  file: File
  previewUrl?: string
  status: 'ready' | 'processing' | 'done' | 'error'
  result?: ImageResult
  error?: string
}

export interface BatchProgressState {
  total: number
  succeeded: number
  failed: number
  phase: 'running' | 'cancelling' | 'cancelled' | 'finished'
}
