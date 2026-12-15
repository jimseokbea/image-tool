import { marketSource } from '../engines/resizePresets.ts'
import type { MarketPage } from '../types/site.ts'

const checkedAt = '2026-12-13'

export const marketPages: readonly MarketPage[] = [
  {
    id: 'resize',
    path: '/resize/smartstore',
    presetId: 'market-smartstore',
    label: '스마트스토어',
    title: '스마트스토어 대표이미지 사이즈·일괄 리사이즈 | Framekit',
    heading: '스마트스토어 대표이미지 리사이즈',
    description: '스마트스토어 대표이미지 등록 규격을 확인하고 상품 사진을 1000×1000px JPG 또는 PNG로 한 번에 저장하세요.',
    intro: '상품 사진을 여러 장 올려 스마트스토어 대표이미지용 정사각형으로 저장하세요.',
    specs: [
      { label: '최소 크기', value: '600×600px' },
      { label: '권장 크기', value: '카페24 규격표에 별도 표기 없음' },
      { label: '최대 용량', value: '파일당 20MB' },
      { label: '등록 포맷', value: 'JPG, JPEG, PNG, BMP, GIF' },
    ],
    notes: [
      '정사각형이 아닌 사진은 원본 비율을 유지하고 빈 공간을 흰색으로 채웁니다.',
    ],
    sources: [marketSource],
    checkedAt,
    faq: [
      {
        question: '600×600px 스마트스토어 대표이미지도 등록할 수 있나요?',
        answer: '카페24 규격표에서 600×600px은 최소 크기입니다. Framekit 프리셋을 쓰면 한 변이 1000px인 정사각형으로 저장됩니다.',
      },
      {
        question: '스마트스토어 대표이미지를 GIF로 저장할 수 있나요?',
        answer: '카페24 규격표에는 GIF와 BMP도 등록 가능 포맷으로 표시됩니다. Framekit의 마켓 프리셋에서는 JPG와 PNG로 저장할 수 있습니다.',
      },
    ],
  },
  {
    id: 'resize',
    path: '/resize/coupang',
    presetId: 'market-coupang',
    label: '쿠팡',
    title: '쿠팡 대표이미지 사이즈·일괄 리사이즈 | Framekit',
    heading: '쿠팡 대표이미지 리사이즈',
    description: '쿠팡 대표이미지 등록 크기와 정책을 확인하고 상품 사진을 1000×1000px JPG 또는 PNG로 일괄 저장하세요.',
    intro: '쿠팡에 올릴 상품 사진을 5MB 이하의 정사각형으로 한 번에 저장하세요.',
    specs: [
      { label: '최소 크기', value: '100×100px' },
      { label: '권장 크기', value: '500×500px' },
      { label: '최대 크기', value: '5000×5000px' },
      { label: '최대 용량', value: '파일당 5MB' },
      { label: '등록 포맷', value: 'JPG, PNG' },
    ],
    notes: [
      '2026년 7월 7일 시행 기준으로 모든 상품의 대표이미지에는 쿠팡 표준 정책이 기본으로 적용됩니다. 대표이미지는 상품명과 옵션에 맞는 실제 판매 상품을 정확히 보여야 합니다. 모델·실사용 연출 이미지는 허용된 일부 카테고리에서만 예외로 사용할 수 있으며, 그 이미지가 쓰인 부분을 제외한 나머지 영역에는 표준 정책이 적용됩니다. 정책을 위반하면 이미지 업로드가 제한되거나 대표이미지 수정, 상품 노출·판매 또는 판매활동 제한 조치가 적용될 수 있습니다.',
      '2026년 11월 19일 쿠팡 안내에 따르면 실제 상품에 포함되지 않는 문구, 로고, 워터마크, 오버레이는 원칙적으로 금지됩니다. 상품을 가리지 않는 작고 단순한 수량 배지는 허용됩니다. 정책 전문은 쿠팡 WING 도움말에서 확인할 수 있습니다.',
    ],
    sources: [
      marketSource,
      { label: '쿠팡 대표 이미지 정책 업데이트 안내', url: 'https://sellernow.co.kr/post/507500' },
      { label: '쿠팡 표준 대표이미지 정책 변경 안내', url: 'https://sellernow.co.kr/post/508433' },
    ],
    checkedAt,
    faq: [
      {
        question: '쿠팡 대표이미지를 꼭 500×500px로 만들어야 하나요?',
        answer: '카페24 규격표에서 500×500px은 권장값입니다. 등록 범위는 100×100px부터 5000×5000px까지이며 Framekit은 1000×1000px로 저장합니다.',
      },
      {
        question: '쿠팡 대표이미지에 묶음 수량을 표시할 수 있나요?',
        answer: '실제 상품을 가리지 않는 작고 단순한 수량 배지는 허용됩니다. 과도하게 크거나 눈에 띄는 그래픽은 제외하세요.',
      },
    ],
  },
  {
    id: 'resize',
    path: '/resize/11st',
    presetId: 'market-11st',
    label: '11번가',
    title: '11번가 대표이미지 사이즈·일괄 리사이즈 | Framekit',
    heading: '11번가 대표이미지 리사이즈',
    description: '11번가 대표이미지 등록 기준과 확대보기 규격을 확인하고 상품 사진을 1000×1000px JPG 또는 PNG로 일괄 저장하세요.',
    intro: '11번가 확대보기 크기에 맞춰 여러 장을 1000×1000px로 저장하세요.',
    specs: [
      { label: '최소 크기', value: '600×600px' },
      { label: '권장 크기', value: '카페24 규격표에 별도 표기 없음' },
      { label: '확대보기 등록', value: '1000×1000px 이상' },
      { label: '최대 용량', value: '파일당 3MB' },
      { label: '등록 포맷', value: 'JPG, PNG' },
    ],
    notes: [
      '작은 원본을 확대해도 원본에 없는 상품 디테일은 복원되지 않습니다. 확대보기에는 선명한 원본 사진을 사용하세요.',
    ],
    sources: [marketSource],
    checkedAt,
    faq: [
      {
        question: '11번가에서 600×600px 이미지도 확대보기로 등록되나요?',
        answer: '카페24 규격표에 따르면 600×600px은 대표이미지 등록 최소 크기입니다. 확대보기에는 가로와 세로 모두 1000px 이상이 필요합니다.',
      },
      {
        question: '11번가 대표이미지용 PNG가 3MB를 넘으면 어떻게 하나요?',
        answer: '출력 포맷을 JPG로 바꿔 다시 처리하세요. Framekit은 1000×1000px을 유지하면서 JPG 품질을 낮춰 용량 한도에 맞춰 봅니다.',
      },
    ],
  },
]
