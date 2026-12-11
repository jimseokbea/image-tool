import type { SitePage } from '../types/site.ts'

export type InfoPage = SitePage & { section: 'privacy' | 'about' }

export const infoPages: readonly InfoPage[] = [
  {
    section: 'privacy',
    path: '/privacy',
    title: '개인정보처리방침 | Framekit',
    heading: '개인정보처리방침',
    description: 'Framekit이 사진을 처리하는 방식과 Cloudflare Web Analytics로 수집하는 방문 통계를 안내합니다.',
    intro: 'Framekit이 사진을 처리하고 방문 통계를 수집하는 방식을 안내합니다.',
  },
  {
    section: 'about',
    path: '/about',
    title: 'Framekit 소개 | 브라우저 이미지 도구',
    heading: 'Framekit 소개',
    description: '이미지 압축·변환, 일괄 리사이즈, 상세페이지 자르기를 브라우저에서 제공하는 무료 도구입니다.',
    intro: '',
  },
]

export function infoPageForPath(pathname: string) {
  return infoPages.find(page => page.path === pathname.replace(/\/$/, ''))
}
