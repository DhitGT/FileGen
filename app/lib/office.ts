import { randomWithSeed, type JobEvent, type Stage } from './generation'

export type Tile = readonly [number, number]
export type Direction = 'SE' | 'SW' | 'NW' | 'NE'
export type Clip = 'idle' | 'walk' | 'run' | 'sit' | 'rise' | 'typing' | 'carrying' | 'handoff' | 'talk' | 'think' | 'inspect' | 'operate' | 'package' | 'coffee' | 'pour' | 'cup-walk' | 'sleep' | 'celebrate' | 'sweep' | 'water' | 'tidy' | 'game' | 'read' | 'error'
type Motion = 'idle' | 'moving' | 'arriving' | 'interacting' | 'working' | 'waiting' | 'carrying' | 'handing_over' | 'celebrating' | 'recovering'
type Leisure = 'sleep' | 'game' | 'multi' | 'coffee' | 'read' | 'talk' | 'water' | 'sweep' | 'tidy' | 'wander'
type Zone = { activity: Leisure, seats: Tile[], face: Direction[] }
export const roomWidth = 12
export const roomDepth = 9
const directions = ['SE', 'SW', 'NW', 'NE'] as const
const steps: Tile[] = [[1, 0], [0, 1], [-1, 0], [0, -1]]
export const key = (tile: Tile) => `${tile[0]},${tile[1]}`
const same = (a: Tile, b: Tile) => key(a) === key(b)
const gameConsole: Tile = [3, 6]
export const gameSeats = [
  [gameConsole[0], gameConsole[1] + 1],
  [gameConsole[0] + 1, gameConsole[1] + 1],
] as const satisfies readonly [Tile, Tile]
export const furniture = [
  { tile: [1, 2], kind: 'intake' }, { tile: [4, 1], kind: 'produce' },
  { tile: [7, 1], kind: 'audio' }, { tile: [10, 1], kind: 'encode' },
  { tile: [10, 4], kind: 'inspect' }, { tile: [9, 7], kind: 'dispatch' },
  { tile: [0, 5], kind: 'sofa' }, { tile: [0, 6], kind: 'sofa' },
  { tile: gameConsole, kind: 'console' }, { tile: [0, 8], kind: 'plant' },
  { tile: [5, 8], kind: 'pantry' }, { tile: [11, 7], kind: 'plant' },
  { tile: [0, 0], kind: 'shelf' }, { tile: [11, 0], kind: 'shelf' },
] as const satisfies ReadonlyArray<{ tile: Tile, kind: string }>
export const stations = [
  { name: 'Mochi', animal: 'cat', role: 'Penerimaan', color: '#e3a85e', outfit: '#7060b7', seat: [1, 3], meeting: [2, 3], face: 'NE', favorite: 'sleep' },
  { name: 'Finn', animal: 'fox', role: 'Produksi', color: '#e77d47', outfit: '#629ca0', seat: [4, 2], meeting: [5, 2], face: 'NE', favorite: 'game' },
  { name: 'Momo', animal: 'rabbit', role: 'Kurir', color: '#f0bed0', outfit: '#7961b4', seat: [6, 4], meeting: [6, 5], face: 'NW', favorite: 'talk' },
  { name: 'Boba', animal: 'bear', role: 'Encoding', color: '#ba865f', outfit: '#dca650', seat: [10, 2], meeting: [9, 2], face: 'NE', favorite: 'coffee' },
  { name: 'Ollie', animal: 'owl', role: 'Inspeksi', color: '#b195d8', outfit: '#65649d', seat: [10, 5], meeting: [9, 5], face: 'NE', favorite: 'read' },
  { name: 'Pudding', animal: 'panda', role: 'Pengemasan', color: '#fff3df', outfit: '#72a47e', seat: [9, 6], meeting: [8, 6], face: 'SW', favorite: 'water' },
] as const satisfies ReadonlyArray<{ name: string, animal: string, role: string, color: string, outfit: string, seat: Tile, meeting: Tile, face: Direction, favorite: Leisure }>
const audioStation = { seat: [7, 2], meeting: [8, 2], face: 'NE' } as const
const zones: Zone[] = [
  { activity: 'sleep', seats: [[1, 5]], face: ['NW'] },
  { activity: 'read', seats: [[1, 6]], face: ['NW'] },
  { activity: 'game', seats: [gameSeats[0]], face: ['NE'] },
  { activity: 'multi', seats: [...gameSeats], face: ['NE', 'NE'] },
  { activity: 'coffee', seats: [[5, 7]], face: ['SW'] },
  { activity: 'talk', seats: [[2, 4], [3, 4]], face: ['SE', 'NW'] },
  { activity: 'water', seats: [[1, 8]], face: ['NW'] },
  { activity: 'sweep', seats: [[7, 6]], face: ['SE'] },
  { activity: 'tidy', seats: [[10, 5]], face: ['NE'] },
]
const strolls: Zone[] = [
  { activity: 'wander', seats: [[6, 3]], face: ['SW'] },
  { activity: 'wander', seats: [[8, 5]], face: ['NE'] },
  { activity: 'wander', seats: [[3, 2]], face: ['NW'] },
  { activity: 'wander', seats: [[7, 7]], face: ['SE'] },
]
const fixed = new Set(furniture.map(item => key(item.tile)))

