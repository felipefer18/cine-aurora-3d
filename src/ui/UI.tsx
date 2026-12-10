import { useEffect, useMemo, useState } from 'react'
import { useStore, isTaken } from '../lib/store'
import { SEATS, SEAT_COUNT, viewInfo } from '../lib/layout'
import {
  FILMS, FILM_BY_ID, SESSIONS, SESSION_BY_ID, COMBOS, FEE, PRIME_EXTRA, TYPE_LABEL,
  brl, hash32, seatKey, soldMask, unitPrice, type Film, type TicketType,
} from '../lib/sessions'
import { SeatMap } from './SeatMap'

export function UI() {
  const mode = useStore((s) => s.mode)
  const panel = useStore((s) => s.panel)
  const introDone = useStore((s) => s.introDone)

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const st = useStore.getState()
      if (e.key === 'Escape') {
        if (st.panel) st.setPanel(null)
        else if (st.mode === 'seat') st.goRoom()
      }
      if (st.mode === 'seat' && !st.panel) {
        if (e.key === 'ArrowLeft') st.stepSeat(-1, 0)
        if (e.key === 'ArrowRight') st.stepSeat(1, 0)
        if (e.key === 'ArrowUp') st.stepSeat(0, -1)
        if (e.key === 'ArrowDown') st.stepSeat(0, 1)
        if (e.key === 'Enter') st.toggleCurrent()
        if (e.key.toLowerCase() === 'l') st.setHouseLights(!st.houseLights)
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])

  return (
    <div className={`ui mode-${mode}`}>
      <TopBar />
      {introDone && mode === 'room' && <RoomPanel />}
      {mode === 'seat' && <SeatPanel />}
      {!introDone && <div className="intro-tag">Sala 3 · 162 poltronas reclináveis · tela curva de 15 m</div>}
      {introDone && mode === 'room' && <div className="hint">Arraste para girar · role para aproximar · clique numa poltrona vermelha</div>}
      <Tooltip />
      {panel === 'cart' && <CartDrawer />}
      {panel === 'checkout' && <Checkout />}
      {panel === 'success' && <Success />}
      {panel === 'sessions' && <SessionPicker />}
    </div>
  )
}

function Poster({ film, size = 'md' }: { film: Film; size?: 'sm' | 'md' | 'lg' }) {
  const [a, b, c] = film.poster
  return (
    <div className={`poster ${size}`} style={{ background: `linear-gradient(160deg, ${a} 0%, ${b} 70%)` }}>
      <span style={{ color: c }}>{film.title}</span>
      <em>{film.rating}</em>
    </div>
  )
}

// ---------------------------------------------------------------- barra superior
function TopBar() {
  const sessionId = useStore((s) => s.sessionId)
  const cart = useStore((s) => s.cart)
  const setPanel = useStore((s) => s.setPanel)
  const session = SESSION_BY_ID[sessionId]
  const film = FILM_BY_ID[session.film]
  const total = cart.reduce((a, c) => a + c.price, 0)
  return (
    <header className="topbar">
      <div className="brand"><i /> <b>Cine Aurora</b><span>Shopping Central</span></div>
      <button className="session-chip" onClick={() => setPanel('sessions')}>
        <Poster film={film} size="sm" />
        <div>
          <b>{film.title}</b>
          <span>{session.day} · {session.time} · {session.format} · Sala 3</span>
        </div>
        <small>trocar</small>
      </button>
      <button className={`cart-btn${cart.length ? ' has' : ''}`} onClick={() => setPanel('cart')}>
        <svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 7h16l-1.5 11h-13zM8 7V5a4 4 0 0 1 8 0v2" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
        {cart.length ? <><b>{cart.length}</b><span>{brl(total)}</span></> : <span>Carrinho</span>}
      </button>
    </header>
  )
}

