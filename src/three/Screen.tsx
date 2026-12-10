import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js'
import { SCREEN, ROOM, SCREEN_CENTER } from '../lib/layout'
import { FILM_BY_ID, SESSION_BY_ID } from '../lib/sessions'
import { useStore } from '../lib/store'
import { FILM_LIGHT, filmTexture, preshowTexture } from './textures'
import { fx } from './fx'

RectAreaLightUniformsLib.init()

// tela curva: as pontas avançam em direção à plateia (raio SCREEN.R)
function curvedPlane(w: number, h: number, R: number, seg = 64) {
  const g = new THREE.PlaneGeometry(w, h, seg, 1)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    p.setZ(i, R - Math.sqrt(R * R - x * x))
  }
  g.computeVertexNormals()
  return g
}

export function Screen() {
  const sessionId = useStore((s) => s.sessionId)
  const film = FILM_BY_ID[SESSION_BY_ID[sessionId].film]
  const geo = useMemo(() => curvedPlane(SCREEN.w, SCREEN.h, SCREEN.R), [])
  const filmMat = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), [])
  const preMat = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true }), [])
  const light = useRef<THREE.RectAreaLight>(null)
  const filmCol = useMemo(() => new THREE.Color(), [])

  useEffect(() => {
    const t = filmTexture(film.id)
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
    filmMat.map = t; filmMat.needsUpdate = true
    preMat.map = preshowTexture(film); preMat.needsUpdate = true
    filmCol.set(FILM_LIGHT[film.id])
  }, [film, filmMat, preMat, filmCol])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    // movimento lento de câmera no “filme” (Ken Burns)
    const map = filmMat.map
    if (map) {
      const z = 0.9 + 0.04 * Math.sin(t * 0.07)
      map.repeat.set(z, z)
      map.offset.set((1 - z) * (0.5 + 0.45 * Math.sin(t * 0.05)), (1 - z) * (0.5 + 0.4 * Math.cos(t * 0.04)))
    }
    const film = fx.film
    filmMat.color.setScalar(0.25 + 0.85 * film)
    preMat.opacity = 1 - film
    preMat.color.setScalar(0.9)
    if (light.current) {
      light.current.color.copy(filmCol).lerp(new THREE.Color('#ffd8cc'), 1 - film)
      light.current.intensity = 1.2 + 3.2 * film
    }
  })

  return (
    <group position={[0, SCREEN_CENTER.y, SCREEN.z]}>
      <mesh geometry={geo} material={filmMat} />
      <mesh geometry={geo} material={preMat} position-z={0.01} />
      <rectAreaLight ref={light} width={SCREEN.w} height={SCREEN.h} position={[0, 0, 0.6]} intensity={2} />
    </group>
  )
}

// feixe de luz do projetor (aparece com a sala escura)
export function Beam() {
  const geo = useMemo(() => {
    const apex = new THREE.Vector3(0, 6.35, ROOM.back - 0.1)
    const hw = SCREEN.w / 2 - 0.2, y0 = SCREEN.bottom + 0.1, y1 = SCREEN.bottom + SCREEN.h - 0.1, z = SCREEN.z + 0.3
    const c = [[-hw, y0], [hw, y0], [hw, y1], [-hw, y1]].map(([x, y]) => new THREE.Vector3(x, y, z))
    const pos: number[] = [], tt: number[] = []
    for (let i = 0; i < 4; i++) {
      const a = c[i], b = c[(i + 1) % 4]
      pos.push(apex.x, apex.y, apex.z, a.x, a.y, a.z, b.x, b.y, b.z)
      tt.push(0, 1, 1)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('t', new THREE.Float32BufferAttribute(tt, 1))
    return g
  }, [])
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uO: { value: 0 }, uTime: { value: 0 } },
    vertexShader: `attribute float t; varying float vT; varying vec3 vP; void main(){ vT=t; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: `uniform float uO; uniform float uTime; varying float vT; varying vec3 vP;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
      void main(){
        float a = smoothstep(0.0, 0.12, vT) * (1.0 - 0.55*vT);
        float dust = 0.85 + 0.15*sin(vP.x*3.1+uTime*0.7)*sin(vP.y*2.3-uTime*0.5);
        gl_FragColor = vec4(vec3(0.75,0.82,1.0) * a * uO * dust, 1.0);
      }`,
  }), [])
  useFrame(({ clock }) => {
    mat.uniforms.uO.value = 0.05 * fx.film * (1 - fx.house)
    mat.uniforms.uTime.value = clock.elapsedTime
  })
  return <mesh geometry={geo} material={mat} raycast={() => null} renderOrder={5} />
}

// luzes da sala: acendem/apagam suavemente
export function Lighting() {
  const houseLights = useStore((s) => s.houseLights)
  const mode = useStore((s) => s.mode)
  const amb = useRef<THREE.AmbientLight>(null)
  const points = useRef<THREE.Group>(null)
  const scene = useThree((s) => s.scene)
  useEffect(() => { scene.background = new THREE.Color('#0b0a0d') }, [scene])
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-dt * 1.6)
    fx.house += ((houseLights ? 1 : 0) - fx.house) * k
    fx.film += ((mode === 'seat' && !houseLights ? 1 : houseLights ? 0 : 1) - fx.film) * k
    if (amb.current) amb.current.intensity = 0.08 + 0.75 * fx.house
    points.current?.children.forEach((l) => { (l as THREE.PointLight).intensity = 3 + 75 * fx.house })
  })
  const spots: [number, number, number][] = [[-5, 8, -7], [5, 8, -7], [-5, 8, 0], [5, 8, 0], [-5, 8, 7], [5, 8, 7]]
  return (
    <>
      <ambientLight ref={amb} intensity={0.5} color="#e8e2ff" />
      <hemisphereLight args={['#8a8090', '#1a1416', 0.25]} />
      <group ref={points}>
        {spots.map((p, i) => <pointLight key={i} position={p} color="#ffe2c4" intensity={40} distance={18} decay={1.6} />)}
      </group>
    </>
  )
}
