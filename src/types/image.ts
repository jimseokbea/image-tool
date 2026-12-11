export type ExportFormat = 'webp' | 'jpeg' | 'png'

export const MAX_IMAGE_DIMENSION = 32_767
export const MAX_IMAGE_PIXELS = 32_000_000

export type ResizeSpec =
  | { mode: 'width' | 'height'; pixels: number; upscale: boolean }
  | { mode: 'contain'; width: number; height: number }

export type ResizePreset =
  | { id: string; label: string; shopping?: true; defaultFormat: ExportFormat; mode: 'width'; pixels: number; upscale: boolean }
  | { id: string; label: string; shopping?: true; defaultFormat: ExportFormat; mode: 'contain'; width: number; height: number }
  | { id: string; label: string; shopping?: true; defaultFormat: ExportFormat; mode: 'custom'; axis: 'width' | 'height'; pixels: number; upscale: boolean }

export interface ResizeSelection {
  presetId: string
  axis: 'width' | 'height'
  pixels: number
  upscale: boolean
}

export type SplitSpec = { by: 'count' | 'height'; value: number }

export type SplitCut = 'start' | 'moved' | 'expanded' | 'whitespace' | 'fixed'
export type SplitRow = { top: number; height: number; cut: SplitCut }
export type SplitSearch = 'default' | 'expanded'

export type SplitAnalysis = { width: number; height: number; whitespaceRows: Uint8Array }
export type SplitAnalysisReply = { type: 'done'; analysis: SplitAnalysis } | { type: 'error'; message: string }

export interface ImageOptions {
  resize?: ResizeSpec
  keepOriginal: boolean
  format: ExportFormat
  quality: number
  maxWidth: number
}

export interface ImageResult {
  keptOriginal?: boolean
  blob: Blob
  width: number
  height: number
  filename: string
}

export interface ImageFailure {
  kind: 'file' | 'settings' | 'temporary'
  message: string
}

export interface ImageItem {
  id: string
  file: File
  previewUrl?: string
  status: 'ready' | 'processing' | 'done' | 'error'
  result?: ImageResult
  error?: ImageFailure
}

export interface BatchProgressState {
  total: number
  succeeded: number
  failed: number
  phase: 'running' | 'cancelling' | 'cancelled' | 'finished'
}
