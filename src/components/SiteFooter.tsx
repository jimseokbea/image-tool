import { publicIdentity } from '../site/identity.ts'
import { multiMarketPage, toolPages } from '../site/pages.ts'

export function SiteFooter({ currentPath }: { currentPath?: string }) {
  return <footer className="site-footer">
    <div className="site-footer-inner">
      <a className="site-footer-brand" href="/">Framekit</a>
      <nav aria-label="사이트 정보">
        {[...Object.values(toolPages), multiMarketPage].map(({ label, path }) => (
          <a key={path} href={path} aria-current={currentPath === path ? 'page' : undefined}>{label}</a>
        ))}
        <a href="/about" aria-current={currentPath === '/about' ? 'page' : undefined}>소개</a>
        <a href="/privacy" aria-current={currentPath === '/privacy' ? 'page' : undefined}>개인정보처리방침</a>
        <a href={publicIdentity.contactHref}>문의</a>
        <a href="/licenses/pretendard-ofl.txt">글꼴 라이선스</a>
      </nav>
    </div>
  </footer>
}
