import type { FaqEntry, MarketPage, SitePage, ToolPage, ToolPageId } from '../types/site.ts'
import { detailResizePresets, marketResizePresets } from '../engines/resizePresets.ts'
import { formatBytes } from '../engines/byteLimits.ts'
import { marketPages } from './marketPages.ts'

export const defaultSiteOrigin = 'https://image-tool.vngn3373.workers.dev'
export const shareImage = '/og-image.jpg?v=3'
export const shareImageAlt = 'Framekit 일괄 압축·변환, 일괄 리사이즈, 상세페이지 자르기'

export const notFoundPage: SitePage = {
  path: '/404',
  title: '페이지를 찾을 수 없습니다 | Framekit',
  heading: '페이지를 찾을 수 없습니다',
  description: '주소를 확인하거나 Framekit의 이미지 도구로 이동하세요.',
  intro: '주소를 확인하거나 아래에서 사용할 이미지 도구를 선택하세요.',
}

const localProcessing: FaqEntry = {
  question: '올린 사진은 서버에 저장되나요?',
  answer: '사진은 브라우저 안에서만 읽고 처리합니다. 원본과 결과를 서버에 보내거나 저장하지 않습니다. 탭을 닫기 전에 필요한 결과를 다운로드하세요.',
}

const locationMetadata: FaqEntry = {
  question: '사진 속 위치정보(GPS)는 어떻게 되나요?',
  answer: '사진 속 위치정보(GPS)는 자동으로 지워져요. ‘원본보다 커지면 원본 유지’를 켜도 저장할 파일에서 위치정보를 지웁니다.',
}

export const toolPages: Record<ToolPageId, ToolPage> = {
  compress: {
    id: 'compress',
    label: '일괄 압축·변환',
    path: '/',
    title: '무료 이미지 일괄 압축·JPG·PNG·WebP 변환 | Framekit',
    heading: '이미지 압축 및 변환',
    description: 'JPG, PNG, WebP 여러 장을 브라우저에서 압축하거나 다른 포맷으로 바꾸세요. 품질과 최대 가로폭을 설정하고 개별 파일이나 ZIP으로 저장할 수 있습니다.',
    intro: '여러 이미지의 용량을 줄이고, 원하는 포맷으로 한 번에 저장하세요.',
    faq: [
      localProcessing,
      locationMetadata,
      {
        question: '한 번에 몇 장까지 변환할 수 있나요?',
        answer: '파일 수에 고정 상한을 두지 않습니다. Edge에서 4,000×3,000 이미지 50장을 테스트했습니다. 처리 가능한 양은 이미지 크기와 기기 메모리에 따라 달라집니다. WebP와 JPEG는 최대 3장씩, PNG는 1장씩 변환합니다.',
      },
      {
        question: 'WebP의 장점은 무엇이고 어디에서 열 수 있나요?',
        answer: 'WebP는 투명 배경을 지원하며 사진을 작은 용량으로 저장하는 데 유용합니다. 최신 Chrome, Edge, Firefox, Safari에서 열 수 있습니다. 이미지를 올릴 곳에서 WebP를 지원하지 않으면 JPEG나 PNG를 선택하세요.',
      },
      {
        question: '화질 저하 없이 사진 용량을 줄이려면 어떻게 설정하나요?',
        answer: '픽셀 크기와 색을 유지하려면 최대 가로폭을 ‘원본 크기 유지’, 출력 포맷을 PNG, 품질을 100%로 선택하세요. 이미 최적화된 PNG는 더 작아지지 않을 수 있습니다.',
      },
      {
        question: '무료로 이용할 수 있나요? 다운로드할 때 파일명은 어떻게 되나요?',
        answer: '가입이나 결제 없이 이용할 수 있습니다. 원본 파일명의 확장자는 출력 포맷에 맞춰 바뀝니다. ZIP 안에서 이름이 겹치면 photo (1).webp처럼 번호를 붙입니다.',
      },
    ],
  },
  resize: {
    id: 'resize',
    label: '일괄 리사이즈',
    path: '/resize',
    title: '이미지 일괄 리사이즈·마켓 대표이미지 | Framekit',
    heading: '일괄 리사이즈',
    description: `쿠팡, 스마트스토어 등 ${marketResizePresets.length}개 마켓 대표이미지와 상세페이지 가로폭에 맞춰 여러 이미지의 크기를 한 번에 바꾸세요.`,
    intro: '여러 마켓의 대표이미지를 한 번에 만들어 마켓별 폴더로 받거나, 원하는 크기로 일괄 조정하세요.',
    faq: [
      {
        question: '사진 한 장을 여러 마켓용으로 만들 수 있나요?',
        answer: '변환 설정에서 ‘여러 마켓’을 누르고 판매할 마켓을 선택하세요. 변환을 마친 뒤 ‘마켓별 ZIP 다운로드’를 누르면 성공한 이미지가 마켓 이름별 폴더에 담깁니다.',
      },
      {
        question: '마켓별 대표이미지 크기와 최대 용량은 얼마인가요?',
        answer: `Framekit의 출력 규격은 ${marketResizePresets.map(({ width, height, market }) => `${market.name} ${width}×${height}px(${formatBytes(market.maxBytes, { exact: true })})`).join(', ')}입니다. 괄호 안은 Framekit이 적용하는 파일 한 장당 용량 한도입니다.`,
      },
      {
        question: '대표이미지가 용량 한도를 넘으면 어떻게 되나요?',
        answer: 'JPEG는 픽셀 크기를 유지한 채 품질을 40%까지 낮춰 봅니다. 그래도 한도를 넘으면 해당 파일에 실패 이유를 표시하고 다음 파일을 처리합니다. PNG가 한도를 넘으면 JPEG로 바꿔 다시 시도해 보세요.',
      },
      {
        question: '상세페이지 이미지는 어떤 가로폭을 선택할 수 있나요?',
        answer: `${detailResizePresets.map(({ label }) => label).join(', ')}를 고를 수 있습니다.`,
      },
      {
        question: '원본 비율은 유지되나요?',
        answer: '가로나 세로 길이를 기준으로 원본 비율에 맞춰 크기를 바꿉니다. 마켓 대표이미지와 정사각형 썸네일은 이미지를 가운데에 맞추고 남은 곳을 흰 여백으로 채웁니다. 가로폭 규격에서 작은 이미지를 키울지는 직접 선택할 수 있습니다.',
      },
      localProcessing,
      locationMetadata,
    ],
  },
  split: {
    id: 'split',
    label: '상세페이지 자르기',
    path: '/split',
    title: '쇼핑몰 상세페이지 이미지 자르기·여백 분할 | Framekit',
    heading: '상세페이지 자르기',
    description: '긴 상세페이지 이미지를 지정한 조각 수나 세로 높이로 자르세요. 여백으로 옮긴 절단 위치를 미리 보고 JPEG, PNG, WebP 조각을 ZIP으로 저장할 수 있습니다.',
    intro: '절단 위치를 확인하고 각 조각을 원하는 포맷으로 저장하세요.',
    faq: [
      {
        question: '글이나 사진을 피해서 자를 수 있나요?',
        answer: '‘여백에서 자르기’를 켜면 기본 절단 위치 근처의 단색 여백을 찾습니다. 세로 높이 기준에서 여백을 못 찾은 경우에는 탐색 범위를 직접 넓힐 수 있습니다. 자르기 전에 미리보기에서 위치를 확인하세요.',
      },
      {
        question: '조각의 최대 세로 높이를 지정할 수 있나요?',
        answer: '‘세로 높이 기준’을 고르면 각 조각이 지정한 높이를 넘지 않게 자릅니다. ‘분할 개수 지정’을 고르면 원하는 개수로 나눕니다.',
      },
      {
        question: '잘라낸 조각은 어떻게 저장하나요?',
        answer: 'JPEG, PNG, WebP 중 하나를 고른 후 전체 ZIP을 다운로드할 수 있습니다. 조각 이름에는 원본 이름 뒤에 순서대로 _01, _02처럼 번호가 붙습니다.',
      },
      localProcessing,
    ],
  },
}

