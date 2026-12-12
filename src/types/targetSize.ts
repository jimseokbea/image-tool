export type TargetResult<Encoded> =
  | { blob: Encoded; qualityUsed: number; keptOriginal?: never }
  | { blob: Encoded; keptOriginal: true; qualityUsed?: never }
  | { measuredBytes: number }
