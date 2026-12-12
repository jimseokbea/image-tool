import type { ByteDisplayOptions, ByteLimitSelection } from '../types/byteLimit.ts'

export const BYTES_PER_KB = 1000
export const BYTES_PER_MB = 1_000_000
export const MIN_LIMIT_BYTES = 50_000
export const MIN_TARGET_QUALITY = 40
export const standardByteLimits = [500_000, 1_000_000, 2_000_000, 5_000_000]

export function isValidMaxBytes(bytes: number): boolean {
  return Number.isSafeInteger(bytes) && bytes >= MIN_LIMIT_BYTES
}

// undefined means unlimited. null blocks conversion while the user edits an invalid limit.
export function resolveByteLimit(selection: ByteLimitSelection, marketMax?: number): number | undefined | null {
  if (selection === 'none') return marketMax === undefined ? undefined : null
  // Round off binary floating-point noise, but reject amounts smaller than a whole byte.
  let bytes: number
  if (typeof selection === 'number') bytes = selection
  else {
    const kb = Number(selection.customKB)
    bytes = Math.round(kb * BYTES_PER_KB)
    if (bytes / BYTES_PER_KB !== kb) return null
  }
  if (!isValidMaxBytes(bytes) || (marketMax !== undefined && bytes > marketMax)) return null
  return bytes
}

export function formatBytes(bytes: number, { exact = false, limit }: ByteDisplayOptions = {}): string {
  if (bytes < BYTES_PER_KB) return `${bytes.toLocaleString('ko-KR')}바이트`
  const inMB = bytes >= BYTES_PER_MB && (!exact || bytes % BYTES_PER_MB === 0)
  const unit = inMB ? BYTES_PER_MB : BYTES_PER_KB
  const value = exact ? bytes / unit : Number((bytes / unit).toFixed(2))
  const displayedBytes = Math.round(value * unit)
  if (limit !== undefined && (bytes <= limit) !== (displayedBytes <= limit)) {
    return `${bytes.toLocaleString('ko-KR')}바이트`
  }
  return `${value}${inMB ? 'MB' : 'KB'}`
}
