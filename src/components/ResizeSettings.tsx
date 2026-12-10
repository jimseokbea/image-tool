import type { ResizeSpec } from '../types/image'

interface Props { value: ResizeSpec; disabled: boolean; onChange: (next: ResizeSpec) => void }

export function ResizeSettings({ value, disabled, onChange }: Props) {
  return <fieldset className="setting-group tool-fields" disabled={disabled}>
    <label>리사이즈 규격
      <select value={value.preset} onChange={event => {
        switch (event.target.value) {
          case 'store': onChange({ preset: 'store', upscale: false }); break
          case 'square': onChange({ preset: 'square' }); break
          case 'blog': onChange({ preset: 'blog' }); break
          case 'custom': onChange({ preset: 'custom', axis: 'width', pixels: 860 }); break
        }
      }}>
        <option value="store">스마트스토어 상세 · 가로 860px</option>
        <option value="square">쇼핑몰 썸네일 · 1000 × 1000px</option>
        <option value="blog">블로그 본문 · 가로 1200px</option>
        <option value="custom">직접 입력</option>
      </select>
    </label>
    {value.preset === 'store' && <label><input type="checkbox" checked={value.upscale} onChange={e => onChange({ ...value, upscale: e.target.checked })} /> 작은 이미지도 860px로 확대</label>}
    {value.preset === 'square' && <p className="setting-help">이미지를 가운데 배치하고 남는 공간은 흰색으로 채웁니다.</p>}
    {value.preset === 'custom' && <>
      <label>기준 방향<select value={value.axis} onChange={e => onChange({ ...value, axis: e.target.value === 'height' ? 'height' : 'width' })}>
        <option value="width">가로</option><option value="height">세로</option></select></label>
      <label>길이 (px)<input type="number" min="1" max="32767" value={value.pixels || ''} onChange={e => onChange({ ...value, pixels: Number(e.target.value) })} /></label>
      {(!Number.isInteger(value.pixels) || value.pixels < 1 || value.pixels > 32767) && <p role="alert">1~32,767px 사이의 정수를 입력해 주세요.</p>}
    </>}
  </fieldset>
}
