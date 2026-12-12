import type { ExportFormat } from '../types/image'

const formats: ReadonlyArray<{ value: ExportFormat; label: string }> = [
  { value: 'webp', label: 'WebP' },
  { value: 'jpeg', label: 'JPEG' },
  { value: 'png', label: 'PNG' },
]

interface Props {
  format: ExportFormat
  recommended?: ExportFormat
  allowedFormats?: readonly ExportFormat[]
  disabled: boolean
  onChange: (format: ExportFormat) => void
}

export function FormatOptions({ format, recommended, allowedFormats, disabled, onChange }: Props) {
  const webpUnavailable = allowedFormats !== undefined && !allowedFormats.includes('webp')
  return <fieldset className="setting-group" disabled={disabled}>
    <legend>출력 포맷</legend>
    <div className="format-pills">
      {formats.map(({ value, label }) => (
        <button key={value} type="button" className={`format-pill ${format === value ? 'is-selected' : ''}`}
          aria-pressed={format === value} onClick={() => onChange(value)}
          disabled={disabled || (allowedFormats !== undefined && !allowedFormats.includes(value))}>
          {label}{value === recommended && <span>추천</span>}
        </button>
      ))}
    </div>
    {webpUnavailable && <p className="setting-help">이 마켓은 WebP를 받지 않아요.</p>}
  </fieldset>
}
