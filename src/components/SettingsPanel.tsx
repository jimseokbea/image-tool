import { ArrowRight, SlidersHorizontal } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import type { ExportFormat, ImageOptions } from '../types/image'
import './panels.css'

const formats: Array<{ value: ExportFormat; label: string; recommended?: boolean }> = [
  { value: 'webp', label: 'WebP', recommended: true },
  { value: 'jpeg', label: 'JPEG' },
  { value: 'png', label: 'PNG' },
]

export interface SettingsPanelProps {
  children?: ReactNode
  options: ImageOptions
  onChange: (options: ImageOptions) => void
  onConvert: () => void
  busy: boolean
  converting: boolean
  count: number
  actionLabel: string
  canConvert: boolean
}

export function SettingsPanel({ children, options, onChange, onConvert, busy, converting, count, actionLabel, canConvert }: SettingsPanelProps) {
  const update = <K extends keyof ImageOptions>(key: K, value: ImageOptions[K]) => onChange({ ...options, [key]: value })

  return (
    <aside className="panel settings-panel" aria-label="변환 설정">
      <div className="panel-heading"><span className="heading-icon"><SlidersHorizontal /></span><h2>변환 설정</h2></div>
      <div className="panel-divider" />

      <fieldset className="setting-group">
        <legend>출력 포맷</legend>
        <div className="format-pills">
          {formats.map(({ value, label, recommended }) => (
            <button key={value} type="button" className={`format-pill ${options.format === value ? 'is-selected' : ''}`} aria-pressed={options.format === value} onClick={() => update('format', value)} disabled={busy}>
              {label}{recommended && <span>추천</span>}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="setting-group quality-group">
        <div className="setting-label">
          <label htmlFor="image-quality">압축 품질</label>
          <output htmlFor="image-quality">{options.quality}%</output>
        </div>
        <input
          id="image-quality"
          className="quality-slider"
          type="range"
          min="10"
          max="100"
          step="1"
          value={options.quality}
          aria-valuetext={`${options.quality}%`}
          style={{ '--range-progress': `${((options.quality - 10) / 90) * 100}%` } as CSSProperties}
          disabled={busy}
          onChange={(event) => update('quality', Number(event.target.value))}
        />
        <div className="range-endpoints" aria-hidden="true"><span>10%</span><span>100%</span></div>
        {options.format === 'png' && <p className="setting-help">100%는 무손실로 저장합니다. 품질을 낮추면 사용하는 색상 수가 줄어듭니다.</p>}
      </div>

      {children ?? <div className="setting-group">
        <label className="setting-label" htmlFor="max-width"><span>최대 가로폭</span></label>
        <select id="max-width" value={options.maxWidth} disabled={busy} onChange={(event) => update('maxWidth', Number(event.target.value) as ImageOptions['maxWidth'])}>
          <option value={0}>원본 크기 유지</option>
          <option value={1920}>1920px</option>
          <option value={1200}>1200px</option>
          <option value={800}>800px</option>
        </select>
      </div>}

      <label className="setting-group flex items-center gap-2 text-sm">
        <input type="checkbox" checked={options.keepOriginal} disabled={busy} className="accent-brand"
          onChange={(event) => update('keepOriginal', event.target.checked)} />
        원본보다 커지면 원본 유지
      </label>
      <button type="button" className="convert-button" onClick={onConvert} disabled={!canConvert || busy}>
        <ArrowRight />{actionLabel}{count > 0 && !converting && <span className="convert-count">{count}</span>}
      </button>
    </aside>
  )
}