export function route(from: Tile, to: Tile, blocked: ReadonlySet<string> = fixed): Tile[] | null {
  if (same(from, to)) return []
  const queue: Tile[] = [from]
  const parents = new Map<string, Tile>([[key(from), from]])
  for (let i = 0; i < queue.length; i++) {
    const tile = queue[i]!
    for (const [x, y] of steps) {
      const next: Tile = [tile[0] + x, tile[1] + y]
      if (next[0] < 0 || next[0] >= roomWidth || next[1] < 0 || next[1] >= roomDepth || blocked.has(key(next)) || parents.has(key(next))) continue
      parents.set(key(next), tile)
      if (same(next, to)) {
        const path = [next]
        for (let prev = tile; !same(prev, from); prev = parents.get(key(prev))!) path.unshift(prev)
        return path
      }
      queue.push(next)
    }
  }
  return null
}

interface Task {
  zone: Zone
  participants: number[]
  propTile?: Tile
  duration: number
  phase: 'walk' | 'enter' | 'carry' | 'play' | 'exit'
  elapsed: number
}
export interface NPC {
  id: number
  tile: Tile
  next?: Tile
  fraction: number
  destination?: Tile
  facing: Direction
  clip: Clip
  frame: number
  motion: Motion
  wait: number
  task?: Task
  seek: number
  cooldown: Partial<Record<Leisure, number>>
  lastLeisure?: Leisure
}
type Step = { kind: 'intake' | 'handoff' | 'delivery', stage: Stage, from: number, to: number }
const leisureClips: Record<Leisure, Clip> = { sleep: 'sleep', read: 'read', game: 'game', multi: 'game', coffee: 'coffee', talk: 'talk', water: 'water', sweep: 'sweep', tidy: 'tidy', wander: 'idle' }
const coffeeSeat: Tile = [5, 6]
export const positions = (npc: NPC): Tile => [
  npc.tile[0] + ((npc.next?.[0] ?? npc.tile[0]) - npc.tile[0]) * npc.fraction,
  npc.tile[1] + ((npc.next?.[1] ?? npc.tile[1]) - npc.tile[1]) * npc.fraction,
]
export function face(a: Tile, b: Tile): Direction {
  const x = b[0] - a[0], y = b[1] - a[1]
  return Math.abs(x) >= Math.abs(y) ? (x >= 0 ? 'SE' : 'NW') : (y >= 0 ? 'SW' : 'NE')
}

export class Office {
  readonly npcs: NPC[]
  readonly reservations = new Map<string, number>()
  readonly history: string[] = []
  readonly random: () => number
  stage: Stage = 'idle'
  jobId = ''
  category = 'binary'
  clock = 0
  holder: number | null = null
  private tasks = new Set<Task>()
  private queue: Step[] = []
  private current?: Step
  private phase = 0
  private timer = 0
  private outcomeTimer = 0
  private recipient = 0
  private plannedStage: Stage = 'idle'
  private lastUsed: Partial<Record<Leisure, number>> = {}

