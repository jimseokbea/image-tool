import type { ExportFormat } from '../types/image'
import type { WebpSupport } from '../types/webp'

const formats: ReadonlyArray<{ value: ExportFormat; label: string }> = [
  { value: 'webp', label: 'WebP' },
  { value: 'jpeg', label: 'JPEG' },
  { value: 'png', label: 'PNG' },
]

interface Props {
  format: ExportFormat
  recommended?: ExportFormat
  allowedFormats?: readonly ExportFormat[]
  webpSupport: WebpSupport
  disabled: boolean
  onChange: (format: ExportFormat) => void
}

export function FormatOptions({ format, recommended, allowedFormats, webpSupport, disabled, onChange }: Props) {
  const marketBlocksWebp = allowedFormats !== undefined && !allowedFormats.includes('webp')
  const help = webpSupport === false ? '이 브라우저는 WebP로 저장할 수 없어요(아이폰·Safari 등). JPEG로 저장해 주세요.'
    : marketBlocksWebp ? '이 마켓은 WebP를 받지 않아요.'
    : webpSupport === null ? 'WebP 저장 지원을 확인하는 중이에요.' : ''
  return <fieldset className="setting-group" disabled={disabled}>
    <legend>출력 포맷</legend>
    <div className="format-pills">
      {formats.map(({ value, label }) => (
        <button key={value} type="button" className={`format-pill ${format === value ? 'is-selected' : ''}`}
          aria-pressed={format === value} onClick={() => onChange(value)}
          disabled={disabled || (value === 'webp' && webpSupport !== true) ||
            (allowedFormats !== undefined && !allowedFormats.includes(value))}>
          {label}{value === recommended && (value !== 'webp' || webpSupport === true) && <span>추천</span>}
        </button>
      ))}
    </div>
    {help && <p className="setting-help" role="status">{help}</p>}
  </fieldset>
}
