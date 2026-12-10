// Geometria da sala (metros). Eixo -z aponta para a tela, +x é a direita de quem está sentado.
// Planta baseada nas referências: 3 blocos, 4 fileiras na frente (5-6-5) e 7 atrás (4-6-4),
// corredor transversal entre D e E, piso em degraus (stadium seating).

export const ROOM = { halfW: 10, front: -13, back: 11.2, height: 8.6 }
export const SCREEN = { w: 15, h: 6.3, bottom: 1.45, z: -12.25, R: 30 }
export const SCREEN_CENTER = { x: 0, y: SCREEN.bottom + SCREEN.h / 2, z: SCREEN.z }

export const ROW_LETTERS = 'ABCDEFGHIJK'.split('')
export const ROW_Z = [-4.4, -3.2, -2.0, -0.8, 1.3, 2.55, 3.8, 5.05, 6.3, 7.55, 8.8]
export const ROW_Y = [0.18, 0.48, 0.78, 1.08, 1.53, 1.98, 2.43, 2.88, 3.33, 3.78, 4.23]
export const TIER_FRONT = 0.62 // distância do centro da poltrona até a borda do degrau
export const PITCH = 0.92 // largura de cada poltrona (com braços)
export const AISLE_X = 3.38 // centro dos corredores laterais ao bloco central
export const AISLE_W = 1.24

export type Block = 'L' | 'C' | 'R'

export interface Seat {
  i: number
  row: number
  letter: string
  num: number
  label: string
  block: Block
  prime: boolean
  x: number
  y: number
  z: number
  yaw: number
}

function build(): Seat[] {
  const seats: Seat[] = []
  ROW_LETTERS.forEach((letter, r) => {
    const front = r < 4
    const side = front ? 5 : 4
    const xs: { x: number; block: Block }[] = []
    const inner = 2.76 + AISLE_W + PITCH / 2 // centro da poltrona mais próxima do corredor
    for (let k = side - 1; k >= 0; k--) xs.push({ x: -(inner + k * PITCH), block: 'L' })
    for (let k = 0; k < 6; k++) xs.push({ x: (k - 2.5) * PITCH, block: 'C' })
    for (let k = 0; k < side; k++) xs.push({ x: inner + k * PITCH, block: 'R' })
    xs.forEach(({ x, block }, n) => {
      const z = ROW_Z[r]
      // laterais giram um pouco para a tela
      const dx = SCREEN_CENTER.x - x, dz = SCREEN_CENTER.z - z
      const yaw = block === 'C' ? 0 : Math.atan2(-dx, -dz) * 0.55
      const num = n + 1
      seats.push({
        i: seats.length, row: r, letter, num, label: `${letter}${String(num).padStart(2, '0')}`,
        block, prime: block === 'C' && r >= 5 && r <= 9,
        x, y: ROW_Y[r], z, yaw,
      })
    })
  })
  return seats
}

export const SEATS = build()
export const SEAT_COUNT = SEATS.length
export const ROW_START: number[] = []
SEATS.forEach((s) => { if (ROW_START[s.row] == null) ROW_START[s.row] = s.i })
ROW_START.push(SEATS.length)

// posição do olho de quem está sentado (encostado, ~1,12 m acima do piso do degrau)
export function eyeOf(s: Seat): [number, number, number] {
  const back = 0.12
  return [s.x - Math.sin(s.yaw) * -back, s.y + 1.12, s.z + Math.cos(s.yaw) * back]
}

export interface ViewInfo {
  distance: number
  angle: number // ângulo horizontal que a tela ocupa (graus)
  offAxis: number // desvio lateral em relação ao centro da tela (graus)
  vertical: number // inclinação para olhar o centro da tela (graus, + = para cima)
  score: number // 0..100
  label: string
  hint: string
}

export function viewInfo(s: Seat): ViewInfo {
  const [ex, ey, ez] = eyeOf(s)
  const dz = ez - SCREEN_CENTER.z
  const distance = Math.hypot(ex - SCREEN_CENTER.x, dz)
  const angle = (2 * Math.atan(SCREEN.w / 2 / dz) * 180) / Math.PI
  const offAxis = (Math.atan(Math.abs(ex) / dz) * 180) / Math.PI
  const vertical = (Math.atan((SCREEN_CENTER.y - ey) / dz) * 180) / Math.PI
  // ideal ~ 40–52° de campo (padrão THX/SMPTE para salas imersivas) e no eixo
  const a = angle < 40 ? (40 - angle) * 2 : angle > 54 ? (angle - 54) * 1.6 : 0
  const o = Math.max(0, offAxis - 8) * 1.4
  const v = vertical > 6 ? (vertical - 6) * 2 : 0
  const score = Math.round(Math.max(18, Math.min(100, 100 - a - o - v)))
  let label = 'Visão ideal'
  let hint = 'Tela inteira no campo de visão, som equilibrado.'
  if (vertical > 9 && angle > 56) { label = 'Muito perto'; hint = 'Vai precisar olhar para cima e mexer a cabeça.' }
  else if (angle > 56) { label = 'Imersiva'; hint = 'A tela ocupa quase toda a visão. Para quem gosta de “entrar” no filme.' }
  else if (offAxis > 18) { label = 'Lateral'; hint = 'Imagem um pouco em diagonal. Bom preço, visão menos centralizada.' }
  else if (angle < 38) { label = 'Panorâmica'; hint = 'Visão completa e confortável, tela um pouco menor.' }
  else if (score < 80) { label = 'Boa'; hint = 'Boa visão geral da tela.' }
  return { distance, angle, offAxis, vertical, score, label, hint }
}
