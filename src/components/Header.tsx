import { ShieldCheck } from 'lucide-react'

export function Header() {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="wordmark" aria-label="Framekit">
          <span className="brand-mark" aria-hidden="true"><i /><b /></span>
          <span>Framekit</span>
        </div>
        <p className="privacy-note">
          <ShieldCheck size={16} aria-hidden="true" />
          <span>100% 브라우저 내부 처리 · 사진이 서버로 전송되지 않습니다</span>
        </p>
      </div>
    </header>
  )
}
