// Gera um único HTML que abre com dois cliques, sem instalar nada nem servidor.
// Uso: npm run pacote  ->  entrega/Cinema3D.html
import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync } from 'node:fs'

await build({
  configFile: false,
  plugins: [react()],
  publicDir: false,
  logLevel: 'warn',
  build: {
    outDir: 'dist-pacote',
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    modulePreload: false,
    chunkSizeWarningLimit: 4000,
    rollupOptions: { input: 'index.html', output: { codeSplitting: false } },
  },
})

const files = readdirSync('dist-pacote/assets')
const js = files.filter((f) => f.endsWith('.js'))
if (js.length !== 1) throw new Error('esperado um único arquivo JS, vieram: ' + js.join(', '))
const code = readFileSync('dist-pacote/assets/' + js[0], 'utf8').replace(/<\/script/gi, '<\\/script')
const css = readFileSync('dist-pacote/assets/' + files.find((f) => f.endsWith('.css')), 'utf8')

const data = (file, mime) => `data:${mime};base64,${readFileSync('public/' + file).toString('base64')}`
const assets = { '/cena-montanha.webp': data('cena-montanha.webp', 'image/webp') }

const guard = `
<script>
if (!document.createElement('canvas').getContext('webgl2')) {
  document.body.innerHTML = '<p style="color:#fff;padding:32px;font:16px sans-serif">Este navegador não consegue exibir 3D. Abra o arquivo no Google Chrome ou Microsoft Edge atualizado.</p>'
}
</script>`

let html = readFileSync('dist-pacote/index.html', 'utf8')
html = html
  .replace(/<script type="module"[^>]*src="[^"]*"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*href="[^"]*assets\/[^"]*"[^>]*>/, '')
  .replace('</head>', () => `<style>${css}</style>\n</head>`)
  .replace('</body>', () => `${guard}\n<script>window.__ASSETS__=${JSON.stringify(assets)}</script>\n<script type="module">${code}</script>\n</body>`)

mkdirSync('entrega', { recursive: true })
writeFileSync('entrega/Cinema3D.html', html)
rmSync('dist-pacote', { recursive: true, force: true })
console.log('ok: entrega/Cinema3D.html', (html.length / 1e6).toFixed(1), 'MB')
