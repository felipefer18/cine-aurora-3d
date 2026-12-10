import { lazy, Suspense, useState } from 'react'
import { UI } from './ui/UI'

const Scene = lazy(() => import('./three/Scene'))

export default function App() {
  const [ready, setReady] = useState(false)
  return (
    <div className="app">
      <div className="stage">
        <Suspense fallback={null}>
          <Scene onReady={() => setTimeout(() => setReady(true), 150)} />
        </Suspense>
      </div>
      <div className="vignette" />
      <UI />
      <div className={`splash${ready ? ' off' : ''}`}>
        <div className="logo"><i /> CINE AURORA</div>
        <span>Preparando a sala 3 em 3D…</span>
        <div className="bar"><i /></div>
      </div>
    </div>
  )
}
