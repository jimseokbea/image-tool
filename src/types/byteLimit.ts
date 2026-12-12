// Presets are bytes. Keep custom input as text until it is valid.
export type ByteLimitSelection = 'none' | number | { customKB: string }

export interface ByteDisplayOptions {
  exact?: boolean
  limit?: number
}
