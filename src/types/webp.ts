export type WebpSupport = boolean | null

export interface WebpProbes {
  batch: Promise<boolean>
  split: Promise<boolean>
}
