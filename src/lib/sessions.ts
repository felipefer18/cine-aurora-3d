import { SEATS, SEAT_COUNT, type Seat } from './layout'

export type TicketType = 'inteira' | 'meia'
export type FilmId = 'altitude' | 'orbita' | 'verao'

export interface Film {
  id: FilmId
  title: string
  genre: string
  minutes: number
  rating: string
  tagline: string
  poster: [string, string, string]
}

// Filmes fictícios, apenas para demonstração.
export const FILMS: Film[] = [
  { id: 'altitude', title: 'Altitude', genre: 'Aventura', minutes: 128, rating: '12', tagline: 'Ninguém volta igual da montanha.', poster: ['#9cc8e8', '#3d6b4a', '#f2f4f2'] },
  { id: 'orbita', title: 'Órbita Silenciosa', genre: 'Ficção científica', minutes: 141, rating: '14', tagline: 'No espaço, o silêncio também fala.', poster: ['#05060f', '#4b2a7a', '#f0c27a'] },
  { id: 'verao', title: 'O Último Verão', genre: 'Drama', minutes: 112, rating: '10', tagline: 'Algumas despedidas duram uma estação inteira.', poster: ['#ff9a5a', '#c2416b', '#ffe3b0'] },
]
export const FILM_BY_ID = Object.fromEntries(FILMS.map((f) => [f.id, f])) as Record<FilmId, Film>

export interface Session {
  id: string
  film: FilmId
  day: string
  time: string
  format: string
  demand: number
  base: number
  seed: number
}

export const SESSIONS: Session[] = [
  { id: 'alt-1', film: 'altitude', day: 'Hoje', time: '16:10', format: 'Dublado', demand: 0.28, base: 34, seed: 7 },
  { id: 'alt-2', film: 'altitude', day: 'Hoje', time: '19:30', format: 'Legendado', demand: 0.62, base: 42, seed: 13 },
  { id: 'alt-3', film: 'altitude', day: 'Hoje', time: '22:00', format: 'Legendado', demand: 0.44, base: 42, seed: 29 },
  { id: 'orb-1', film: 'orbita', day: 'Hoje', time: '17:00', format: 'Dublado', demand: 0.4, base: 36, seed: 41 },
  { id: 'orb-2', film: 'orbita', day: 'Hoje', time: '20:40', format: 'Legendado', demand: 0.78, base: 44, seed: 53 },
  { id: 'ver-1', film: 'verao', day: 'Hoje', time: '18:15', format: 'Legendado', demand: 0.34, base: 38, seed: 67 },
  { id: 'ver-2', film: 'verao', day: 'Hoje', time: '21:20', format: 'Legendado', demand: 0.55, base: 42, seed: 79 },
]
export const SESSION_BY_ID = Object.fromEntries(SESSIONS.map((s) => [s.id, s])) as Record<string, Session>

export const PRIME_EXTRA = 12
export const FEE = 3.5

export function hash32(n: number) {
  let x = n | 0
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b)
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b)
  x ^= x >>> 16
  return (x >>> 0) / 4294967296
}

// ocupação simulada: lugares centrais e do meio para trás vendem primeiro, em grupos
const SOLD_CACHE = new Map<string, Uint8Array>()
export function soldMask(session: Session): Uint8Array {
  const hit = SOLD_CACHE.get(session.id)
  if (hit) return hit
  const mask = new Uint8Array(SEAT_COUNT)
  for (const s of SEATS) {
    const centre = 1 - Math.min(1, Math.abs(s.x) / 9)
    const depth = s.row >= 4 && s.row <= 9 ? 1 : 0.55
    const pref = 0.35 + 0.65 * centre * depth
    // pares de lugares vendidos juntos (casais/amigos)
    const pair = Math.floor(s.num / 2) + s.row * 31
    const p = session.demand * (0.55 + 0.9 * pref) * (0.75 + 0.5 * hash32(pair * 977 + session.seed))
    mask[s.i] = hash32(pair * 131 + session.seed * 7919) < p ? 1 : 0
  }
  SOLD_CACHE.set(session.id, mask)
  return mask
}

export const seatKey = (sessionId: string, idx: number) => `${sessionId}:${idx}`

export function unitPrice(session: Session, seat: Seat, type: TicketType) {
  const full = session.base + (seat.prime ? PRIME_EXTRA : 0)
  return type === 'meia' ? Math.round(full / 2) : full
}

export const TYPE_LABEL: Record<TicketType, string> = { inteira: 'Inteira', meia: 'Meia-entrada' }

export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })

export interface Combo { id: string; name: string; desc: string; price: number; emoji: string }
export const COMBOS: Combo[] = [
  { id: 'pipoca-m', name: 'Pipoca média', desc: 'Salgada ou doce', price: 26, emoji: '🍿' },
  { id: 'combo-1', name: 'Combo solo', desc: 'Pipoca média + refri 500 ml', price: 34, emoji: '🥤' },
  { id: 'combo-2', name: 'Combo casal', desc: 'Pipoca grande + 2 refris 500 ml', price: 56, emoji: '💑' },
]
