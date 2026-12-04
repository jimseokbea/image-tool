import { useEffect, useRef, useState } from 'react'
import { CircleAlert } from 'lucide-react'
import { Header } from './components/Header'
import { Dropzone } from './components/Dropzone'
import { ImageList } from './components/ImageList'
import { SettingsPanel } from './components/SettingsPanel'
import { compressImage, validateInputFile } from './engines/imageCompressor'
import { createImageArchive } from './engines/imageArchive'
import type { ImageItem, ImageOptions, ImageResult } from './types/image'

type Operation = 'adding' | 'converting' | 'zipping'

function downloadUrl(url: string, filename: string) {
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
}

export default function App() {
  const [items, setItems] = useState<ImageItem[]>([])
  const [options, setOptions] = useState<ImageOptions>({ format: 'webp', quality: 80, maxWidth: 0 })
  const [operation, setOperation] = useState<Operation | null>(null)
  const [progress, setProgress] = useState(0)
  const [notice, setNotice] = useState('')
  const [announcement, setAnnouncement] = useState('')
  const active = useRef(false)
  const nextFileId = useRef(1)
  const mounted = useRef(true)
  const ownedUrls = useRef(new Map<string, string>())
  const busy = operation !== null
  const pendingCount = items.filter((item) => item.status !== 'done').length

  useEffect(() => {
    mounted.current = true
    const urls = ownedUrls.current
    function preventFileNavigation(event: DragEvent) {
      if (event.dataTransfer?.types.includes('Files')) event.preventDefault()
    }
    window.addEventListener('dragover', preventFileNavigation)
    window.addEventListener('drop', preventFileNavigation)
    return () => {
      mounted.current = false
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

  async function addFiles(files: File[]) {
    if (!files.length || !begin('adding')) return
    const additions: ImageItem[] = []
    try {
      const valid = await Promise.all(files.map(validateInputFile))
      if (!mounted.current) return
      const skipped: string[] = []
      files.forEach((file, index) => {
        if (!valid[index]) {
          skipped.push(file.name)
          return
        }
        const id = String(nextFileId.current++)
        additions.push({ id, file, previewUrl: urlFor('preview:' + id, file), status: 'ready' })
      })
      setItems((previous) => [...previous, ...additions])
      if (skipped.length) {
        const more = skipped.length > 1 ? ` 외 ${skipped.length - 1}개` : ''
        setNotice(`‘${skipped[0]}’${more} 파일을 추가할 수 없습니다. JPG, PNG, WebP 이미지를 선택하세요.`)
      }
      setAnnouncement(`이미지 ${additions.length}개를 추가했습니다.`)
    } catch {
      for (const item of additions) releaseUrl('preview:' + item.id)
      if (mounted.current) setNotice('파일을 불러올 수 없습니다. 파일을 다시 선택해 주세요.')
    } finally {
      finish()
    }
  }

  function changeOptions(next: ImageOptions) {
    if (active.current) return
    if (next.format === options.format && next.quality === options.quality && next.maxWidth === options.maxWidth) return
    setOptions(next)
    releaseUrl('zip')
    for (const item of items) releaseUrl('result:' + item.id)
    setItems((previous) => previous.map((item) => (
      item.status === 'ready' ? item : { ...item, status: 'ready', error: undefined, result: undefined }
    )))
    setAnnouncement('')
  }

  function removeItem(id: string) {
    if (active.current) return
    releaseUrl('preview:' + id)
    releaseUrl('result:' + id)
    releaseUrl('zip')
    setItems((previous) => previous.filter((item) => item.id !== id))
    setNotice('')
    setAnnouncement('파일을 목록에서 삭제했습니다.')
  }

  function reset() {
    if (active.current) return
    for (const key of ownedUrls.current.keys()) releaseUrl(key)
    setItems([])
    setNotice('')
    setAnnouncement('파일 목록을 비웠습니다.')
    setProgress(0)
  }

  async function convertAll() {
    const pending = items.filter((item) => item.status !== 'done')
    if (!pending.length || !begin('converting')) return
    setProgress(0)
    let successes = 0
    try {
      for (const [index, item] of pending.entries()) {
        if (!mounted.current) return
        const update = (patch: Partial<ImageItem>) => setItems((previous) =>
          previous.map((entry) => entry.id === item.id ? { ...entry, ...patch } : entry))
        update({ status: 'processing', error: undefined })
        try {
          const result = await compressImage(item.file, options)
          if (!mounted.current) return
          update({ status: 'done', result })
          successes += 1
          if (items.length === 1) downloadUrl(urlFor('result:' + item.id, result.blob), result.filename)
        } catch (error) {
          if (!mounted.current) return
          update({ status: 'error', error: error instanceof Error ? error.message : '이미지를 변환할 수 없습니다.' })
        }
        setProgress(Math.round(((index + 1) / pending.length) * 100))
      }
      const failed = pending.length - successes
      setAnnouncement(`변환 완료 ${successes}개${failed ? `, 실패 ${failed}개` : ''}`)
    } finally {
      finish()
    }
  }

  function downloadItem(id: string) {
    const result = items.find((item) => item.id === id)?.result
    if (result) downloadUrl(urlFor('result:' + id, result.blob), result.filename)
  }

  async function downloadArchive() {
    const results = items.map((item) => item.result).filter((result): result is ImageResult => !!result)
    if (results.length < 2 || !begin('zipping')) return
    try {
      const zip = await createImageArchive(results)
      if (!mounted.current) return
      releaseUrl('zip')
      downloadUrl(urlFor('zip', zip), '변환된 이미지.zip')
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
      <main className="workbench">
        <div className="page-intro">
          <h1>이미지 압축 및 변환</h1>
          <p>여러 이미지의 용량을 줄이고, 원하는 포맷으로 한 번에 저장하세요.</p>
        </div>
        <div className="workbench-grid">
          <div className="upload-area">
            <Dropzone busy={busy} adding={operation === 'adding'} onFiles={addFiles} />
            {notice && <div className="notice" role="alert"><CircleAlert size={17} aria-hidden="true" />{notice}</div>}
          </div>
          <SettingsPanel options={options} onChange={changeOptions} onConvert={convertAll} busy={busy}
            converting={operation === 'converting'} count={pendingCount} progress={progress}
            canConvert={pendingCount > 0} />
          <ImageList items={items} busy={busy} zipping={operation === 'zipping'} onRemove={removeItem}
            onReset={reset} onDownload={downloadItem} onZip={downloadArchive} />
        </div>
        <p className="sr-only" role="status">{announcement}</p>
      </main>
    </>
  )
}
