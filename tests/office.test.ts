import assert from 'node:assert/strict'
import { test } from 'node:test'
import { face, furniture, key, Office, positions, route, type Tile } from '../app/lib/office'
import type { Stage } from '../app/lib/generation'

const occupied = new Set(furniture.map(item => key(item.tile)))
function advance(office: Office, seconds: number, inspect?: () => void) {
  for (let i = 0; i < seconds * 30; i++) {
    const previous = office.npcs.map(positions)
    office.tick(1 / 30)
    const current: string[] = []
    for (const npc of office.npcs) {
      const before = previous[npc.id]!
      const after = positions(npc)
      assert.ok(Math.abs(after[0] - before[0]) + Math.abs(after[1] - before[1]) < 0.3)
      current.push(key(npc.tile))
      if (npc.next) current.push(key(npc.next))
    }
    assert.equal(new Set(current).size, current.length)
    assert.ok(current.every(tile => !occupied.has(tile)))
    inspect?.()
  }
}
const event = (office: Office, stage: Stage, id = 'wav-test') => office.onJob({ id, stage, progress: null }, 'audio')

test('routes stay on the office floor and distinguish all four diagonal orientations', () => {
  const from: Tile = [5, 5]
  assert.deepEqual(([[6, 5], [5, 6], [4, 5], [5, 4]] as Tile[]).map(to => face(from, to)), ['SE', 'SW', 'NW', 'NE'])
  const path = route([1, 3], [9, 8])!
  assert.ok(path.length > 0 && path.every(tile => !occupied.has(key(tile))))
})
test('idle simulation reserves chairs, reaches at least three activities and pairs gamers', () => {
  const office = new Office('filegen-office-14')
  let playedTogether = false
  advance(office, 190, () => {
    const players = office.npcs.filter(npc => npc.clip === 'game')
    if (players.length === 2) {
      playedTogether = true
      assert.notEqual(key(players[0]!.tile), key(players[1]!.tile))
    }
  })
  assert.ok(office.history.includes('sleep'), office.history.join(', '))
  assert.ok(office.history.includes('game') || office.history.includes('multi'))
  assert.ok(new Set(office.history).size >= 3)
  assert.ok(playedTogether, office.history.join(', '))
})
test('sleep/gaming exit leads to linked job handoffs and idle resumes after dispatch', () => {
  const office = new Office('filegen-office-14')
  let interrupted = false
  for (let i = 0; i < 70 && !interrupted; i++) {
    advance(office, 1)
    interrupted = office.npcs.some(npc => npc.clip === 'sleep' || npc.clip === 'game')
  }
  assert.ok(interrupted)
  event(office, 'validating')
  assert.ok(office.npcs.some(npc => npc.clip === 'rise'))
  assert.equal(office.reservations.size, 0)
  for (const stage of ['generating', 'verifying', 'completed'] as const) event(office, stage)
  advance(office, 27)
  const handoffs = office.history.filter(item => item.includes('→') || item === 'dispatch')
  assert.deepEqual(handoffs, ['Mochi → Momo', 'Momo → Finn', 'Finn → Momo', 'Momo → Ollie', 'Ollie → Momo', 'Momo → Pudding', 'dispatch'])
  assert.equal(office.holder, null)
  advance(office, 18)
  assert.ok(office.history.slice(office.history.indexOf('dispatch') + 1).length)
})
test('cancel and failure interrupt choreography without dispatch or lingering reservations', () => {
  for (const stage of ['failed', 'cancelled'] as const) {
    const office = new Office('filegen-office-14')
    advance(office, 9)
    event(office, 'validating')
    event(office, 'generating')
    advance(office, 2)
    event(office, stage)
    event(office, 'completed', 'old-job')
    assert.equal(office.reservations.size, 0)
    assert.equal(office.holder, null)
    advance(office, 25, () => assert.ok(office.npcs.every(npc => npc.clip !== 'celebrate')))
    assert.ok(!office.history.includes('dispatch'))
  }
})
