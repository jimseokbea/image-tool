import type { ExportFormat } from '../types/image'

const formats: ReadonlyArray<{ value: ExportFormat; label: string }> = [
  { value: 'webp', label: 'WebP' },
  { value: 'jpeg', label: 'JPEG' },
  { value: 'png', label: 'PNG' },
]

interface Props {
  format: ExportFormat
  recommended?: ExportFormat
  disabled: boolean
  onChange: (format: ExportFormat) => void
}

export function FormatOptions({ format, recommended, disabled, onChange }: Props) {
  return <fieldset className="setting-group" disabled={disabled}>
    <legend>출력 포맷</legend>
    <div className="format-pills">
      {formats.map(({ value, label }) => (
        <button key={value} type="button" className={`format-pill ${format === value ? 'is-selected' : ''}`}
          aria-pressed={format === value} onClick={() => onChange(value)} disabled={disabled}>
          {label}{value === recommended && <span>추천</span>}
        </button>
      ))}
    </div>
  </fieldset>
}
