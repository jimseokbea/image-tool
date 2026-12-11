import { useRef, useState } from 'react'
import { Upload } from 'lucide-react'

interface DropzoneProps {
  single?: boolean
  busy: boolean
  adding: boolean
  onFiles: (files: File[]) => void
}

export function Dropzone({ busy, adding, onFiles, single = false }: DropzoneProps) {
  const input = useRef<HTMLInputElement>(null)
  const dragDepth = useRef(0)
  const [over, setOver] = useState(false)

  return (
    <section
      className={`drop-card${over && !busy ? ' drag-over' : ''}`}
      aria-labelledby="drop-heading"
      onDragEnter={(event) => {
        event.preventDefault()
        if (event.dataTransfer.types.includes('Files')) {
          dragDepth.current += 1
          setOver(true)
        }
      }}
      onDragOver={(event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = busy ? 'none' : 'copy'
      }}
      onDragLeave={(event) => {
        event.preventDefault()
        dragDepth.current = Math.max(0, dragDepth.current - 1)
        if (!dragDepth.current) setOver(false)
      }}
      onDrop={(event) => {
        event.preventDefault()
        dragDepth.current = 0
        setOver(false)
        if (!busy) onFiles(Array.from(event.dataTransfer.files))
      }}
    >
      <div className="drop-interior">
        <div className="print-stack" aria-hidden="true">
          <div className="photo-print print-back"><div className="print-window" /></div>
          <div className="photo-print print-front"><div className="print-window"><i /></div></div>
        </div>
        <h2 id="drop-heading">
          <span className="drop-pointer-heading">{over && !busy ? '여기에 놓아 파일을 추가하세요' : '이미지를 여기에 놓으세요'}</span>
          <span className="drop-touch-heading">사진 선택</span>
        </h2>
        <p>JPG, PNG, WebP <span aria-hidden="true">·</span> {single ? '한 장 선택' : '여러 장 선택 가능'}</p>
        <button type="button" className="browse-button" onClick={() => input.current?.click()} disabled={busy}>
          <Upload size={16} strokeWidth={1.8} aria-hidden="true" />
          {adding ? '파일 확인 중…' : '파일 선택'}
        </button>
        <input
          ref={input}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          multiple={!single}
          hidden
          aria-label="이미지 파일 선택"
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? [])
            event.currentTarget.value = ''
            if (!busy) onFiles(files)
          }}
        />
      </div>
    </section>
  )
}
