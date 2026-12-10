import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ROOM, ROW_Y, ROW_Z, TIER_FRONT, AISLE_X, AISLE_W, SCREEN } from '../lib/layout'
import { carpetTex, ceilingTex, fabricTex } from './textures'
import { fx } from './fx'

const { halfW: W, front: F, back: B, height: H } = ROOM

function rand(seed: number) {
  let s = seed >>> 0
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
}

// altura do piso (degrau) em uma posição z
export function floorAt(z: number) {
  let y = 0
  for (let r = 0; r < ROW_Z.length; r++) if (z >= ROW_Z[r] - TIER_FRONT) y = ROW_Y[r]
  return y
}

// materiais compartilhados
function useMats() {
  return useMemo(() => {
    const carpet = new THREE.MeshStandardMaterial({ map: carpetTex(), color: '#b4b5bc', roughness: 1 })
    const fabric = new THREE.MeshStandardMaterial({ map: fabricTex(), color: '#77757a', roughness: 0.95 })
    const fabricDark = new THREE.MeshStandardMaterial({ map: fabricTex(), color: '#3c3b3f', roughness: 0.95 })
    const black = new THREE.MeshStandardMaterial({ color: '#0b0b0d', roughness: 0.9 })
    const ceiling = new THREE.MeshStandardMaterial({ map: ceilingTex(), color: '#ffffff', roughness: 1 })
    const led = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd9a8').multiplyScalar(2.2), toneMapped: false })
    const step = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf8a').multiplyScalar(1.6), toneMapped: false })
    const down = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff1dc').multiplyScalar(3), toneMapped: false })
    const metal = new THREE.MeshStandardMaterial({ color: '#2b2c30', roughness: 0.45, metalness: 0.6 })
    const glass = new THREE.MeshStandardMaterial({ color: '#0a1220', emissive: '#4a78b8', emissiveIntensity: 0.5, roughness: 0.1, metalness: 0.2 })
    const exit = new THREE.MeshBasicMaterial({ color: new THREE.Color('#1fd170').multiplyScalar(1.6), toneMapped: false })
    const nosing = new THREE.MeshStandardMaterial({ color: '#18191c', roughness: 0.6, metalness: 0.3 })
    return { carpet, fabric, fabricDark, black, ceiling, led, step, down, metal, glass, exit, nosing }
  }, [])
}

type Mats = ReturnType<typeof useMats>

// esconde a parede/teto quando a câmera está do lado de fora dela (vista em corte)
const tmpV = new THREE.Vector3()
function Wall({ normal, point, children }: { normal: [number, number, number]; point: [number, number, number]; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  const n = useMemo(() => new THREE.Vector3(...normal), [normal])
  const p = useMemo(() => new THREE.Vector3(...point), [point])
  useFrame(({ camera }) => {
    if (!ref.current) return
    ref.current.visible = tmpV.copy(camera.position).sub(p).dot(n) > -0.05
  })
  return <group ref={ref}>{children}</group>
}

function Floor({ m }: { m: Mats }) {
  const tiers = useMemo(() => ROW_Z.map((z, r) => {
    const fz = z - TIER_FRONT
    return { r, fz, y: ROW_Y[r], depth: B - fz }
  }), [])
  const aisleXs = [-AISLE_X, AISLE_X, -(W - 0.75), W - 0.75]
  const steps: { x: number; y: number; z: number; w: number; mid: boolean }[] = []
  tiers.forEach((t, i) => {
    aisleXs.forEach((x, k) => {
      const w = k < 2 ? AISLE_W : 1.1
      steps.push({ x, y: t.y, z: t.fz, w, mid: false })
      if (i > 0) {
        const prev = tiers[i - 1].y
        if (t.y - prev > 0.25) steps.push({ x, y: (t.y + prev) / 2, z: t.fz - 0.42, w, mid: true })
      }
    })
  })
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, (F + B) / 2]} receiveShadow material={m.carpet}>
        <planeGeometry args={[W * 2, B - F]} />
      </mesh>
      {tiers.map((t) => (
        <group key={t.r}>
          <mesh position={[0, t.y / 2, t.fz + t.depth / 2]} material={m.carpet}>
            <boxGeometry args={[W * 2, t.y, t.depth]} />
          </mesh>
          <mesh position={[0, t.y - 0.015, t.fz + 0.02]} material={m.nosing}>
            <boxGeometry args={[W * 2, 0.03, 0.05]} />
          </mesh>
        </group>
      ))}
      {steps.map((s, i) => (
        <group key={i}>
          {s.mid && (
            <mesh position={[s.x, s.y / 2, s.z + 0.21]} material={m.carpet}>
              <boxGeometry args={[s.w, s.y, 0.42]} />
            </mesh>
          )}
          {(
            <mesh position={[s.x, s.y - 0.05, s.z - 0.004]} material={m.step}>
              <boxGeometry args={[s.w * 0.78, 0.022, 0.012]} />
            </mesh>
          )}
        </group>
      ))}
      {/* faixa de luz na base do primeiro degrau, à frente da tela */}
      <mesh position={[0, 0.02, ROW_Z[0] - TIER_FRONT - 0.01]} material={m.step}>
        <boxGeometry args={[W * 2 - 0.4, 0.02, 0.02]} />
      </mesh>
    </group>
  )
}

