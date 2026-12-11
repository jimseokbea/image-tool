import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { create as readFont } from 'fontkit'
import fontverter from 'fontverter'
import subsetFont from 'subset-font'
import { collectCharacters } from './font-characters.mjs'
import { checkNames, readNames, renameSubset } from './font-name-table.mjs'

const require = createRequire(import.meta.url)
const generated = new URL('../.framekit-font.local/', import.meta.url)
const source = await readFile(require.resolve('pretendard/dist/web/variable/woff2/PretendardVariable.woff2'))
const original = await fontverter.convert(source, 'sfnt')
const originalNames = readNames(original)
const requested = collectCharacters()
const characters = [...requested.keys()].sort((first, second) => first.codePointAt(0) - second.codePointAt(0))
const subset = await subsetFont(original, characters.join(''), {
  targetFormat: 'sfnt',
  preserveNameIds: [...new Set(originalNames.map(name => name.id))],
  // Keep normal shaping and the tabular numbers used in the UI.
  keepFeatures: ['ccmp', 'locl', 'rvrn', 'rlig', 'liga', 'clig', 'calt', 'kern', 'mark', 'mkmk', 'tnum'],
})
const output = await fontverter.convert(renameSubset(subset, originalNames), 'woff2')
checkNames(await fontverter.convert(output, 'sfnt'), originalNames)

const font = readFont(output)
const coverage = new Set(font.characterSet)
const included = []
const missing = []
for (const character of characters) {
  const code = character.codePointAt(0)
  const unicode = `U+${code.toString(16).toUpperCase().padStart(4, '0')}`
  if (coverage.has(code)) included.push(unicode)
  else missing.push(`${JSON.stringify(character)} (${unicode}, ${[...requested.get(character)].join(', ')})`)
}
if (missing.length) console.warn(`[Framekit UI] Missing glyphs. The browser will use the fallback fonts.\n${missing.join('\n')}`)
if (!included.length) throw new Error('Framekit UI font subset has no covered characters')

await mkdir(generated, { recursive: true })
await writeFile(new URL('framekit-ui.woff2', generated), output)
await writeFile(new URL('framekit-ui.css', generated), `@font-face {
  font-family: "Framekit UI";
  font-style: normal;
  font-weight: 45 920;
  font-display: swap;
  src: url("./framekit-ui.woff2") format("woff2");
  unicode-range: ${included.join(',')};
}\n`)
console.log(`[Framekit UI] ${included.length} characters, ${output.length} bytes. OFL metadata checked (name IDs 0, 13, 14).`)
