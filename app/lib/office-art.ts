import { furniture, gameSeats, positions, roomDepth, roomWidth, stations, type Clip, type Direction, type NPC, type Office, type Tile } from './office'
import { createOfficeMonitors, screenFrames, screenHeight, screenWidth } from './office-monitors'
import { drawOfficeParticles } from './office-particles'

export const canvasWidth = 656
export const canvasHeight = 980
export const cameraHeight = 440
const ink = '#3c304b'
const cream = '#ffefce'
const tileSize = 48
const directions: Direction[] = ['SE', 'SW', 'NE', 'NW']
const clips: Clip[] = ['idle', 'walk', 'run', 'sit', 'rise', 'typing', 'carrying', 'handoff', 'talk', 'think', 'inspect', 'operate', 'package', 'coffee', 'pour', 'cup-walk', 'sleep', 'celebrate', 'sweep', 'water', 'tidy', 'game', 'read', 'error']
const spriteWidth = 36
const spriteHeight = 38
type Point = [number, number]
const iso = (x: number, y: number, z = 0): Point => [Math.round(290 + (x - y) * tileSize / 2), Math.round(81 + (x + y) * tileSize / 4 - z)]

export function staffPosition(npc: NPC): Point {
  const [x, y] = positions(npc)
  return iso(x + .5, y + .5)
}

function polygon(ctx: CanvasRenderingContext2D, points: Point[], color: string, border?: string) {
  ctx.beginPath()
  ctx.moveTo(points[0]![0] + 0.5, points[0]![1] + 0.5)
  for (const [x, y] of points.slice(1)) ctx.lineTo(x + 0.5, y + 0.5)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  if (border) { ctx.strokeStyle = border; ctx.stroke() }
}

function block(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, d: number, top: number, bottom: number,
  colors: [string, string, string], border = ink) {
  const a = iso(x, y, top), b = iso(x + w, y, top), c = iso(x + w, y + d, top), e = iso(x, y + d, top)
  polygon(ctx, [e, c, iso(x + w, y + d, bottom), iso(x, y + d, bottom)], colors[1], border)
  polygon(ctx, [b, c, iso(x + w, y + d, bottom), iso(x + w, y, bottom)], colors[2], border)
  polygon(ctx, [a, b, c, e], colors[0], border)
}

function wallPanel(ctx: CanvasRenderingContext2D, side: 'x' | 'y', start: number, end: number, low: number, high: number, color: string, border?: string) {
  const p = (n: number, z: number) => side === 'x' ? iso(n, 0, z) : iso(0, n, z)
  polygon(ctx, [p(start, low), p(end, low), p(end, high), p(start, high)], color, border)
}

function drawTower(ctx: CanvasRenderingContext2D) {
  const floorHeight = 31
  const levels = Math.ceil((canvasHeight - iso(0, roomDepth)[1]) / floorHeight)
  for (const side of ['left', 'right'] as const) {
    const left = side === 'left'
    const span = left ? roomWidth : roomDepth
    const point = (n: number, z: number) => left ? iso(n, roomDepth, z) : iso(roomWidth, roomDepth - n, z)
    const panel = (from: number, to: number, high: number, low: number, color: string) =>
      polygon(ctx, [point(from, high), point(to, high), point(to, low), point(from, low)], color)
    panel(0, span, 0, -(levels + 1) * floorHeight, left ? '#353950' : '#252940')
    for (let story = 0; story < levels; story++) {
      const top = -11 - story * floorHeight
      panel(0, span, top, top - 2, left ? '#626482' : '#504e6a')
      panel(0, span, top - 23, top - 27, left ? '#454761' : '#393a53')
      for (let bay = 0; bay < span; bay++) {
        const pattern = (bay * 13 + story * 7 + (left ? 3 : 0)) % 17
        const lit = pattern < 4
        panel(bay + .09, bay + .94, top - 4, top - 23, lit ? '#a97b70' : left ? '#535671' : '#3d4561')
        panel(bay + .17, bay + .88, top - 6, top - 19, lit ? '#efb781' : left ? '#454d6a' : '#303956')
        panel(bay + .49, bay + .53, top - 6, top - 19, lit ? '#a6776e' : '#535976')
        if (lit) panel(bay + .24, bay + .4, top - 15, top - 19, '#ffda9b')
      }
    }
    panel(left ? span - .09 : 0, left ? span : .09, 0, -(levels + 1) * floorHeight, left ? '#77738d' : '#525570')
  }
}

