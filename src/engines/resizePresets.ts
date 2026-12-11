import type { ResizePreset, ResizeSelection, ResizeSpec } from '../types/image'

export const resizePresets: readonly ResizePreset[] = [
  { id: 'store', label: '스마트스토어 상세 · 가로 860px', shopping: true, defaultFormat: 'jpeg', mode: 'width', pixels: 860, upscale: false },
  { id: 'square', label: '쇼핑몰 썸네일 · 1000 × 1000px', shopping: true, defaultFormat: 'jpeg', mode: 'contain', width: 1000, height: 1000 },
  { id: 'blog', label: '블로그 본문 · 가로 1200px', defaultFormat: 'webp', mode: 'width', pixels: 1200, upscale: true },
  { id: 'custom', label: '직접 입력', defaultFormat: 'webp', mode: 'custom', axis: 'width', pixels: 860, upscale: true },
]

export const defaultResizePreset = resizePresets[0]

export function createResizeSelection(preset: ResizePreset): ResizeSelection {
  return {
    presetId: preset.id,
    axis: preset.mode === 'custom' ? preset.axis : 'width',
    pixels: preset.mode === 'contain' ? preset.width : preset.pixels,
    upscale: preset.mode === 'contain' || preset.upscale,
  }
}

export function resolveResize(preset: ResizePreset, selection: ResizeSelection): ResizeSpec {
  if (preset.mode === 'contain') return { mode: 'contain', width: preset.width, height: preset.height }
  if (preset.mode === 'width') return { mode: 'width', pixels: preset.pixels, upscale: selection.upscale }
  return {
    mode: selection.axis,
    pixels: selection.pixels,
    upscale: selection.axis === 'height' || selection.upscale,
  }
}
