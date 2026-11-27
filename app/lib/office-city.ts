type Point = [number, number]

function polygon(ctx: CanvasRenderingContext2D, [first, ...points]: Point[], color: string) {
  if (!first) return
  ctx.beginPath()
  ctx.moveTo(...first)
  for (const point of points) ctx.lineTo(...point)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

export function drawOfficeCity(ctx: CanvasRenderingContext2D, layer: 'sky' | 'city', gutter: { x: number, y: number },
  visibleWidth: number, visibleHeight: number) {
  const { width, height } = ctx.canvas
  const offset = Math.round(gutter.y + visibleHeight * .08)
  if (layer === 'sky') {
    const sky = ctx.createLinearGradient(0, offset, 0, offset + 440)
    sky.addColorStop(0, '#282b4c')
    sky.addColorStop(.29, '#9c758e')
    sky.addColorStop(.39, '#db9f9e')
    sky.addColorStop(.54, '#5a5579')
    sky.addColorStop(1, '#242b46')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, width, height)
  }
  ctx.save()
  ctx.translate(0, offset)

  if (layer === 'sky') {
    ctx.fillStyle = '#ffc4a3'
    ctx.beginPath()
    ctx.arc(Math.round(gutter.x + visibleWidth * .18), 124, 23, 0, Math.PI * 2)
    ctx.fill()
    for (const [x, y, w, h] of [[14, 83, 86, 2], [34, 88, 43, 2], [123, 113, 103, 3], [57, 135, 107, 2],
      [434, 72, 118, 2], [473, 78, 138, 3], [545, 109, 68, 2]] as const) {
      ctx.fillStyle = '#f4c0bc43'
      ctx.fillRect(Math.round(gutter.x + x * visibleWidth / 656), y, w, h)
    }
    ctx.restore()
    return
  }

  const ridge: Point[] = [[0, 182], [0, 160]]
  for (let x = 0; x < width; x += 28) ridge.push([x, 145 + (x * 31) % 17])
  ridge.push([width, 154], [width, 182])
  polygon(ctx, ridge, '#866c8c')

  for (let x = 0; x < width; x += 9) {
    const buildingHeight = 4 + (x * 13) % 25
    ctx.fillStyle = '#736483'
    ctx.fillRect(x, 181 - buildingHeight, 6 + x % 4, buildingHeight)
    if (x % 7 === 0) ctx.fillRect(x + 3, 177 - buildingHeight, 1, 5)
  }

  const center = gutter.x + visibleWidth / 2
  const avenue = (y: number) => center - visibleWidth * .13 - (y - 177) * .68
  const boulevard = (y: number) => center + visibleWidth * .15 + (y - 177) * .55
  const roadWidth = (y: number) => 2 + (y - 177) * .05
  const crossStreetY = (x: number, y: number) => Math.round(y + (x - center) * .028)
  const rows = [197, 222, 254, 293, 338, 398, 467, 542, 617, 692, 767]
  const streetsEnd = height - offset + 40
  const buildings: Building[] = []
  const roads = [avenue, boulevard]
  const roadEdges = (road: (y: number) => number, y: number, depth: number) => {
    const back = y - depth * .55
    return [Math.min(road(y) - roadWidth(y), road(back) - roadWidth(back)) - 4,
      Math.max(road(y) + roadWidth(y), road(back) + roadWidth(back)) + 4] as const
  }
  const towers = [
    { fraction: .08, base: 335, w: 31, h: 100, d: 12, seed: 11 },
    { fraction: .17, base: 447, w: 42, h: 252, d: 20, seed: 19 },
    { fraction: .29, base: 395, w: 34, h: 128, d: 13, seed: 30 },
    { fraction: .72, base: 391, w: 34, h: 138, d: 14, seed: 21 },
    { fraction: .8, base: 496, w: 47, h: 278, d: 20, seed: 35 },
    { fraction: .93, base: 423, w: 38, h: 142, d: 17, seed: 27 },
  ].map(({ fraction, base, ...tower }) => {
    const centerX = gutter.x + fraction * visibleWidth
    const y = crossStreetY(centerX, base)
    const footprint = tower.w + tower.d
    let x = Math.round(centerX - tower.w / 2)
    for (const road of roads) {
      const [left, right] = roadEdges(road, y, tower.d)
      if (x > right || x + footprint < left) continue
      x = Math.round(fraction < .5 ? right + 4 : left - footprint - 4)
    }
    return { ...tower, x, y, band: 5, tower: true }
  })

  const ground = ctx.createLinearGradient(0, 174, 0, 580)
  ground.addColorStop(0, '#82718d')
  ground.addColorStop(.44, '#534d6a')
  ground.addColorStop(1, '#303850')
  ctx.fillStyle = ground
  ctx.fillRect(0, 181, width, streetsEnd - 181)
  for (const base of rows) {
    const left = crossStreetY(0, base)
    const right = crossStreetY(width, base)
    const lanes = Math.max(3, (base - 160) / 31)
    polygon(ctx, [[0, left], [width, right], [width, right + lanes], [0, left + lanes]], '#323850a0')
    polygon(ctx, [[0, left], [width, right], [width, right + 1], [0, left + 1]], '#a095a85c')
  }
  for (const road of roads) {
    for (const shoulder of [2, 0]) {
      const narrow = roadWidth(177) + shoulder
      const wide = roadWidth(streetsEnd) + shoulder
      polygon(ctx, [[road(177) - narrow, 177], [road(177) + narrow, 177],
        [road(streetsEnd) + wide, streetsEnd], [road(streetsEnd) - wide, streetsEnd]],
      shoulder ? '#8c7e95' : '#3b4058')
    }
    for (let y = 202; y < height - offset; y += 9 + Math.floor((y - 175) / 14)) {
      const x = road(y)
      ctx.fillStyle = '#c3adb280'
      ctx.fillRect(Math.round(x), y, 1, y > 330 ? 5 : 2)
      const lane = roadWidth(y) / 2
      ctx.fillStyle = y % 3 ? '#f7ca9d' : '#e88b89'
      ctx.fillRect(Math.round(x + (y % 3 ? lane : -lane)), y + 3, y > 320 ? 3 : 2, y > 355 ? 2 : 1)
    }
  }

  for (const [row, base] of rows.entries()) {
    const band = Math.min(row, 7)
    const step = 15 + band * 5
    for (let x = -(row % 3) * 9; x < width; x += step) {
      const seed = ((x + 69) * 37 + row * 67) % 57
      const y = crossStreetY(x, base) - 3 - seed % (3 + band * 2)
      const w = step - 5 - seed % 5
      const d = 3 + band + seed % 3
      const h = 4 + seed % (10 + band * 7)
      if (roads.some(road => {
        const [left, right] = roadEdges(road, y, d)
        return x < right && x + w + d > left
      })) continue
      if (towers.some(tower => Math.abs(tower.y - y) < 22 && x < tower.x + tower.w + tower.d && x + w + d > tower.x - 5)) continue
      buildings.push({ x, y, w, h, d, seed, band, tower: false })
    }
  }
  buildings.push(...towers)
  buildings.sort((a, b) => a.y - b.y)
  for (const building of buildings) drawBuilding(ctx, building)
  ctx.restore()
}

