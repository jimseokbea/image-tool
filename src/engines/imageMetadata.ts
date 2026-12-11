import type { ExportFormat } from '../types/image'

type ByteRange = { start: number; end: number }

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10]
const PNG_METADATA = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt'])
const WEBP_METADATA_FLAGS = 0x0c
const WEBP_ANIMATION_FLAG = 0x02
const WEBP_ALPHA_FLAG = 0x10
const WEBP_ICC_FLAG = 0x20

const PNG_CRC_TABLE = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0)
  return value
})

function viewOf(bytes: Uint8Array) {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
}

function fourCC(bytes: Uint8Array, offset: number) {
  return String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3])
}

function omit(ranges: ByteRange[], start: number, end: number) {
  const previous = ranges[ranges.length - 1]
  if (previous?.end === start) previous.end = end
  else ranges.push({ start, end })
}

function withoutRanges<T extends ArrayBufferLike>(bytes: Uint8Array<T>, ranges: ByteRange[]) {
  if (!ranges.length) return bytes

  const removedLength = ranges.reduce((total, { start, end }) => total + end - start, 0)
  const output = new Uint8Array(bytes.length - removedLength)
  let read = 0
  let write = 0
  for (const { start, end } of ranges) {
    output.set(bytes.subarray(read, start), write)
    write += start - read
    read = end
  }
  output.set(bytes.subarray(read), write)
  return output
}

// Orientation belongs to IFD0. An invalid IFD or ambiguous tag cannot prove the visual orientation is unchanged.
function hasDefaultOrientation(bytes: Uint8Array) {
  if (bytes.length < 8) return false
  const little = bytes[0] === 0x49 && bytes[1] === 0x49
  if (!little && (bytes[0] !== 0x4d || bytes[1] !== 0x4d)) return false

  const view = viewOf(bytes)
  if (view.getUint16(2, little) !== 42) return false
  const ifd = view.getUint32(4, little)
  if (ifd < 8 || ifd > bytes.length - 6) return false
  const entryCount = view.getUint16(ifd, little)
  const entriesEnd = ifd + 2 + entryCount * 12
  if (entriesEnd > bytes.length - 4) return false

  let sawOrientation = false
  for (let offset = ifd + 2; offset < entriesEnd; offset += 12) {
    if (view.getUint16(offset, little) !== 0x0112) continue
    if (sawOrientation || view.getUint16(offset + 2, little) !== 3 ||
        view.getUint32(offset + 4, little) !== 1 || view.getUint16(offset + 8, little) !== 1) return false
    sawOrientation = true
  }
  return true
}

function hasDefaultExifOrientation(bytes: Uint8Array) {
  // JPEG requires this identifier, and some WebP writers also include it.
  if (fourCC(bytes, 0) === 'Exif') {
    return bytes[4] === 0 && bytes[5] === 0 && hasDefaultOrientation(bytes.subarray(6))
  }
  return hasDefaultOrientation(bytes)
}

function jpegMetadata(bytes: Uint8Array) {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null

  const view = viewOf(bytes)
  const ranges: ByteRange[] = []
  let offset = 2
  let sawFrame = false
  let sawScan = false
  let inScan = false

  while (offset < bytes.length) {
    if (inScan) {
      offset = bytes.indexOf(0xff, offset)
      if (offset === -1) return null
    }
    if (bytes[offset] !== 0xff) return null

    const start = offset
    while (bytes[offset] === 0xff) offset++
    if (offset >= bytes.length) return null
    const marker = bytes[offset++]
    // Stuffed 0xff bytes and restart markers belong to the scan data.
    if (inScan && (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7))) continue
    inScan = false
    if (marker === 0xd9) return sawScan && offset === bytes.length ? ranges : null
    if (marker === 0x01) continue
    if (marker < 0xc0 || (marker >= 0xd0 && marker <= 0xd8) || offset + 2 > bytes.length) return null

    const size = view.getUint16(offset)
    const data = offset + 2
    const end = offset + size
    if (size < 2 || end > bytes.length) return null

    if (marker === 0xe1) {
      if (size >= 6 && fourCC(bytes, data) === 'Exif' && !hasDefaultExifOrientation(bytes.subarray(data, end))) return null
      omit(ranges, start, end)
    } else if (marker === 0xda) {
      const components = bytes[data]
      if (!sawFrame || !components || size !== 6 + components * 2) return null
      sawScan = true
      inScan = true
    } else if (marker < 0xd0 && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      const components = bytes[data + 5]
      if (!components || size !== 8 + components * 3) return null
      sawFrame = true
    }
    offset = end
  }
  return null
}

function pngCrc(bytes: Uint8Array, start: number, end: number) {
  let crc = -1
  for (let offset = start; offset < end; offset++) {
    crc = (crc >>> 8) ^ PNG_CRC_TABLE[(crc ^ bytes[offset]) & 0xff]
  }
  return (~crc) >>> 0
}

function pngMetadata(bytes: Uint8Array) {
  if (!PNG_SIGNATURE.every((byte, offset) => bytes[offset] === byte)) return null

  const view = viewOf(bytes)
  const ranges: ByteRange[] = []
  let idatLength = 0
  let sawIdat = false
  let pastIdat = false

  for (let offset = PNG_SIGNATURE.length; offset + 12 <= bytes.length;) {
    const size = view.getUint32(offset)
    const data = offset + 8
    const crc = data + size
    const end = crc + 4
    if (size > 0x7fffffff || end > bytes.length || view.getUint32(crc) !== pngCrc(bytes, offset + 4, crc)) return null

    const type = fourCC(bytes, offset + 4)
    if (offset === PNG_SIGNATURE.length) {
      if (type !== 'IHDR' || size !== 13 || view.getUint32(data) === 0 || view.getUint32(data + 4) === 0) return null
    } else if (type === 'IEND') {
      return size === 0 && idatLength > 0 && end === bytes.length ? ranges : null
    } else if (type === 'IDAT') {
      if (pastIdat) return null
      sawIdat = true
      idatLength += size
    } else {
      if (!/^[A-Za-z]{2}[A-Z][A-Za-z]$/.test(type)) return null
      if (type[0] === type[0].toUpperCase() && (type !== 'PLTE' || sawIdat)) return null
      if (sawIdat) pastIdat = true
      if (PNG_METADATA.has(type)) {
        if (type === 'eXIf' && !hasDefaultOrientation(bytes.subarray(data, crc))) return null
        omit(ranges, offset, end)
      }
    }
    offset = end
  }
  return null
}