// parede lateral com painéis acústicos facetados, frisos de LED e caixas de som
function SideWall({ side, m }: { side: 1 | -1; m: Mats }) {
  const parts = useMemo(() => {
    const r = rand(side > 0 ? 11 : 23)
    const panels: { pos: [number, number, number]; size: [number, number, number]; rot: [number, number, number]; dark: boolean }[] = []
    const leds: { pos: [number, number, number]; h: number }[] = []
    const speakers: [number, number, number][] = []
    const colW = 2.05
    const z0 = F + 1.2
    const n = Math.floor((B - 0.6 - z0) / colW)
    for (let c = 0; c < n; c++) {
      const zc = z0 + colW * (c + 0.5)
      const base = floorAt(zc) + 0.15
      const split = Math.max(base + 1.6, 4.4 + (r() - 0.5) * 1.2)
      const segs: [number, number][] = [[base, split], [split, H - 0.3]]
      segs.forEach(([y0, y1], k) => {
        const d = 0.08 + r() * 0.2
        panels.push({
          pos: [side * (W - d / 2 - 0.02), (y0 + y1) / 2, zc],
          size: [d, y1 - y0 - 0.06, colW - 0.06],
          rot: [0, side * (r() - 0.5) * 0.18, (r() - 0.5) * 0.06],
          dark: (c + k) % 3 === 0,
        })
      })
      // frisos de LED entre colunas (dois trechos, como nas referências)
      const zl = z0 + colW * c
      leds.push({ pos: [side * (W - 0.3), base + 1.1, zl], h: 1.7 })
      leds.push({ pos: [side * (W - 0.3), split + 1.55, zl], h: 2.1 })
      if (c % 2 === 1 && c < n - 1) speakers.push([side * (W - 0.55), 5.6, zc])
    }
    return { panels, leds, speakers }
  }, [side])

  return (
    <Wall normal={[-side, 0, 0]} point={[side * W, 0, 0]}>
      <mesh position={[side * W, H / 2, (F + B) / 2]} rotation-y={-side * Math.PI / 2} material={m.fabricDark}>
        <planeGeometry args={[B - F, H]} />
      </mesh>
      {parts.panels.map((p, i) => (
        <mesh key={i} position={p.pos} rotation={p.rot} material={p.dark ? m.fabricDark : m.fabric}>
          <boxGeometry args={p.size} />
        </mesh>
      ))}
      {parts.leds.map((l, i) => (
        <mesh key={i} position={l.pos} material={m.led}>
          <boxGeometry args={[0.04, l.h, 0.035]} />
        </mesh>
      ))}
      {parts.speakers.map((p, i) => (
        <group key={i} position={p} rotation={[0.25, side * 0.35, 0]}>
          <mesh material={m.black}><boxGeometry args={[0.5, 0.62, 0.42]} /></mesh>
          <mesh position={[-side * 0.22, 0, 0]} material={m.metal}><boxGeometry args={[0.04, 0.56, 0.36]} /></mesh>
        </group>
      ))}
      {/* rodapé escuro acompanhando os degraus */}
      <mesh position={[side * (W - 0.01), 0.35, (F + B) / 2]} rotation-y={-side * Math.PI / 2} material={m.black}>
        <planeGeometry args={[B - F, 0.7]} />
      </mesh>
    </Wall>
  )
}

