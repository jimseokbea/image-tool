import assert from 'node:assert/strict'
import test from 'node:test'
import { allToolPages, appStructuredData, defaultSiteOrigin, multiMarketPage, toolPageForPath, toolPages } from '../src/site/pages.ts'
import { groupImages, initialMarketIds } from '../src/engines/marketBatch.ts'

test('the multi-market landing page has a unique route and independent metadata', () => {
  const path = '/resize/multi-market'
  assert.equal(allToolPages.filter(page => page.path === path).length, 1)
  assert.equal(toolPageForPath(path), multiMarketPage)
  assert.equal(toolPageForPath(path + '/'), multiMarketPage)
  assert.equal(toolPageForPath('/resize'), toolPages.resize)
  for (const field of ['title', 'heading', 'description']) {
    assert.notEqual(multiMarketPage[field], toolPages.resize[field])
  }
  const url = defaultSiteOrigin + path
  const data = appStructuredData(multiMarketPage, url)
  assert.equal(data.url, url)
  assert.equal(data.name, multiMarketPage.heading)
  assert.equal(data.description, multiMarketPage.description)
})

test('direct entry targets Coupang and Smart Store, and a market entry preserves its preset', () => {
  const [group] = groupImages([{ id: '1', file: new File([], 'product.jpg') }], initialMarketIds())
  assert.deepEqual(group.jobs.map(job => job.target.name), ['쿠팡', '스마트스토어'])
  assert.deepEqual(initialMarketIds('market-11st'), ['market-11st', 'market-smartstore'])
  assert.deepEqual(initialMarketIds('market-smartstore'), ['market-smartstore', 'market-coupang'])
})
