import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { SEATS, SEAT_COUNT } from '../lib/layout'
import { soldMask, seatKey, SESSION_BY_ID, hash32 } from '../lib/sessions'
import { useStore } from '../lib/store'

// ---------------------------------------------------------------- geometria da poltrona (frente para -z)
function part(g: THREE.BufferGeometry, pos: [number, number, number], rot: [number, number, number] = [0, 0, 0]) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1))
  const out = (g.index ? g.toNonIndexed() : g).applyMatrix4(m)
  for (const k of Object.keys(out.attributes)) if (!['position', 'normal', 'uv'].includes(k)) out.deleteAttribute(k)
  return out
}
const rb = (w: number, h: number, d: number, r = 0.06, s = 3) => new RoundedBoxGeometry(w, h, d, s, r)

function seatGeometry() {
  return mergeGeometries([
    part(rb(0.66, 0.36, 0.74, 0.05), [0, 0.2, 0.0]), // base
    part(rb(0.6, 0.17, 0.66, 0.07, 4), [0, 0.45, -0.02]), // assento (almofada)
    part(rb(0.62, 0.78, 0.24, 0.09, 4), [0, 0.86, 0.32], [0.16, 0, 0]), // encosto
    part(rb(0.52, 0.24, 0.2, 0.09, 4), [0, 1.27, 0.41], [0.12, 0, 0]), // apoio de cabeça
    part(rb(0.13, 0.42, 0.72, 0.05), [-0.385, 0.42, 0.0]), // braço esquerdo
    part(rb(0.13, 0.42, 0.72, 0.05), [0.385, 0.42, 0.0]), // braço direito
    part(rb(0.56, 0.2, 0.16, 0.06), [0, 0.28, -0.34], [0.2, 0, 0]), // apoio de pernas recolhido
  ])!
}

function trimGeometry() {
  const cup = new THREE.CylinderGeometry(0.055, 0.05, 0.03, 18)
  return mergeGeometries([
    part(rb(0.14, 0.04, 0.74, 0.015, 2), [0.385, 0.64, 0]), // topo do braço
    part(rb(0.14, 0.04, 0.74, 0.015, 2), [-0.385, 0.64, 0]),
    part(cup, [0.385, 0.665, -0.22]), // porta-copos
    part(rb(0.7, 0.05, 0.76, 0.02, 2), [0, 0.025, 0]), // pé
    part(rb(0.07, 0.035, 0.012, 0.005, 1), [0.455, 0.5, -0.2]), // botões
  ])!
}

const RED = new THREE.Color('#b0121b')
const PRIME = new THREE.Color('#8e0f2a')
const SOLD = new THREE.Color('#1e1f23')
const CART = new THREE.Color().setRGB(1.6, 1.05, 0.2)
const FOCUS = new THREE.Color().setRGB(1.9, 1.5, 0.5)
const HOVER = new THREE.Color().setRGB(1.6, 0.35, 0.35)
const tmp = new THREE.Color()

export function Seats() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const trimRef = useRef<THREE.InstancedMesh>(null)
  const geo = useMemo(seatGeometry, [])
  const trim = useMemo(trimGeometry, [])
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#ffffff', roughness: 0.82, sheen: 0.45, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ff5050'),
  }), [])
  const trimMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1a1a1d', roughness: 0.5, metalness: 0.2 }), [])

  const mode = useStore((s) => s.mode)
  const sessionId = useStore((s) => s.sessionId)
  const purchased = useStore((s) => s.purchased)
  const cart = useStore((s) => s.cart)
  const hover = useStore((s) => s.hover)
  const focus = useStore((s) => s.focus)
  const goSeat = useStore((s) => s.goSeat)
  const setHover = useStore((s) => s.setHover)

  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    for (const s of SEATS) {
      o.position.set(s.x, s.y, s.z)
      o.rotation.set(0, s.yaw, 0)
      o.updateMatrix()
      ref.current!.setMatrixAt(s.i, o.matrix)
      trimRef.current!.setMatrixAt(s.i, o.matrix)
    }
    ref.current!.instanceMatrix.needsUpdate = true
    trimRef.current!.instanceMatrix.needsUpdate = true
    ref.current!.computeBoundingSphere()
  }, [])

  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const mask = soldMask(SESSION_BY_ID[sessionId])
    const inCart = new Set(cart.filter((c) => c.sessionId === sessionId).map((c) => c.idx))
    const map = mode === 'room'
    for (const s of SEATS) {
      const sold = mask[s.i] || purchased.has(seatKey(sessionId, s.i))
      // variação sutil do veludo entre poltronas
      const v = 0.92 + 0.14 * hash32(s.i * 31 + 5)
      if (inCart.has(s.i)) tmp.copy(CART)
      else if (map && sold) tmp.copy(SOLD)
      else tmp.copy(s.prime && map ? PRIME : RED).multiplyScalar(v)
      if (map && hover === s.i && !sold) tmp.copy(HOVER)
      if (focus === s.i && mode === 'seat') tmp.copy(FOCUS)
      m.setColorAt(s.i, tmp)
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [mode, sessionId, purchased, cart, hover, focus])

  const free = (i: number) => {
    const st = useStore.getState()
    return !soldMask(SESSION_BY_ID[st.sessionId])[i] && !st.purchased.has(seatKey(st.sessionId, i))
  }

  return (
    <group>
      <instancedMesh
        ref={ref}
        args={[geo, mat, SEAT_COUNT]}
        onPointerMove={(e) => {
          e.stopPropagation()
          const i = e.instanceId ?? null
          setHover(i != null && free(i) ? i : null)
          document.body.style.cursor = i != null && free(i) ? 'pointer' : 'default'
        }}
        onPointerOut={() => { setHover(null); document.body.style.cursor = 'default' }}
        onClick={(e) => {
          if (e.delta > 6) return
          e.stopPropagation()
          const i = e.instanceId
          if (i != null && free(i) && i !== useStore.getState().focus) goSeat(i)
        }}
      />
      <instancedMesh ref={trimRef} args={[trim, trimMat, SEAT_COUNT]} raycast={() => null} />
      <Marker />
    </group>
  )
}

