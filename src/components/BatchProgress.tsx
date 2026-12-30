import type { BatchProgressState } from '../types/image'
import './panels.css'

export interface BatchProgressProps {
  progress: BatchProgressState
  onCancel: () => void
  resultCount: number
  multiMarket: boolean
  busy: boolean
  zipping: boolean
  onDownload: () => void
  onNext: () => void
}

export function BatchProgress({ progress, onCancel, resultCount, multiMarket, busy, zipping, onDownload, onNext }: BatchProgressProps) {
  const settled = progress.succeeded + progress.failed
  const remaining = Math.max(progress.total - settled, 0)
  const percentage = progress.total ? Math.round((settled / progress.total) * 100) : 0
  const isCancelling = progress.phase === 'cancelling'
  const isRunning = progress.phase === 'running'
  const summary = progress.phase === 'finished'
    ? `변환 완료: 성공 ${progress.succeeded}건${progress.failed ? ` · 실패 ${progress.failed}건` : ''}`
    : `변환 취소됨: 성공 ${progress.succeeded}건${progress.failed ? ` · 실패 ${progress.failed}건` : ''}${remaining ? ` · 남은 ${remaining}건은 다시 변환할 수 있습니다.` : ''}`

  return (
    <section className="batch-progress" aria-label="일괄 변환 진행 상황">
      <div className="batch-progress-header">
        <div>
          <strong className="tabular-nums">{settled} / {progress.total}장 완료 ({percentage}%)</strong>
          {isCancelling && <p>변환을 멈추는 중입니다. 대기 중인 파일은 중단하고, 진행 중인 파일은 마무리합니다.</p>}
          {!isRunning && !isCancelling && <p>{summary}</p>}
        </div>
        {isRunning && <button type="button" className="cancel-button" onClick={onCancel}>변환 취소</button>}
        {!isRunning && !isCancelling && resultCount > 0 && (
          <div className="batch-actions">
            <button type="button" className="save-batch" disabled={busy} onClick={onDownload}>
              {zipping ? 'ZIP 만드는 중…' : multiMarket ? '마켓별 ZIP 다운로드' : resultCount > 1 ? '전체 ZIP 다운로드' : '파일 다운로드'}
            </button>
            {progress.phase === 'finished' && <button type="button" className="cancel-button" disabled={busy} onClick={onNext}>다음 이미지 변환</button>}
          </div>
        )}
        {isCancelling && <button type="button" className="cancel-button" disabled>취소 중…</button>}
      </div>
      {progress.phase === 'finished' && resultCount > 0 && <p>결과를 저장한 후 다음 이미지를 선택하세요. 같은 설정으로 새 작업을 시작합니다.</p>}
      <div className="batch-progress-meter" role="progressbar" aria-label="변환 진행률" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={settled} aria-valuetext={`${settled} / ${progress.total}장 완료 (${percentage}%)`}>
        <span style={{ width: `${percentage}%` }} />
      </div>
    </section>
  )
}
