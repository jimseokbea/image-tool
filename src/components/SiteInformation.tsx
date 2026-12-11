import { publicIdentity } from '../site/identity.ts'
import type { InfoPage } from '../site/infoPages.ts'

export function SiteInformation({ section }: { section: InfoPage['section'] }) {
  if (section === 'privacy') {
    return <div className="site-information">
      <section>
        <h2>사진과 변환 결과</h2>
        <p>선택한 사진과 변환 결과는 브라우저 안에서만 읽고 처리합니다. Framekit 서버로 전송하거나 서버에 저장하지 않습니다. 다운로드한 파일은 사용자 기기에 저장됩니다.</p>
      </section>
      <section>
        <h2>문의 메일</h2>
        <p>문의 메일로 받은 이메일 주소와 내용은 답변에만 쓰고, 답변 후 1년이 지나면 지웁니다. 삭제를 원하면 같은 주소로 요청할 수 있습니다.</p>
      </section>
      <section>
        <h2>사이트 제공과 통계를 맡은 곳</h2>
        <p>Cloudflare, Inc.(미국)가 사이트 전송과 방문 통계를 맡습니다. 이 과정에서 접속 IP 주소, 브라우저 정보, 방문한 페이지 주소를 처리할 수 있습니다.</p>
        <a href="https://www.cloudflare.com/privacypolicy/">Cloudflare 개인정보처리방침</a>
      </section>
      <section>
        <h2>방문 통계</h2>
        <p>사이트 이용 현황과 성능을 파악하기 위해 Cloudflare Web Analytics로 페이지 조회와 로딩 성능 지표를 수집합니다. Cloudflare에 따르면 이 분석 서비스는 사용량 지표를 수집하는 데 쿠키나 localStorage를 사용하지 않습니다.</p>
        <p>Framekit 자체는 쿠키를 쓰지 않습니다. localStorage도 사용하지 않습니다.</p>
        <a href="https://www.cloudflare.com/web-analytics/">Cloudflare Web Analytics 안내</a>
      </section>
      <section>
        <h2>접속 기록</h2>
        <p>Framekit은 접속 기록을 따로 저장하지 않습니다.</p>
      </section>
      <section id="contact">
        <h2>개인정보 보호책임자 및 문의</h2>
        <p>책임자 · {publicIdentity.operator} 운영자</p>
        <a href={publicIdentity.contactHref}>{publicIdentity.contactEmail}</a>
      </section>
      <section>
        <p>시행일: <time dateTime="2026-12-12">2026년 12월 12일</time></p>
        <p>이 방침이 바뀌면 이 페이지에 알립니다.</p>
      </section>
    </div>
  }

  return <div className="site-information">
    <section>
      <h2>할 수 있는 작업</h2>
      <ul>
        <li><a href="/">일괄 압축·변환</a>으로 JPEG, PNG, WebP 이미지 여러 장의 용량이나 포맷을 바꿀 수 있습니다.</li>
        <li><a href="/resize">일괄 리사이즈</a>에서 쇼핑몰·블로그 규격을 선택하거나 원하는 크기를 입력할 수 있습니다.</li>
        <li><a href="/split">상세페이지 자르기</a>에서 절단 위치를 미리 보고, 긴 이미지를 여러 조각으로 나눠 ZIP으로 저장할 수 있습니다.</li>
      </ul>
    </section>
    <section>
      <h2>작동 방식</h2>
      <p>사진은 브라우저 안에서 처리합니다. 원본과 결과를 서버에 전송하지 않으며, 가입 없이 사용할 수 있습니다.</p>
      <p>저장할 때 사진 속 촬영 위치(GPS) 같은 메타데이터를 지웁니다(색상 정보는 유지).</p>
    </section>
    <section>
      <h2>운영자</h2>
      <p>{publicIdentity.operator}</p>
    </section>
  </div>
}