// alfinete flutuante sobre a poltrona em foco / passando o mouse (vista da sala)
function Marker() {
  const ref = useRef<THREE.Group>(null)
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc94d').multiplyScalar(1.6), toneMapped: false }), [])
  useFrame(({ clock }) => {
    const g = ref.current
    if (!g) return
    const st = useStore.getState()
    const i = st.mode === 'room' ? st.hover : null
    g.visible = i != null
    if (i == null) return
    const s = SEATS[i]
    g.position.set(s.x, s.y + 1.85 + Math.sin(clock.elapsedTime * 4) * 0.06, s.z + 0.2)
    g.rotation.y = clock.elapsedTime * 2
  })
  return (
    <group ref={ref} visible={false}>
      <mesh material={mat} rotation-x={Math.PI}><coneGeometry args={[0.16, 0.34, 4]} /></mesh>
    </group>
  )
}

// ---------------------------------------------------------------- plateia (lugares vendidos, na vista da poltrona)
const SHIRTS = ['#1d2433', '#2c2c2e', '#5a1d24', '#203a2c', '#3a3346', '#6b6f78', '#1c3550', '#4c3b2a', '#111']
const HAIR = ['#120d0a', '#2a1a10', '#3b2a1a', '#0c0c0c', '#5a4a3a', '#8a7a6a']
const SKIN = ['#e0b896', '#c08a63', '#8a5a3c', '#5a3a26', '#f0cfb2']

export function Audience() {
  const body = useRef<THREE.InstancedMesh>(null)
  const head = useRef<THREE.InstancedMesh>(null)
  const hair = useRef<THREE.InstancedMesh>(null)
  const mode = useStore((s) => s.mode)
  const audience = useStore((s) => s.audience)
  const sessionId = useStore((s) => s.sessionId)
  const purchased = useStore((s) => s.purchased)
  const focus = useStore((s) => s.focus)
  const bodyGeo = useMemo(() => new RoundedBoxGeometry(0.46, 0.62, 0.26, 3, 0.11), [])
  const headGeo = useMemo(() => new THREE.SphereGeometry(0.105, 18, 14), [])
  const hairGeo = useMemo(() => new THREE.SphereGeometry(0.112, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), [])
  const mats = useMemo(() => [
    new THREE.MeshStandardMaterial({ roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ roughness: 0.7 }),
    new THREE.MeshStandardMaterial({ roughness: 0.95 }),
  ], [])

  const visible = mode === 'seat' && audience
  useLayoutEffect(() => {
    if (!visible) return
    const mask = soldMask(SESSION_BY_ID[sessionId])
    const o = new THREE.Object3D()
    const c = new THREE.Color()
    let n = 0
    for (const s of SEATS) {
      const sold = mask[s.i] || purchased.has(seatKey(sessionId, s.i))
      if (!sold || s.i === focus) continue
      const h = hash32(s.i * 7 + 3)
      const k = 0.86 + 0.24 * h // altura varia: algumas cabeças atrapalham mais que outras
      const lean = (hash32(s.i * 13) - 0.5) * 0.16
      const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw)
      const put = (mesh: THREE.InstancedMesh, y: number, back: number, color: string) => {
        o.position.set(s.x + fx * back + lean, s.y + y * k, s.z + fz * back)
        o.rotation.set(0.12, s.yaw, lean * 0.6, 'YXZ')
        o.scale.setScalar(k)
        o.updateMatrix()
        mesh.setMatrixAt(n, o.matrix)
        mesh.setColorAt(n, c.set(color))
      }
      put(body.current!, 0.88, 0.08, SHIRTS[Math.floor(hash32(s.i * 3) * SHIRTS.length)])
      put(head.current!, 1.31, 0.12, SKIN[Math.floor(hash32(s.i * 5) * SKIN.length)])
      put(hair.current!, 1.325, 0.135, HAIR[Math.floor(hash32(s.i * 11) * HAIR.length)])
      n++
    }
    for (const m of [body.current!, head.current!, hair.current!]) {
      m.count = n
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
  }, [visible, sessionId, purchased, focus])

  return (
    <group visible={visible}>
      <instancedMesh ref={body} args={[bodyGeo, mats[0], SEAT_COUNT]} frustumCulled={false} raycast={() => null} />
      <instancedMesh ref={head} args={[headGeo, mats[1], SEAT_COUNT]} frustumCulled={false} raycast={() => null} />
      <instancedMesh ref={hair} args={[hairGeo, mats[2], SEAT_COUNT]} frustumCulled={false} raycast={() => null} />
    </group>
  )
}
