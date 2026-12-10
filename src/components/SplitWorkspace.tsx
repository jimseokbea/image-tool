import { useEffect, useRef, useState } from 'react'
import { Dropzone } from './Dropzone'
import { splitImage, splitRows } from '../engines/splitEngine'
import { createImageArchive } from '../engines/imageArchive'
import type { ExportFormat, SplitSpec } from '../types/image'

function useBlobUrl() {
  const current = useRef('')
  const [url, setUrl] = useState('')
  useEffect(() => () => { if (current.current) URL.revokeObjectURL(current.current) }, [])
  function replace(blob: Blob | null) {
    if (current.current) URL.revokeObjectURL(current.current)
    current.current = blob ? URL.createObjectURL(blob) : ''
    setUrl(current.current)
  }
  return [url, replace] as const
}

export function SplitWorkspace() {
  const [file, setFile] = useState<File | null>(null)
  const [height, setHeight] = useState(0)
  const [spec, setSpec] = useState<SplitSpec>({ by: 'count', value: 3 })
  const [format, setFormat] = useState<ExportFormat>('jpeg')
  const [download, setArchive] = useBlobUrl()
  const [done, setDone] = useState<number | null>(null)
  const [notice, setNotice] = useState('')
  const [preview, setPreview] = useBlobUrl()
  const run = useRef<AbortController | null>(null)
  useEffect(() => () => run.current?.abort(), [])
  const busy = done !== null
  let rows: ReturnType<typeof splitRows> = []
  let invalid = ''
  try { if (height) rows = splitRows(height, spec) } catch (error) {
    invalid = error instanceof Error ? error.message : '분할 기준을 확인해 주세요.'
  }

  function choose(files: File[]) {
    if (files.length !== 1 || !/\.(png|jpe?g|webp)$/i.test(files[0].name) && !['image/png', 'image/jpeg', 'image/webp'].includes(files[0].type)) {
      setNotice('JPG, PNG, WebP 이미지 한 장을 선택해 주세요.')
      return
    }
    setArchive(null)
    setNotice('')
    setHeight(0)
    setPreview(files[0])
    setFile(files[0])
  }

  async function cut() {
    if (!file || !rows.length || run.current) return
    const controller = new AbortController()
    run.current = controller
    setDone(0)
    setNotice('')
    setArchive(null)
    try {
      const parts = await splitImage(file, spec, format, controller.signal, count => {
        if (!controller.signal.aborted) setDone(count)
      })
      controller.signal.throwIfAborted()
      const zip = await createImageArchive(parts)
      if (!controller.signal.aborted) setArchive(zip)
    } catch (error) {
      if (!controller.signal.aborted) setNotice(error instanceof Error ? error.message : '파일을 자를 수 없습니다.')
    } finally {
      run.current = null
      if (!controller.signal.aborted) setDone(null)
    }
  }

  return <div className="workbench-grid">
    <div className="upload-area">
      <Dropzone single busy={busy} adding={false} onFiles={choose} />
      {notice && <p className="notice" role="alert">{notice}</p>}
      {file && preview && <section className="panel">
        <h2>절단 위치 미리보기</h2>
        <p className="setting-help break-all">{file.name}{height > 0 && ' · 세로 ' + height + 'px'}</p>
        <div className="split-scroll"><div className="split-image">
          <img key={preview} src={preview} alt="자르기 전 원본" onLoad={e => setHeight(e.currentTarget.naturalHeight)}
            onError={() => { setHeight(0); setNotice('이미지를 읽을 수 없습니다. 다른 파일을 선택해 주세요.') }} />
          {rows.slice(1).map(row => <i key={row.top} style={{ top: (row.top / height * 100) + '%' }} />)}
        </div></div>
      </section>}
    </div>
    <aside className="panel settings-panel tool-fields">
      <h2 className="panel-heading">자르기 설정</h2>
      <fieldset className="tool-fields" disabled={busy}>
        <label>분할 방식<select value={spec.by} onChange={e => {
          setArchive(null)
          setSpec(e.target.value === 'count' ? { by: 'count', value: 3 } : { by: 'height', value: 1000 })
        }}><option value="count">분할 개수 지정</option><option value="height">세로 높이 기준</option></select></label>
        <label>{spec.by === 'count' ? '분할 개수' : '조각 높이 (px)'}<input type="number" min="1" value={spec.value || ''}
          onChange={e => { setArchive(null); setSpec({ ...spec, value: Number(e.target.value) }) }} /></label>
        <label>출력 포맷<select value={format} onChange={e => {
          setArchive(null)
          const next = e.target.value
          if (next === 'jpeg' || next === 'png' || next === 'webp') setFormat(next)
        }}><option value="jpeg">JPEG</option><option value="png">PNG</option><option value="webp">WebP</option></select></label>
      </fieldset>
      {invalid && <p className="notice" role="alert">{invalid}</p>}
      <button className="convert-button" disabled={!rows.length || busy} onClick={() => void cut()}>
        {busy ? done + ' / ' + rows.length + '장 처리 중' : '자르기 시작'}</button>
      {download && <a className="zip-button" href={download} download={(file?.name.replace(/\.[^.]+$/, '') || '상세페이지') + '.zip'}>전체 ZIP 다운로드 · {rows.length}장</a>}
    </aside>
  </div>
}
