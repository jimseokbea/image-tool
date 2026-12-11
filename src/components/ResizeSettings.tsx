import { isValidResizeLength } from '../engines/resizeEngine'
import { resizePresets } from '../engines/resizePresets'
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
        {resizePresets.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
      </select>
    </label>
    {preset.shopping && <p className="setting-help">쇼핑몰 대표이미지는 WebP를 받지 않는 곳이 많아 JPEG로 맞췄어요</p>}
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
