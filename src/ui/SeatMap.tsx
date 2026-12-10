import { useMemo } from 'react'
import { SEATS, ROW_LETTERS, ROW_Z } from '../lib/layout'
import { SESSION_BY_ID, seatKey, soldMask } from '../lib/sessions'
import { useStore } from '../lib/store'

// mapa da sala visto de cima, sincronizado com o 3D
export function SeatMap({ compact = false }: { compact?: boolean }) {
  const sessionId = useStore((s) => s.sessionId)
  const purchased = useStore((s) => s.purchased)
  const cart = useStore((s) => s.cart)
  const hover = useStore((s) => s.hover)
  const focus = useStore((s) => s.focus)
  const goSeat = useStore((s) => s.goSeat)
  const setHover = useStore((s) => s.setHover)
  const mask = soldMask(SESSION_BY_ID[sessionId])
  const inCart = useMemo(() => new Set(cart.filter((c) => c.sessionId === sessionId).map((c) => c.idx)), [cart, sessionId])

  return (
    <svg className={`seatmap${compact ? ' compact' : ''}`} viewBox="-10.4 -7.6 20.8 17.4" role="img" aria-label="Mapa de assentos">
      <defs>
        <linearGradient id="scr" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M -7.5 -6.6 Q 0 -7.5 7.5 -6.6" stroke="#f3ece6" strokeWidth="0.22" fill="none" strokeLinecap="round" />
      <path d="M -7.5 -6.6 Q 0 -7.5 7.5 -6.6 L 6 -4.6 Q 0 -5.2 -6 -4.6 Z" fill="url(#scr)" opacity="0.08" />
      <text x="0" y="-5.75" className="map-screen">TELA</text>
      {ROW_LETTERS.map((l, r) => (
        <g key={l} className="map-row">
          <text x="-9.95" y={ROW_Z[r] + 0.2}>{l}</text>
          <text x="9.95" y={ROW_Z[r] + 0.2}>{l}</text>
        </g>
      ))}
      {SEATS.map((s) => {
        const sold = !!mask[s.i] || purchased.has(seatKey(sessionId, s.i))
        const cls = [
          'map-seat',
          sold ? 'sold' : 'free',
          s.prime ? 'prime' : '',
          inCart.has(s.i) ? 'cart' : '',
          hover === s.i ? 'hover' : '',
          focus === s.i ? 'focus' : '',
        ].join(' ')
        return (
          <rect
            key={s.i}
            className={cls}
            x={s.x - 0.38} y={s.z - 0.34} width={0.76} height={0.68} rx={0.16}
            transform={`rotate(${(-s.yaw * 180) / Math.PI} ${s.x} ${s.z})`}
            onPointerEnter={() => !sold && setHover(s.i)}
            onPointerLeave={() => setHover(null)}
            onClick={() => !sold && goSeat(s.i)}
          >
            <title>{`Fila ${s.letter} · Poltrona ${s.num}${sold ? ' · ocupada' : ''}`}</title>
          </rect>
        )
      })}
    </svg>
  )
}
