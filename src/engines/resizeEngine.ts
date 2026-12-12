import { MAX_IMAGE_DIMENSION, MAX_IMAGE_PIXELS, type ImageOptions } from '../types/image'
import { scaledSize, type DrawingContext } from './imageCodec'
import { ImageProcessingError } from './imageFailure'

export function isValidResizeLength(pixels: number) {
  return Number.isSafeInteger(pixels) && pixels >= 1 && pixels <= MAX_IMAGE_DIMENSION
}

export function resizeLayout(sw: number, sh: number, options: ImageOptions) {
  const spec = options.resize
  let width: number
  let height: number
  if (!spec) {
    const scaled = scaledSize(sw, sh, options.maxWidth)
    width = scaled.width
    height = scaled.height
  } else if (spec.mode === 'contain') {
    width = spec.width
    height = spec.height
  } else {
    if (!isValidResizeLength(spec.pixels)) throw new ImageProcessingError('settings', '1~32,767px 사이의 정수를 입력해 주세요.')
    const vertical = spec.mode === 'height'
    const sourceLength = vertical ? sh : sw
    const target = spec.upscale ? spec.pixels : Math.min(spec.pixels, sourceLength)
    width = vertical ? Math.max(1, Math.round(sw * target / sh)) : target
    height = vertical ? target : Math.max(1, Math.round(sh * target / sw))
  }
  if (spec && (!isValidResizeLength(width) || !isValidResizeLength(height) || width * height > MAX_IMAGE_PIXELS)) {
    throw new ImageProcessingError('settings', '결과 이미지가 너무 큽니다. 더 작은 규격을 선택해 주세요.')
  }
  const contain = spec?.mode === 'contain'
  const fit = Math.min(width / sw, height / sh)
  const drawWidth = contain ? Math.max(1, Math.round(sw * fit)) : width
  const drawHeight = contain ? Math.max(1, Math.round(sh * fit)) : height
  const scale = contain ? fit : spec?.mode === 'height' ? height / sh : width / sw
  return { width, height, drawWidth, drawHeight, contain, upscaleFactor: scale > 1 ? scale : undefined }
}

export function renderResize(context: DrawingContext, image: CanvasImageSource, layout: ReturnType<typeof resizeLayout>, options: ImageOptions) {
  const { width, height, drawWidth, drawHeight, contain } = layout
  if (contain || options.format === 'jpeg') {
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, width, height)
  }
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, Math.floor((width - drawWidth) / 2), Math.floor((height - drawHeight) / 2), drawWidth, drawHeight)
}