function ground(ctx: CanvasRenderingContext2D) {
  drawTower(ctx)
  block(ctx, 0, 0, roomWidth, roomDepth, 0, -13, ['#f8deae', '#b68680', '#8f648e'])
  for (let y = 0; y < roomDepth; y++) {
    for (let x = 0; x < roomWidth; x++) {
      const rug = x > 0 && x < 5 && y > 4 && y < 8
      const path = y === 3 || y === 5 && x >= 6 || x === 6 && y > 2
      const palette = rug ? ['#b5a0d2', '#c1a9de'] : path ? ['#efd39e', '#f4d9a8'] : ['#f7e6c3', '#ffebcc']
      polygon(ctx, [iso(x, y), iso(x + 1, y), iso(x + 1, y + 1), iso(x, y + 1)], palette[(x + y) % 2]!, rug ? '#a88cc8' : '#e3c7a9')
    }
  }
  for (const [x, y, color] of [[1, 5, '#dbb6d7'], [1, 6, '#cba6d1'], [...gameSeats[0], '#c6a6d9'], [...gameSeats[1], '#d0abd3']] as const) {
    block(ctx, x + .11, y + .15, .73, .70, 2, 0, [color, '#a581b6', '#8d71a9'], '#a181b4')
  }
  for (const [side, depth] of [['x', roomWidth], ['y', roomDepth]] as const) {
    const frontLit = side === 'x'
    wallPanel(ctx, side, 0, depth, 0, 64, frontLit ? '#787fa97a' : '#5366868f', ink)
    wallPanel(ctx, side, 0, depth, 0, 9, frontLit ? '#c29da2' : '#9d7e9a', ink)
    wallPanel(ctx, side, 0, depth, 9, 11, frontLit ? '#fff0c6' : '#e1bec4')
    wallPanel(ctx, side, 0, depth, 59, 66, frontLit ? '#b4abc0' : '#8587a4', ink)
    wallPanel(ctx, side, 0, depth, 56, 60, frontLit ? '#ecd3c5' : '#baabc5')
    wallPanel(ctx, side, 0, depth, 24, 26, '#d3c9d491')
    for (let bay = 0; bay < depth; bay++) {
      const frame = frontLit ? '#c6b6c2' : '#9896af'
      wallPanel(ctx, side, bay, bay + .08, 11, 59, frame)
      const p = (n: number, z: number) => frontLit ? iso(n, 0, z) : iso(0, n, z)
      polygon(ctx, [p(bay + .19, 30), p(bay + .19, 42), p(bay + .75, 58), p(bay + .88, 58)], '#ffe2d929')
    }
    wallPanel(ctx, side, depth - .13, depth, 11, 59, frontLit ? '#c6b6c2' : '#9896af')
  }
}