  constructor(seed: string, private readonly speed = 2.95, private readonly leisureSeconds: Record<'activity' | 'nap', readonly [number, number]> = { activity: [8, 30], nap: [20, 60] }) {
    this.random = randomWithSeed(seed)
    this.npcs = stations.map((station, id) => ({
      id, tile: station.seat, facing: station.face, fraction: 0, clip: 'idle', motion: 'idle',
      frame: 0, wait: 0, seek: id * 0.36, cooldown: {},
    }))
  }

  private pose(npc: NPC, clip: Clip, motion: Motion) {
    if (npc.clip !== clip) npc.frame = 0
    npc.clip = clip
    npc.motion = motion
  }

  private releaseIdle(task: Task, interrupt = false) {
    this.tasks.delete(task)
    if (task.propTile) this.reservations.delete(key(task.propTile))
    for (const [index, id] of task.participants.entries()) {
      const npc = this.npcs[id]!
      this.reservations.delete(key(task.zone.seats[index]!))
      npc.task = undefined
      npc.destination = undefined
      npc.lastLeisure = task.zone.activity
      npc.cooldown[task.zone.activity] = this.clock + 12 + this.random() * 12
      npc.seek = this.clock + 0.7 + this.random() * 3
      this.pose(npc, interrupt ? 'rise' : 'idle', interrupt ? 'recovering' : 'idle')
      npc.wait = interrupt ? 0.36 : 0
    }
  }

  private choose(npc: NPC) {
    const free = (tile: Tile) => !this.reservations.has(key(tile)) && !this.npcs.some(other => other.id !== npc.id && (same(other.tile, tile) || same(other.next ?? other.tile, tile)))
    const available = this.npcs.filter(other => other.id !== npc.id && !other.task && !other.destination && !other.next && !other.wait)
    const partnerFor = (zone: Zone) => available.find(other => (other.cooldown[zone.activity] ?? 0) <= this.clock)
    const walk = strolls[Math.floor(this.random() * strolls.length)]!
    const options = [...zones, walk].filter(zone => zone.seats.every(free) && (npc.cooldown[zone.activity] ?? 0) <= this.clock
      && (zone.activity !== 'coffee' || free(coffeeSeat)) && (zone.seats.length === 1 || partnerFor(zone)))
    const weight = (zone: Zone) => (zone.activity === stations[npc.id]!.favorite ? 8 : zone.activity === 'multi' ? 5 : 2) * (npc.lastLeisure === zone.activity ? 0.25 : 1)
    let choice = this.random() * options.reduce((total, zone) => total + weight(zone), 0)
    const overdue = options.reduce<Zone | undefined>((oldest, option) => {
      const last = this.lastUsed[option.activity] ?? 0
      return this.clock - last > 120 && (!oldest || last < (this.lastUsed[oldest.activity] ?? 0)) ? option : oldest
    }, undefined)
    const zone = overdue ?? options.find(option => (choice -= weight(option)) < 0)
    if (!zone) { npc.seek = this.clock + 0.8; return }
    const [min, max] = this.leisureSeconds[zone.activity === 'sleep' ? 'nap' : 'activity']
    const task: Task = {
      zone, participants: zone.seats.length === 2 ? [npc.id, partnerFor(zone)!.id] : [npc.id],
      propTile: zone.activity === 'coffee' ? coffeeSeat : undefined,
      elapsed: 0, phase: 'walk', duration: zone.activity === 'wander' ? 2 + this.random() * 3 : min + (max - min) * this.random(),
    }
    this.tasks.add(task)
    if (task.propTile) this.reservations.set(key(task.propTile), npc.id)
    task.participants.forEach((id, i) => {
      const seat = zone.seats[i]!
      const character = this.npcs[id]!
      this.reservations.set(key(seat), id)
      character.task = task
      character.destination = seat
    })
  }