// ---------------------------------------------------------------- painel da sala
function RoomPanel() {
  const sessionId = useStore((s) => s.sessionId)
  const purchased = useStore((s) => s.purchased)
  const setSession = useStore((s) => s.setSession)
  const setPanel = useStore((s) => s.setPanel)
  const goSeat = useStore((s) => s.goSeat)
  const session = SESSION_BY_ID[sessionId]
  const film = FILM_BY_ID[session.film]
  const mask = soldMask(session)
  let free = 0
  for (let i = 0; i < SEAT_COUNT; i++) if (!mask[i] && !purchased.has(seatKey(sessionId, i))) free++

  // sugestão: melhor visão livre
  const best = useMemo(() => {
    let bi = -1, bs = -1
    for (const s of SEATS) {
      if (isTaken(sessionId, s.i, purchased)) continue
      const v = viewInfo(s).score - (s.prime ? 0 : 1)
      if (v > bs) { bs = v; bi = s.i }
    }
    return bi
  }, [sessionId, purchased])

  return (
    <aside className="panel room-panel">
      <div className="film-head">
        <Poster film={film} />
        <div>
          <small>{film.genre} · {Math.floor(film.minutes / 60)}h{String(film.minutes % 60).padStart(2, '0')}</small>
          <h1>{film.title}</h1>
          <p>{film.tagline}</p>
        </div>
      </div>
      <div className="times">
        {SESSIONS.filter((s) => s.film === film.id).map((s) => (
          <button key={s.id} className={s.id === sessionId ? 'on' : ''} onClick={() => setSession(s.id)}>
            <b>{s.time}</b><span>{s.format}</span>
          </button>
        ))}
        <button className="more" onClick={() => setPanel('sessions')}>outros filmes</button>
      </div>
      <div className="map-wrap">
        <SeatMap />
      </div>
      <div className="legend">
        <span><i className="lg free" />Livre</span>
        <span><i className="lg prime" />Prime +{brl(PRIME_EXTRA)}</span>
        <span><i className="lg sold" />Ocupada</span>
        <span><i className="lg cart" />Sua escolha</span>
      </div>
      <div className="room-foot">
        <div><b>{free}</b> de {SEAT_COUNT} livres<br /><small>a partir de {brl(session.base)}</small></div>
        {best >= 0 && (
          <button className="btn ghost" onClick={() => goSeat(best)}>
            ✦ Melhor lugar livre ({SEATS[best].label})
          </button>
        )}
      </div>
    </aside>
  )
}

// ---------------------------------------------------------------- vista da poltrona
function ScoreRing({ score }: { score: number }) {
  const r = 26, c = 2 * Math.PI * r
  return (
    <svg className="ring" viewBox="0 0 64 64">
      <circle cx="32" cy="32" r={r} className="track" />
      <circle cx="32" cy="32" r={r} className="val" strokeDasharray={`${(c * score) / 100} ${c}`} transform="rotate(-90 32 32)" />
      <text x="32" y="37">{score}</text>
    </svg>
  )
}

