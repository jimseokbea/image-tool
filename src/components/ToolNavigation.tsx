import type { MouseEvent } from 'react'
import { toolPages } from '../site/pages.ts'
import type { ToolPageId } from '../types/site.ts'

interface Props {
  current?: ToolPageId
  disabled?: boolean
  onNavigate?: (event: MouseEvent<HTMLAnchorElement>, id: ToolPageId) => void
}

export function ToolNavigation({ current, disabled, onNavigate }: Props) {
  return <nav className="mode-nav" aria-label="이미지 작업 모드">
    {Object.values(toolPages).map(({ id, label, path }) => (
      <a key={id} href={path} aria-current={current === id ? 'page' : undefined}
        aria-disabled={disabled || undefined} onClick={event => onNavigate?.(event, id)}>{label}</a>
    ))}
  </nav>
}
