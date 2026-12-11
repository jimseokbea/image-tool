import assert from 'node:assert/strict'
import test from 'node:test'
import { deflateSync } from 'node:zlib'
import { stripImageMetadata } from '../src/engines/imageMetadata.ts'

const bytes = (...values) => Buffer.from(values)
const text = (value) => Buffer.from(value, 'ascii')
const join = (...parts) => Buffer.concat(parts)
const exact = (actual, expected) => assert.deepEqual(actual && Buffer.from(actual), expected)

function exif(orientation, little = true) {
  const tiff = Buffer.alloc(orientation === undefined ? 14 : 26)
  const u16 = little ? 'writeUInt16LE' : 'writeUInt16BE'
  const u32 = little ? 'writeUInt32LE' : 'writeUInt32BE'
  tiff.write(little ? 'II' : 'MM')
  tiff[u16](42, 2)
  tiff[u32](8, 4)
  if (orientation !== undefined) {
    tiff[u16](1, 8)
    tiff[u16](0x0112, 10)
    tiff[u16](3, 12)
    tiff[u32](1, 14)
    tiff[u16](orientation, 18)
  }
  return tiff
}

const soi = bytes(0xff, 0xd8)
const eoi = bytes(0xff, 0xd9)
function jpegSegment(marker, data) {
  const header = Buffer.alloc(4)
  header.set([0xff, marker])
  header.writeUInt16BE(data.length + 2, 2)
  return join(header, data)
}
const frame = jpegSegment(0xc2, bytes(8, 0, 1, 0, 1, 1, 1, 0x11, 0))
const scan = jpegSegment(0xda, bytes(1, 1, 0, 0, 0, 0))
const entropy = bytes(0x11, 0xff, 0, 0xe1, 0xff, 0xd0, 0x22)
const jpegExif = (orientation, little) => jpegSegment(0xe1, join(text('Exif\0\0'), exif(orientation, little)))

test('JPEG removes APP1 across scans and preserves APP2 and entropy bytes', () => {
  const icc = jpegSegment(0xe2, text('ICC_PROFILE\0\x01\x01profile'))
  const xmp = jpegSegment(0xe1, text('http://ns.adobe.com/xap/1.0/\0metadata'))
  const input = join(soi, jpegExif(1), icc, frame, scan, entropy, xmp, jpegExif(undefined, false), scan, entropy, eoi)
  exact(stripImageMetadata(input, 'jpeg'), join(soi, icc, frame, scan, entropy, scan, entropy, eoi))
})

test('JPEG sends rotated, ambiguous, and malformed originals to re-encoding', () => {
  const invalidOrientationType = jpegExif(1)
  invalidOrientationType[22] = 4
  const invalidHeader = jpegExif(1)
  invalidHeader[14] = 0xff
  const conflictingOrientation = join(jpegExif(1), jpegExif(8))
  for (const metadata of [jpegExif(2), jpegExif(6, false), jpegExif(0), invalidOrientationType, invalidHeader, conflictingOrientation]) {
    assert.equal(stripImageMetadata(join(soi, metadata, frame, scan, entropy, eoi), 'jpeg'), null)
  }
  for (const input of [join(soi, frame, scan, entropy), join(soi, frame, scan, entropy, eoi, text('trailer')), join(soi, bytes(0xff, 0xe1, 0x00, 0x3f), eoi)]) {
    assert.equal(stripImageMetadata(input, 'jpeg'), null)
  }
})

const pngSignature = bytes(137, 80, 78, 71, 13, 10, 26, 10)
function pngChunk(type, data = Buffer.alloc(0)) {
  const size = Buffer.alloc(4)
  size.writeUInt32BE(data.length)
  const content = join(text(type), data)
  const crc = Buffer.alloc(4)
  let value = -1
  for (const byte of content) {
    value ^= byte
    for (let i = 0; i < 8; i++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0)
  }
  crc.writeUInt32BE((~value) >>> 0)
  return join(size, content, crc)
}
const ihdr = pngChunk('IHDR', bytes(0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0))
const idat = pngChunk('IDAT', deflateSync(bytes(0, 10, 30, 40, 170)))
const iend = pngChunk('IEND')

