import { marketPages } from '../site/marketPages.ts'
import { multiMarketPage } from '../site/pages.ts'
import { formatBytes } from '../engines/byteLimits.ts'
import { marketResizePresets } from '../engines/resizePresets.ts'
import type { MarketPage, ToolPage } from '../types/site.ts'

function MultiMarketGuide() {
  return <section className="market-guide multi-market-guide" aria-labelledby="multi-market-title">
    <h2 id="multi-market-title">상품 사진을 마켓별 폴더로 받는 방법</h2>
    <ol>
      <li>상품 사진을 추가하고 판매할 마켓을 선택하세요. 처음에는 쿠팡과 스마트스토어가 선택됩니다.</li>
      <li>JPEG 또는 PNG를 고르고 <strong>변환 시작</strong>을 누르세요.</li>
      <li>파일 목록에서 결과를 확인하고 <strong>마켓별 ZIP 다운로드</strong>를 누르세요.</li>
    </ol>
    <p>예를 들어 사진 10장을 쿠팡, 스마트스토어, SSG용으로 변환하면 ZIP 하나에 폴더 3개와 이미지 30장이 들어갑니다. 같은 사진도 쿠팡과 스마트스토어에서는 1000×1000px, SSG에서는 1200×1200px로 저장됩니다.</p>
    <h3>마켓별 대표이미지 크기와 용량 한도</h3>
    <table>
      <thead><tr><th scope="col">마켓</th><th scope="col">출력 크기</th><th scope="col">장당 한도</th></tr></thead>
      <tbody>
        {marketResizePresets.map(({ id, width, height, market }) => {
          const guide = marketPages.find(page => page.presetId === id)
          return <tr key={id}>
            <th scope="row">{guide ? <a href={guide.path}>{market.name}</a> : market.name}</th>
            <td>{width}×{height}px</td>
            <td>{formatBytes(market.maxBytes, { exact: true })}</td>
          </tr>
        })}
      </tbody>
    </table>
    <p>표는 Framekit이 적용하는 출력 설정입니다. 실제 등록 조건은 마켓과 상품 카테고리에 따라 달라질 수 있습니다.</p>
  </section>
}

export function MarketGuides({ page }: { page: ToolPage | MarketPage }) {
  if (page.id !== 'resize') return null
  const market = 'presetId' in page ? page : undefined
  const multi = page.path === multiMarketPage.path
  const output = marketResizePresets.find(preset => preset.id === market?.presetId)
  return <>
    {multi && <MultiMarketGuide />}
    {market && <section className="market-guide" aria-labelledby="market-spec-title">
      <h2 id="market-spec-title">대표이미지 규격</h2>
      <table>
        <tbody>
          {output && <tr><th scope="row">Framekit 출력</th><td>{output.width}×{output.height}px · JPG/PNG</td></tr>}
          {market.specs.map(({ label, value }) => <tr key={label}>
            <th scope="row">{label}</th>
            <td>{value}</td>
          </tr>)}
        </tbody>
      </table>
      {market.notes.map(note => <p key={note}>{note}</p>)}
      <p>확인 날짜 <time dateTime={market.checkedAt}>{market.checkedAt}</time></p>
      <ul className="market-sources" aria-label="규격과 정책 출처">
        {market.sources.map(({ label, url }) => <li key={url}>
          <a href={url} target="_blank" rel="noreferrer">{label}</a>
        </li>)}
      </ul>
    </section>}
    <nav className="market-guide-links" aria-label="마켓 대표이미지 안내">
      <ul>
        {(market || multi) && <li><a href="/resize">일괄 리사이즈</a></li>}
        {!multi && <li><a href={multiMarketPage.path}>{multiMarketPage.heading}</a></li>}
        {marketPages.filter(item => item.path !== page.path).map(item =>
          <li key={item.path}><a href={item.path}>{item.label} 대표이미지</a></li>)}
      </ul>
    </nav>
  </>
}
