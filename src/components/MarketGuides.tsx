import { marketPages } from '../site/marketPages.ts'
import { marketResizePresets } from '../engines/resizePresets.ts'
import type { MarketPage, ToolPage } from '../types/site.ts'

export function MarketGuides({ page }: { page: ToolPage | MarketPage }) {
  if (page.id !== 'resize') return null
  const market = 'presetId' in page ? page : undefined
  const output = marketResizePresets.find(preset => preset.id === market?.presetId)
  return <>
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
        {market && <li><a href="/resize">일괄 리사이즈</a></li>}
        {marketPages.filter(item => item.path !== page.path).map(item =>
          <li key={item.path}><a href={item.path}>{item.label} 대표이미지</a></li>)}
      </ul>
    </nav>
  </>
}
