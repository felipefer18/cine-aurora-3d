import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore } from '../lib/store'
import { SEATS, SCREEN_CENTER, eyeOf } from '../lib/layout'

export const rig = {
  theta: 0.62, elev: 0.78, radius: 31, target: new THREE.Vector3(0, 1.6, -1.2),
  yawOff: 0, pitchOff: 0, seatFov: 62, lastInput: 0,
}
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const A = new THREE.Vector3(), Bv = new THREE.Vector3()

export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const gl = useThree((s) => s.gl)
  const events = useThree((s) => s.events)
  const setDpr = useThree((s) => s.setDpr)
  const cur = useRef({ pos: new THREE.Vector3(60, 40, 60), look: new THREE.Vector3(0, 1.6, -1), fov: 40, init: false, sx: 0, sy: 0, dpr: 0 })
  const dragged = useRef(0)

  useEffect(() => {
    const aspect = () => gl.domElement.clientWidth / Math.max(1, gl.domElement.clientHeight)
    if (aspect() < 0.8) rig.radius = 46
    return useStore.subscribe((s, p) => {
      if (s.mode === p.mode && s.focus === p.focus) return
      if (s.mode === 'seat') { rig.yawOff = 0; rig.pitchOff = 0 }
      if (s.mode === 'room' && p.mode === 'seat') { rig.radius = aspect() < 0.8 ? 46 : 31; rig.elev = 0.78 }
    })
  }, [gl])

  // entrada: arrastar gira (sala) ou olha ao redor (poltrona); roda/pinça dá zoom
  useEffect(() => {
    const el = gl.domElement
    const pts = new Map<number, { x: number; y: number }>()
    let lastDist = 0
    const down = (e: PointerEvent) => {
      dragged.current = 0
      if (!useStore.getState().introDone) useStore.getState().finishIntro()
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
      rig.lastInput = performance.now()
      if (pts.size === 2) { const [a, b] = [...pts.values()]; lastDist = Math.hypot(a.x - b.x, a.y - b.y) }
    }
    const up = (e: PointerEvent) => { pts.delete(e.pointerId); if (pts.size === 0) setTimeout(() => { events.enabled = true }, 0) }
    const move = (e: PointerEvent) => {
      rig.lastInput = performance.now()
      const p = pts.get(e.pointerId)
      if (!p) return
      const dx = e.clientX - p.x, dy = e.clientY - p.y
      p.x = e.clientX; p.y = e.clientY
      if (e.buttons || e.pointerType !== 'mouse') {
        dragged.current += Math.abs(dx) + Math.abs(dy)
        if (dragged.current > 8) events.enabled = false
      }
      rig.lastInput = performance.now()
      const mode = useStore.getState().mode
      if (pts.size === 2) {
        const [a, b] = [...pts.values()]
        const d = Math.hypot(a.x - b.x, a.y - b.y)
        const ratio = d / Math.max(1, lastDist)
        lastDist = d
        if (mode === 'seat') rig.seatFov = clamp(rig.seatFov / ratio, 30, 95)
        else rig.radius = clamp(rig.radius / ratio, 12, 60)
        return
      }
      if (e.buttons === 0 && e.pointerType === 'mouse') return
      if (mode === 'seat') {
        const k = 0.0042 * (rig.seatFov / 62)
        rig.yawOff = clamp(rig.yawOff + dx * k, -2.4, 2.4)
        rig.pitchOff = clamp(rig.pitchOff + dy * k, -0.8, 0.8)
      } else {
        rig.theta -= dx * 0.0055
        rig.elev = clamp(rig.elev + dy * 0.0045, 0.12, 1.45)
      }
    }
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      rig.lastInput = performance.now()
      const f = Math.exp(e.deltaY * 0.0012)
      if (useStore.getState().mode === 'seat') rig.seatFov = clamp(rig.seatFov * f, 30, 95)
      else rig.radius = clamp(rig.radius * f, 12, 60)
    }
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    el.addEventListener('pointermove', move)
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('wheel', wheel)
      events.enabled = true
    }
  }, [gl, events])

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const st = useStore.getState()
    const c = cur.current
    const portrait = state.size.width / state.size.height < 0.85
    let desFov = portrait ? 58 : 42
    if (st.mode === 'seat' && st.focus != null) {
      const s = SEATS[st.focus]
      A.set(...eyeOf(s))
      const dx = SCREEN_CENTER.x - A.x, dz = SCREEN_CENTER.z - A.z, dy = SCREEN_CENTER.y - A.y
      const yaw = Math.atan2(dx, dz) + rig.yawOff
      const pitch = clamp(Math.atan2(dy, Math.hypot(dx, dz)) - rig.pitchOff * -1, -1.1, 1.0)
      Bv.set(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)).multiplyScalar(10).add(A)
      desFov = rig.seatFov * (portrait ? 1.35 : 1)
    } else {
      if (performance.now() - rig.lastInput > 4000 && st.introDone && !st.panel) rig.theta += dt * 0.05
      const ce = Math.cos(rig.elev)
      A.set(rig.target.x + rig.radius * ce * Math.sin(rig.theta), rig.target.y + rig.radius * Math.sin(rig.elev), rig.target.z + rig.radius * ce * Math.cos(rig.theta))
      Bv.copy(rig.target)
    }
    if (!c.init) { c.init = true; c.pos.copy(A).multiplyScalar(2.2) }
    const kPos = st.mode === 'seat' ? 4.2 : st.introDone ? 5 : 1.4
    c.pos.lerp(A, 1 - Math.exp(-dt * kPos))
    const moving = c.pos.distanceTo(A) > 0.4
    c.look.lerp(Bv, 1 - Math.exp(-dt * (moving ? 6 : 22)))
    c.fov += (desFov - c.fov) * (1 - Math.exp(-dt * 7))
    camera.position.copy(c.pos)
    camera.lookAt(c.look)
    const near = st.mode === 'seat' && !moving ? 0.05 : 0.1
    if (Math.abs(camera.fov - c.fov) > 0.01 || camera.near !== near) { camera.fov = c.fov; camera.near = near; camera.updateProjectionMatrix() }

    // resolução limitada por total de pixels (fluidez em GPU integrada)
    const cap = Math.min(window.devicePixelRatio || 1, 1.75, Math.sqrt(2_400_000 / (state.size.width * state.size.height)))
    const dpr = Math.round(cap * 20) / 20
    if (dpr !== c.dpr) { c.dpr = dpr; setDpr(dpr) }

    // desloca o enquadramento para o espaço livre ao lado dos painéis
    const w = state.size.width, h = state.size.height
    let tsx = 0, tsy = 0
    if (st.introDone) {
      if (portrait) tsy = st.mode === 'room' ? h * 0.2 : h * 0.17
      else tsx = st.mode === 'room' ? Math.min(210, w * 0.14) : 0
    }
    c.sx += (tsx - c.sx) * (1 - Math.exp(-dt * 8))
    c.sy += (tsy - c.sy) * (1 - Math.exp(-dt * 8))
    if (Math.abs(c.sx) > 0.5 || Math.abs(c.sy) > 0.5) camera.setViewOffset(w, h, -c.sx, c.sy, w, h)
    else if (camera.view?.enabled) camera.clearViewOffset()
    if (!st.introDone && state.clock.elapsedTime > 3.2) st.finishIntro()
  })
  return null
}
