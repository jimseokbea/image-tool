import assert from 'node:assert/strict'
import test from 'node:test'
import { markWhitespaceRows, splitRows } from '../src/engines/splitLayout.ts'

function whitespace(height, cuts) {
  const flags = new Uint8Array(height)
  for (const cut of cuts) flags.fill(1, cut - 3, cut + 3)
  return flags
}

test('moving several height-based cuts recomputes the next target and can add a piece', () => {
  const height = 8000
  const spec = { by: 'height', value: 2000 }
  const rows = splitRows(height, spec, whitespace(height, [1800, 3650, 5450, 7350]))
  assert.deepEqual(rows.map(row => row.top), [0, 1800, 3650, 5450, 7350])
  assert.ok(rows.every(row => row.height <= spec.value))
  assert.ok(rows.slice(1).every(row => row.cut === 'moved'))
  assert.equal(rows.reduce((total, row) => total + row.height, 0), height)
})

test('count-based cuts can move upward or downward and preserve count and spacing', () => {
  const height = 8000
  const rows = splitRows(height, { by: 'count', value: 4 }, whitespace(height, [2190, 3750, 6300]))
  assert.deepEqual(rows.map(row => row.top), [0, 2190, 3750, 6300])
  assert.ok(rows.every(row => row.height >= 1000))
  assert.equal(rows.length, 4)
})

test('fixed cuts and analysis with no whitespace keep the previous layout', () => {
  const spec = { by: 'count', value: 3 }
  const rows = splitRows(100, spec)
  assert.deepEqual(rows.map(row => [row.top, row.height]), [[0, 33], [33, 33], [66, 34]])
  assert.deepEqual(splitRows(100, spec, new Uint8Array(100)), rows)
  const atTarget = splitRows(100, spec, whitespace(100, [33]))
  assert.equal(atTarget[1].cut, 'whitespace')
  assert.equal(atTarget[2].cut, 'fixed')
})

test('search radius is capped at 300 and height-based cuts never move downward', () => {
  const spec = { by: 'height', value: 4000 }
  const rows = splitRows(9000, spec, whitespace(9000, [3699, 4001, 8010]))
  assert.deepEqual(rows.map(row => row.top), [0, 4000, 8000])
  assert.ok(rows.slice(1).every(row => row.cut === 'fixed'))
})

test('explicit wider search labels distant cuts and recomputes the next height after each move', () => {
  const height = 8000
  const spec = { by: 'height', value: 2000 }
  const flags = whitespace(height, [1600, 3200, 4800, 6400])
  const original = splitRows(height, spec, flags)
  assert.deepEqual(original.map(row => row.top), [0, 2000, 4000, 6000])
  const expanded = splitRows(height, spec, flags, 'expanded')
  assert.deepEqual(expanded.map(row => row.top), [0, 1600, 3200, 4800, 6400])
  assert.deepEqual(expanded.map(row => row.cut), ['start', 'expanded', 'expanded', 'expanded', 'expanded'])
  assert.ok(expanded.every(row => row.height <= spec.value))
  assert.equal(expanded.reduce((total, row) => total + row.height, 0), height)
})

test('wider search keeps nearby cuts and stops at the 600px upward limit', () => {
  const height = 12000
  const spec = { by: 'height', value: 4000 }
  const flags = whitespace(height, [3400, 3800, 7200, 11201])
  const rows = splitRows(height, spec, flags, 'expanded')
  assert.deepEqual(rows.map(row => row.top), [0, 3800, 7200, 11200])
  assert.deepEqual(rows.map(row => row.cut), ['start', 'moved', 'expanded', 'fixed'])
  const pastLimit = whitespace(height, [3399])
  assert.deepEqual(splitRows(height, spec, pastLimit, 'expanded'), splitRows(height, spec, pastLimit))
})

test('wider search preserves count mode and the 1,000-piece height limit', () => {
  const countSpec = { by: 'count', value: 4 }
  const flags = whitespace(8000, [1600, 2400, 3600, 4400, 5600, 6400])
  assert.deepEqual(splitRows(8000, countSpec, flags, 'expanded'), splitRows(8000, countSpec, flags))
  const height = 2000000
  const heightSpec = { by: 'height', value: 2000 }
  const extraPiece = whitespace(height, [1600])
  assert.equal(splitRows(height, heightSpec, extraPiece).length, 1000)
  assert.throws(() => splitRows(height, heightSpec, extraPiece, 'expanded'), /1,000/)
})

test('a gap needs six complete rows and tiny pieces remain valid', () => {
  const flags = new Uint8Array(100)
  flags.fill(1, 46, 51)
  const rows = splitRows(100, { by: 'count', value: 2 }, flags)
  assert.equal(rows[1].cut, 'fixed')
  assert.deepEqual(splitRows(7, { by: 'count', value: 7 }, new Uint8Array(7).fill(1)).map(row => row.height), Array(7).fill(1))
})

test('white, transparent, and noisy colored rows qualify while contrasting text rejects a row', () => {
  const width = 3
  const flags = new Uint8Array(6)
  const pixels = Uint8ClampedArray.from([
    255, 255, 255, 255, 252, 252, 254, 255, 246, 250, 255, 255,
    44, 90, 155, 255, 66, 91, 143, 255, 57, 110, 164, 255,
    44, 90, 155, 255, 69, 90, 155, 255, 57, 110, 164, 255,
    20, 90, 155, 0, 19, 5, 35, 0, 127, 9, 150, 0,
    210, 30, 80, 255, 210, 30, 80, 255, 10, 20, 30, 255,
  ])
  markWhitespaceRows(pixels, width, flags, 1)
  assert.deepEqual([...flags], [0, 1, 1, 0, 1, 0])
})

test('invalid settings and over 1,000 pieces are rejected', () => {
  assert.throws(() => splitRows(1010, { by: 'count', value: 1001 }), /1,000/)
  assert.throws(() => splitRows(1010, { by: 'height', value: 1 }), /1,000/)
  assert.throws(() => splitRows(100, { by: 'count', value: 101 }), /세로 픽셀/)
  assert.throws(() => splitRows(100, { by: 'height', value: 0 }), /정수/)
  const height = 10000
  assert.throws(() => splitRows(height, { by: 'height', value: 10 }, whitespace(height, [9])), /1,000/)
})
