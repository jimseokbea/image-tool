import { isValidResizeLength } from '../engines/resizeEngine'
import { formatBytes } from '../engines/byteLimits'
import { Folders } from 'lucide-react'
import { marketPresetSummary, marketResizePresets, otherResizePresets, resizePresets } from '../engines/resizePresets'
import { MAX_IMAGE_DIMENSION, type ResizePreset, type ResizeSelection } from '../types/image'

interface Props {
  preset: ResizePreset
  value: ResizeSelection
  disabled: boolean
  marketIds: string[] | null
  sourceCount: number
  onMarketsChange: (ids: string[] | null) => void
  onPresetChange: (preset: ResizePreset) => void
  onChange: (next: ResizeSelection) => void
}

export function ResizeSettings({ preset, value, disabled, onPresetChange, onChange, marketIds, onMarketsChange, sourceCount }: Props) {
  const allIds = marketResizePresets.map(({ id }) => id)
  const firstMarket = preset.market ? preset.id : 'market-coupang'
  const defaults = [firstMarket, firstMarket === 'market-smartstore' ? 'market-coupang' : 'market-smartstore']
  const allSelected = marketIds?.length === allIds.length
  return <>
    <fieldset className="resize-modes" disabled={disabled} aria-label="리사이즈 방식">
      <button type="button" aria-pressed={!marketIds} onClick={() => marketIds && onMarketsChange(null)}>단일 규격</button>
      <button type="button" aria-pressed={!!marketIds} onClick={() => !marketIds && onMarketsChange(defaults)}>
        <Folders size={15} aria-hidden="true" />여러 마켓
      </button>
    </fieldset>
    {marketIds ? <fieldset className="setting-group market-picker" disabled={disabled}>
      <legend>대표이미지 마켓 선택 <span>{marketIds.length} / {allIds.length}</span></legend>
      <button className="text-button" type="button" onClick={() => onMarketsChange(allSelected ? [] : allIds)}>
        {allSelected ? '전체 해제' : '전체 선택'}
      </button>
      <div className="market-choices">
        {marketResizePresets.map(({ id, width, height, market }) => <label key={id}>
          <input type="checkbox" checked={marketIds.includes(id)}
            onChange={event => onMarketsChange(event.target.checked ? [...marketIds, id] : marketIds.filter(key => key !== id))} />
          <span>{market.name}</span>
          <small>{width}×{height} · {formatBytes(market.maxBytes, { exact: true })}</small>
        </label>)}
      </div>
      {marketIds.length ? <>
        <p className="market-summary" aria-live="polite">{sourceCount > 0
          ? `원본 ${sourceCount}장 × 마켓 ${marketIds.length}개 → 총 ${sourceCount * marketIds.length}장`
          : `사진 한 장당 대표이미지 ${marketIds.length}장을 만듭니다.`}</p>
        <p className="setting-help">마켓별 크기와 용량 한도를 적용하고 남는 공간은 흰색으로 채웁니다. 변환 후 마켓별 폴더로 묶어 ZIP으로 받으세요.</p>
      </> : <p className="setting-help" role="alert">마켓을 하나 이상 선택해 주세요.</p>}
    </fieldset> : <SingleResizeFields preset={preset} value={value} disabled={disabled} onPresetChange={onPresetChange} onChange={onChange} />}
  </>
}

function SingleResizeFields({ preset, value, disabled, onPresetChange, onChange }: Pick<Props, 'preset' | 'value' | 'disabled' | 'onPresetChange' | 'onChange'>) {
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