function SeatPanel() {
  const focus = useStore((s) => s.focus)
  const sessionId = useStore((s) => s.sessionId)
  const cart = useStore((s) => s.cart)
  const ticketType = useStore((s) => s.ticketType)
  const houseLights = useStore((s) => s.houseLights)
  const audience = useStore((s) => s.audience)
  const st = useStore.getState()
  const [showMap, setShowMap] = useState(false)
  if (focus == null) return null
  const seat = SEATS[focus]
  const session = SESSION_BY_ID[sessionId]
  const v = viewInfo(seat)
  const inCart = cart.some((c) => c.key === seatKey(sessionId, focus))
  const price = unitPrice(session, seat, ticketType)

  return (
    <>
      <button className="back-btn" onClick={st.goRoom}>← Voltar para a sala</button>
      <div className="seat-toggles">
        <button className={houseLights ? 'on' : ''} onClick={() => st.setHouseLights(!houseLights)}>
          {houseLights ? '💡 Luzes acesas' : '🎬 Sessão começando'}
        </button>
        <button className={audience ? 'on' : ''} onClick={() => st.setAudience(!audience)}>
          👥 Plateia {audience ? 'visível' : 'oculta'}
        </button>
        <button className={showMap ? 'on' : ''} onClick={() => setShowMap(!showMap)}>🗺️ Mapa</button>
      </div>
      {showMap && <div className="float-map panel"><SeatMap compact /></div>}
      <aside className="panel seat-panel">
        <div className="seat-head">
          <div>
            <small>Sua visão da</small>
            <h2>Fila {seat.letter} · Poltrona {String(seat.num).padStart(2, '0')}</h2>
            <div className="badges">
              {seat.prime && <span className="badge prime">Prime</span>}
              <span className="badge">Reclinável</span>
              <span className="badge">{seat.block === 'C' ? 'Bloco central' : seat.block === 'L' ? 'Bloco esquerdo' : 'Bloco direito'}</span>
            </div>
          </div>
          <div className="nav">
            <button onClick={() => st.stepSeat(0, -1)} title="Fileira da frente">▲</button>
            <div>
              <button onClick={() => st.stepSeat(-1, 0)} title="Poltrona à esquerda">◀</button>
              <button onClick={() => st.stepSeat(1, 0)} title="Poltrona à direita">▶</button>
            </div>
            <button onClick={() => st.stepSeat(0, 1)} title="Fileira de trás">▼</button>
          </div>
        </div>
        <div className="view-score">
          <ScoreRing score={v.score} />
          <div>
            <b>{v.label}</b>
            <p>{v.hint}</p>
          </div>
        </div>
        <div className="stats">
          <div><b>{v.distance.toFixed(1)} m</b><span>até a tela</span></div>
          <div><b>{Math.round(v.angle)}°</b><span>campo de visão</span></div>
          <div><b>{Math.round(v.offAxis)}°</b><span>fora do centro</span></div>
        </div>
        <div className="seg">
          {(['inteira', 'meia'] as TicketType[]).map((t) => (
            <button key={t} className={ticketType === t ? 'on' : ''} onClick={() => st.setTicketType(t)}>
              {TYPE_LABEL[t]}<span>{brl(unitPrice(session, seat, t))}</span>
            </button>
          ))}
        </div>
        <button className={`btn primary big${inCart ? ' added' : ''}`} onClick={st.toggleCurrent}>
          {inCart ? '✓ No carrinho · remover' : `Quero esta poltrona · ${brl(price)}`}
        </button>
        {cart.length > 0 && (
          <button className="btn ghost wide" onClick={() => st.setPanel('cart')}>
            Ver carrinho ({cart.length}) · {brl(cart.reduce((a, c) => a + c.price, 0))}
          </button>
        )}
        <p className="tiny">Arraste para olhar ao redor · role para zoom · setas trocam de poltrona · L acende as luzes</p>
      </aside>
    </>
  )
}

// ---------------------------------------------------------------- dica ao passar o mouse
function Tooltip() {
  const hover = useStore((s) => s.hover)
  const mode = useStore((s) => s.mode)
  const sessionId = useStore((s) => s.sessionId)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  useEffect(() => {
    const m = (e: PointerEvent) => setPos({ x: e.clientX, y: e.clientY })
    window.addEventListener('pointermove', m)
    return () => window.removeEventListener('pointermove', m)
  }, [])
  if (hover == null || mode !== 'room') return null
  const s = SEATS[hover]
  const v = viewInfo(s)
  return (
    <div className="tooltip" style={{ left: pos.x + 16, top: pos.y + 14 }}>
      <b>Fila {s.letter} · {String(s.num).padStart(2, '0')}</b>{s.prime && <span className="badge prime">Prime</span>}
      <div>{v.label} · nota {v.score}</div>
      <div className="price">{brl(unitPrice(SESSION_BY_ID[sessionId], s, 'inteira'))}</div>
      <small>clique para ver a visão</small>
    </div>
  )
}