function drawFurniture(ctx: CanvasRenderingContext2D, tile: Tile, kind: string, clock: number, busy: boolean, category: string,
  monitors: ReturnType<typeof createOfficeMonitors>) {
  const [x, y] = tile
  const box = (ox: number, oy: number, w: number, d: number, top: number, bottom: number, colors: [string, string, string]) =>
    block(ctx, x + ox, y + oy, w, d, top, bottom, colors)
  const wood: [string, string, string] = ['#ffdc9f', '#c48b71', '#9b6473']
  const purple: [string, string, string] = ['#bb9eda', '#8567a7', '#634c86']
  const green: [string, string, string] = ['#a9ba97', '#729a83', '#4f776f']
  const blue: [string, string, string] = ['#abc5cf', '#7795b2', '#536d96']
  if (kind === 'plant') {
    box(.24, .23, .48, .43, 10, 0, ['#df986c', '#bd715f', '#974f67'])
    const [px, py] = iso(x + .48, y + .45, 10)
    ctx.fillStyle = '#476a5b'; ctx.fillRect(px - 1, py - 20, 3, 20)
    for (const [dx, dy, color] of [[-8, -15, '#6d9f70'], [3, -19, '#8fb16f'], [-5, -23, '#a4c080'], [2, -12, '#608b72']] as const) {
      ctx.fillStyle = ink; ctx.fillRect(px + dx, py + dy, 7, 5)
      ctx.fillStyle = color; ctx.fillRect(px + dx + 1, py + dy + 1, 5, 3)
    }
    return
  }
  if (kind === 'sofa') {
    box(.02, .03, .77, .92, 10, 0, purple)
    box(.01, .03, .21, .92, 24, 10, purple)
    box(.21, .06, .55, .83, 13, 10, ['#d9b5da', '#ae83bd', '#9d72a9'])
    box(.49, .12, .26, .3, 16, 13, ['#ffe0a9', '#d8a178', '#be8584'])
    return
  }
  if (kind === 'shelf') {
    box(.04, .13, .79, .77, 42, 0, wood)
    for (const z of [11, 24, 37]) {
      box(.18, .27, .66, .64, z, z - 2, wood)
      for (let i = 0; i < 3; i++) box(.24 + i * .17, .56, .12, .27, z + 7, z, [green, purple, blue][i] as [string, string, string])
    }
    return
  }
  const table = kind === 'encode' || kind === 'audio' ? blue : kind === 'console' ? purple : kind === 'pantry' ? green : wood
  box(.04, .08, .91, .84, 16, 0, table)
  box(0, .02, .98, .94, 20, 16, table)
  if (kind === 'dispatch') {
    box(.08, .13, .36, .31, 32, 20, wood)
    box(.55, .2, .22, .61, 23, 20, ['#fff5d6', '#bd97a0', '#9c7490'])
    const [px, py] = iso(x + .55, y + .95, 11)
    ctx.fillStyle = '#fff0c9'; ctx.fillRect(px - 5, py - 3, 11, 5)
    return
  }
  if (kind === 'pantry') {
    box(.11, .16, .46, .42, 38, 20, ['#b192a6', '#765879', '#544665'])
    box(.64, .53, .16, .18, 26, 20, ['#fff5d6', '#e1b98e', '#bf8b84'])
    if (busy) {
      const [px, py] = iso(x + .43, y + .575, 30)
      ctx.fillStyle = '#fbc47f'
      ctx.fillRect(px, py, 2, 2 + Math.floor(clock * 10) % 5)
    }
    return
  }
  box(.15, .26, .54, .21, 24, 20, blue)
  const monitorCase = kind === 'audio' ? blue : kind === 'intake' ? wood : kind === 'inspect' ? green : purple
  box(.1, .13, .7, .19, 43, 24, monitorCase)
  const indicator = busy ? Math.floor(clock * 6) : 0
  const screenType = kind === 'produce' ? (category === 'audio' ? 'binary' : category) : kind
  const screen = monitors.get(screenType) ?? monitors.get('binary')!
  const frame = indicator % screenFrames
  const [leftX, leftY] = iso(x + .14, y + .323, 40)
  const [rightX, rightY] = iso(x + .75, y + .323, 40)
  ctx.save()
  ctx.transform((rightX - leftX) / screenWidth, (rightY - leftY) / screenWidth, 0, 1, leftX, leftY)
  ctx.drawImage(screen, frame * screenWidth, 0, screenWidth, screenHeight, 0, 0, screenWidth, screenHeight)
  ctx.restore()
  box(.27, .54, .51, .22, 22, 20, ['#fff2cf', '#bc9daa', '#96768e'])
  if (kind === 'audio') {
    box(.02, .57, .17, .23, 36, 20, purple)
    box(.8, .53, .15, .24, 37, 20, purple)
  }
  if (kind === 'encode') {
    for (let i = 0; i < 3; i++) box(.56 + i * .11, .46, .07, .07, 24, 20, i === indicator % 3 ? green : purple)
  }
}

