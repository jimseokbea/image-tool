import assert from 'node:assert/strict'
import test from 'node:test'
import { encodeToTarget } from '../src/engines/targetSize.ts'
import { formatBytes, isValidMaxBytes, resolveByteLimit } from '../src/engines/byteLimits.ts'

const maxBytes = 50_000

test('market limits accept exact decimal KB and cannot be removed or exceeded', () => {
  const cap = 1_000_000
  assert.equal(resolveByteLimit('none'), undefined)
  assert.equal(resolveByteLimit('none', cap), null)
  assert.equal(resolveByteLimit(2_000_000, cap), null)
  for (const kb of ['', '49.999', '1000.001', '1000.0001', 'Infinity']) {
    assert.equal(resolveByteLimit({ customKB: kb }, cap), null)
  }
  for (const [kb, bytes] of [['50', 50_000], ['65.006', 65_006], ['1000', cap]]) {
    assert.equal(resolveByteLimit({ customKB: kb }, cap), bytes)
  }
  assert.equal(formatBytes(cap + 1, { limit: cap }), '1,000,001바이트')
  assert.equal(formatBytes(50_005, { limit: 50_006 }), '50,005바이트')
})

test('formats file sizes and exact caps in decimal units', () => {
  assert.equal(formatBytes(3_190_497), '3.19MB')
  assert.equal(formatBytes(139), '139바이트')
  assert.equal(formatBytes(1_000_000, { exact: true }), '1MB')
  assert.equal(formatBytes(124_762, { exact: true }), '124.762KB')
})
const blob = (size) => ({ size })

test('uses decimal bytes and accepts only safe integer limits at or above 50 kB', () => {
  assert.equal(isValidMaxBytes(50_000), true)
  for (const invalid of [49_999, 50_000.5, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(isValidMaxBytes(invalid), false)
  }
})

test('returns the first encode when it meets the limit exactly', async () => {
  const calls = []
  const result = await encodeToTarget('webp', 86, maxBytes, async (quality) => {
    calls.push(quality)
    return blob(maxBytes)
  })
  assert.deepEqual(calls, [86])
  assert.equal(result.qualityUsed, 86)
  assert.equal(result.blob.size, maxBytes)
})

test('finds every highest fitting quality from 40 through 99 in at most seven encodes', async () => {
  for (const format of ['jpeg', 'webp']) {
    for (let threshold = 40; threshold < 100; threshold++) {
      const calls = []
      const result = await encodeToTarget(format, 100, maxBytes, async (quality) => {
        calls.push(quality)
        return blob(quality <= threshold ? maxBytes : maxBytes + 1)
      })
      assert.equal(result.qualityUsed, threshold)
      assert.equal(result.blob.size, maxBytes)
      assert.equal(calls[0], 100)
      assert.ok(calls.length <= 7)
      assert.equal(new Set(calls).size, calls.length)
    }
  }
})

test('checks the quality floor before returning measured failure details', async () => {
  const calls = []
  const result = await encodeToTarget('jpeg', 100, maxBytes, async (quality) => {
    calls.push(quality)
    return blob(maxBytes + 101 - quality)
  })
  assert.deepEqual(result, { measuredBytes: 50_061 })
  assert.ok(calls.includes(40))
  assert.ok(calls.length <= 7)
})

test('uses measured size estimates to reach a middle threshold within four encodes', async () => {
  const calls = []
  const result = await encodeToTarget('webp', 70, 62_000, async (quality) => {
    calls.push(quality)
    return blob(quality * 1000)
  })
  assert.equal(result.qualityUsed, 62)
  assert.ok(calls.length >= 3 && calls.length <= 4)
})

test('uses one encode when the selected quality is already at the floor', async () => {
  const calls = []
  const result = await encodeToTarget('webp', 40, maxBytes, async (quality) => {
    calls.push(quality)
    return blob(maxBytes + 25)
  })
  assert.deepEqual(calls, [40])
  assert.deepEqual(result, { measuredBytes: maxBytes + 25 })
})

test('keeps the first selected quality and searches integer qualities on retry', async () => {
  const calls = []
  const result = await encodeToTarget('jpeg', 40.5, maxBytes, async (quality) => {
    calls.push(quality)
    return blob(quality <= 40 ? maxBytes - 1 : maxBytes + 1)
  })
  assert.deepEqual(calls, [40.5, 40])
  assert.equal(result.qualityUsed, 40)
})

test('evaluates an eligible original before doing extra encodes', async () => {
  const original = blob(maxBytes)
  let calls = 0
  const result = await encodeToTarget('webp', 90, maxBytes, async () => {
    calls++
    return blob(maxBytes + 1)
  }, async () => original)
  assert.deepEqual(result, { blob: original, keptOriginal: true })
  assert.equal(calls, 1)
})

test('checks the original size and encodes PNG just once', async () => {
  let calls = 0
  const result = await encodeToTarget('png', 80, maxBytes, async () => {
    calls++
    return blob(maxBytes + 1)
  }, async () => blob(maxBytes + 2))
  assert.deepEqual(result, { measuredBytes: maxBytes + 1 })
  assert.equal(calls, 1)
})

test('accepts a PNG exactly at the limit after one encode', async () => {
  const calls = []
  const result = await encodeToTarget('png', 35, maxBytes, async (quality) => {
    calls.push(quality)
    return blob(maxBytes)
  })
  assert.deepEqual(calls, [35])
  assert.equal(result.blob.size, maxBytes)
})