type Building = { x: number, y: number, w: number, h: number, d: number, seed: number, band: number, tower: boolean }

function drawBuilding(ctx: CanvasRenderingContext2D, { x, y, w, h, d, seed, band, tower }: Building) {
  const roofY = y - h
  const lift = Math.round(d * .55)
  const near = band > 2
  const roofs = near ? ['#7d728d', '#626983', '#6c6985', '#8b7287'] : ['#a48ba3', '#93829f', '#9c8098']
  const roof = roofs[seed % roofs.length]!
  const front = tower ? (seed % 2 ? '#505570' : '#555c76') : near ? '#565571' : '#7f6e86'
  const side = tower ? '#383e5a' : near ? '#3d425c' : '#685c79'

  if (near) {
    polygon(ctx, [[x - 3, y + 3], [x + d, y - lift - 2], [x + w + d + 5, y - lift - 2], [x + w + 5, y + 3]], '#888098')
    polygon(ctx, [[x + w - 1, y], [x + w + d, y - lift], [x + w + d + 12, y + lift], [x + w + 10, y + lift + 1]], '#252c437d')
  }
  ctx.fillStyle = front
  ctx.fillRect(x, roofY, w, h)
  polygon(ctx, [[x + w, roofY], [x + w + d, roofY - lift], [x + w + d, y - lift], [x + w, y]], side)
  polygon(ctx, [[x, roofY], [x + d, roofY - lift], [x + w + d, roofY - lift], [x + w, roofY]], roof)
  if (tower) {
    ctx.fillStyle = '#a499a8'
    ctx.fillRect(x, roofY, w, 2)
    ctx.fillStyle = '#60566e'
    ctx.fillRect(x + 2, y - 6, w - 4, 6)
    ctx.fillStyle = '#c6a094'
    ctx.fillRect(x + Math.floor(w / 2) - 3, y - 5, 6, 5)
    ctx.fillStyle = side
    ctx.fillRect(x + d + 2, roofY - lift - 5, Math.floor(w / 3), 7)
    ctx.fillStyle = roof
    ctx.fillRect(x + d + 2, roofY - lift - 6, Math.floor(w / 3), 2)
    if (seed % 3 !== 0) {
      ctx.fillRect(x + d + 6, roofY - lift - 17, 1, 12)
      ctx.fillStyle = '#e1929a'
      ctx.fillRect(x + d + 5, roofY - lift - 18, 3, 1)
    }
  }
  for (let floor = 5; floor < h - 5; floor += tower ? 9 : 5 + band) {
    if (tower) {
      ctx.fillStyle = '#3f4662'
      ctx.fillRect(x, roofY + floor - 1, w, 5)
      polygon(ctx, [[x + w, roofY + floor - 1], [x + w + d, roofY + floor - lift - 1],
        [x + w + d, roofY + floor - lift + 4], [x + w, roofY + floor + 4]], '#303953')
      for (let pane = 4; pane < d - 2; pane += 5) {
        ctx.fillStyle = (seed + pane * 5 + floor * 3) % 19 < 4 ? '#ba938e' : '#4a536e'
        ctx.fillRect(x + w + pane, roofY + floor - Math.round(pane * lift / d), 2, 3)
      }
    }
    for (let column = 3; column < w - 2; column += tower ? 6 : 4 + Math.floor(band / 2)) {
      const lit = (seed + floor * 3 + column * 7) % 17 < 3
      ctx.fillStyle = lit ? (near ? '#e1ac8d' : '#d9aba8') : (near ? '#666d89' : '#736783')
      ctx.fillRect(x + column, roofY + floor, tower ? 3 : band > 3 ? 2 : 1, tower ? 3 : band > 4 ? 2 : 1)
    }
  }
}
