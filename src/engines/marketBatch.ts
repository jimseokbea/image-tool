import type { ImageGroup, ImageItem, ImageOptions, ImageSource, JobState } from '../types/image.ts'
import { marketResizePresets } from './resizePresets.ts'

export function initialMarketIds(first = 'market-coupang') {
  return [first, first === 'market-smartstore' ? 'market-coupang' : 'market-smartstore']
}

// A null selection means the ordinary, single-output workflow. An empty selection
// keeps the originals visible while the user chooses new markets.
export function groupImages(sources: ImageSource[], marketIds: string[] | null,
  states: Record<string, JobState> = {}): ImageGroup[] {
  const presets = marketIds && marketResizePresets.filter(preset => marketIds.includes(preset.id))
  return sources.map(source => ({
    source,
    jobs: presets ? presets.map(({ id, width, height, market }) => {
      const jobId = `${source.id}:${id}`
      return {
        ...source, id: jobId, ...(states[jobId] ?? { status: 'ready' }),
        target: { name: market.name, width, height, maxBytes: market.maxBytes },
      }
    }) : [{ ...source, ...(states[source.id] ?? { status: 'ready' }) }],
  }))
}

export function jobOptions({ target }: ImageItem, options: ImageOptions): ImageOptions {
  if (!target) return options
  return {
    ...options, maxBytes: target.maxBytes, keepOriginal: false,
    resize: { mode: 'contain', width: target.width, height: target.height },
  }
}
