import type { SplitCut, SplitRow, SplitSearch, SplitSpec } from '../types/image'

const MAX_PIECES = 1000
const MAX_SEARCH_RADIUS = 300
const SEARCH_FRACTION = 0.15
const MAX_EXPANDED_RADIUS = 600
const EXPANDED_SEARCH_FRACTION = 0.30
const NOISE_TOLERANCE = 24
const HALF_GAP = 3

export function markWhitespaceRows(pixels: Uint8ClampedArray, width: number, rows: Uint8Array, top: number) {
  const stride = width * 4
  for (let offset = 0; offset < pixels.length; offset += stride) {
    let minR = 255, minG = 255, minB = 255
    let maxR = 0, maxG = 0, maxB = 0
    let uniform = true
    for (let i = offset; i < offset + stride; i += 4) {
      const alpha = pixels[i + 3] / 255
      const r = 255 - (255 - pixels[i]) * alpha
      const g = 255 - (255 - pixels[i + 1]) * alpha
      const b = 255 - (255 - pixels[i + 2]) * alpha
      minR = Math.min(minR, r)
      maxR = Math.max(maxR, r)
      minG = Math.min(minG, g)
      maxG = Math.max(maxG, g)
      minB = Math.min(minB, b)
      maxB = Math.max(maxB, b)
      if (maxR - minR > NOISE_TOLERANCE || maxG - minG > NOISE_TOLERANCE || maxB - minB > NOISE_TOLERANCE) {
        uniform = false
        break
      }
    }
    rows[top + offset / stride] = Number(uniform)
  }
}

interface Cut { top: number; cut: SplitCut }

function eligibleCuts(rows: Uint8Array) {
  const cuts = new Uint8Array(rows.length)
  let runStart = 0
  for (let end = 0; end <= rows.length; end++) {
    if (rows[end]) continue
    if (end - runStart >= 2 * HALF_GAP) cuts.fill(1, runStart + HALF_GAP, end - HALF_GAP + 1)
    runStart = end + 1
  }
  return cuts
}

function nearestCut(target: number, lower: number, upper: number, eligible?: Uint8Array): Cut {
  if (!eligible) return { top: target, cut: 'fixed' }
  if (eligible[target]) return { top: target, cut: 'whitespace' }
  for (let distance = 1; target - distance >= lower || target + distance <= upper; distance++) {
    const before = target - distance
    const after = target + distance
    if (before >= lower && eligible[before]) return { top: before, cut: 'moved' }
    if (after <= upper && eligible[after]) return { top: after, cut: 'moved' }
  }
  return { top: target, cut: 'fixed' }
}

export function splitRows(height: number, spec: SplitSpec, whitespaceRows?: Uint8Array, search: SplitSearch = 'default'): SplitRow[] {
  const { value, by } = spec
  if (!Number.isSafeInteger(height) || height < 1 || !Number.isSafeInteger(value) || value < 1) {
    throw new Error('분할 기준은 1 이상의 정수로 입력해 주세요.')
  }
  if (by === 'count' && value > height) throw new Error('분할 개수가 원본 이미지의 세로 픽셀 수보다 많습니다.')
  const count = by === 'count' ? value : Math.ceil(height / value)
  if (count > MAX_PIECES) throw new Error('한 번에 1,000조각까지 저장할 수 있습니다.')
  if (whitespaceRows && whitespaceRows.length !== height) throw new Error('미리보기와 여백 분석의 이미지 높이가 다릅니다.')

  const eligible = whitespaceRows && eligibleCuts(whitespaceRows)
  const cuts: Cut[] = [{ top: 0, cut: 'start' }]
  const baseHeight = by === 'count' ? height / count : value
  const radius = Math.min(MAX_SEARCH_RADIUS, Math.floor(baseHeight * SEARCH_FRACTION))

  if (by === 'height') {
    const heightRadius = search === 'expanded'
      ? Math.min(MAX_EXPANDED_RADIUS, Math.floor(value * EXPANDED_SEARCH_FRACTION))
      : radius
    let previous = 0
    while (height - previous > value) {
      if (cuts.length >= MAX_PIECES) throw new Error('한 번에 1,000조각까지 저장할 수 있습니다.')
      const target = previous + value
      const cut = nearestCut(target, Math.max(previous + 1, target - heightRadius), target, eligible)
      cuts.push(target - cut.top > radius ? { top: cut.top, cut: 'expanded' } : cut)
      previous = cut.top
    }
  } else {
    const minimumSpacing = Math.max(1, Math.floor(baseHeight / 2))
    for (let i = 1; i < count; i++) {
      const target = Math.floor(i * height / count)
      const previous = cuts[i - 1].top
      const nextTarget = Math.floor((i + 1) * height / count)
      cuts.push(nearestCut(target,
        Math.max(previous + minimumSpacing, target - radius),
        Math.min(nextTarget - minimumSpacing, target + radius),
        eligible))
    }
  }

  return cuts.map(({ top, cut }, index) => ({ top, cut, height: (cuts[index + 1]?.top ?? height) - top }))
}
