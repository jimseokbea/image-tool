import { ArrowRight, SlidersHorizontal } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import type { ExportFormat, ImageOptions } from '../types/image'
import { FormatOptions } from './FormatOptions'
import { ByteLimitSettings } from './ByteLimitSettings'
import type { ByteLimitSelection } from '../types/byteLimit'
import type { WebpSupport } from '../types/webp'
import { MIN_TARGET_QUALITY } from '../engines/byteLimits'
import './panels.css'

export interface SettingsPanelProps {
  children?: ReactNode
  options: ImageOptions
  recommendedFormat?: ExportFormat
  allowedFormats?: readonly ExportFormat[]
  webpSupport: WebpSupport
  limit: ByteLimitSelection
  marketMax?: number
  multiMarket: boolean
  onLimitChange: (next: ByteLimitSelection) => void
  onChange: (options: ImageOptions) => void
  onConvert: () => void
  busy: boolean
  converting: boolean
  count: number
  actionLabel: string
  canConvert: boolean
}

export function SettingsPanel({ children, options, recommendedFormat = 'webp', allowedFormats, webpSupport, limit, marketMax, multiMarket,
  onLimitChange, onChange, onConvert, busy, converting, count, actionLabel, canConvert }: SettingsPanelProps) {
  const minQuality = (multiMarket || limit !== 'none') && options.format !== 'png' ? MIN_TARGET_QUALITY : 10
  const update = <K extends keyof ImageOptions>(key: K, value: ImageOptions[K]) => onChange({ ...options, [key]: value })

  return (
    <aside className="panel settings-panel" aria-label="변환 설정">
      <div className="panel-heading"><span className="heading-icon"><SlidersHorizontal /></span><h2>변환 설정</h2></div>
      <div className="panel-divider" />

      {children}
      <FormatOptions format={options.format} recommended={recommendedFormat} allowedFormats={allowedFormats}
        webpSupport={webpSupport} disabled={busy} onChange={value => update('format', value)} />
      {!multiMarket && <ByteLimitSettings selection={limit} marketMax={marketMax} disabled={busy} onChange={onLimitChange} />}

      <div className="setting-group quality-group">
        <div className="setting-label">
          <label htmlFor="image-quality">압축 품질</label>
          <output htmlFor="image-quality">{options.quality}%</output>
        </div>
        <input
          id="image-quality"
          className="quality-slider"
          type="range"
          min={minQuality}
          max="100"
          step="1"
          value={options.quality}
          aria-valuetext={`${options.quality}%`}
          style={{ '--range-progress': `${((options.quality - minQuality) / (100 - minQuality)) * 100}%` } as CSSProperties}
          disabled={busy}
          onChange={(event) => update('quality', Number(event.target.value))}
        />
        <div className="range-endpoints" aria-hidden="true"><span>{minQuality}%</span><span>100%</span></div>
        {options.format === 'png' && <p className="setting-help">100%는 무손실로 저장합니다. 품질을 낮추면 사용하는 색상 수가 줄어듭니다.</p>}
      </div>

      {!children && <div className="setting-group">
        <label className="setting-label" htmlFor="max-width"><span>최대 가로폭</span></label>
        <select id="max-width" value={options.maxWidth} disabled={busy} onChange={(event) => update('maxWidth', Number(event.target.value))}>
          <option value={0}>원본 크기 유지</option>
          <option value={1920}>1920px</option>
          <option value={1200}>1200px</option>
          <option value={800}>800px</option>
        </select>
      </div>}

      <div className="setting-group">
        {!multiMarket && <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={options.keepOriginal} disabled={busy} className="accent-brand"
            aria-describedby="metadata-note" onChange={(event) => update('keepOriginal', event.target.checked)} />
          원본보다 커지면 원본 유지
        </label>}
        <p id="metadata-note" className="setting-help">사진 속 위치정보(GPS)는 자동으로 지워져요.</p>
      </div>
      <button type="button" className={`convert-button${count > 0 || converting ? ' mobile-convert-action' : ''}`}
        onClick={onConvert} disabled={!canConvert || busy}>
        <ArrowRight aria-hidden="true" />{converting ? '변환 중…' : actionLabel}
        {count > 0 && !converting && <span className="convert-count">{count}</span>}
      </button>
    </aside>
  )
}
