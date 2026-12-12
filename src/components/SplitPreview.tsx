import { ScanLine } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { SplitRow } from '../types/image'

interface Props {
  name?: string
  src: string
  size: { width: number; height: number } | null
  rows: readonly SplitRow[]
  findWhitespace: boolean
  status: string
  searchControls?: ReactNode
  onLoad: (image: HTMLImageElement) => void
  onError: () => void
}

function cutLabel(cut: SplitRow['cut'], findWhitespace: boolean) {
  if (cut === 'start') return '이미지 시작'
  if (cut === 'moved') return '여백으로 이동'
  if (cut === 'expanded') return '넓혀서 이동'
  if (cut === 'whitespace') return '원래 위치에 여백'
  return findWhitespace ? '여백 못 찾음 · 원래 위치' : '고정 간격'
}

export function SplitPreview({ name, src, size, rows, findWhitespace, status, searchControls, onLoad, onError }: Props) {
  const [selectedTop, setSelectedTop] = useState<number | null>(null)
  const detail = useRef<HTMLElement>(null)
  const selected = rows.find(row => row.top === selectedTop)
  const selectedIndex = selected ? rows.indexOf(selected) : -1
  useEffect(() => {
    if (selectedTop !== null) detail.current?.scrollIntoView({ block: 'nearest' })
  }, [selectedTop])

  const cropHeight = size && Math.min(size.height, Math.max(160, Math.round(size.width * .7)))
  const cropTop = size && cropHeight && selected
    ? Math.max(0, Math.min(size.height - cropHeight, selected.top - Math.floor(cropHeight / 2)))
    : 0
  const canScrollOverview = size && size.height * Math.min(size.width, 96) / size.width > 480

  return <section className="panel split-preview" aria-labelledby="split-preview-heading">
    <div className="panel-heading">
      <span className="heading-icon"><ScanLine aria-hidden="true" /></span><h2 id="split-preview-heading">절단 위치 미리보기</h2>
    </div>
    <div className="panel-divider" />
    {name && <p className="setting-help"><span className="file-name">{name}</span>{size && ` · 세로 ${size.height.toLocaleString()}px`}</p>}
    {canScrollOverview && <p className="setting-help">미리보기 안을 위아래로 스크롤해 절단선을 확인하세요.</p>}
    <p className="split-preview-status" role="status">{status || (rows.length > 0 ? `총 ${rows.length.toLocaleString()}조각` : '')}</p>
    {searchControls}
    {src && <div className="split-overview-grid">
      <div className="split-overview-stage" tabIndex={canScrollOverview ? 0 : undefined}
        role={canScrollOverview ? 'region' : undefined} aria-label={canScrollOverview ? '스크롤할 수 있는 전체 미리보기' : undefined}>
        <div className="split-overview-image" style={size ? { width: `min(100%, ${size.width}px, ${Math.max(96, 480 * size.width / size.height)}px)` } : undefined}>
          <img src={src} alt="자르기 전 원본" onLoad={event => onLoad(event.currentTarget)} onError={onError} />
          {size && rows.slice(1).map((row, index) =>
            <button key={row.top} className={`split-marker split-marker-${row.cut}`} type="button" tabIndex={-1}
              style={{ top: `${row.top / size.height * 100}%` }} onClick={() => setSelectedTop(row.top)}
              aria-label={`${index + 2}번 조각 위 절단선 확대 · ${cutLabel(row.cut, findWhitespace)}`} />)}
        </div>
      </div>
      {rows.length > 0 && <ol className="split-piece-list" aria-label="조각 목록">
        {rows.map((row, index) => <li key={row.top}>
          <button type="button" className={`split-piece split-piece-${row.cut}`} aria-pressed={row.top === selectedTop}
            onClick={() => setSelectedTop(row.top)}>
            <strong>{index + 1}번 · 조각 높이 {row.height.toLocaleString()}px</strong>
            <span>{cutLabel(row.cut, findWhitespace)}</span>
          </button>
        </li>)}
      </ol>}
    </div>}
    {src && size && cropHeight && selected && <section className="split-detail" ref={detail} aria-label="절단 위치 확대">
      <div className="panel-heading panel-heading-actions">
        <h2>확대 보기 · {selectedIndex + 1}번 조각</h2>
        <button type="button" className="cancel-button" onClick={() => setSelectedTop(null)}>확대 닫기</button>
      </div>
      <p className="setting-help">절단 위치 {selected.top.toLocaleString()}px · {cutLabel(selected.cut, findWhitespace)}</p>
      <div className="split-detail-image" style={{ aspectRatio: `${size.width} / ${cropHeight}` }}>
        <img src={src} alt="" style={{ top: `${-cropTop / cropHeight * 100}%` }} />
        <span className={`split-marker split-marker-${selected.cut}`} aria-hidden="true"
          style={{ top: `${(selected.top - cropTop) / cropHeight * 100}%` }} />
      </div>
    </section>}
  </section>
}
