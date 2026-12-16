// Build a second, self-contained copy for opening directly from the filesystem.
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises'
import { build } from 'vite'
const result = await build({
  configFile: false,
  logLevel: 'error',
  base: './',
  build: { assetsInlineLimit: Infinity, write: false, modulePreload: false, copyPublicDir: false },
})
const files = result.output
const html = files.find((f) => f.fileName === 'index.html').source
const chunks = files.filter((f) => f.type === 'chunk')
const css = files.find((f) => f.fileName.endsWith('.css')).source
if (chunks.length !== 1 || chunks[0].imports.length)
  throw new Error('Offline copy needs one standalone JS bundle')
const js = chunks[0].code.replace(/<\/script/gi, '<\\/script')
const icon = (await readFile('public/egg.svg')).toString('base64')
const licenses = await Promise.all(
  (await readdir('public/licenses')).map((name) => readFile('public/licenses/' + name, 'utf8')),
)
const offline = html
  .replace('./egg.svg', 'data:image/svg+xml;base64,' + icon)
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css + '</style>')
  .replace(/<script type="module"[^>]*><\/script>/, () => '<script type="module">' + js + '</script>')
  .replace(
    '</html>',
    () =>
      '<template id="licenses">' +
      licenses.join('\n\n').replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
      '</template></html>',
  )
await mkdir('dist', { recursive: true })
await writeFile('dist/Dino-Defenders.html', offline)
console.log('Saved dist/Dino-Defenders.html')