  onJob(event: JobEvent, category: string) {
    if (event.stage === 'validating') {
      this.jobId = event.id
      this.category = category
      this.current = undefined
      this.queue = [{ kind: 'intake', stage: 'validating', from: 0, to: 0 }]
      this.plannedStage = 'validating'
      this.holder = 0
      this.recipient = 0
      this.outcomeTimer = 0
      for (const npc of this.npcs) {
        npc.destination = undefined
        npc.wait = 0
      }
      for (const task of this.tasks) this.releaseIdle(task, true)
    } else {
      if (event.id !== this.jobId || event.stage === this.plannedStage || ['completed', 'failed', 'cancelled'].includes(this.plannedStage)) return
      this.plannedStage = event.stage
      if (event.stage === 'failed' || event.stage === 'cancelled') {
        this.current = undefined
        this.queue = []
        this.holder = null
        this.outcomeTimer = 1.3
        for (const npc of this.npcs) {
          npc.destination = undefined
          npc.wait = 0
          this.pose(npc, event.stage === 'failed' ? 'error' : 'rise', 'recovering')
        }
      } else {
        const to = ({ generating: 1, encoding: 3, verifying: 4, completed: 5 } as Partial<Record<Stage, number>>)[event.stage]
        if (to !== undefined) {
          this.queue.push({ kind: 'handoff', from: this.recipient, to, stage: event.stage })
          if (event.stage === 'completed') this.queue.push({ kind: 'delivery', from: 5, to: 5, stage: event.stage })
          this.recipient = to
        }
      }
    }
    this.stage = event.stage
  }

  private arrive(npc: NPC, tile: Tile) {
    npc.destination = tile
    return !npc.next && same(npc.tile, tile) && !npc.wait
  }

  private station(id: number) {
    return id === 1 && this.category === 'audio' ? audioStation : stations[id]!
  }

  private serve(dt: number) {
    const courier = this.npcs[2]!
    if (!this.current && this.queue.length) {
      this.current = this.queue.shift()
      this.phase = 0
      this.timer = 0
    }
    const step = this.current
    if (!step) return
    this.timer += dt
    const from = this.npcs[step.from]!, to = this.npcs[step.to]!
    const origin = this.station(step.from), destination = this.station(step.to)
    if (step.kind === 'intake') {
      if (!this.arrive(from, origin.seat)) return
      from.facing = origin.face
      this.pose(from, this.phase ? 'typing' : 'sit', 'working')
      if (!this.phase) { this.phase = 1; this.timer = 0; return }
      if (this.timer >= 0.55) this.current = undefined
      return
    }
    if (step.kind === 'delivery') {
      const counter: Tile = [9, 8]
      if (!this.arrive(to, counter)) return
      this.holder = null
      this.current = undefined
      this.history.push('dispatch')
      this.outcomeTimer = 1.8
      for (const npc of this.npcs) this.pose(npc, 'celebrate', 'celebrating')
      return
    }
    const clips: Partial<Record<Stage, Clip>> = { generating: 'typing', encoding: 'operate', verifying: 'inspect', completed: 'package' }
    const work = clips[step.stage] ?? 'think'
    if (this.phase === 0) {
      const ready = this.arrive(to, destination.seat)
      if (ready) { to.facing = destination.face; this.pose(to, 'think', 'waiting') }
      if (!this.arrive(courier, origin.meeting) || !this.arrive(from, origin.seat)) return
      courier.facing = face(courier.tile, from.tile); from.facing = face(from.tile, courier.tile)
      this.pose(from, 'handoff', 'handing_over'); this.pose(courier, 'handoff', 'handing_over')
      this.phase = 1; this.timer = 0
    } else if (this.phase === 1 && this.timer > 0.28) {
      this.holder = courier.id
      this.history.push(`${stations[from.id]!.name} → Momo`)
      this.pose(from, 'idle', 'idle')
      this.phase = 2; this.timer = 0
    } else if (this.phase === 2) {
      if (!this.arrive(courier, destination.meeting) || !this.arrive(to, destination.seat)) return
      courier.facing = face(courier.tile, to.tile); to.facing = face(to.tile, courier.tile)
      this.pose(courier, 'handoff', 'handing_over'); this.pose(to, 'handoff', 'handing_over')
      this.phase = 3; this.timer = 0
    } else if (this.phase === 3 && this.timer > 0.3) {
      this.holder = to.id
      this.history.push(`Momo → ${stations[to.id]!.name}`)
      this.pose(courier, 'idle', 'idle')
      to.facing = destination.face
      this.pose(to, step.stage === 'generating' ? 'sit' : work, 'working')
      this.phase = 4; this.timer = 0
    } else if (this.phase === 4) {
      if (step.stage === 'generating' && this.timer > 0.26) this.pose(to, work, 'working')
      if (this.timer > 0.8) this.current = undefined
    }
  }

