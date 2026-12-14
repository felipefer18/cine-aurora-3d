// Gera as imagens do README (docs/*.jpg) controlando o Edge/Chrome pelo DevTools Protocol.
// Uso: com `npm run dev` rodando, `node scripts/capturas.mjs`
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const URL_APP = process.env.APP_URL || 'http://localhost:5174'
const BROWSERS = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
]
const exe = BROWSERS.find(existsSync)
const port = 9333
const profile = join(tmpdir(), 'cinema3d-capturas')
const proc = spawn(exe, [
  '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', 'about:blank',
], { stdio: 'ignore' })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let target
for (let i = 0; i < 40 && !target; i++) {
  await sleep(250)
  try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page') } catch {}
}
const ws = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((r) => ws.addEventListener('open', r))
let id = 0
const pending = new Map()
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data)
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) }
})
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
const run = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true })).result
const store = (code) => run(`(() => { const s = window.__store.getState(); ${code} })()`)

async function viewport(w, h, mobile = false) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1.5, mobile })
  if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
}
async function open() {
  await send('Page.navigate', { url: URL_APP })
  for (let i = 0; i < 80; i++) { await sleep(250); const r = await run('!!window.__store'); if (r.result?.value) break }
  await sleep(4500)
}
async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 })
  writeFileSync(`docs/${name}.jpg`, Buffer.from(r.result.data, 'base64'))
  console.log('ok', name)
}

mkdirSync('docs', { recursive: true })
await send('Page.enable')

// 1) visão geral da sala
await viewport(1600, 900)
await open()
await shot('sala')

// 2) passando o mouse numa poltrona (tooltip + alfinete)
await store('s.setHover(138)')
await run(`window.dispatchEvent(new PointerEvent('pointermove', { clientX: 1040, clientY: 470 }))`)
await sleep(800)
await shot('mapa')
await store('s.setHover(null)')

// 3) vista da poltrona, luzes acesas (plateia chegando)
await store('s.goSeat(83); s.setHouseLights(true)')
await sleep(3500)
await shot('vista-luzes')

// 4) mesma poltrona com o filme começando
await store('s.setHouseLights(false)')
await sleep(4000)
await shot('vista-filme')

// 5) outro filme, fundo da sala, feixe do projetor
await store("s.setSession('orb-2')")
await sleep(600)
await store('s.goSeat(157)')
await sleep(4500)
await shot('vista-orbita')

// 6) lateral, terceiro filme
await store("s.setSession('ver-2')")
await sleep(600)
await store('s.goSeat(119); s.setHouseLights(false)')
await sleep(4500)
await shot('vista-lateral')

// 7) ingresso
await store("s.setSession('alt-2')")
await sleep(400)
await store("s.goSeat(83); s.toggleCurrent(); s.goSeat(84); s.toggleCurrent(); s.setCombo('combo-2', 1); s.pay()")
await sleep(1500)
await shot('ingresso')

// 8) celular
await viewport(390, 844, true)
await open()
await shot('celular-sala')
await store('s.goSeat(69); s.setHouseLights(false)')
await sleep(4500)
await shot('celular-vista')

ws.close()
proc.kill()
process.exit(0)