function drawSprite(ctx: CanvasRenderingContext2D, id: number, direction: Direction, clip: Clip, frame: number) {
  const { animal, color, outfit } = stations[id]!
  const backs = direction === 'NE' || direction === 'NW'
  const flip = direction === 'SW' || direction === 'NW'
  ctx.save()
  if (flip) { ctx.translate(spriteWidth, 0); ctx.scale(-1, 1) }
  const pixel = (x: number, y: number, w: number, h: number, fill: string) => { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h) }
  const moving = ['walk', 'run', 'carrying', 'cup-walk'].includes(clip)
  if (clip === 'sleep') {
    const breath = frame < 4 ? 0 : -1
    pixel(3, 27, 24, 8, ink); pixel(4, 28 + breath, 21, 6, outfit)
    pixel(18, 22, 13, 13, ink); pixel(19, 23, 11, 11, color)
    pixel(20, 19, 4, 5, ink); pixel(21, 20, 2, 4, animal === 'panda' ? '#655578' : color)
    if (animal === 'rabbit') { pixel(16, 19, 6, 2, ink); pixel(17, 20, 6, 1, color) }
    pixel(26, 30, 5, 3, cream); pixel(24, 28, 3, 1, ink)
    const z = 17 - frame % 4
    pixel(27, z, 5, 1, '#805eb1'); pixel(29, z + 1, 1, 2, '#805eb1'); pixel(27, z + 3, 5, 1, '#805eb1')
    ctx.restore()
    return
  }
  const seated = ['typing', 'game', 'read', 'sit'].includes(clip)
  const stride = moving ? [0, 1, 3, 1, 0, -1, -3, -1][frame]! : 0
  const down = clip === 'sit' ? Math.min(frame, 3) : clip === 'rise' ? Math.max(0, 3 - frame) : seated ? 3 : 0
  const bob = down + (clip === 'celebrate' ? -Math.abs(3 - frame) : moving ? -Math.abs(stride) % 2 : frame === 3 ? 1 : 0)
  const y = (n: number) => n + bob
  const paw = backs ? color : '#ffe3bf'
  // Tail, shoes, and shirt define the silhouette at every camera-facing angle.
  if (animal === 'fox' || animal === 'cat' || animal === 'rabbit') {
    pixel(4, y(24 + frame % 2), 9, 6, ink)
    pixel(5, y(25 + frame % 2), 7, 4, animal === 'fox' ? '#ffe3b8' : color)
    if (animal === 'fox') pixel(8, y(25 + frame % 2), 4, 4, color)
  }
  pixel(12 - stride, 32, 5, 4 - Math.max(0, stride % 2), ink)
  pixel(20 + stride, 32, 5, 4 - Math.max(0, -stride % 2), ink)
  pixel(11, y(21), 15, seated ? 9 : 12, ink)
  pixel(12, y(22), 13, seated ? 8 : 10, outfit)
  pixel(17, y(24), 3, 5, backs ? '#4c426c' : cream)
  // Stepped outlines stay crisp without rotated or filtered textures.
  const tall = animal === 'rabbit' ? 7 : animal === 'cat' || animal === 'fox' ? 5 : 3
  const leftEar = y(8 - tall - (frame === 5 ? 1 : 0))
  const rightEar = y(8 - tall)
  if (animal !== 'owl') {
    pixel(9, leftEar, 6, tall + 6, ink)
    pixel(22, rightEar, 6, tall + 6, ink)
    pixel(10, leftEar + 1, 4, tall + 4, animal === 'panda' ? '#6a587b' : color)
    pixel(23, rightEar + 1, 4, tall + 4, animal === 'panda' ? '#6a587b' : color)
    if (tall > 3 && !backs) { pixel(11, leftEar + 2, 2, tall + 2, '#f7b9a8'); pixel(24, rightEar + 2, 2, tall + 2, '#f7b9a8') }
  }
  pixel(10, y(8), 17, 17, ink)
  pixel(animal === 'fox' ? 7 : 8, y(11), animal === 'fox' ? 23 : 21, 11, ink)
  pixel(11, y(9), 15, 15, color)
  pixel(9, y(12), 19, 9, color)
  if (!backs) {
    if (animal === 'owl' || animal === 'panda') {
      const patch = animal === 'owl' ? '#ffefda' : '#655578'
      pixel(14, y(12), 5, 7, patch); pixel(22, y(12), 5, 7, patch)
    }
    pixel(17, y(18), 12, 4, animal === 'owl' ? '#e9aa55' : '#ffe9c8')
    pixel(20, y(22), 6, 1, '#ffdfbc')
    const eye = animal === 'panda' ? '#fff2d9' : ink
    const blink = frame === 7 && (clip === 'idle' || clip === 'think')
    pixel(16, y(15), 2, blink ? 1 : 3, eye); pixel(24, y(15), 2, blink ? 1 : 3, eye)
    pixel(23, y(19), 3, 1 + Number(clip === 'talk' && frame % 2 === 1), ink)
    pixel(12, y(18), 2, 2, '#e8a09a')
  } else {
    pixel(11, y(18), 6, 3, '#402d5327')
    pixel(22, y(10), 3, 2, '#ffffff36')
  }
  if (['typing', 'game', 'operate', 'package', 'handoff', 'talk', 'celebrate', 'rise', 'pour', 'tidy'].includes(clip)) {
    const lift = clip === 'celebrate' || clip === 'rise' ? -7 : frame % 2 ? -2 : 0
    pixel(10, y(25 + lift), 4, 4, ink); pixel(11, y(25 + lift), 3, 3, paw)
    const right = y(24 + (clip === 'celebrate' || clip === 'rise' ? lift : -lift) - (clip === 'handoff' ? 2 : 0))
    pixel(25, right, 5, 4, ink); pixel(25, right, 4, 3, paw)
  } else if (moving) {
    pixel(11 - Math.sign(stride), y(25 - Math.sign(stride)), 3, 5, color)
    pixel(25 + Math.sign(stride), y(25 + Math.sign(stride)), 3, 5, paw)
  }
  if (clip === 'read') {
    pixel(19, y(25), 10, 5, ink); pixel(20, y(25), frame % 4 === 0 ? 4 : 8, 4, '#ffdea7'); pixel(24, y(25), 1, 4, '#946d86')
  } else if (clip === 'game') {
    pixel(19, y(27), 10, 4, ink); pixel(21, y(28), 2, 2, '#d6a9ee'); pixel(26, y(28), 1, 1, frame % 2 ? '#ffce82' : '#78b09e')
  } else if (clip === 'coffee' || clip === 'pour' || clip === 'cup-walk') {
    const cup = clip === 'coffee' ? 19 + frame % 4 : 24
    pixel(24, y(cup), 7, 6, ink); pixel(25, y(cup), 5, 4, cream); pixel(30, y(cup + 1), 2, 3, cream)
  } else if (clip === 'inspect') {
    pixel(25, y(13 + frame % 2), 6, 7, ink); pixel(26, y(14 + frame % 2), 4, 5, '#a2d6db'); pixel(29, y(20 + frame % 2), 2, 5, ink)
  } else if (clip === 'package') {
    pixel(19, y(26), 12, 7, ink); pixel(20, y(27), 10, 5, '#ddab70')
    pixel(21 + frame % 5, y(26), 3, 5, '#fff0c8')
  } else if (clip === 'sweep') {
    pixel(27 + frame % 4, y(22), 2, 12, ink); pixel(24 + frame % 4, 32, 7, 4, '#deb86a')
  } else if (clip === 'tidy') {
    pixel(22, y(26), 11, 5, ink); pixel(23, y(27), 9, 3, '#ffd997')
    pixel(23 + frame % 4, y(23), 7, 3, cream)
  } else if (clip === 'water') {
    pixel(25, y(23), 8, 6, '#5a9b9c'); pixel(33, y(23), 2, 2, '#93caca'); pixel(32, y(27 + frame % 4), 2, 2, '#83c5d1')
  } else if (clip === 'error') {
    pixel(29, 4, 5, 11, '#b95c6e'); pixel(31, 6, 1, 4, cream); pixel(31, 11, 1, 1, cream)
  }
  ctx.restore()
}

