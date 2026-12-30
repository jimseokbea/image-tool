export type ExportFormat = 'webp' | 'jpeg' | 'png'

export const MAX_IMAGE_DIMENSION = 32_767
export const MAX_IMAGE_PIXELS = 32_000_000

export type ResizeSpec =
  | { mode: 'width' | 'height'; pixels: number; upscale: boolean }
  | { mode: 'contain'; width: number; height: number }

interface ResizePresetSource {
  label: string
  url: string
  checkedAt: string
}

interface MarketImageRules {
  name: string
  formats: readonly Extract<ExportFormat, 'jpeg' | 'png'>[]
  maxBytes: number
  source: ResizePresetSource
  note?: string
}

type ResizePresetBase = { id: string; label: string; shopping?: true; defaultFormat: ExportFormat }

export type ResizePreset = ResizePresetBase & (
  | { mode: 'width'; pixels: number; upscale: boolean; market?: never; source?: ResizePresetSource }
  | { mode: 'contain'; width: number; height: number; market?: MarketImageRules }
  | { mode: 'custom'; axis: 'width' | 'height'; pixels: number; upscale: boolean; market?: never }
)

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
  maxBytes?: number
  keepOriginal: boolean
  format: ExportFormat
  quality: number
  maxWidth: number
}

export interface ImageResult {
  keptOriginal?: boolean
  maxBytes?: number
  qualityUsed?: number
  qualityReduced?: boolean
  upscaleFactor?: number
  blob: Blob
  width: number
  height: number
  filename: string
}

export interface ImageFailure {
  kind: 'file' | 'settings' | 'temporary'
  code?: 'target-size'
  message: string
}

export interface ImageSource {
  id: string
  file: File
  previewUrl?: string
}

export interface JobState {
  status: 'ready' | 'processing' | 'done' | 'error'
  result?: ImageResult
  error?: ImageFailure
}

export interface ImageItem extends ImageSource, JobState {
  target?: { name: string; width: number; height: number; maxBytes: number }
}

export interface ImageGroup {
  source: ImageSource
  jobs: ImageItem[]
}

export interface BatchProgressState {
  total: number
  succeeded: number
  failed: number
  phase: 'running' | 'cancelling' | 'cancelled' | 'finished'
}
