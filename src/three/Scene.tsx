import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { Room } from './Room'
import { Seats, Audience } from './Seats'
import { Screen, Beam, Lighting } from './Screen'
import { CameraRig } from './CameraRig'

export default function Scene({ onReady }: { onReady: () => void }) {
  return (
    <Canvas
      dpr={1}
      camera={{ fov: 42, near: 0.1, far: 400, position: [60, 40, 60] }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      onCreated={(st) => { if (import.meta.env.DEV) (window as unknown as { __r3f: unknown }).__r3f = st; onReady() }}
      onPointerMissed={() => {}}
      style={{ touchAction: 'none' }}
    >
      <Lighting />
      <Room />
      <Screen />
      <Beam />
      <Seats />
      <Audience />
      <CameraRig />
    </Canvas>
  )
}
