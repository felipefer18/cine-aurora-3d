import { create } from 'zustand'
import { SEATS, ROW_START } from './layout'
import { SESSIONS, SESSION_BY_ID, seatKey, soldMask, unitPrice, type TicketType } from './sessions'

export type Mode = 'room' | 'seat'
export type Panel = null | 'cart' | 'checkout' | 'success' | 'sessions'

export interface CartItem {
  key: string
  sessionId: string
  idx: number
  type: TicketType
  price: number
}

interface S {
  mode: Mode
  focus: number | null
  hover: number | null
  sessionId: string
  houseLights: boolean // luzes da sala acesas (antes do filme)
  audience: boolean // mostrar plateia nos lugares vendidos
  purchased: Set<string>
  cart: CartItem[]
  lastOrder: CartItem[]
  combos: Record<string, number>
  panel: Panel
  introDone: boolean
  ticketType: TicketType

  goRoom: () => void
  goSeat: (idx: number) => void
  stepSeat: (dc: number, dr: number) => void
  setHover: (i: number | null) => void
  setSession: (id: string) => void
  setHouseLights: (v: boolean) => void
  setAudience: (v: boolean) => void
  setPanel: (p: Panel) => void
  setTicketType: (t: TicketType) => void
  toggleCurrent: () => void
  removeFromCart: (key: string) => void
  setItemType: (key: string, t: TicketType) => void
  setCombo: (id: string, n: number) => void
  pay: () => void
  finishIntro: () => void
}

export const isTaken = (sessionId: string, idx: number, purchased: Set<string>) =>
  !!soldMask(SESSION_BY_ID[sessionId])[idx] || purchased.has(seatKey(sessionId, idx))

export const useStore = create<S>((set, get) => ({
  mode: 'room', focus: null, hover: null,
  sessionId: SESSIONS[1].id, houseLights: true, audience: true,
  purchased: new Set(), cart: [], lastOrder: [], combos: {}, panel: null, introDone: false, ticketType: 'inteira',

  goRoom: () => set({ mode: 'room', focus: null, hover: null, houseLights: true }),
  goSeat: (idx) => set({ mode: 'seat', focus: idx, hover: null, introDone: true, houseLights: false }),
  stepSeat: (dc, dr) => {
    const { focus, sessionId, purchased } = get()
    if (focus == null) return
    const cur = SEATS[focus]
    if (dc) {
      let j = focus + dc
      while (j >= ROW_START[cur.row] && j < ROW_START[cur.row + 1]) {
        if (!isTaken(sessionId, j, purchased)) { set({ focus: j }); return }
        j += dc
      }
      return
    }
    // muda de fileira: lugar livre mais próximo em x
    let r = cur.row + dr
    while (r >= 0 && r < ROW_START.length - 1) {
      let best = -1, bd = Infinity
      for (let j = ROW_START[r]; j < ROW_START[r + 1]; j++) {
        if (isTaken(sessionId, j, purchased)) continue
        const d = Math.abs(SEATS[j].x - cur.x)
        if (d < bd) { bd = d; best = j }
      }
      if (best >= 0) { set({ focus: best }); return }
      r += dr
    }
  },
  setHover: (i) => set((s) => (s.hover === i ? s : { hover: i })),
  setSession: (id) => set({ sessionId: id, cart: [], panel: null, mode: 'room', focus: null, houseLights: true }),
  setHouseLights: (v) => set({ houseLights: v }),
  setAudience: (v) => set({ audience: v }),
  setPanel: (p) => set({ panel: p }),
  setTicketType: (t) => set({ ticketType: t }),
  toggleCurrent: () => {
    const { focus, sessionId, cart, ticketType } = get()
    if (focus == null) return
    const key = seatKey(sessionId, focus)
    if (cart.some((c) => c.key === key)) { set({ cart: cart.filter((c) => c.key !== key) }); return }
    const session = SESSION_BY_ID[sessionId]
    set({ cart: [...cart, { key, sessionId, idx: focus, type: ticketType, price: unitPrice(session, SEATS[focus], ticketType) }] })
  },
  removeFromCart: (key) => set((s) => ({ cart: s.cart.filter((c) => c.key !== key) })),
  setItemType: (key, t) => set((s) => ({
    cart: s.cart.map((c) => (c.key === key ? { ...c, type: t, price: unitPrice(SESSION_BY_ID[c.sessionId], SEATS[c.idx], t) } : c)),
  })),
  setCombo: (id, n) => set((s) => ({ combos: { ...s.combos, [id]: Math.max(0, Math.min(9, n)) } })),
  pay: () => {
    const { cart, purchased } = get()
    const p = new Set(purchased)
    cart.forEach((c) => p.add(c.key))
    set({ purchased: p, lastOrder: cart, cart: [], panel: 'success', mode: 'room', focus: null, houseLights: true })
  },
  finishIntro: () => set({ introDone: true }),
}))

// acesso pelo console em desenvolvimento (usado também para gerar as imagens do README)
if (import.meta.env.DEV && typeof window !== 'undefined') (window as unknown as { __store: typeof useStore }).__store = useStore