  tick(dt: number) {
    this.clock += dt
    this.outcomeTimer = Math.max(0, this.outcomeTimer - dt)
    this.serve(dt)
    const working = this.current || this.queue.length || this.outcomeTimer || ['validating', 'generating', 'encoding', 'verifying'].includes(this.stage)
    if (!working) {
      for (const npc of this.npcs) {
        if (npc.motion === 'celebrating' || npc.motion === 'recovering') this.pose(npc, 'idle', 'idle')
        if (!npc.task && !npc.next && !npc.wait && npc.seek <= this.clock) this.choose(npc)
      }
    }

    for (const npc of this.npcs) {
      npc.frame += dt
      npc.wait = Math.max(0, npc.wait - dt)
      if (npc.next) {
        npc.fraction += dt * (npc.clip === 'run' ? this.speed * 1.32 : this.speed)
        if (npc.fraction >= 1) { npc.tile = npc.next; npc.next = undefined; npc.fraction = 0 }
      }
      if (npc.next || npc.wait || !npc.destination) continue
      if (same(npc.tile, npc.destination)) {
        npc.destination = undefined
        if (npc.motion === 'moving' || npc.motion === 'carrying') this.pose(npc, 'idle', 'arriving')
        continue
      }
      const blocked = new Set(fixed)
      for (const [tile, id] of this.reservations) if (id !== npc.id) blocked.add(tile)
      for (const other of this.npcs) if (other.id !== npc.id) {
        blocked.add(key(other.tile))
        if (other.next) blocked.add(key(other.next))
      }
      const next = route(npc.tile, npc.destination, blocked)?.[0]
      if (!next) {
        npc.wait = 0.10 + this.random() * 0.16
        this.pose(npc, 'idle', 'waiting')
        continue
      }
      npc.facing = face(npc.tile, next)
      npc.next = next
      const clip = this.holder === npc.id ? 'carrying' : npc.task?.phase === 'carry' ? 'cup-walk' : npc.id === 2 && working ? 'run' : 'walk'
      this.pose(npc, clip, clip === 'carrying' || clip === 'cup-walk' ? 'carrying' : 'moving')
    }
    for (const task of this.tasks) {
      task.elapsed += dt
      const members = task.participants.map(id => this.npcs[id]!)
      if (task.phase === 'walk') {
        if (task.elapsed > 14) { this.releaseIdle(task, true); continue }
        if (!members.every((npc, i) => !npc.next && same(npc.tile, task.zone.seats[i]!))) continue
        task.phase = 'enter'; task.elapsed = 0
        const enter = task.zone.activity === 'coffee' ? 'pour'
          : ['sleep', 'read', 'game', 'multi'].includes(task.zone.activity) ? 'sit' : 'think'
        members.forEach((npc, i) => { npc.facing = task.zone.face[i]!; this.pose(npc, enter, 'arriving') })
      } else if (task.phase === 'enter' && task.propTile && task.elapsed > 1) {
        task.phase = 'carry'; task.elapsed = 0
        members[0]!.destination = task.propTile
      } else if (task.phase === 'carry' && task.elapsed > 14) {
        this.releaseIdle(task, true)
      } else if (task.phase === 'enter' && !task.propTile && task.elapsed > 0.45
        || task.phase === 'carry' && !members[0]!.next && same(members[0]!.tile, task.propTile!)) {
        task.phase = 'play'; task.elapsed = 0
        this.lastUsed[task.zone.activity] = this.clock
        this.history.push(task.zone.activity)
        members.forEach((npc, i) => {
          this.pose(npc, leisureClips[task.zone.activity], 'interacting')
          if (task.zone.activity === 'talk') npc.frame = i / 8
        })
      } else if (task.phase === 'play' && task.elapsed >= task.duration) {
        task.phase = 'exit'; task.elapsed = 0
        for (const npc of members) this.pose(npc, 'rise', 'recovering')
      } else if (task.phase === 'exit' && task.elapsed > 0.42) this.releaseIdle(task)
    }
    if (this.history.length > 100) this.history.shift()
  }
}