export const multiMarketPage: ToolPage = {
  id: 'resize',
  path: '/resize/multi-market',
  label: '여러 마켓 일괄 변환',
  title: '쿠팡·스마트스토어 등 여러 마켓 대표이미지 일괄 변환 | Framekit',
  heading: '여러 마켓 대표이미지 일괄 변환',
  description: `상품 사진을 쿠팡, 스마트스토어, 11번가 등 ${marketResizePresets.length}개 마켓의 대표이미지로 한 번에 변환하세요. 크기와 용량 한도를 자동 적용하고 마켓별 폴더로 나눈 ZIP을 무료로 받으세요.`,
  intro: '상품 사진을 한 번만 추가하세요. 판매할 마켓을 고르면 크기와 용량을 맞춰 마켓별 폴더에 담아 드립니다.',
  faq: [
    {
      question: '쿠팡과 스마트스토어에 같은 사진을 쓸 수 있나요?',
      answer: '네. 두 마켓을 선택하면 사진 한 장에서 각각 1000×1000px 대표이미지를 만듭니다. 원본 비율을 유지하고 남는 공간은 흰색으로 채웁니다. 상품이나 배경, 문구가 각 마켓의 정책에 맞는지는 등록 전에 확인하세요.',
    },
    {
      question: '이미지 파일은 어떤 형식으로 저장되나요?',
      answer: 'JPG, PNG, WebP 원본을 넣고 출력은 JPEG 또는 PNG로 선택하세요. JPEG는 용량 한도를 맞추기 위해 필요하면 품질을 40%까지 낮춥니다. PNG가 너무 크면 JPEG로 바꿔 보세요.',
    },
    {
      question: '여러 사진의 이름이 같으면 덮어쓰나요?',
      answer: '같은 마켓 폴더 안에서만 상품.jpg, 상품 (1).jpg처럼 번호를 붙입니다. 서로 다른 마켓 폴더에서는 원래 이름을 그대로 쓸 수 있습니다.',
    },
    {
      question: '일부 마켓에서 변환이 실패해도 ZIP을 받을 수 있나요?',
      answer: '성공한 파일만 모아 다운로드할 수 있습니다. 파일 목록에서 마켓별 실패 이유를 확인하세요. 설정을 바꾸면 기존 결과가 초기화되므로 성공한 파일을 먼저 저장하세요.',
    },
    localProcessing,
  ],
}

export const allToolPages = [...Object.values(toolPages), multiMarketPage, ...marketPages]

export function toolPageForPath(pathname: string): ToolPage | MarketPage | undefined {
  const path = pathname.replace(/\/$/, '') || '/'
  return allToolPages.find(page => page.path === path)
}

export function appStructuredData(page: ToolPage, address: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: page.heading,
    url: address,
    description: page.description,
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Web',
    inLanguage: 'ko',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
  }
}

export function faqStructuredData(faq: readonly FaqEntry[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(({ question, answer }) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: answer },
    })),
  }
}
