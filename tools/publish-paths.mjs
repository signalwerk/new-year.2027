import { mkdir, readFile, writeFile } from 'node:fs/promises'

const dist = new URL('../dist/', import.meta.url)
const index = await readFile(new URL('index.html', dist), 'utf8')

// Each entry loads the same assets, relative to the root of this Pages project.
for (const path of ['dev', 'luan', 'game/neo']) {
  const directory = new URL(`${path}/`, dist)
  const base = '../'.repeat(path.split('/').length)
  const page = index.replace('<head>', `<head>\n    <base href="${base}" />`)
  await mkdir(directory, { recursive: true })
  await writeFile(new URL('index.html', directory), page)
}
