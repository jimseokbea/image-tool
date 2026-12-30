import { useEffect, useEffectEvent, useRef, useState, type MouseEvent } from 'react'
import { CircleAlert } from 'lucide-react'
import { ResizeSettings } from './components/ResizeSettings'
import { SplitWorkspace } from './components/SplitWorkspace'
import { Header } from './components/Header'
import { FaqSection } from './components/FaqSection'
import { MarketGuides } from './components/MarketGuides'
import { ToolNavigation } from './components/ToolNavigation'
import { SiteFooter } from './components/SiteFooter'
import { Dropzone } from './components/Dropzone'
import { BatchProgress } from './components/BatchProgress'
import { ImageList } from './components/ImageList'
import { SettingsPanel } from './components/SettingsPanel'
import { createThumbnail, inputFormat } from './engines/imageCompressor'
import { asImageFailure } from './engines/imageFailure'
import { processBatch } from './engines/batchProcessor'
import { groupImages, initialMarketIds, jobOptions } from './engines/marketBatch'
import { createImageArchive } from './engines/imageArchive'
import { downloadUrl } from './engines/download'
import { isValidResizeLength } from './engines/resizeEngine'
import { formatBytes, MIN_TARGET_QUALITY, resolveByteLimit } from './engines/byteLimits'
import { createResizeSelection, defaultResizePreset, marketFormats, resizePresets, resolveResize } from './engines/resizePresets'
import type { BatchProgressState, ImageItem, ImageOptions, ImageSource, JobState, ResizePreset, ResizeSelection } from './types/image'
import { appStructuredData, faqStructuredData, multiMarketPage, toolPageForPath, toolPages } from './site/pages'
import type { MarketPage, ToolPage, ToolPageId } from './types/site'
import type { ByteLimitSelection } from './types/byteLimit'
import type { WebpProbes, WebpSupport } from './types/webp'

type Operation = 'adding' | 'converting' | 'zipping'
type EditorMode = 'compress' | 'resize'

const defaultImageOptions: ImageOptions = { format: 'webp', quality: 80, maxWidth: 0, keepOriginal: true }

function presetForPage(page: ToolPage | MarketPage) {
  return 'presetId' in page ? resizePresets.find(preset => preset.id === page.presetId) : undefined
}

