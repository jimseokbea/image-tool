import { ArrowRight, SlidersHorizontal } from 'lucide-react'
import type { CSSProperties } from 'react'
import type { ExportFormat, ImageOptions } from '../types/image'
import './panels.css'

const formats: Array<{ value: ExportFormat; label: string; recommended?: boolean }> = [
  { value: 'webp', label: 'WebP', recommended: true },
  { value: 'jpeg', label: 'JPEG' },
  { value: 'png', label: 'PNG' },
]

export interface SettingsPanelProps {
  options: ImageOptions
  onChange: (options: ImageOptions) => void
  onConvert: () => void
  busy: boolean
  converting: boolean
  count: number
  progress: number
  canConvert: boolean
}

export function SettingsPanel({ options, onChange, onConvert, busy, converting, count, progress, canConvert }: SettingsPanelProps) {
  const update = <K extends keyof ImageOptions>(key: K, value: ImageOptions[K]) => onChange({ ...options, [key]: value })
  const qualityDisabled = options.format === 'png'
  const buttonText = converting ? `변환 중 ${Math.round(progress)}%` : '변환 시작'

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
          <output htmlFor="image-quality">{qualityDisabled ? '무손실' : `${options.quality}%`}</output>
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
          disabled={qualityDisabled || busy}
          onChange={(event) => update('quality', Number(event.target.value))}
        />
        {!qualityDisabled && <div className="range-endpoints" aria-hidden="true"><span>10%</span><span>100%</span></div>}
        {qualityDisabled && <p className="setting-help">PNG는 무손실 형식이라 품질을 조절하지 않습니다.</p>}
      </div>

      <div className="setting-group">
        <label className="setting-label" htmlFor="max-width"><span>최대 가로폭</span></label>
        <select id="max-width" value={options.maxWidth} disabled={busy} onChange={(event) => update('maxWidth', Number(event.target.value) as ImageOptions['maxWidth'])}>
          <option value={0}>원본 크기 유지</option>
          <option value={1920}>1920px</option>
          <option value={1200}>1200px</option>
          <option value={800}>800px</option>
        </select>
      </div>

      <button type="button" className="convert-button" onClick={onConvert} disabled={!canConvert || busy}>
        <ArrowRight />{buttonText}{count > 0 && !converting && <span className="convert-count">{count}</span>}
      </button>
      {converting && (
        <div className="conversion-progress" role="progressbar" aria-label="변환 진행률"
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
          <span style={{ width: `${progress}%` }} />
        </div>
      )}
    </aside>
  )
}
