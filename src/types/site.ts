export type ToolPageId = 'compress' | 'resize' | 'split'

export interface FaqEntry {
  question: string
  answer: string
}

export interface SitePage {
  path: string
  title: string
  heading: string
  description: string
  intro: string
}

export interface ToolPage extends SitePage {
  id: ToolPageId
  label: string
  faq: readonly FaqEntry[]
}