// ---------------------------------------------------------------- carrinho
function CartDrawer() {
  const cart = useStore((s) => s.cart)
  const st = useStore.getState()
  const sub = cart.reduce((a, c) => a + c.price, 0)
  const fees = cart.length * FEE
  return (
    <div className="overlay" onClick={() => st.setPanel(null)}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <header><h3>Seu carrinho</h3><button className="x" onClick={() => st.setPanel(null)}>✕</button></header>
        {cart.length === 0 && <p className="empty">Nenhuma poltrona ainda. Clique numa poltrona livre na sala para ver a visão dela e adicionar.</p>}
        <ul className="items">
          {cart.map((c) => {
            const s = SEATS[c.idx]
            const ses = SESSION_BY_ID[c.sessionId]
            return (
              <li key={c.key}>
                <div className="seat-tag">{s.label}</div>
                <div className="grow">
                  <b>Fila {s.letter} · Poltrona {s.num}{s.prime ? ' · Prime' : ''}</b>
                  <span>{FILM_BY_ID[ses.film].title} · {ses.time}</span>
                  <select value={c.type} onChange={(e) => st.setItemType(c.key, e.target.value as TicketType)}>
                    <option value="inteira">Inteira</option>
                    <option value="meia">Meia-entrada</option>
                  </select>
                </div>
                <div className="right">
                  <b>{brl(c.price)}</b>
                  <button onClick={() => { st.goSeat(c.idx); st.setPanel(null) }}>ver visão</button>
                  <button onClick={() => st.removeFromCart(c.key)}>remover</button>
                </div>
              </li>
            )
          })}
        </ul>
        {cart.length > 0 && (
          <footer>
            <div className="sum"><span>Ingressos</span><b>{brl(sub)}</b></div>
            <div className="sum"><span>Taxa de conveniência</span><b>{brl(fees)}</b></div>
            <div className="sum total"><span>Total</span><b>{brl(sub + fees)}</b></div>
            <button className="btn primary big" onClick={() => st.setPanel('checkout')}>Continuar</button>
          </footer>
        )}
      </aside>
    </div>
  )
}

// ---------------------------------------------------------------- pagamento (simulado)
function Checkout() {
  const cart = useStore((s) => s.cart)
  const combos = useStore((s) => s.combos)
  const st = useStore.getState()
  const [method, setMethod] = useState<'pix' | 'card'>('pix')
  const [paying, setPaying] = useState(false)
  const sub = cart.reduce((a, c) => a + c.price, 0)
  const fees = cart.length * FEE
  const snacks = COMBOS.reduce((a, c) => a + (combos[c.id] ?? 0) * c.price, 0)
  const total = sub + fees + snacks
  const pay = () => { setPaying(true); setTimeout(() => st.pay(), 1400) }
  return (
    <div className="overlay center" onClick={() => !paying && st.setPanel(null)}>
      <div className="modal checkout" onClick={(e) => e.stopPropagation()}>
        <header><h3>Finalizar compra</h3><button className="x" onClick={() => st.setPanel('cart')}>←</button></header>
        <h4>Bomboniere <small>retire sem fila no balcão</small></h4>
        <div className="combos">
          {COMBOS.map((c) => (
            <div key={c.id} className="combo">
              <span className="emo">{c.emoji}</span>
              <div className="grow"><b>{c.name}</b><span>{c.desc}</span></div>
              <b>{brl(c.price)}</b>
              <div className="stepper">
                <button onClick={() => st.setCombo(c.id, (combos[c.id] ?? 0) - 1)}>−</button>
                <span>{combos[c.id] ?? 0}</span>
                <button onClick={() => st.setCombo(c.id, (combos[c.id] ?? 0) + 1)}>+</button>
              </div>
            </div>
          ))}
        </div>
        <h4>Pagamento</h4>
        <div className="seg">
          <button className={method === 'pix' ? 'on' : ''} onClick={() => setMethod('pix')}>Pix<span>aprovação na hora</span></button>
          <button className={method === 'card' ? 'on' : ''} onClick={() => setMethod('card')}>Cartão<span>crédito ou débito</span></button>
        </div>
        <p className="demo-note">Demonstração: nenhum pagamento real é feito.</p>
        <div className="sum"><span>{cart.length} ingresso(s)</span><b>{brl(sub)}</b></div>
        <div className="sum"><span>Taxa de conveniência</span><b>{brl(fees)}</b></div>
        {snacks > 0 && <div className="sum"><span>Bomboniere</span><b>{brl(snacks)}</b></div>}
        <div className="sum total"><span>Total</span><b>{brl(total)}</b></div>
        <button className="btn primary big" disabled={paying} onClick={pay}>
          {paying ? 'Confirmando pagamento…' : `Pagar ${brl(total)} (simulado)`}
        </button>
      </div>
    </div>
  )
}

