import { renderToStaticMarkup } from 'react-dom/server'
import type { Plugin } from 'vite'
import { Header } from '../src/components/Header.tsx'
import { FaqSection } from '../src/components/FaqSection.tsx'
import { MarketGuides } from '../src/components/MarketGuides.tsx'
import { ToolNavigation } from '../src/components/ToolNavigation.tsx'
import { SiteFooter } from '../src/components/SiteFooter.tsx'
import { SiteInformation } from '../src/components/SiteInformation.tsx'
import { infoPageForPath, infoPages, type InfoPage } from '../src/site/infoPages.ts'
import { allToolPages, defaultSiteOrigin, faqStructuredData, notFoundPage, shareImage, shareImageAlt, toolPageForPath, toolPages } from '../src/site/pages.ts'
import type { MarketPage, SitePage, ToolPage } from '../src/types/site.ts'

const pages = [...allToolPages, ...infoPages]

function siteOrigin() {
  const url = new URL(process.env.FRAMEKIT_SITE_URL || defaultSiteOrigin)
  if ((url.protocol !== 'https:' && url.protocol !== 'http:') ||
    url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
    throw new Error('FRAMEKIT_SITE_URL must be an HTTP(S) site origin')
  }
  return url.origin
}

function structuredData(value: unknown) {
  return { __html: JSON.stringify(value).replace(/</g, '\\u003c') }
}

function renderPage(html: string, page: SitePage | ToolPage | MarketPage | InfoPage, origin: string) {
  const tool = 'id' in page ? page : undefined
  const info = 'section' in page ? page : undefined
  const notFound = page === notFoundPage
  const address = new URL(page.path, origin).href
  const head = renderToStaticMarkup(<>
    <title>{page.title}</title>
    <meta name="description" content={page.description} />
    {notFound ? <meta name="robots" content="noindex" /> : <>
      <link rel="canonical" href={address} />
      <meta property="og:url" content={address} />
    </>}
    <meta property="og:title" content={page.title} />
    <meta property="og:description" content={page.description} />
    <meta property="og:image" content={new URL(shareImage, origin).href} />
    <meta property="og:image:alt" content={shareImageAlt} />
    <meta name="twitter:title" content={page.title} />
    <meta name="twitter:description" content={page.description} />
    <meta name="twitter:image" content={new URL(shareImage, origin).href} />
    {tool && <script type="application/ld+json" id="app-data" dangerouslySetInnerHTML={structuredData({
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: page.heading,
      url: address,
      description: page.description,
      applicationCategory: 'MultimediaApplication',
      operatingSystem: 'Web',
      inLanguage: 'ko',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
    })} />}
    {tool && <script type="application/ld+json" id="faq-data" dangerouslySetInnerHTML={structuredData(faqStructuredData(tool.faq))} />}
  </>)
  const content = renderToStaticMarkup(<>
    <Header />
    <main className={info ? 'workbench site-information-page' : 'workbench'}>
      <div className="page-intro"><h1>{page.heading}</h1>{page.intro && <p>{page.intro}</p>}</div>
      {info ? <SiteInformation section={info.section} /> : <ToolNavigation current={tool?.id} />}
      {tool && <>
        <noscript>이미지를 처리하려면 브라우저에서 자바스크립트를 켜 주세요.</noscript>
        <MarketGuides page={tool} />
        <FaqSection faq={tool.faq} />
      </>}
    </main>
    <SiteFooter currentPath={page.path} />
  </>)
  if (!html.includes('<!-- framekit-head -->') || !html.includes('<!-- framekit-root -->')) {
    throw new Error('Missing Framekit HTML template slots')
  }
  return html.replace('<!-- framekit-head -->', () => head)
    .replace('<div id="root">', tool ? '<div id="root" data-tool>' : '<div id="root">')
    .replace('<!-- framekit-root -->', () => content)
}

const crawlerNames = ['Googlebot', 'Yeti', 'GPTBot', 'PerplexityBot', 'ClaudeBot', 'Google-Extended', '*']

export function sitePages(): Plugin {
  const origin = siteOrigin()
  function robots() {
    return crawlerNames.map(name => `User-agent: ${name}`).join('\n') + `\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`
  }

  function sitemap() {
    const entries = pages.map(page => `  <url><loc>${new URL(page.path, origin).href}</loc></url>`).join('\n')
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`
  }

  return {
    name: 'framekit-site-pages',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = new URL(request.url ?? '/', origin).pathname
        if (path !== '/robots.txt' && path !== '/sitemap.xml') return next()
        response.setHeader('Content-Type', path === '/robots.txt' ? 'text/plain; charset=utf-8' : 'application/xml; charset=utf-8')
        response.end(path === '/robots.txt' ? robots() : sitemap())
      })
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, context) {
        if (!context.server) return html
        const path = new URL(context.originalUrl ?? '/', origin).pathname
        return renderPage(html, toolPageForPath(path) ?? infoPageForPath(path) ?? notFoundPage, origin)
      },
    },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const entry = bundle['index.html']
        if (!entry || entry.type !== 'asset' || typeof entry.source !== 'string') {
          this.error('Expected the compiled index.html template')
        }
        const template = entry.source
        entry.source = renderPage(template, toolPages.compress, origin)
        for (const page of pages) {
          if (page.path === '/') continue
          this.emitFile({ type: 'asset', fileName: `${page.path.slice(1)}.html`, source: renderPage(template, page, origin) })
        }
        this.emitFile({ type: 'asset', fileName: '404.html', source: renderPage(template, notFoundPage, origin) })
        this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots() })
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap() })
      },
    },
  }
}
