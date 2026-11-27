import type { Clip, NPC } from './office'

const glyphs = {
  zero: ['111', '101', '101', '101', '111'],
  one: ['010', '110', '010', '010', '111'],
  note: ['00110', '00101', '00100', '11100', '11000'],
  notes: ['01111', '01001', '01001', '11011', '10010'],
  spark: ['00100', '00100', '11111', '00100', '00100'],
  diamond: ['010', '111', '010'],
  check: ['00001', '00010', '10100', '01000'],
  image: ['11111', '10001', '10101', '11011', '11111'],
  page: ['11100', '10110', '11010', '10110', '11110'],
  cells: ['11111', '10101', '11111', '10101', '11111'],
  box: ['01110', '11011', '11111', '10001', '11111'],
  drop: ['010', '010', '111', '111', '010'],
  sleep: ['1111', '0010', '0100', '1111'],
  heart: ['01010', '11111', '11111', '01110', '00100'],
  chat: ['11111', '10101', '11111', '01000'],
  steam: ['010', '100', '010', '001', '010'],
  game: ['01110', '11111', '10101', '10001'],
  leaf: ['0011', '0111', '1100', '1000'],
  alert: ['1', '1', '1', '0', '1'],
  dust: ['110', '011'],
} as const

type Glyph = keyof typeof glyphs
type Effect = { symbols: readonly Glyph[], colors: readonly string[], count: number, ground?: boolean }
const bits: Effect = { symbols: ['zero', 'one', 'diamond'], colors: ['#c1ffba', '#86e4cc'], count: 6 }
const fileEffects: Partial<Record<string, Effect>> = {
  binary: bits,
  audio: { symbols: ['note', 'notes', 'spark'], colors: ['#baf5ff', '#f9c2ff', '#fff1af'], count: 7 },
  image: { symbols: ['image', 'diamond', 'spark'], colors: ['#ffd09e', '#ffb5cf', '#b7edcd'], count: 6 },
  document: { symbols: ['page', 'page', 'spark'], colors: ['#fff0c6', '#eaccff'], count: 5 },
  dataset: { symbols: ['cells', 'zero', 'one'], colors: ['#b6dcff', '#93f1de'], count: 6 },
}
const activityEffects: Partial<Record<Clip, Effect>> = {
  typing: { symbols: ['page', 'check', 'diamond'], colors: ['#ffe8b4', '#baf3cc'], count: 5 },
  operate: bits,
  inspect: { symbols: ['check', 'spark', 'diamond'], colors: ['#b9f5cc', '#d3eaff'], count: 5 },
  think: { symbols: ['diamond', 'spark'], colors: ['#e6d2fc'], count: 3 },
  handoff: { symbols: ['page', 'spark', 'check'], colors: ['#ffe6b1', '#e5ccff'], count: 4 },
  carrying: { symbols: ['page', 'diamond'], colors: ['#ffe1a2', '#f4c1e6'], count: 3 },
  package: { symbols: ['box', 'check', 'spark'], colors: ['#ffd095', '#b9edc7'], count: 5 },
  celebrate: { symbols: ['spark', 'heart', 'diamond'], colors: ['#fff1a5', '#ffb5d1', '#b9f5d2'], count: 7 },
  coffee: { symbols: ['steam', 'steam', 'heart'], colors: ['#fff0d8', '#ffc0ba'], count: 4 },
  pour: { symbols: ['steam', 'drop'], colors: ['#ffe0bc', '#fff0da'], count: 4 },
  'cup-walk': { symbols: ['steam', 'diamond'], colors: ['#fff0d8', '#ffc0ba'], count: 3 },
  sleep: { symbols: ['sleep'], colors: ['#ddd1ff', '#b8d3fa'], count: 3 },
  read: { symbols: ['page', 'diamond'], colors: ['#ffeab9', '#ded0ff'], count: 3 },
  talk: { symbols: ['chat', 'heart', 'diamond'], colors: ['#fccde3', '#dcd1ff'], count: 4 },
  game: { symbols: ['game', 'spark', 'note'], colors: ['#b8f3da', '#fbc5fc', '#fff0a6'], count: 5 },
  water: { symbols: ['drop', 'leaf', 'spark'], colors: ['#9eeeff', '#bdecb4'], count: 5 },
  sweep: { symbols: ['dust', 'dust', 'diamond'], colors: ['#f5d2a6', '#e9bbaa'], count: 4, ground: true },
  tidy: { symbols: ['spark', 'check'], colors: ['#fff1bc', '#c6f4d5'], count: 4 },
  walk: { symbols: ['dust'], colors: ['#f3dcbb'], count: 2, ground: true },
  run: { symbols: ['dust'], colors: ['#f3dcbb'], count: 3, ground: true },
  error: { symbols: ['alert', 'diamond'], colors: ['#ffadb6', '#ffc29e'], count: 5 },
}

function drawGlyph(ctx: CanvasRenderingContext2D, glyph: Glyph, x: number, y: number, color: string) {
  const rows = glyphs[glyph]
  ctx.fillStyle = '#362840'
  for (let row = 0; row < rows.length; row++) {
    const pixels = rows[row]!
    for (let col = 0; col < pixels.length; col++) {
      if (pixels[col] === '1') ctx.fillRect(x + col, y + row, 2, 2)
    }
  }
  ctx.fillStyle = color
  for (let row = 0; row < rows.length; row++) {
    const pixels = rows[row]!
    for (let col = 0; col < pixels.length; col++) {
      if (pixels[col] === '1') ctx.fillRect(x + col, y + row, 1, 1)
    }
  }
}

export function drawOfficeParticles(ctx: CanvasRenderingContext2D, npc: NPC, category: string, x: number, y: number) {
  const production = npc.id === 1 && npc.clip === 'typing' ? fileEffects[category] : undefined
  const effect = production ?? activityEffects[npc.clip]
  if (!effect) return

  const { count, symbols, colors, ground } = effect
  for (let i = 0; i < count; i++) {
    const phase = (npc.frame * (ground ? 1.6 : .85) + i / count) % 1
    const side = (i + npc.id) % 2 === 0 ? 1 : -1
    const dx = side * (13 + phase * 10 + i % 3 * 3)
    const dy = (ground ? -3 : -18 - i % 3 * 4) - phase * (ground ? 7 : 15)
    ctx.globalAlpha = Math.min(1, phase * 6, (1 - phase) * 5)
    drawGlyph(ctx, symbols[i % symbols.length]!, Math.round(x + dx) - 2, Math.round(y + dy), colors[i % colors.length]!)
  }
  ctx.globalAlpha = 1
}
