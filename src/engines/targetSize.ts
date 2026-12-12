import type { ExportFormat } from '../types/image'
import type { TargetResult } from '../types/targetSize'
import { MIN_TARGET_QUALITY } from './byteLimits.ts'

const MAX_ENCODINGS = 7

export async function encodeToTarget<Encoded extends { size: number }>(format: ExportFormat, quality: number, maxBytes: number,
  encode: (quality: number) => Promise<Encoded>,
  keepOriginal?: (encoded: Encoded) => Promise<Encoded | undefined>): Promise<TargetResult<Encoded>> {
  let overBytes: number
  {
    const first = await encode(quality)
    const original = await keepOriginal?.(first)
    if (original && original.size <= maxBytes) return { blob: original, keptOriginal: true }
    if (first.size <= maxBytes) return { blob: first, qualityUsed: quality }
    overBytes = first.size
  }
  if (format === 'png') return { measuredBytes: overBytes }

  let low = MIN_TARGET_QUALITY - 1
  let high = Math.ceil(quality)
  let overQuality = quality
  let best: Encoded | undefined
  for (let attemptsLeft = MAX_ENCODINGS - 1; high - low > 1 && attemptsLeft > 0; attemptsLeft--) {
    const estimate = best
      ? low + (overQuality - low) * ((maxBytes - best.size) / (overBytes - best.size))
      : overQuality * (maxBytes / overBytes)
    // Leave at most that many possible thresholds on either side of this probe.
    const capacity = 2 ** (attemptsLeft - 1)
    const probe = Math.max(low + 1, high - capacity, Math.min(high - 1, low + capacity, Math.floor(estimate)))
    const encoded = await encode(probe)
    if (encoded.size <= maxBytes) {
      low = probe
      best = encoded
    } else {
      high = probe
      overQuality = probe
      overBytes = encoded.size
    }
  }
  return best ? { blob: best, qualityUsed: low } : { measuredBytes: overBytes }
}