function QR({ seed }: { seed: number }) {
  const n = 21
  const cells: [number, number][] = []
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const finder = (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7)
    if (finder) {
      const fx = x < 7 ? x : x - (n - 7), fy = y < 7 ? y : y - (n - 7)
      const ring = Math.max(Math.abs(fx - 3), Math.abs(fy - 3))
      if (ring !== 2) cells.push([x, y])
    } else if (hash32(seed * 1009 + y * n + x) > 0.52) cells.push([x, y])
  }
  return (
    <svg viewBox={`-1 -1 ${n + 2} ${n + 2}`} className="qr">
      <rect x="-1" y="-1" width={n + 2} height={n + 2} fill="#fff" />
      {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" fill="#111" />)}
    </svg>
  )
}

function Success() {
  const order = useStore((s) => s.lastOrder)
  const combos = useStore((s) => s.combos)
  const st = useStore.getState()
  const close = () => { useStore.setState({ combos: {} }); st.setPanel(null) }
  return (
    <div className="overlay center" onClick={close}>
      <div className="modal success" onClick={(e) => e.stopPropagation()}>
        <div className="ok">✓</div>
        <h3>Compra confirmada!</h3>
        <p>Seus ingressos também foram enviados por e-mail. Apresente o QR code na entrada da sala.</p>
        <div className="tickets">
          {order.map((c) => {
            const s = SEATS[c.idx]
            const ses = SESSION_BY_ID[c.sessionId]
            const film = FILM_BY_ID[ses.film]
            return (
              <div key={c.key} className="ticket">
                <div className="t-left">
                  <small>Cine Aurora · Sala 3</small>
                  <b>{film.title}</b>
                  <span>{ses.day} · {ses.time} · {ses.format}</span>
                  <div className="t-seat"><em>Fila</em>{s.letter}<em>Poltrona</em>{String(s.num).padStart(2, '0')}</div>
                  <span>{TYPE_LABEL[c.type]} · {brl(c.price)}</span>
                </div>
                <QR seed={c.idx + ses.seed} />
              </div>
            )
          })}
        </div>
        {COMBOS.some((c) => combos[c.id]) && (
          <div className="voucher">
            🍿 Bomboniere (retire no balcão sem fila): {COMBOS.filter((c) => combos[c.id]).map((c) => `${combos[c.id]}× ${c.name}`).join(' · ')}
          </div>
        )}
        <button className="btn primary" onClick={close}>Voltar para a sala</button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- escolher filme e horário
function SessionPicker() {
  const sessionId = useStore((s) => s.sessionId)
  const purchased = useStore((s) => s.purchased)
  const st = useStore.getState()
  return (
    <div className="overlay center" onClick={() => st.setPanel(null)}>
      <div className="modal sessions" onClick={(e) => e.stopPropagation()}>
        <header><h3>Em cartaz · Sala 3</h3><button className="x" onClick={() => st.setPanel(null)}>✕</button></header>
        {FILMS.map((f) => (
          <div key={f.id} className="film-row">
            <Poster film={f} />
            <div className="grow">
              <small>{f.genre} · {f.minutes} min · {f.rating === 'L' ? 'Livre' : f.rating + ' anos'}</small>
              <b>{f.title}</b>
              <p>{f.tagline}</p>
              <div className="times">
                {SESSIONS.filter((s) => s.film === f.id).map((s) => {
                  const mask = soldMask(s)
                  let free = 0
                  for (let i = 0; i < SEAT_COUNT; i++) if (!mask[i] && !purchased.has(seatKey(s.id, i))) free++
                  return (
                    <button key={s.id} className={s.id === sessionId ? 'on' : ''} onClick={() => st.setSession(s.id)}>
                      <b>{s.time}</b><span>{s.format} · {free} livres</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
