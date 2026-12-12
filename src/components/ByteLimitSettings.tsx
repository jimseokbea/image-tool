import { formatByteLimit, MIN_LIMIT_BYTES, resolveByteLimit, standardByteLimits } from '../engines/byteLimits'
import type { ByteLimitSelection } from '../types/byteLimit'

interface Props {
  selection: ByteLimitSelection
  marketMax?: number
  disabled: boolean
  onChange: (next: ByteLimitSelection) => void
}

export function ByteLimitSettings({ selection, marketMax, disabled, onChange }: Props) {
  const presets = marketMax === undefined ? standardByteLimits
    : [...new Set([...standardByteLimits.filter(bytes => bytes <= marketMax), marketMax])]
  const custom = typeof selection === 'object'
  const invalid = resolveByteLimit(selection, marketMax) === null
  return <fieldset className="setting-group" disabled={disabled}>
    <label className="setting-label" htmlFor="max-bytes">최대 용량</label>
    <select id="max-bytes" value={custom ? 'custom' : selection} onChange={event => {
      const value = event.target.value
      if (value === 'custom') onChange({ customKB: typeof selection === 'number' ? String(selection / 1000) : '' })
      else onChange(value === 'none' ? 'none' : Number(value))
    }}>
      {marketMax === undefined && <option value="none">없음</option>}
      {presets.map(bytes => <option key={bytes} value={bytes}>{formatByteLimit(bytes)}</option>)}
      <option value="custom">직접 입력</option>
    </select>
    {custom && <div className="custom-byte-limit tool-fields">
      <label>최대 용량 직접 입력 (KB)
        <input type="number" min={MIN_LIMIT_BYTES / 1000} max={marketMax === undefined ? undefined : marketMax / 1000}
          step="0.001" value={selection.customKB} aria-invalid={invalid} aria-describedby="byte-limit-range"
          onChange={event => onChange({ customKB: event.target.value })} />
      </label>
      <p id="byte-limit-range" className="setting-help">
        {marketMax === undefined ? '50KB 이상 입력해 주세요.' : `50KB 이상, 마켓 한도 ${formatByteLimit(marketMax)} 이하로 입력해 주세요.`}
        {invalid && selection.customKB.includes('.') && selection.customKB.split('.')[1].length > 3 && ' 소수점 아래 세 자리까지 입력할 수 있어요.'}
      </p>
    </div>}
  </fieldset>
}
