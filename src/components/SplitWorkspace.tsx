import { Archive, LoaderCircle, Scissors, SlidersHorizontal } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Dropzone } from './Dropzone'
import { FormatOptions } from './FormatOptions'
import { SplitPreview } from './SplitPreview'
import { analyzeSplit } from '../engines/splitAnalysis'
import { splitImage } from '../engines/splitEngine'
import { splitRows } from '../engines/splitLayout'
import { createImageArchive } from '../engines/imageArchive'
import { downloadUrl } from '../engines/download'
import { inputFormat } from '../engines/imageCompressor'
import type { ExportFormat, ImageResult, SplitAnalysis, SplitRow, SplitSpec } from '../types/image'
import type { WebpSupport } from '../types/webp'

type AnalysisState = { result: SplitAnalysis } | { error: string }

function useBlobUrl() {
  const current = useRef('')
  const [url, setUrl] = useState('')
  useEffect(() => () => { if (current.current) URL.revokeObjectURL(current.current) }, [])
  function replace(blob: Blob | null) {
    if (current.current) URL.revokeObjectURL(current.current)
    current.current = blob ? URL.createObjectURL(blob) : ''
    setUrl(current.current)
    return current.current
  }
  return [url, replace] as const
}

export function SplitWorkspace({ webpSupport }: { webpSupport: WebpSupport }) {
  const [file, setFile] = useState<File | null>(null)
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  const [spec, setSpec] = useState<SplitSpec>({ by: 'count', value: 3 })
  const [findWhitespace, setFindWhitespace] = useState(true)
  const [analysis, setAnalysis] = useState<AnalysisState | null>(null)
  const [expandedRows, setExpandedRows] = useState<SplitRow[] | null>(null)
  const [searchMisses, setSearchMisses] = useState<number | null>(null)
  const [searchError, setSearchError] = useState('')
  const [format, setFormat] = useState<ExportFormat>('jpeg')
  const [, setDownloadUrl] = useBlobUrl()
  const [parts, setParts] = useState<ImageResult[]>([])
  const [zipFailed, setZipFailed] = useState(false)
  const [zipping, setZipping] = useState(false)
  const [checking, setChecking] = useState(false)
  const [done, setDone] = useState<number | null>(null)
  const [notice, setNotice] = useState<ReactNode>('')
  const [readError, setReadError] = useState('')
  const [preview, setPreview] = useBlobUrl()
  const run = useRef<AbortController | null>(null)
  const selection = useRef(0)
  useEffect(() => () => { run.current?.abort(); selection.current++ }, [])
  const busy = done !== null || zipping || checking
  const analyzing = Boolean(file && size && findWhitespace && !analysis)

  useEffect(() => {
    if (!file || !analyzing) return
    const controller = new AbortController()
    void analyzeSplit(file, controller.signal).then(
      result => { if (!controller.signal.aborted) setAnalysis({ result }) },
      error => {
        if (!controller.signal.aborted) {
          const message = error instanceof Error ? error.message : '이미지의 여백을 분석할 수 없습니다.'
          setAnalysis({ error: `${message} 고정 간격으로 자르려면 ‘여백에서 자르기’를 꺼 주세요.` })
        }
      },
    )
    return () => controller.abort()
  }, [file, analyzing])

  const { rows: originalRows, invalid } = useMemo(() => {
    const noRows: SplitRow[] = []
    if (!size) return { rows: noRows, invalid: '' }
    if (findWhitespace && analysis && 'error' in analysis) return { rows: noRows, invalid: analysis.error }
    try {
      const analyzed = findWhitespace && analysis && 'result' in analysis ? analysis.result : undefined
      if (analyzed && (size.width !== analyzed.width || size.height !== analyzed.height)) {
        return { rows: noRows, invalid: '미리보기와 여백 분석의 크기가 다릅니다. 고정 간격으로 자르려면 ‘여백에서 자르기’를 꺼 주세요.' }
      }
      const planned = splitRows(size.height, spec, analyzed?.whitespaceRows)
      return { rows: analyzing ? noRows : planned, invalid: '' }
    } catch (error) {
      return { rows: noRows, invalid: error instanceof Error ? error.message : '분할 기준을 확인해 주세요.' }
    }
  }, [size, findWhitespace, analysis, spec, analyzing])
  const rows = expandedRows ?? originalRows
  const canExpand = spec.by === 'height' && findWhitespace && originalRows.some(row => row.cut === 'fixed')

  function clearParts() {
    setDownloadUrl(null)
    setParts([])
    setZipFailed(false)
    setNotice('')
  }

  function resetSearch() {
    setExpandedRows(null)
    setSearchMisses(null)
    setSearchError('')
  }

  function changeSearch() {
    if (busy || !canExpand || !size || !analysis || !('result' in analysis)) return
    setSearchError('')
    setSearchMisses(null)
    try {
      const next = expandedRows ? null : splitRows(size.height, spec, analysis.result.whitespaceRows, 'expanded')
      const nextRows = next ?? originalRows
      const geometryChanged = nextRows.length !== rows.length || nextRows.some((row, index) => row.top !== rows[index].top)
      if (next && !geometryChanged) {
        setSearchMisses(next.filter(row => row.cut === 'fixed').length)
        return
      }
      if (geometryChanged) clearParts()
      setExpandedRows(next)
    } catch (error) {
      const reason = error instanceof Error ? error.message : '여백을 다시 찾을 수 없습니다.'
      setSearchError(reason)
    }
  }

  async function choose(files: File[]) {
    if (busy) return
    if (files.length !== 1) {
      setNotice('JPG, PNG, WebP 이미지 한 장을 선택해 주세요.')
      return
    }
    const ticket = ++selection.current
    const next = files[0]
    setChecking(true)
    const format = await inputFormat(next)
    if (ticket !== selection.current) return
    setChecking(false)
    if (!format) {
      setNotice(<>‘<span className="file-name">{next.name}</span>’은 지원하지 않는 파일 형식입니다 (JPG, PNG, WebP만 가능).</>)
      return
    }
    clearParts()
    resetSearch()
    setReadError('')
    setSize(null)
    setAnalysis(null)
    setPreview(next)
    setFile(next)
  }

  async function cut() {
    if (!file || !rows.length || busy || run.current) return
    const controller = new AbortController()
    run.current = controller
    setDone(0)
    clearParts()
    try {
      const result = await splitImage(file, rows, format, controller.signal, count => {
        if (!controller.signal.aborted) setDone(count)
      })
      if (!controller.signal.aborted) setParts(result)
    } catch (error) {
      if (!controller.signal.aborted) setNotice(error instanceof Error ? error.message : '파일을 자를 수 없습니다.')
    } finally {
      run.current = null
      if (!controller.signal.aborted) setDone(null)
    }
  }

  async function saveZip() {
    if (!file || !parts.length || busy || run.current) return
    const controller = new AbortController()
    run.current = controller
    setZipping(true)
    setNotice('')
    setZipFailed(false)
    const name = (file.name.replace(/\.[^.]+$/, '') || '상세페이지') + '.zip'
    try {
      const zip = await createImageArchive(parts)
      if (!controller.signal.aborted) downloadUrl(setDownloadUrl(zip), name)
    } catch {
      if (!controller.signal.aborted) {
        setZipFailed(true)
        setNotice('ZIP 파일을 만들 수 없습니다. 개별 다운로드를 이용해 주세요.')
      }
    } finally {
      run.current = null
      if (!controller.signal.aborted) setZipping(false)
    }
  }

  let previewStatus = ''
  if (!file) previewStatus = '이미지를 한 장 선택하면 절단 위치가 표시됩니다.'
  else if (!size && !readError) previewStatus = '이미지를 읽는 중…'
  else if (analyzing) previewStatus = '여백을 찾는 중…'
  else if (expandedRows) previewStatus = `${originalRows.length.toLocaleString()}조각 → ${rows.length.toLocaleString()}조각`

  return <div className="workbench-grid">
    <div className="upload-area">
      <Dropzone single busy={busy} adding={checking} onFiles={choose} />
      {(notice || readError) && <p className="notice" role="alert"><span className="notice-details">
        {notice || <>‘<span className="file-name">{file?.name}</span>’ {readError}</>}
      </span></p>}
      <SplitPreview key={preview} name={file?.name} src={readError ? '' : preview} size={size} rows={rows}
        findWhitespace={findWhitespace} status={previewStatus}
        searchControls={canExpand && <div className="split-search-controls">
          <button type="button" className="cancel-button" disabled={busy} onClick={changeSearch}>
            {expandedRows ? '원래대로' : '탐색 범위를 넓혀 다시 찾기'}
          </button>
          {expandedRows && <p className="setting-help">{expandedRows.some(row => row.cut === 'expanded')
            ? '‘넓혀서 이동’한 조각을 누르면 해당 절단 위치가 확대됩니다.'
            : '넓힌 범위에서도 추가 여백을 찾지 못했습니다.'}</p>}
          {searchMisses !== null && <p className="setting-help" role="status">
            범위를 넓혀도 여백을 찾지 못했어요({searchMisses.toLocaleString()}곳)
          </p>}
          {searchError && <p className="notice" role="alert">{searchError}</p>}
        </div>}
        onLoad={image => setSize({ width: image.naturalWidth, height: image.naturalHeight })}
        onError={() => { setSize(null); setReadError('이미지가 손상됐거나 읽을 수 없습니다. 다른 파일을 선택해 주세요.') }} />
    </div>
    <aside className="panel settings-panel split-settings" aria-label="자르기 설정">
      <div className="panel-heading"><span className="heading-icon"><SlidersHorizontal aria-hidden="true" /></span><h2>자르기 설정</h2></div>
      <div className="panel-divider" />
      <fieldset className="tool-fields" disabled={busy}>
        <label>분할 방식<select value={spec.by} onChange={e => {
          clearParts()
          resetSearch()
          setSpec(e.target.value === 'count' ? { by: 'count', value: 3 } : { by: 'height', value: 1000 })
        }}><option value="count">분할 개수 지정</option><option value="height">세로 높이 기준</option></select></label>
        <label>{spec.by === 'count' ? '분할 개수' : '조각 높이 (px)'}<input type="number" min="1" value={spec.value || ''}
          onChange={e => { clearParts(); resetSearch(); setSpec({ ...spec, value: Number(e.target.value) }) }} /></label>
        <label className="split-toggle"><input type="checkbox" className="accent-brand" checked={findWhitespace} onChange={e => {
          clearParts()
          resetSearch()
          setFindWhitespace(e.target.checked)
        }} /> 여백에서 자르기 (권장)</label>
      </fieldset>
      <FormatOptions format={format} disabled={busy} recommended={webpSupport === false ? 'jpeg' : undefined}
        webpSupport={webpSupport} onChange={next => { if (next !== format) { clearParts(); setFormat(next) } }} />
      {invalid && <p className="notice" role="alert">{invalid}</p>}
      <button type="button" className="convert-button" disabled={!rows.length || busy} onClick={() => void cut()}>
        {done !== null ? <><LoaderCircle className="animate-spin" aria-hidden="true" /> 처리 중…</> : <><Scissors aria-hidden="true" /> 자르기 시작</>}
      </button>
      {done !== null && <p className="setting-help" role="status">{done} / {rows.length}장 자르는 중…</p>}
      {parts.length > 0 && <button type="button" className="zip-button" disabled={busy} onClick={() => void saveZip()}>
        {zipping ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Archive aria-hidden="true" />}
        {zipping ? 'ZIP 파일 생성 중…' : `전체 ZIP 다운로드 · ${parts.length}장`}
      </button>}
      {zipFailed && <ol className="split-piece-list" aria-label="개별 다운로드">
        {parts.map(part => <li key={part.filename}><button type="button" className="split-piece" disabled={busy}
          onClick={() => downloadUrl(setDownloadUrl(part.blob), part.filename)}><span className="file-name">{part.filename}</span> 다운로드</button></li>)}
      </ol>}
    </aside>
  </div>
}