export function drawStaffHead(canvas: HTMLCanvasElement, id: number) {
  const ctx = canvas.getContext('2d')
  if (!ctx || !stations[id]) return
  ctx.save()
  ctx.translate(-6, 0)
  drawSprite(ctx, id, 'SE', 'idle', 0)
  ctx.restore()
}

export function createOfficeRenderer(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  const monitors = createOfficeMonitors()
  const background = document.createElement('canvas')
  background.width = canvasWidth; background.height = canvasHeight
  ground(background.getContext('2d')!)
  // Split by character so bitmaps fit common maximum canvas dimensions.
  const sheets = stations.map((_, id) => {
    const sheet = document.createElement('canvas')
    sheet.width = spriteWidth * 8
    sheet.height = spriteHeight * directions.length * clips.length
    const art = sheet.getContext('2d')!
    directions.forEach((direction, j) => clips.forEach((clip, k) => {
      for (let frame = 0; frame < 8; frame++) {
        art.save()
        art.translate(frame * spriteWidth, (j * clips.length + k) * spriteHeight)
        drawSprite(art, id, direction, clip, frame)
        art.restore()
      }
    }))
    return sheet
  })
  return (office: Office, showParticles = true) => {
    ctx.clearRect(0, 0, canvasWidth, canvasHeight)
    ctx.drawImage(background, 0, 0)
    const gaming = office.npcs.some(npc => npc.clip === 'game')
    const brewing = office.npcs.some(npc => npc.clip === 'pour')
    const items = [
      ...furniture.map(item => ({ pos: [item.tile[0] + .5, item.tile[1] + .5] as Tile, draw: () => drawFurniture(ctx, item.tile, item.kind, office.clock,
        (item.kind === 'audio' && office.category === 'audio' || item.kind === 'produce' && office.category !== 'audio') && office.npcs[1]!.clip === 'typing'
        || item.kind === 'encode' && office.npcs[3]!.clip === 'operate' || item.kind === 'console' && gaming
        || item.kind === 'inspect' && office.npcs[4]!.clip === 'inspect'
        || item.kind === 'pantry' && brewing || item.kind === 'intake' && office.npcs[0]!.clip === 'typing', office.category, monitors) })),
      ...office.npcs.map((npc) => {
        const at = positions(npc)
        const pos: Tile = [at[0] + .5, at[1] + .5]
        return { pos, draw: () => {
          const [x, y] = staffPosition(npc)
          ctx.fillStyle = '#644b6937'
          ctx.fillRect(x - 9, y - 2, 18, 4)
          const row = directions.indexOf(npc.facing) * clips.length + clips.indexOf(npc.clip)
          const rate = npc.clip === 'run' ? 14 : ['walk', 'carrying', 'cup-walk'].includes(npc.clip) ? 10 : npc.clip === 'idle' ? 3 : 8
          const step = Math.floor(npc.frame * rate)
          const frame = npc.clip === 'sit' || npc.clip === 'rise' ? Math.min(step, 3) : step % 8
          ctx.drawImage(sheets[npc.id]!, frame * spriteWidth, row * spriteHeight, spriteWidth, spriteHeight, x - 18, y - 36, spriteWidth, spriteHeight)
          if (npc.id === 1 && npc.clip === 'typing' && office.category === 'audio') {
            ctx.fillStyle = ink; ctx.fillRect(x - 8, y - 25, 16, 2)
            ctx.fillRect(x - 10, y - 22, 4, 6); ctx.fillRect(x + 6, y - 22, 4, 6)
            ctx.fillStyle = '#a39bdc'; ctx.fillRect(x - 9, y - 21, 2, 4); ctx.fillRect(x + 7, y - 21, 2, 4)
          }
          if (office.holder === npc.id) {
            const side = npc.facing === 'SW' || npc.facing === 'NW' ? -1 : 1
            const bx = x - 4 + side * 10, by = y - 11 + frame % 2
            ctx.fillStyle = ink; ctx.fillRect(bx, by, 10, 8)
            ctx.fillStyle = npc.id === 5 ? '#dfad68' : '#fff2cb'; ctx.fillRect(bx + 1, by + 1, 8, 6)
            ctx.fillStyle = '#a87783'; ctx.fillRect(bx + 3, by + 3, 4, 1)
          }
        } }
      }),
    ]
    items.sort((a, b) => a.pos[0] + a.pos[1] - b.pos[0] - b.pos[1])
    for (const item of items) item.draw()
    if (!showParticles) return
    for (const npc of office.npcs) {
      const [x, y] = staffPosition(npc)
      drawOfficeParticles(ctx, npc, office.category, x, y)
    }
  }
}
