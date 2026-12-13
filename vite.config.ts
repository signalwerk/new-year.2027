import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const notices = ['three', '@fontsource/lilita-one', '@fontsource/nunito']
  .map((pkg) => readFileSync(new URL('./node_modules/' + pkg + '/LICENSE', import.meta.url), 'utf8'))
  .join('\n')

export default defineConfig({
  base: './',
  plugins: [
    viteSingleFile(),
    {
      name: 'game-licenses',
      transformIndexHtml(html) {
        return html.replace(
          '</body>',
          () => '<script type="text/plain" id="licenses">' + notices + '</script></body>',
        )
      },
    },
  ],
})
