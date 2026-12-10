import * as THREE from 'three'
import { asset } from '../lib/assets'
import type { Film, FilmId } from '../lib/sessions'

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  return [c, c.getContext('2d')!] as const
}

function rand(seed: number) {
  let s = seed >>> 0
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
}

function tex(c: HTMLCanvasElement, repeat?: [number, number], srgb = true) {
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat) }
  return t
}

const cache = new Map<string, THREE.Texture>()
const once = (k: string, f: () => THREE.Texture) => { let t = cache.get(k); if (!t) { t = f(); cache.set(k, t) } return t }

// carpete escuro com fibras e manchas sutis
export const carpetTex = () => once('carpet', () => {
  const [c, g] = canvas(512, 512)
  const r = rand(3)
  g.fillStyle = '#2b2c30'; g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 26000; i++) {
    const v = 30 + r() * 40
    g.fillStyle = `rgba(${v},${v + 1},${v + 4},${0.25 + r() * 0.35})`
    g.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1)
  }
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(${r() > 0.5 ? 70 : 20},${r() > 0.5 ? 70 : 20},${80},0.05)`
    g.fillRect(r() * 512, r() * 512, 20 + r() * 80, 6 + r() * 20)
  }
  return tex(c, [6, 6])
})

// tecido acústico (paredes)
export const fabricTex = () => once('fabric', () => {
  const [c, g] = canvas(256, 256)
  const r = rand(9)
  g.fillStyle = '#5c5a5c'; g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 9000; i++) {
    const v = 70 + r() * 40
    g.fillStyle = `rgba(${v},${v - 2},${v},0.35)`
    g.fillRect(r() * 256, r() * 256, 1, 1 + r() * 2)
  }
  return tex(c, [2, 2])
})

// forro preto em grade
export const ceilingTex = () => once('ceiling', () => {
  const [c, g] = canvas(256, 256)
  g.fillStyle = '#121214'; g.fillRect(0, 0, 256, 256)
  g.strokeStyle = '#2a2b2f'; g.lineWidth = 4
  g.strokeRect(0, 0, 256, 256)
  return tex(c, [16, 20])
})

// ---------------------------------------------------------------- conteúdo da tela
const SW = 2048, SH = 860

function sky(g: CanvasRenderingContext2D, stops: [number, string][]) {
  const gr = g.createLinearGradient(0, 0, 0, SH)
  stops.forEach(([o, c]) => gr.addColorStop(o, c))
  g.fillStyle = gr; g.fillRect(0, 0, SW, SH)
}

function drawOrbita(g: CanvasRenderingContext2D) {
  const r = rand(21)
  sky(g, [[0, '#02030a'], [0.6, '#090a1f'], [1, '#160d2a']])
  // nebulosa
  for (let i = 0; i < 40; i++) {
    const x = 300 + r() * 900, y = 120 + r() * 500, rad = 80 + r() * 220
    const gr = g.createRadialGradient(x, y, 0, x, y, rad)
    gr.addColorStop(0, r() > 0.5 ? 'rgba(120,60,190,0.10)' : 'rgba(40,120,200,0.08)')
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  for (let i = 0; i < 1600; i++) {
    const s = r() < 0.97 ? r() * 1.6 : 1.5 + r() * 2.2
    g.fillStyle = `rgba(255,${230 + r() * 25},${210 + r() * 45},${0.3 + r() * 0.7})`
    g.beginPath(); g.arc(r() * SW, r() * SH, s, 0, 7); g.fill()
  }
  // planeta com anel
  const px = 1450, py = 520, pr = 300
  g.save(); g.translate(px, py); g.rotate(-0.32)
  g.strokeStyle = 'rgba(240,200,140,0.35)'; g.lineWidth = 26
  g.beginPath(); g.ellipse(0, 0, pr * 1.8, pr * 0.42, 0, Math.PI, 2 * Math.PI); g.stroke()
  g.restore()
  const pg = g.createRadialGradient(px - 120, py - 140, 40, px, py, pr)
  pg.addColorStop(0, '#f6d49a'); pg.addColorStop(0.45, '#c9773f'); pg.addColorStop(0.85, '#4a1f2a'); pg.addColorStop(1, '#14080f')
  g.fillStyle = pg; g.beginPath(); g.arc(px, py, pr, 0, 7); g.fill()
  g.save(); g.beginPath(); g.arc(px, py, pr, 0, 7); g.clip()
  for (let i = 0; i < 14; i++) {
    g.fillStyle = `rgba(${120 + r() * 80},${60 + r() * 40},40,0.18)`
    g.fillRect(px - pr, py - pr + i * 45 + r() * 20, pr * 2, 10 + r() * 18)
  }
  g.restore()
  g.save(); g.translate(px, py); g.rotate(-0.32)
  g.strokeStyle = 'rgba(250,215,160,0.55)'; g.lineWidth = 22
  g.beginPath(); g.ellipse(0, 0, pr * 1.8, pr * 0.42, 0, 0, Math.PI); g.stroke()
  g.restore()
  // nave
  g.fillStyle = '#d8dde6'
  g.save(); g.translate(560, 330); g.rotate(-0.2)
  g.fillRect(-60, -6, 120, 12); g.fillRect(-20, -24, 40, 48)
  g.fillStyle = 'rgba(120,190,255,0.9)'; g.fillRect(-72, -3, 12, 6)
  g.restore()
}

function drawVerao(g: CanvasRenderingContext2D) {
  const r = rand(5)
  sky(g, [[0, '#2c2459'], [0.35, '#c2416b'], [0.62, '#ff9a5a'], [0.64, '#2a2340'], [1, '#120f20']])
  const sx = 1024, sy = 520
  const sg = g.createRadialGradient(sx, sy, 10, sx, sy, 420)
  sg.addColorStop(0, 'rgba(255,235,180,1)'); sg.addColorStop(0.18, 'rgba(255,190,110,0.9)'); sg.addColorStop(1, 'rgba(255,120,80,0)')
  g.fillStyle = sg; g.fillRect(0, 0, SW, 550)
  // mar com reflexos
  for (let y = 550; y < SH; y += 4) {
    const t = (y - 550) / (SH - 550)
    const w = 60 + t * 520
    g.fillStyle = `rgba(255,${170 + r() * 50},120,${0.55 - t * 0.35})`
    g.fillRect(sx - w / 2 + (r() - 0.5) * 80, y, w * (0.3 + r() * 0.7), 2)
  }
  // nuvens
  for (let i = 0; i < 9; i++) {
    g.fillStyle = `rgba(255,${150 + r() * 60},${150 + r() * 40},0.25)`
    g.beginPath(); g.ellipse(r() * SW, 120 + r() * 260, 160 + r() * 260, 14 + r() * 22, 0, 0, 7); g.fill()
  }
  // coqueiros em silhueta
  const palm = (x: number, h: number, lean: number) => {
    g.strokeStyle = '#0d0a14'; g.lineWidth = 16
    g.beginPath(); g.moveTo(x, SH); g.quadraticCurveTo(x + lean * 0.4, SH - h * 0.6, x + lean, SH - h); g.stroke()
    g.fillStyle = '#0d0a14'
    for (let k = 0; k < 7; k++) {
      const a = -Math.PI / 2 + (k - 3) * 0.48
      g.save(); g.translate(x + lean, SH - h); g.rotate(a + Math.PI / 2)
      g.beginPath(); g.ellipse(0, -90, 18, 100, 0.25 * (k - 3) / 3, 0, 7); g.fill(); g.restore()
    }
  }
  palm(240, 560, 60); palm(380, 430, -50); palm(1830, 600, -70)
  g.fillStyle = '#0d0a14'; g.fillRect(0, SH - 40, SW, 40)
}

function drawPreshow(g: CanvasRenderingContext2D, film: Film) {
  const gr = g.createRadialGradient(SW / 2, SH / 2, 80, SW / 2, SH / 2, SW * 0.7)
  gr.addColorStop(0, '#2a1013'); gr.addColorStop(1, '#070506')
  g.fillStyle = gr; g.fillRect(0, 0, SW, SH)
  g.textAlign = 'center'
  g.fillStyle = '#e5323b'
  g.font = '600 34px Inter, sans-serif'
  g.fillText('C I N E   A U R O R A   ·   S A L A   3', SW / 2, 250)
  g.fillStyle = '#f4ece6'
  g.font = '700 150px Fraunces, Georgia, serif'
  g.fillText(film.title, SW / 2, 460)
  g.fillStyle = 'rgba(244,236,230,0.6)'
  g.font = 'italic 500 46px Fraunces, Georgia, serif'
  g.fillText(film.tagline, SW / 2, 560)
  g.font = '500 30px Inter, sans-serif'
  g.fillStyle = 'rgba(244,236,230,0.45)'
  g.fillText('Desligue o celular  ·  Bom filme', SW / 2, 700)
}

let mountain: HTMLImageElement | null = null
function loadMountain(): Promise<HTMLImageElement> {
  if (mountain?.complete) return Promise.resolve(mountain)
  return new Promise((res, rej) => {
    const img = new Image()
    img.onload = () => { mountain = img; res(img) }
    img.onerror = rej
    img.src = asset('/cena-montanha.webp')
  })
}

// devolve a textura do filme (síncrona; a foto da montanha é desenhada assim que carregar)
export function filmTexture(id: FilmId): THREE.CanvasTexture {
  return once('film-' + id, () => {
    const [c, g] = canvas(SW, SH)
    const t = tex(c)
    if (id === 'orbita') drawOrbita(g)
    else if (id === 'verao') drawVerao(g)
    else {
      sky(g, [[0, '#8fb9de'], [0.55, '#d9e6ef'], [0.56, '#5f7f4b'], [1, '#3d5a32']])
      loadMountain().then((img) => {
        // recorte da tela da foto de referência (imagem 2000x1125)
        const k = img.naturalWidth / 2000
        g.drawImage(img, 540 * k, 152 * k, 925 * k, 382 * k, 0, 0, SW, SH)
        t.needsUpdate = true
      }).catch(() => {})
    }
    return t
  }) as THREE.CanvasTexture
}

export function preshowTexture(film: Film): THREE.CanvasTexture {
  return once('pre-' + film.id, () => {
    const [c, g] = canvas(SW, SH)
    const t = tex(c)
    const draw = () => { drawPreshow(g, film); t.needsUpdate = true }
    draw()
    document.fonts?.ready.then(draw)
    return t
  }) as THREE.CanvasTexture
}

// cor média aproximada de cada filme (luz que a tela joga na sala)
export const FILM_LIGHT: Record<FilmId, string> = {
  altitude: '#b9cbe0', orbita: '#7a5ca8', verao: '#ff9a6a',
}

// feixe do projetor: gradiente radial suave
export const beamTex = () => once('beam', () => {
  const [c, g] = canvas(64, 256)
  const gr = g.createLinearGradient(0, 0, 0, 256)
  gr.addColorStop(0, 'rgba(255,255,255,0.0)'); gr.addColorStop(0.15, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,1)')
  g.fillStyle = gr; g.fillRect(0, 0, 64, 256)
  const gx = g.createLinearGradient(0, 0, 64, 0)
  gx.addColorStop(0, 'rgba(0,0,0,1)'); gx.addColorStop(0.5, 'rgba(0,0,0,0)'); gx.addColorStop(1, 'rgba(0,0,0,1)')
  g.globalCompositeOperation = 'destination-out'
  g.fillStyle = gx; g.globalAlpha = 0.6; g.fillRect(0, 0, 64, 256)
  return tex(c, undefined, false)
})
