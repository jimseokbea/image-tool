const metadataIds = new Set([0, 7, 9, 13, 14])

function tableEntry(font, tag) {
  const count = font.readUInt16BE(4)
  for (let index = 0; index < count; index++) {
    const entry = 12 + index * 16
    if (font.toString('ascii', entry, entry + 4) === tag) return entry
  }
  throw new Error(`Missing font table: ${tag}`)
}

export function readNames(font) {
  const entry = tableEntry(font, 'name')
  const table = font.readUInt32BE(entry + 8)
  if (font.readUInt16BE(table) !== 0) throw new Error('Expected a format 0 name table')
  const count = font.readUInt16BE(table + 2)
  const storage = table + font.readUInt16BE(table + 4)
  return Array.from({ length: count }, (_, index) => {
    const start = table + 6 + index * 12
    const platform = font.readUInt16BE(start)
    const encoding = font.readUInt16BE(start + 2)
    const language = font.readUInt16BE(start + 4)
    const id = font.readUInt16BE(start + 6)
    const length = font.readUInt16BE(start + 8)
    const offset = storage + font.readUInt16BE(start + 10)
    return { platform, encoding, language, id, bytes: font.subarray(offset, offset + length) }
  })
}

export function nameText({ platform, bytes }) {
  return platform === 0 || platform === 3
    ? Buffer.from(bytes).swap16().toString('utf16le')
    : bytes.toString('latin1')
}

function rename(name) {
  const original = nameText(name)
  const compact = name.id === 3 || name.id === 6 || name.id === 20 || name.id === 25 || name.id >= 256
  const text = original.replace(/Pretendard(?:[ -]?Variable)?/gi, compact ? 'FramekitUI' : 'Framekit UI')
  if (text === original) return name
  const unicode = name.platform === 0 || name.platform === 3
  return { ...name, bytes: unicode ? Buffer.from(text, 'utf16le').swap16() : Buffer.from(text, 'latin1') }
}

function checksum(buffer) {
  let total = 0
  for (let offset = 0; offset < buffer.length; offset += 4) {
    total = (total + buffer.readUInt32BE(offset)) >>> 0
  }
  return total
}

const align4 = length => Math.ceil(length / 4) * 4

export function renameSubset(font, originalNames) {
  const keptMetadata = originalNames.filter(name => metadataIds.has(name.id))
  const names = [
    ...readNames(font).filter(name => !metadataIds.has(name.id)).map(rename),
    ...keptMetadata,
  ].sort((first, second) => first.platform - second.platform || first.encoding - second.encoding ||
    first.language - second.language || first.id - second.id)

  const storage = 6 + names.length * 12
  const length = storage + names.reduce((total, name) => total + name.bytes.length, 0)
  const table = Buffer.alloc(align4(length))
  table.writeUInt16BE(names.length, 2)
  table.writeUInt16BE(storage, 4)
  let cursor = 0
  for (const [index, name] of names.entries()) {
    const row = 6 + index * 12
    table.writeUInt16BE(name.platform, row)
    table.writeUInt16BE(name.encoding, row + 2)
    table.writeUInt16BE(name.language, row + 4)
    table.writeUInt16BE(name.id, row + 6)
    table.writeUInt16BE(name.bytes.length, row + 8)
    table.writeUInt16BE(cursor, row + 10)
    name.bytes.copy(table, storage + cursor)
    cursor += name.bytes.length
  }

  const tableOffset = align4(font.length)
  const result = Buffer.alloc(tableOffset + table.length)
  font.copy(result)
  table.copy(result, tableOffset)
  const nameEntry = tableEntry(font, 'name')
  result.writeUInt32BE(checksum(table), nameEntry + 4)
  result.writeUInt32BE(tableOffset, nameEntry + 8)
  result.writeUInt32BE(length, nameEntry + 12)

  // The TrueType whole-font checksum treats head.checkSumAdjustment as zero.
  const adjustment = font.readUInt32BE(tableEntry(font, 'head') + 8) + 8
  result.writeUInt32BE(0, adjustment)
  result.writeUInt32BE((0xb1b0afba - checksum(result)) >>> 0, adjustment)
  return result
}

export function checkNames(font, source) {
  const names = readNames(font)
  if (!names.some(name => name.id === 1 && nameText(name) === 'Framekit UI') ||
    names.some(name => !metadataIds.has(name.id) && /Pretendard/i.test(nameText(name)))) {
    throw new Error('Generated font contains an invalid family or reserved font name')
  }
  for (const id of [0, 13, 14]) {
    const originals = source.filter(name => name.id === id)
    if (!originals.length || !originals.every(original => names.some(name =>
      name.id === original.id && name.platform === original.platform && name.encoding === original.encoding &&
      name.language === original.language && name.bytes.equals(original.bytes)))) {
      throw new Error(`Generated font lost original name ID ${id}`)
    }
  }
}
