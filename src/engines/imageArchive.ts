import type { ImageResult } from '../types/image'

const nameKey = (name: string) => name.normalize('NFC').toLowerCase()

export async function createImageArchive(results: ImageResult[]): Promise<Blob> {
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  const names = results.map(({ filename }) => filename.replace(/[/\\]/g, '_'))
  const reserved = new Set(names.map(nameKey))
  const used = new Set<string>()

  results.forEach(({ blob }, index) => {
    let name = names[index]
    if (used.has(nameKey(name))) {
      const dot = name.lastIndexOf('.')
      const stem = name.slice(0, dot)
      const extension = name.slice(dot)
      let suffix = 1
      do {
        name = `${stem} (${suffix++})${extension}`
      } while (reserved.has(nameKey(name)) || used.has(nameKey(name)))
    }
    used.add(nameKey(name))
    zip.file(name, blob)
  })

  return zip.generateAsync({ type: 'blob', compression: 'STORE' })
}