function webpChunk(bytes: Uint8Array, view: DataView, offset: number, limit: number) {
  if (offset + 8 > limit) return null
  const type = fourCC(bytes, offset)
  const size = view.getUint32(offset + 4, true)
  const data = offset + 8
  const end = data + size + (size % 2)
  if (end > limit || (size % 2 && bytes[end - 1] !== 0)) return null
  return { type, size, data, end }
}

function isWebpBitstream(type: string) {
  return type === 'VP8 ' || type === 'VP8L'
}

function validWebpBitstream(bytes: Uint8Array, type: string, data: number, size: number) {
  if (type === 'VP8L') return size >= 5 && bytes[data] === 0x2f && (bytes[data + 4] & 0xe0) === 0
  return size >= 10 && (bytes[data] & 1) === 0 && bytes[data + 3] === 0x9d &&
    bytes[data + 4] === 0x01 && bytes[data + 5] === 0x2a
}

function validWebpFrame(bytes: Uint8Array, view: DataView, data: number, size: number, flags: number) {
  if (size < 16 || (bytes[data + 15] & 0xfc) !== 0) return false
  const limit = data + size
  let alpha = false
  let image = false

  for (let offset = data + 16; offset < limit;) {
    const chunk = webpChunk(bytes, view, offset, limit)
    if (!chunk) return false
    const { type, size, data, end } = chunk
    if (type === 'ALPH') {
      if (alpha || image || size < 2 || !(flags & WEBP_ALPHA_FLAG)) return false
      alpha = true
    } else if (isWebpBitstream(type)) {
      if (image || (alpha && type === 'VP8L') || !validWebpBitstream(bytes, type, data, size)) return false
      image = true
    } else if (!image || ['EXIF', 'XMP ', 'VP8X', 'ICCP', 'ANIM', 'ANMF'].includes(type)) {
      return false
    }
    offset = end
  }
  return image
}

function stripWebp<T extends ArrayBufferLike>(bytes: Uint8Array<T>) {
  if (bytes.length < 12 || fourCC(bytes, 0) !== 'RIFF' || fourCC(bytes, 8) !== 'WEBP') return null
  const view = viewOf(bytes)
  if (view.getUint32(4, true) !== bytes.length - 8) return null

  const ranges: ByteRange[] = []
  let flags = 0
  let extended = false
  let profile = false
  let alpha = false
  let animation = false
  let image = false

  for (let offset = 12; offset < bytes.length;) {
    const chunk = webpChunk(bytes, view, offset, bytes.length)
    if (!chunk) return null
    const { type, size, data, end } = chunk

    if (type === 'VP8X') {
      if (offset !== 12 || size !== 10 || (bytes[data] & 0xc1) !== 0 ||
          bytes[data + 1] || bytes[data + 2] || bytes[data + 3]) return null
      extended = true
      flags = bytes[data]
    } else if (type === 'EXIF' || type === 'XMP ') {
      if (!extended || (type === 'EXIF' && !hasDefaultExifOrientation(bytes.subarray(data, data + size)))) return null
      omit(ranges, offset, end)
    } else if (type === 'ICCP') {
      if (!(flags & WEBP_ICC_FLAG) || profile || alpha || animation || image || !size) return null
      profile = true
    } else if (type === 'ANIM') {
      if (!(flags & WEBP_ANIMATION_FLAG) || animation || size !== 6) return null
      animation = true
    } else if (type === 'ANMF') {
      if (!animation || !validWebpFrame(bytes, view, data, size, flags)) return null
      image = true
    } else if (type === 'ALPH') {
      if (!(flags & WEBP_ALPHA_FLAG) || (flags & WEBP_ANIMATION_FLAG) || alpha || image || size < 2) return null
      alpha = true
    } else if (isWebpBitstream(type)) {
      if ((flags & WEBP_ANIMATION_FLAG) || image || (alpha && type === 'VP8L') ||
          (!extended && offset !== 12) || !validWebpBitstream(bytes, type, data, size)) return null
      image = true
    } else if (!extended) {
      return null
    }
    offset = end
  }
  if (!image || profile !== Boolean(flags & WEBP_ICC_FLAG)) return null
  if (!ranges.length) return flags & WEBP_METADATA_FLAGS ? null : bytes

  const output = withoutRanges(bytes, ranges)
  viewOf(output).setUint32(4, output.length - 8, true)
  // VP8X is first, immediately after the RIFF and VP8X chunk headers.
  output[20] &= ~WEBP_METADATA_FLAGS
  return output
}

// Returning null lets the caller use its already encoded pixels when stripping is unsafe.
export function stripImageMetadata<T extends ArrayBufferLike>(bytes: Uint8Array<T>, format: ExportFormat) {
  if (format === 'webp') return stripWebp(bytes)
  const ranges = format === 'jpeg' ? jpegMetadata(bytes) : pngMetadata(bytes)
  return ranges && withoutRanges(bytes, ranges)
}