test('PNG removes EXIF and all text variants while preserving pixel and color chunks', () => {
  for (const profile of [pngChunk('iCCP', join(text('profile'), bytes(0, 0), deflateSync(text('colors')))), pngChunk('sRGB', bytes(0))]) {
    const gamma = pngChunk('gAMA', bytes(0, 0, 0xb1, 0x8f))
    const input = join(pngSignature, ihdr, gamma, profile, pngChunk('eXIf', exif(1)), pngChunk('tEXt', text('author\0name')),
      pngChunk('iTXt', text('description\0\0\0\0\0name')), idat, pngChunk('zTXt', join(text('author\0'), bytes(0), deflateSync(text('name')))), iend)
    exact(stripImageMetadata(input, 'png'), join(pngSignature, ihdr, gamma, profile, idat, iend))
  }
})

test('PNG rejects invalid CRC, truncation, and rotated EXIF', () => {
  const valid = join(pngSignature, ihdr, idat, iend)
  const badCrc = Buffer.from(valid)
  badCrc[badCrc.length - 1] ^= 1
  for (const input of [valid.subarray(0, -1), badCrc, join(pngSignature, ihdr, pngChunk('eXIf', exif(6)), idat, iend),
    join(pngSignature, ihdr, idat, pngChunk('tEXt', text('key\0value')), idat, iend)]) {
    assert.equal(stripImageMetadata(input, 'png'), null)
  }
})

function webpChunk(type, data) {
  const size = Buffer.alloc(4)
  size.writeUInt32LE(data.length)
  return join(text(type), size, data, data.length % 2 ? bytes(0) : Buffer.alloc(0))
}
function webp(...chunks) {
  const payload = join(text('WEBP'), ...chunks)
  const size = Buffer.alloc(4)
  size.writeUInt32LE(payload.length)
  return join(text('RIFF'), size, payload)
}
const vp8x = (flags) => webpChunk('VP8X', bytes(flags, 0, 0, 0, 0, 0, 0, 0, 0, 0))
const vp8 = webpChunk('VP8 ', bytes(0x10, 0, 0, 0x9d, 1, 0x2a, 1, 0, 1, 0, 0))
const vp8l = webpChunk('VP8L', bytes(0x2f, 0, 0, 0, 0, 0))
const alpha = webpChunk('ALPH', bytes(0, 10))
const anim = webpChunk('ANIM', Buffer.alloc(6))
const anmf = (...contents) => webpChunk('ANMF', join(Buffer.alloc(16), ...contents))

test('WebP updates RIFF size and flags without changing profile, alpha, or animation chunks', () => {
  const profile = webpChunk('ICCP', bytes(1, 2, 3))
  const exifChunk = webpChunk('EXIF', join(text('Exif\0\0'), exif(1, false)))
  const xmp = webpChunk('XMP ', text('odd'))
  for (const [flags, frames] of [[0x30, [alpha, vp8]], [0x32, [anim, anmf(alpha, vp8), anmf(vp8l)]]]) {
    const input = webp(vp8x(flags | 0x0c), profile, ...frames, exifChunk, xmp)
    exact(stripImageMetadata(input, 'webp'), webp(vp8x(flags), profile, ...frames))
  }
})

test('WebP rejects inconsistent RIFF framing, missing padding, and rotated EXIF', () => {
  const valid = webp(vp8x(0x08), vp8l, webpChunk('EXIF', exif(1)))
  const badPadding = webp(vp8x(0x04), vp8l, webpChunk('XMP ', text('odd')))
  badPadding[badPadding.length - 1] = 0xff
  const missingPadding = Buffer.from(webp(vp8x(0x04), vp8l, webpChunk('XMP ', text('odd'))).subarray(0, -1))
  missingPadding.writeUInt32LE(missingPadding.length - 8, 4)
  for (const input of [valid.subarray(0, -1), badPadding, missingPadding, webp(vp8x(0x08), vp8l, webpChunk('EXIF', exif(6))),
    webp(vp8x(2), anim, anmf(vp8l, webpChunk('EXIF', exif(1))))]) {
    assert.equal(stripImageMetadata(input, 'webp'), null)
  }
})

test('valid metadata-free input is returned directly, including byte views', () => {
  const jpeg = join(soi, frame, scan, entropy, eoi)
  const png = join(pngSignature, ihdr, idat, iend)
  const wrapped = join(bytes(0), webp(vp8l), bytes(0)).subarray(1, -1)
  for (const [format, input] of [['jpeg', jpeg], ['png', png], ['webp', wrapped]]) {
    assert.equal(stripImageMetadata(input, format), input)
  }
  assert.equal(stripImageMetadata(jpeg, 'png'), null)
})