export default function App({ webpProbes }: { webpProbes: WebpProbes }) {
  const [page, setPage] = useState(() => toolPageForPath(window.location.pathname) ?? toolPages.compress)
  const [editorMode, setEditorMode] = useState<EditorMode>(() => page.id === 'resize' ? 'resize' : 'compress')
  const [sources, setSources] = useState<ImageSource[]>([])
  const [jobStates, setJobStates] = useState<Record<string, JobState>>({})
  const [selectedMarkets, setSelectedMarkets] = useState<string[] | null>(() =>
    page.path === multiMarketPage.path ? initialMarketIds() : null)
  const marketIds = editorMode === 'resize' ? selectedMarkets : null
  const multiMarket = marketIds !== null
  const groups = groupImages(sources, marketIds, jobStates)
  const items = groups.flatMap(group => group.jobs)
  const completed = items.filter(item => item.result)
  const [compressOptions, setCompressOptions] = useState(defaultImageOptions)
  const [resizeSelection, setResizeSelection] = useState(() => createResizeSelection(presetForPage(page) ?? defaultResizePreset))
  const resizePreset = resizePresets.find(({ id }) => id === resizeSelection.presetId) ?? defaultResizePreset
  const [resizeOptions, setResizeOptions] = useState<ImageOptions>(() => ({ ...defaultImageOptions, format: resizePreset.defaultFormat }))
  const [limits, setLimits] = useState<Record<EditorMode, ByteLimitSelection>>(() => ({
    compress: 'none', resize: resizePreset.market?.maxBytes ?? 'none',
  }))
  const [operation, setOperation] = useState<Operation | null>(null)
  const [progress, setProgress] = useState<BatchProgressState | null>(null)
  const [importProgress, setImportProgress] = useState({ checked: 0, total: 0 })
  const [addedCount, setAddedCount] = useState(0)
  const [reconvert, setReconvert] = useState(false)
  const [notice, setNotice] = useState('')
  const [importNotices, setImportNotices] = useState<{ name: string; reason: string }[]>([])
  const [announcement, setAnnouncement] = useState('')
  const [batchWebp, setBatchWebp] = useState<WebpSupport>(null)
  const [splitWebp, setSplitWebp] = useState<WebpSupport>(null)
  const active = useRef(false)
  const nextFileId = useRef(1)
  const nextPicker = useRef<HTMLInputElement>(null)
  const mounted = useRef(true)
  const batch = useRef<{ cancel: AbortController; dispose: AbortController } | null>(null)
  const ownedUrls = useRef(new Map<string, string>())
  const mode = page.id
  const savedOptions = editorMode === 'resize' ? resizeOptions : compressOptions
  const market = editorMode === 'resize' && !multiMarket ? resizePreset.market : undefined
  const allowedFormats = multiMarket ? marketFormats : market?.formats
  const limit = multiMarket ? 'none' : limits[editorMode]
  const maxBytes = resolveByteLimit(limit, market?.maxBytes)
  const format = (multiMarket || batchWebp === false) && savedOptions.format === 'webp' ? 'jpeg' : savedOptions.format
  const quality = (multiMarket || limit !== 'none') && format !== 'png' ? Math.max(savedOptions.quality, MIN_TARGET_QUALITY) : savedOptions.quality
  const options = { ...savedOptions, format, quality }
  const waitingForWebp = format === 'webp' && batchWebp === null
  const recommendedFormat = multiMarket || batchWebp === false ? 'jpeg' : editorMode === 'resize' ? resizePreset.defaultFormat : 'webp'
  const validResize = multiMarket ? marketIds.length > 0
    : editorMode !== 'resize' || resizePreset.mode !== 'custom' || isValidResizeLength(resizeSelection.pixels)
  const busy = operation !== null
  const resuming = progress?.phase === 'cancelled' && items.some(item => item.status === 'ready')
  const pending = items.filter(item =>
    item.status === 'ready' || (!resuming && item.status === 'error' && item.error?.kind === 'temporary'))
  const retryErrors = pending.length > 0 && pending.every((item) => item.status === 'error')
  let actionLabel = '변환 시작'
  if (resuming) actionLabel = '남은 파일 변환'
  else if (retryErrors) actionLabel = '실패 파일 다시 변환'
  else if (reconvert) actionLabel = '다시 변환'

  useEffect(() => {
    let subscribed = true
    void webpProbes.batch.then(supported => { if (subscribed) setBatchWebp(supported) })
    void webpProbes.split.then(supported => { if (subscribed) setSplitWebp(supported) })
    return () => { subscribed = false }
  }, [webpProbes])

  const restoreRoute = useEffectEvent(() => {
    const next = toolPageForPath(window.location.pathname)
    if (!next || active.current) {
      window.location.reload()
      return
    }
    changePage(next)
  })

  useEffect(() => {
    const onPopState = () => restoreRoute()
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!canonical?.href) return
    const address = new URL(page.path, canonical.href).href
    document.title = page.title
    canonical.href = address
    for (const [property, content] of Object.entries({
      'meta[name="description"]': page.description,
      'meta[property="og:url"]': address,
      'meta[property="og:title"]': page.title,
      'meta[property="og:description"]': page.description,
      'meta[name="twitter:title"]': page.title,
      'meta[name="twitter:description"]': page.description,
    })) document.querySelector(property)?.setAttribute('content', content)
    const app = document.getElementById('app-data')
    if (app) app.textContent = JSON.stringify(appStructuredData(page, address))
    const faq = document.getElementById('faq-data')
    if (faq) faq.textContent = JSON.stringify(faqStructuredData(page.faq))
  }, [page])

  useEffect(() => {
    mounted.current = true
    const urls = ownedUrls.current
    function preventFileNavigation(event: DragEvent) {
      if (event.dataTransfer?.types.includes('Files')) event.preventDefault()
    }
    window.addEventListener('dragover', preventFileNavigation)
    function suspendBatch(event: PageTransitionEvent) {
      if (!event.persisted || !batch.current) return
      batch.current.dispose.abort()
      clearProcessing()
      setProgress(null)
    }
    window.addEventListener('pagehide', suspendBatch)
    window.addEventListener('drop', preventFileNavigation)
    return () => {
      mounted.current = false
      window.removeEventListener('pagehide', suspendBatch)
      batch.current?.dispose.abort()
      window.removeEventListener('dragover', preventFileNavigation)
      window.removeEventListener('drop', preventFileNavigation)
      urls.forEach((url) => URL.revokeObjectURL(url))
      urls.clear()
    }
  }, [])

  function releaseUrl(key: string) {
    const url = ownedUrls.current.get(key)
    if (url) URL.revokeObjectURL(url)
    ownedUrls.current.delete(key)
  }

  function urlFor(key: string, blob: Blob) {
    const existing = ownedUrls.current.get(key)
    if (existing) return existing
    const url = URL.createObjectURL(blob)
    ownedUrls.current.set(key, url)
    return url
  }

  function begin(next: Operation) {
    if (active.current) return false
    active.current = true
    setOperation(next)
    setNotice('')
    setAnnouncement('')
    return true
  }

  function finish() {
    active.current = false
    if (mounted.current) setOperation(null)
  }

  function updateItem(id: string, state: JobState) {
    setJobStates(previous => ({ ...previous, [id]: state }))
  }

  function clearProcessing() {
    setJobStates(previous => Object.fromEntries(Object.entries(previous).filter(([, state]) => state.status !== 'processing')))
  }

  async function addFiles(files: File[], nextBatch = false) {
    if (!files.length || !begin('adding')) return
    setAddedCount(0)
    setImportNotices([])
    setImportProgress({ checked: 0, total: files.length })
    if (!nextBatch) setProgress(null)
    const newItems: ImageSource[] = []
    let added = 0
    const skipped: typeof importNotices = []
    try {
      for (const [index, file] of files.entries()) {
        const format = await inputFormat(file)
        if (!mounted.current) return
        let thumbnail: Blob | undefined
        let reason = format ? '' : '지원하지 않는 파일 형식입니다 (JPG, PNG, WebP만 가능).'
        if (format) {
          try {
            thumbnail = await createThumbnail(file)
          } catch (error) {
            const failure = asImageFailure(error)
            if (failure.kind === 'file') reason = failure.message
          }
          if (!mounted.current) return
        }
        if (reason) skipped.push({ name: file.name, reason })
        else {
          const id = String(nextFileId.current++)
          if (nextBatch && added === 0) {
            for (const key of ownedUrls.current.keys()) releaseUrl(key)
            setSources([])
            setJobStates({})
            setProgress(null)
            setReconvert(false)
          }
          const previewUrl = thumbnail ? urlFor('preview:' + id, thumbnail) : undefined
          const item = { id, file, previewUrl }
          if (nextBatch) newItems.push(item)
          setSources((previous) => [...previous, item])
          added++
        }
        setImportProgress({ checked: index + 1, total: files.length })
      }
      if (skipped.length) setImportNotices(skipped)
      setAddedCount(added)
      if (added > 0) setAnnouncement(`${added}장 추가됨`)
    } catch {
      if (mounted.current) setNotice('파일을 불러올 수 없습니다. 파일을 다시 선택해 주세요.')
    } finally {
      finish()
    }
    if (mounted.current && newItems.length) {
      await convertItems(groupImages(newItems, marketIds).flatMap(group => group.jobs), null, newItems.length === 1)
    }
  }

  function invalidateResults() {
    setProgress(null)
    if (items.some((item) => item.result)) setReconvert(true)
    releaseUrl('zip')
    for (const item of items) releaseUrl('result:' + item.id)
    setJobStates(previous => Object.fromEntries(Object.entries(previous).filter(([, state]) => state.error?.kind === 'file')))
    setNotice('')
    setAnnouncement('')
  }

  function changeOptions(next: ImageOptions) {
    if (active.current) return
    if (next.format === 'webp' && next.format !== options.format && batchWebp !== true) return
    if (allowedFormats && !allowedFormats.some(format => format === next.format)) return
    if (next.format === options.format && next.quality === options.quality && next.maxWidth === options.maxWidth && next.keepOriginal === options.keepOriginal) return
    const updated = { ...next, quality: next.quality === options.quality ? savedOptions.quality : next.quality }
    if (editorMode === 'resize') setResizeOptions(updated)
    else setCompressOptions(updated)
    invalidateResults()
  }

  function changeLimit(next: ByteLimitSelection) {
    if (active.current) return
    setLimits(previous => ({ ...previous, [editorMode]: next }))
    invalidateResults()
  }

  function changeResizePreset(next: ResizePreset) {
    if (active.current || next.id === resizePreset.id) return
    setResizeSelection(createResizeSelection(next))
    setResizeOptions((previous) => ({ ...previous, format: next.defaultFormat }))
    if (next.market || resizePreset.market) {
      setLimits(previous => ({ ...previous, resize: next.market?.maxBytes ?? 'none' }))
    }
    invalidateResults()
  }

  function changeMarkets(ids: string[] | null) {
    if (active.current) return
    const next = ids === null ? toolPages.resize : multiMarketPage
    if (next.path !== page.path) {
      window.history.pushState(null, '', next.path)
      setPage(next)
    }
    setSelectedMarkets(ids)
    invalidateResults()
  }

  function changeResizeSelection(next: ResizeSelection) {
    if (active.current) return
    setResizeSelection(next)
    invalidateResults()
  }

  function changePage(next: ToolPage | MarketPage) {
    if (active.current || next.path === page.path) return
    setPage(next)
    if (next.id === 'split') return
    setEditorMode(next.id)
    const nextPreset = presetForPage(next)
    const nextMulti = next.path === multiMarketPage.path
    if (next.id === 'resize') setSelectedMarkets(nextMulti ? selectedMarkets ?? initialMarketIds() : null)
    if (nextPreset && nextPreset.id !== resizePreset.id) changeResizePreset(nextPreset)
    else if (nextMulti !== multiMarket || next.id !== editorMode) invalidateResults()
  }

  function navigate(event: MouseEvent<HTMLAnchorElement>, next: ToolPageId) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    if (toolPages[next].path === page.path || active.current) return
    window.history.pushState(null, '', toolPages[next].path)
    changePage(toolPages[next])
  }

  function removeItem(id: string) {
    if (active.current) return
    releaseUrl('preview:' + id)
    const jobs = groups.find(group => group.source.id === id)?.jobs ?? []
    for (const job of jobs) releaseUrl('result:' + job.id)
    releaseUrl('zip')
    setSources(previous => previous.filter(source => source.id !== id))
    setJobStates(previous => {
      const next = { ...previous }
      for (const job of jobs) delete next[job.id]
      return next
    })
    setProgress(null)
    if (sources.length === 1) {
      setReconvert(false)
      setAddedCount(0)
    }
    setNotice('')
    setAnnouncement('파일을 목록에서 삭제했습니다.')
  }

  function reset() {
    if (active.current) return
    for (const key of ownedUrls.current.keys()) releaseUrl(key)
    setSources([])
    setJobStates({})
    setAddedCount(0)
    setNotice('')
    setImportNotices([])
    setAnnouncement('파일 목록을 비웠습니다.')
    setProgress(null)
    setReconvert(false)
  }

  async function convertItems(pending: ImageItem[], previous: BatchProgressState | null, single: boolean) {
    if (!pending.length || !validResize || maxBytes === null || waitingForWebp || !begin('converting')) return
    const batchOptions: ImageOptions = { ...options, maxBytes }
    if (editorMode === 'resize' && !multiMarket) batchOptions.resize = resolveResize(resizePreset, resizeSelection)
    const run = { cancel: new AbortController(), dispose: new AbortController() }
    setJobStates(previous => {
      const next = { ...previous }
      for (const job of pending) delete next[job.id]
      return next
    })
    batch.current = run
    const total = previous?.total ?? pending.length
    let succeeded = previous?.succeeded ?? 0
    let failed = previous?.failed ?? 0
    const publish = (phase: BatchProgressState['phase']) => setProgress({ total, succeeded, failed, phase })
    const recordProgress = () => publish(run.cancel.signal.aborted ? 'cancelling' : 'running')
    setReconvert(false)
    publish('running')
    try {
      const jobs = pending.map(item => ({ id: item.id, file: item.file, options: jobOptions(item, batchOptions) }))
      await processBatch(jobs, {
        signal: run.cancel.signal,
        disposeSignal: run.dispose.signal,
        onStart: (id) => updateItem(id, { status: 'processing', error: undefined }),
        onSuccess: (id, result) => {
          updateItem(id, { status: 'done', result })
          succeeded++
          recordProgress()
          if (single && !multiMarket) downloadUrl(urlFor('result:' + id, result.blob), result.filename)
        },
        onFailure: (id, failure) => {
          if (failure.code === 'target-size') {
            let advice = '일괄 리사이즈에서 가로·세로를 줄여 보세요.'
            if (multiMarket) {
              advice = format === 'png' ? 'JPEG로 바꿔 보세요.' : '다른 원본을 선택해 보세요.'
            } else if (market) {
              advice = maxBytes !== undefined && maxBytes < market.maxBytes
                ? `최대 용량을 ${formatBytes(market.maxBytes, { exact: true })}까지 높여 보세요.`
                : '같은 규격에 사용할 다른 원본을 선택해 보세요.'
            } else if (editorMode === 'resize') {
              advice = '리사이즈 규격을 더 작게 설정해 보세요.'
            }
            failure = { ...failure, message: `${failure.message} ${advice}` }
          }
          updateItem(id, { status: 'error', error: failure })
          failed++
          recordProgress()
        },
      })
      if (!run.dispose.signal.aborted) {
        const cancelled = run.cancel.signal.aborted && succeeded + failed < total
        publish(cancelled ? 'cancelled' : 'finished')
        setAnnouncement(`${cancelled ? '변환 취소' : '작업 종료'}. 성공 ${succeeded}장, 실패 ${failed}장.`)
      }
    } catch {
      if (!run.dispose.signal.aborted) {
        clearProcessing()
        setNotice('변환이 중단되었습니다. 남은 파일을 다시 변환해 주세요.')
        setProgress(null)
      }
    } finally {
      batch.current = null
      finish()
    }
  }

  function cancelBatch() {
    batch.current?.cancel.abort()
    setProgress((current) => current?.phase === 'running' ? { ...current, phase: 'cancelling' } : current)
  }

  function downloadItem(id: string) {
    const result = items.find((item) => item.id === id)?.result
    if (result) downloadUrl(urlFor('result:' + id, result.blob), result.filename)
  }

  async function downloadArchive() {
    const results = items.flatMap(item => item.result ? [{ ...item.result, folder: item.target?.name }] : [])
    if (results.length < (multiMarket ? 1 : 2) || !begin('zipping')) return
    try {
      const zip = await createImageArchive(results)
      if (!mounted.current) return
      releaseUrl('zip')
      downloadUrl(urlFor('zip', zip), multiMarket ? '마켓별 대표이미지.zip' : '변환된 이미지.zip')
      setAnnouncement('ZIP 파일을 다운로드했습니다.')
    } catch {
      if (mounted.current) setNotice('ZIP 파일을 만들 수 없습니다. 개별 다운로드를 이용해 주세요.')
    } finally {
      finish()
    }
  }

  return (
    <>
      <Header />
      <main className={`workbench${mode !== 'split' && (pending.length > 0 || operation === 'converting') ? ' has-mobile-action' : ''}`}>
        <div className="page-intro">
          <h1>{page.heading}</h1>
          <p>{page.intro}</p>
        </div>
        <ToolNavigation current={mode} disabled={busy} onNavigate={navigate} />
        {mode === 'split' ? <SplitWorkspace webpSupport={splitWebp} /> : <div className="workbench-grid">
          <div className="upload-area">
            {progress && <BatchProgress progress={progress} onCancel={cancelBatch}
              resultCount={completed.length} multiMarket={multiMarket} busy={busy} zipping={operation === 'zipping'}
              onDownload={() => {
                if (!multiMarket && completed.length === 1) downloadItem(completed[0].id)
                else void downloadArchive()
              }}
              onNext={() => nextPicker.current?.click()} />}
            <Dropzone busy={busy} adding={operation === 'adding'} onFiles={addFiles} />
            {addedCount > 0 && <p className="mobile-import-confirmation" aria-hidden="true">{addedCount.toLocaleString()}장 추가됨</p>}
            <input ref={nextPicker} hidden type="file" multiple accept=".jpg,.jpeg,.png,.webp" aria-label="다음 작업 이미지 선택"
              onChange={(event) => {
                const files = Array.from(event.currentTarget.files ?? [])
                event.currentTarget.value = ''
                void addFiles(files, true)
              }} />
            {operation === 'adding' && <p className="import-progress tabular-nums">미리보기 준비 중 · {importProgress.checked} / {importProgress.total}장</p>}
            {(importNotices.length > 0 || notice) && <div className="notice" role="alert"><CircleAlert size={17} aria-hidden="true" />
              <div className="notice-details">
                {importNotices.map(({ name, reason }, index) => <div key={index}>
                  ‘<span className="file-name">{name}</span>’ — {reason}
                </div>)}
                {notice && <div>{notice}</div>}
              </div>
            </div>}
          </div>
          <SettingsPanel options={options} recommendedFormat={recommendedFormat} webpSupport={batchWebp}
            limit={limit} marketMax={market?.maxBytes} allowedFormats={allowedFormats} multiMarket={multiMarket} onLimitChange={changeLimit}
            onChange={changeOptions} onConvert={() => convertItems(pending, resuming ? progress : null, items.length === 1)} busy={busy}
            converting={operation === 'converting'} count={pending.length} actionLabel={actionLabel}
            canConvert={pending.length > 0 && validResize && maxBytes !== null && !waitingForWebp}>
            {mode === 'resize' && <ResizeSettings preset={resizePreset} value={resizeSelection} disabled={busy}
              marketIds={marketIds} onMarketsChange={changeMarkets} sourceCount={sources.length}
              onPresetChange={changeResizePreset} onChange={changeResizeSelection} />}
          </SettingsPanel>
          <ImageList groups={groups} multiMarket={multiMarket} busy={busy} zipping={operation === 'zipping'} onRemove={removeItem}
            onReset={reset} onDownload={downloadItem} onZip={downloadArchive} />
        </div>}
        <p className="sr-only" role="status">{announcement}</p>
        <MarketGuides page={page} />
        <FaqSection faq={page.faq} />
      </main>
      <SiteFooter currentPath={page.path} />
    </>
  )
}
