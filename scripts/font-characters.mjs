import { globSync, readFileSync } from 'node:fs'
import { parse as parseCode } from '@babel/parser'
import { parse as parseHtml } from 'parse5'

const hiddenTags = new Set(['script', 'style', 'template'])
const textAttributes = new Set(['alt', 'aria-label', 'placeholder', 'title'])
const exclude = path => path.split(/[\\/]/).some(part =>
  part.startsWith('.') || part === 'node_modules' || part === 'dist' || part === 'dist-ssr')

function collectHtml(node, add) {
  if (node.tagName === 'script' && node.attrs?.some(attr => attr.value === 'application/ld+json')) {
    const json = JSON.parse(node.childNodes.map(child => child.value).join(''))
    const faq = Array.isArray(json) ? json : (json['@graph'] ?? [json])
    for (const entry of faq) {
      if (entry['@type'] !== 'FAQPage') continue
      for (const question of entry.mainEntity) {
        add(question.name)
        add(question.acceptedAnswer?.text)
      }
    }
  }
  if (hiddenTags.has(node.tagName)) return
  if (node.nodeName === '#text') add(node.value)
  for (const { name, value } of node.attrs ?? []) {
    if (textAttributes.has(name)) add(value)
  }
  for (const child of node.childNodes ?? []) collectHtml(child, add)
}

function collectCode(node, add) {
  if (node.type === 'ImportDeclaration' || node.type === 'ExportNamedDeclaration' && node.source) return
  if (node.type === 'CallExpression' && node.callee.type === 'MemberExpression' &&
    node.callee.object.type === 'Identifier' && node.callee.object.name === 'console') return
  if (node.type === 'StringLiteral' || node.type === 'JSXText') add(node.value)
  if (node.type === 'TemplateElement') add(node.value.cooked)
  for (const child of Object.values(node)) {
    if (Array.isArray(child)) {
      for (const entry of child) if (entry?.type) collectCode(entry, add)
    } else if (child?.type) collectCode(child, add)
  }
}

export function collectCharacters() {
  const sources = new Map()
  function add(text, file) {
    if (typeof text !== 'string') return
    for (const character of text.normalize('NFC')) {
      if (character !== ' ' && /[\p{White_Space}\p{Cf}\p{Cc}]/u.test(character)) continue
      if (!sources.has(character)) sources.set(character, new Set())
      sources.get(character).add(file)
    }
  }

  for (const file of globSync('**/*.html', { exclude }).sort()) {
    collectHtml(parseHtml(readFileSync(file, 'utf8')), text => add(text, file))
  }
  const code = globSync(['src/**/*.tsx', 'src/**/*.ts', 'src/**/*.jsx', 'src/**/*.js'], { exclude }).sort()
  for (const file of code) {
    if (file.endsWith('.d.ts')) continue
    const ast = parseCode(readFileSync(file, 'utf8'), { sourceType: 'module', plugins: ['jsx', 'typescript'] })
    collectCode(ast, text => add(text, file))
  }
  add('0123456789,.%()', '화면의 숫자 표시')
  return sources
}
