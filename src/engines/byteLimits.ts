import type { ByteLimitSelection } from '../types/byteLimit.ts'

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
    bytes = Math.round(kb * 1000)
    if (bytes / 1000 !== kb) return null
  }
  if (!isValidMaxBytes(bytes) || (marketMax !== undefined && bytes > marketMax)) return null
  return bytes
}

export function formatByteLimit(bytes: number): string {
  return bytes % 1_000_000 === 0 ? `${bytes / 1_000_000}MB` : `${bytes / 1000}KB`
}

export function formatResultBytes(bytes: number, limit: number): string {
  const inMB = bytes >= 1_000_000 || limit >= 1_000_000
  const unit = inMB ? 1_000_000 : 1000
  const rounded = Number((bytes / unit).toFixed(2))
  const displayedBytes = Math.round(rounded * unit)
  if ((displayedBytes === 0 && bytes > 0) || (bytes <= limit) !== (displayedBytes <= limit)) {
    return `${bytes.toLocaleString('ko-KR')}바이트`
  }
  return `${rounded}${inMB ? 'MB' : 'KB'}`
}
