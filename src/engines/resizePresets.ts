import type { ResizePreset, ResizeSelection, ResizeSpec } from '../types/image.ts'
import { BYTES_PER_MB, formatBytes } from './byteLimits.ts'

export const marketSource = {
  label: '카페24 규격표',
  url: 'https://support.cafe24.com/hc/ko/articles/7556261860761',
  checkedAt: '2026-12',
}

const detailSource = {
  ...marketSource,
  url: 'https://support.cafe24.com/hc/ko/articles/7556261977753',
}

const lotteonSource = {
  label: '롯데ON 셀러오피스 상품 이미지 가이드',
  url: 'https://doc-pub.lotteon.com/sellerguide/attach/P75015337EF22171FEC660B1C46EE5BCB92A83FB9FAA360A4898A37690EE7DCA5/file',
  checkedAt: '2026-12',
}

export const marketFormats = ['jpeg', 'png'] as const
const marketDefinitions = [
  { id: 'coupang', name: '쿠팡', maxMB: 5, note: '카페24 권장 크기는 500×500px이고, 등록 범위는 100×100~5000×5000px입니다.' },
  { id: 'smartstore', name: '스마트스토어', maxMB: 20, note: '최소 크기는 600×600px입니다. 카페24 규격표에는 BMP와 GIF도 등록 가능 포맷으로 안내되어 있습니다.' },
  { id: '11st', name: '11번가', maxMB: 3, note: '최소 크기는 600×600px입니다. 1000×1000px 이상이면 확대보기로 등록됩니다.' },
  { id: 'gmarket', name: 'G마켓', maxMB: 2, note: '최소 600×600px, 권장 1000×1000px입니다.' },
  { id: 'auction', name: '옥션', maxMB: 2, note: '최소 600×600px, 권장 1000×1000px입니다.' },
  { id: 'ssg', name: 'SSG', maxMB: 5, size: 1200, note: '종합몰·이마트몰 기준 최소 720×720px, 권장 1200×1200px입니다.' },
  { id: 'lotteon', name: '롯데ON', maxMB: 5, source: lotteonSource, note: '롯데ON 정사각형 대표이미지는 최소 500×500px이며 1500×1500px까지 권장합니다. 권장 용량은 5MB 이하입니다.' },
  { id: 'kakao', name: '카카오톡스토어', maxMB: 10, note: '정사각형 대표이미지는 최소 375×375px, 권장 750×750px입니다.' },
  { id: 'ably', name: '에이블리', maxMB: 1, note: '최소·권장 크기는 640×640px입니다. 에이블리는 GIF도 받습니다.' },
]

export const marketResizePresets = marketDefinitions.map(({ id, name, maxMB, size = 1000, source = marketSource, note }) => ({
  id: `market-${id}`,
  label: `${name} 대표이미지`,
  shopping: true,
  defaultFormat: 'jpeg',
  mode: 'contain',
  width: size,
  height: size,
  market: { name, formats: marketFormats, maxBytes: maxMB * BYTES_PER_MB, source, note },
}) satisfies ResizePreset)

const detailDefinitions = [
  { id: 'store', name: '스마트스토어·G마켓·옥션', pixels: 860 },
  { id: 'coupang', name: '쿠팡·11번가(모바일)', pixels: 780 },
  { id: 'kakao', name: '카카오톡 스토어', pixels: 750 },
]

export const detailResizePresets = detailDefinitions.map(({ id, name, pixels }) => ({
  id,
  label: `${name} 상세 ${pixels}px`,
  pixels,
  shopping: true,
  defaultFormat: 'jpeg',
  mode: 'width',
  upscale: false,
  source: detailSource,
}) satisfies ResizePreset)

export const otherResizePresets: readonly ResizePreset[] = [
  ...detailResizePresets,
  { id: 'square', label: '쇼핑몰 썸네일 · 1000 × 1000px', shopping: true, defaultFormat: 'jpeg', mode: 'contain', width: 1000, height: 1000 },
  { id: 'blog', label: '블로그 본문 · 가로 1200px', defaultFormat: 'webp', mode: 'width', pixels: 1200, upscale: true },
  { id: 'custom', label: '직접 입력', defaultFormat: 'webp', mode: 'custom', axis: 'width', pixels: 860, upscale: true },
]

export const resizePresets: readonly ResizePreset[] = [...marketResizePresets, ...otherResizePresets]
export const defaultResizePreset = otherResizePresets[0]

type SquarePreset = Extract<ResizePreset, { mode: 'contain' }>

export function marketPresetSummary({ label, width, height }: SquarePreset, market: NonNullable<SquarePreset['market']>): string {
  const formats = market.formats.map(format => format === 'jpeg' ? 'JPG' : 'PNG').join('/')
  return `${label} · ${width}×${height} · ${formats} · ${formatBytes(market.maxBytes, { exact: true })} 이하`
}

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
