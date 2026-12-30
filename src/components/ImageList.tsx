import { Archive, Check, Download, Image as ImageIcon, LoaderCircle, Trash2, X } from 'lucide-react'
import type { ImageGroup, ImageItem } from '../types/image'
import { formatBytes } from '../engines/byteLimits'
import './panels.css'

export interface ImageListProps {
  groups: ImageGroup[]
  multiMarket: boolean
  busy: boolean
  zipping: boolean
  onRemove: (id: string) => void
  onReset: () => void
  onDownload: (id: string) => void
  onZip: () => void
}

const upscaleNumber = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 })
const statusText: Record<ImageItem['status'], string> = { ready: '대기', processing: '변환 중', done: '완료', error: '변환 실패' }

function savedSize(item: ImageItem) {
  if (!item.result || item.result.keptOriginal) return null
  const delta = item.result.blob.size - item.file.size
  const percentage = item.file.size ? (Math.abs(delta) / item.file.size) * 100 : 0
  const formattedPercentage = percentage < 1 && percentage > 0 ? percentage.toFixed(1) : Math.round(percentage).toString()
  return <span className={delta > 0 ? 'size-delta is-larger' : 'size-delta'}>{delta > 0 ? `+${formattedPercentage}% 증가` : `${formattedPercentage}% 절약`}</span>
}

export function ImageList({ groups, multiMarket, busy, zipping, onRemove, onReset, onDownload, onZip }: ImageListProps) {
  const completed = groups.flatMap(group => group.jobs).filter((item) => item.status === 'done')
  return (
    <section className="panel image-list" aria-label="파일 목록">
      <div className="panel-heading panel-heading-actions"><div><span className="heading-icon"><ImageIcon /></span><h2>파일 목록</h2><span className="item-count">{groups.length}</span></div>{groups.length > 0 && <button className="text-button" type="button" onClick={onReset} disabled={busy}>전체 삭제</button>}</div>
      <div className="panel-divider" />
      {groups.length === 0 ? <div className="empty-list"><ImageIcon /><strong>아직 추가된 이미지가 없습니다</strong><span>이미지를 끌어다 놓거나 파일을 선택해 주세요.</span></div> : <>
        <ul className="image-items">
          {multiMarket ? groups.map(({ source, jobs }) => <li className="image-item market-item" key={source.id}>
            {source.previewUrl ? <img className="file-thumbnail" src={source.previewUrl} alt="" loading="lazy" />
              : <span className="file-thumbnail file-thumbnail-placeholder"><ImageIcon /></span>}
            <div className="file-detail">
              <strong className="file-name">{source.file.name}</strong>
              <span className="file-meta">원본 {formatBytes(source.file.size)}</span>
              <ul className="market-results">
                {jobs.map(job => <li key={job.id}>
                  <span>{job.target?.name}</span>
                  {job.result ? <button type="button" onClick={() => onDownload(job.id)}
                    aria-label={`${source.file.name} ${job.target?.name} 다운로드`}>
                    {job.result.width}×{job.result.height} · {formatBytes(job.result.blob.size)} <Download size={13} />
                  </button> : <span className={job.error ? 'file-error' : 'file-meta'}>{job.error?.message ?? statusText[job.status]}</span>}
                </li>)}
              </ul>
            </div>
            <div className="item-actions"><button type="button" className="icon-button" aria-label={`${source.file.name} 삭제`}
              onClick={() => onRemove(source.id)} disabled={busy}><Trash2 /></button></div>
          </li>) : groups.map(({ jobs: [item] }) => <li className="image-item" key={item.id}>
            {item.previewUrl ? <img className="file-thumbnail" src={item.previewUrl} alt="" loading="lazy" decoding="async" /> : <span className="file-thumbnail file-thumbnail-placeholder" role="img" aria-label={`${item.file.name} 미리보기 없음`}><ImageIcon /></span>}
            <div className="file-detail">
              <strong className="file-name" title={item.file.name}>{item.file.name}</strong>
              <span className="file-meta tabular-nums">
                원본 {formatBytes(item.file.size)}
                {item.result && !item.result.maxBytes && <> <i>→</i> 결과 {formatBytes(item.result.blob.size)} {savedSize(item)}</>}
              </span>
              {item.result?.maxBytes !== undefined && <span className="file-meta tabular-nums">
                {item.result.qualityUsed !== undefined
                  ? `품질 ${item.result.qualityUsed}%${item.result.qualityReduced ? '로 맞춤' : ''}`
                  : '최종 용량'}
                {' · '}{formatBytes(item.result.blob.size, { limit: item.result.maxBytes })} / 한도 {formatBytes(item.result.maxBytes, { exact: true })}
              </span>}
              {item.result && <span className="file-dimensions tabular-nums">{item.result.width} × {item.result.height}px</span>}
              {item.result?.upscaleFactor !== undefined && item.result.upscaleFactor > 1 && <span className="file-meta tabular-nums">
                원본보다 {upscaleNumber.format(item.result.upscaleFactor)}배 확대 · 흐릿할 수 있어요
              </span>}
              {item.error && <span className="file-error">{item.error.message}</span>}
            </div>
            <span className={`status-chip status-${item.status}`}>
              {item.status === 'done' && <Check />}{item.status === 'processing' && <LoaderCircle />}{item.result?.keptOriginal ? '원본 유지 (이미 최적화됨)' : statusText[item.status]}
            </span>
            <div className="item-actions">
              {item.status === 'done' && <button type="button" className="icon-button" aria-label={`${item.file.name} 다운로드`} onClick={() => onDownload(item.id)}><Download /></button>}
              <button type="button" className="icon-button" aria-label={`${item.file.name} 삭제`} onClick={() => onRemove(item.id)} disabled={busy}>{item.status === 'error' ? <X /> : <Trash2 />}</button>
            </div>
          </li>)}
        </ul>
        {completed.length >= (multiMarket ? 1 : 2) && <button type="button" className="zip-button" onClick={onZip} disabled={zipping || busy}><Archive />{zipping ? 'ZIP 파일 생성 중…' : multiMarket ? '마켓별 ZIP 다운로드' : '전체 ZIP 다운로드'}<span>{completed.length}</span></button>}
      </>}
    </section>
  )
}
