import type { ImageOptions } from '../types/image'
import { scaledSize, type DrawingContext } from './imageCodec'

export function resizeLayout(sw: number, sh: number, options: ImageOptions) {
  const spec = options.resize
  let width: number
  let height: number
  if (!spec) {
    const scaled = scaledSize(sw, sh, options.maxWidth)
    width = scaled.width
    height = scaled.height
  } else if (spec.preset === 'square') {
    width = height = 1000
  } else {
    const vertical = spec.preset === 'custom' && spec.axis === 'height'
    const target = spec.preset === 'custom' ? spec.pixels : spec.preset === 'blog' ? 1200 : spec.upscale ? 860 : Math.min(860, sw)
    if (!Number.isSafeInteger(target) || target < 1) throw new Error('크기는 1px 이상의 정수로 입력해 주세요.')
    width = vertical ? Math.max(1, Math.round(sw * target / sh)) : target
    height = vertical ? target : Math.max(1, Math.round(sh * target / sw))
  }
  if (spec && (Math.max(width, height) > 32767 || width * height > 32_000_000)) {
    throw new Error('결과 이미지가 너무 큽니다. 더 작은 규격을 선택해 주세요.')
  }
  const fit = Math.min(width / sw, height / sh)
  const square = spec?.preset === 'square'
  const drawWidth = square ? Math.max(1, Math.round(sw * fit)) : width
  const drawHeight = square ? Math.max(1, Math.round(sh * fit)) : height
  return { width, height, drawWidth, drawHeight, square }
}

export function renderResize(context: DrawingContext, image: CanvasImageSource, layout: ReturnType<typeof resizeLayout>, options: ImageOptions) {
  const { width, height, drawWidth, drawHeight, square } = layout
  if (square || options.format === 'jpeg') {
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, width, height)
  }
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, Math.floor((width - drawWidth) / 2), Math.floor((height - drawHeight) / 2), drawWidth, drawHeight)
}
