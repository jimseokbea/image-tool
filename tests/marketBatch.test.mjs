import assert from 'node:assert/strict'
import test from 'node:test'
import JSZip from 'jszip'
import { groupImages, jobOptions } from '../src/engines/marketBatch.ts'
import { createImageArchive } from '../src/engines/imageArchive.ts'
import { marketResizePresets } from '../src/engines/resizePresets.ts'

const sources = ['1', '2'].map(id => ({ id, file: new File([id], '상품.jpg') }))
const options = { format: 'jpeg', quality: 80, keepOriginal: true, maxWidth: 0 }

test('each source gets independent jobs with the preset dimensions and byte limits', () => {
  const ids = marketResizePresets.map(preset => preset.id)
  const jobs = groupImages(sources, ids).flatMap(group => group.jobs)
  assert.equal(new Set(jobs.map(job => job.id)).size, sources.length * ids.length)
  for (const job of jobs) {
    const preset = marketResizePresets.find(preset => preset.market.name === job.target.name)
    const actual = jobOptions(job, options)
    assert.deepEqual(actual.resize, { mode: 'contain', width: preset.width, height: preset.height })
    assert.equal(actual.maxBytes, preset.market.maxBytes)
    assert.equal(actual.keepOriginal, false)
  }
})

test('only selected markets run and partial results do not overwrite other jobs', () => {
  const selected = ['market-ssg', 'market-ably']
  const state = { '1:market-ssg': { status: 'done' }, '2:market-ably': { status: 'error' } }
  const groups = groupImages(sources, selected, state)
  assert.deepEqual(groups.map(group => group.jobs.map(job => job.status)), [['done', 'ready'], ['ready', 'error']])
  assert.deepEqual(groups[0].jobs.map(job => job.target.width), [1200, 1000])
  assert.equal(groupImages(sources, [])[0].jobs.length, 0)
  const [single] = groupImages(sources, null, state)[0].jobs
  assert.equal(single.id, '1')
  assert.equal(jobOptions(single, options), options)
})

test('ZIP keeps original names across folders and resolves duplicates inside each folder', async () => {
  // JSZip accepts byte arrays in Node, where the browser FileReader is unavailable.
  const files = ['쿠팡', '스마트스토어'].flatMap(folder =>
    ['상품.jpg', '상품.JPG', '상품 (1).jpg'].map((filename, i) => ({ folder, filename, blob: Uint8Array.of(i) })))
  const archive = await createImageArchive(files)
  const zip = await JSZip.loadAsync(await archive.arrayBuffer())
  assert.equal(zip.file(/./).length, 6)
  for (const folder of ['쿠팡', '스마트스토어']) {
    assert.ok(zip.file(folder + '/상품.jpg'))
    assert.ok(zip.file(folder + '/상품 (1).jpg'))
    assert.deepEqual(await zip.file(folder + '/상품 (2).JPG').async('uint8array'), Uint8Array.of(1))
  }
})

test('ordinary ZIPs stay flat and cannot take folders from input file names', async () => {
  const archive = await createImageArchive([{ filename: 'a/b.jpg', blob: Uint8Array.of(1) }])
  const zip = await JSZip.loadAsync(await archive.arrayBuffer())
  assert.deepEqual(Object.keys(zip.files), ['a_b.jpg'])
})
