import { isValidResizeLength } from '../engines/resizeEngine'
import { marketPresetSummary, marketResizePresets, otherResizePresets, resizePresets } from '../engines/resizePresets'
import { MAX_IMAGE_DIMENSION, type ResizePreset, type ResizeSelection } from '../types/image'

interface Props {
  preset: ResizePreset
  value: ResizeSelection
  disabled: boolean
  onPresetChange: (preset: ResizePreset) => void
  onChange: (next: ResizeSelection) => void
}

export function ResizeSettings({ preset, value, disabled, onPresetChange, onChange }: Props) {
  return <fieldset className="setting-group tool-fields" disabled={disabled}>
    <label>리사이즈 규격
      <select value={preset.id} onChange={event => {
        const next = resizePresets.find(({ id }) => id === event.target.value)
        if (next) onPresetChange(next)
      }}>
        <optgroup label="마켓 대표이미지">
          {marketResizePresets.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </optgroup>
        <optgroup label="상세페이지·기타">
          {otherResizePresets.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </optgroup>
      </select>
    </label>
    {preset.mode === 'contain' && preset.market && <>
      <p className="setting-help">
        {marketPresetSummary(preset, preset.market)} · 기준: <a href={preset.market.source.url} target="_blank" rel="noreferrer">{preset.market.source.label}({preset.market.source.checkedAt})</a>
      </p>
      {preset.market.note && <p className="setting-help">{preset.market.note}</p>}
    </>}
    {preset.mode === 'width' && preset.source && <p className="setting-help">
      권장 가로폭 기준: <a href={preset.source.url} target="_blank" rel="noreferrer">{preset.source.label}({preset.source.checkedAt})</a>
    </p>}
    {preset.mode === 'contain' && <p className="setting-help">이미지를 가운데 배치하고 남는 공간은 흰색으로 채웁니다.</p>}
    {preset.mode === 'custom' && <>
      <label>기준 방향<select value={value.axis} onChange={e => onChange({ ...value, axis: e.target.value === 'height' ? 'height' : 'width' })}>
        <option value="width">가로</option><option value="height">세로</option></select></label>
      <label>길이 (px)<input type="number" min="1" max={MAX_IMAGE_DIMENSION} value={value.pixels || ''} onChange={e => onChange({ ...value, pixels: Number(e.target.value) })} /></label>
      {!isValidResizeLength(value.pixels) && <p role="alert">1~32,767px 사이의 정수를 입력해 주세요.</p>}
    </>}
    {value.axis === 'width' && preset.mode !== 'contain' &&
      <label><input type="checkbox" checked={value.upscale} onChange={e => onChange({ ...value, upscale: e.target.checked })} /> 작은 이미지도 확대</label>}
  </fieldset>
}