function FrontWall({ m }: { m: Mats }) {
  return (
    <Wall normal={[0, 0, 1]} point={[0, 0, F]}>
      <mesh position={[0, H / 2, F]} material={m.black}>
        <planeGeometry args={[W * 2, H]} />
      </mesh>
      {/* moldura preta (masking) atrás da tela */}
      <mesh position={[0, SCREEN.bottom + SCREEN.h / 2, SCREEN.z - 0.5]} material={m.black}>
        <boxGeometry args={[SCREEN.w + 1.4, SCREEN.h + 1.1, 0.4]} />
      </mesh>
      {/* palco baixo */}
      <mesh position={[0, 0.25, F + 1]} material={m.black}>
        <boxGeometry args={[W * 2 - 2, 0.5, 2]} />
      </mesh>
      {/* placa de saída */}
      <mesh position={[W - 1.6, 2.7, F + 0.06]} material={m.exit}>
        <boxGeometry args={[0.36, 0.16, 0.04]} />
      </mesh>
      {/* porta de saída ao lado da tela */}
      <mesh position={[W - 1.6, 1.15, F + 0.03]} material={m.metal}>
        <boxGeometry args={[1.1, 2.3, 0.05]} />
      </mesh>
    </Wall>
  )
}

function BackWall({ m }: { m: Mats }) {
  const top = ROW_Y[ROW_Y.length - 1]
  return (
    <Wall normal={[0, 0, -1]} point={[0, 0, B]}>
      <mesh position={[0, H / 2, B]} rotation-y={Math.PI} material={m.fabricDark}>
        <planeGeometry args={[W * 2, H]} />
      </mesh>
      {/* janela da cabine de projeção */}
      <mesh position={[0, 6.35, B - 0.04]} material={m.black}>
        <boxGeometry args={[2.4, 1.3, 0.06]} />
      </mesh>
      <mesh position={[0, 6.35, B - 0.08]} material={m.glass}>
        <boxGeometry args={[2.0, 0.95, 0.04]} />
      </mesh>
      {/* portas de entrada */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 6.8, top, B - 0.05]}>
          <mesh position={[0, 1.15, 0]} material={m.black}><boxGeometry args={[1.8, 2.3, 0.08]} /></mesh>
          <mesh position={[s * -0.12, 1.1, -0.06]} material={m.metal}><boxGeometry args={[0.04, 0.5, 0.04]} /></mesh>
          <mesh position={[0, 2.55, -0.04]} material={m.exit}><boxGeometry args={[0.36, 0.14, 0.03]} /></mesh>
        </group>
      ))}
      {[-8.6, -4.2, 4.2, 8.6].map((x) => (
        <mesh key={x} position={[x, 6.4, B - 0.06]} material={m.led}>
          <boxGeometry args={[0.04, 3.2, 0.03]} />
        </mesh>
      ))}
    </Wall>
  )
}

function Ceiling({ m }: { m: Mats }) {
  const lights = useMemo(() => {
    const out: [number, number][] = []
    for (let x = -7.5; x <= 7.6; x += 3.75) for (let z = -9; z <= 10; z += 3.2) out.push([x, z])
    return out
  }, [])
  const dl = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    {
      const mesh = dl.current
      if (!mesh) return
      const o = new THREE.Object3D()
      lights.forEach(([x, z], i) => { o.position.set(x, H - 0.02, z); o.rotation.set(Math.PI / 2, 0, 0); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix) })
      mesh.instanceMatrix.needsUpdate = true
    }
  }, [lights])
  useFrame(() => { m.down.color.setScalar(0.08 + 2.9 * fx.house) })
  return (
    <Wall normal={[0, -1, 0]} point={[0, H, 0]}>
      <mesh position={[0, H, (F + B) / 2]} rotation-x={Math.PI / 2} material={m.ceiling}>
        <planeGeometry args={[W * 2, B - F]} />
      </mesh>
      <instancedMesh ref={dl} args={[undefined, m.down, lights.length]}>
        <circleGeometry args={[0.13, 20]} />
      </instancedMesh>
    </Wall>
  )
}

export function Room() {
  const m = useMats()
  useFrame(() => {
    // luzes de LED das paredes diminuem durante o filme
    m.led.color.setRGB(1, 0.85, 0.66).multiplyScalar(0.35 + 1.9 * fx.house)
  })
  return (
    <group>
      <Floor m={m} />
      <SideWall side={-1} m={m} />
      <SideWall side={1} m={m} />
      <FrontWall m={m} />
      <BackWall m={m} />
      <Ceiling m={m} />
    </group>
  )
}
