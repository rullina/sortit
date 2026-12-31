import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { project } from '../inventory/index.js'
import { fromFixture } from '../inventory/fixture.js'
import { fold, dueTasks, session, nextZone, homeHints, strays, service } from './index.js'
const d = JSON.parse(readFileSync(new URL('../contracts/v1/room-trip.json', import.meta.url)))
const now = '2026-02-01T10:00:00Z'

test('unknown treadmill model gives identification only', () => {
  const r = service(d.care); assert.equal(r.step, d.care.expected); assert.equal(r.lubrication, d.care.lubricationTask)
  assert.equal(service({ model: 'X', manual: null }).step, 'find manual')
  assert.equal(service({ model: 'X', manual: { tasks: [{ kind: 'lubrication', days: 90 }] } }).lubrication, true)
})
test('a missed month is one task, not thirty', () => {
  const care = fold([{ id: '1', kind: 'care.task', task: 'dust', label: 'Пыль', days: 1, minutes: 5, at: '2026-01-01T10:00:00Z' }, { id: '2', kind: 'care.done', task: 'dust', at: '2026-01-02T10:00:00Z' }])
  const due = dueTasks(care, now); assert.equal(due.length, 1); assert.equal(due[0].overdue, 29)
  assert.equal(session(care, now, 4).length, 0); assert.equal(session(care, now, 5).length, 1)
})
test('after a lapse exactly one zone is offered', () => {
  const log = [...fromFixture(d).filter(e => ['place.add', 'item.add'].includes(e.kind)), { id: 's', kind: 'seen', item: 'stand', place: 'cab', at: '2025-12-01T10:00:00Z' }, { id: 'h', kind: 'seen', item: 'head', place: 'front', at: '2026-01-31T10:00:00Z' }]
  const inv = project(log), z = nextZone(inv, fold(log), ['cab', 'bag'], now)
  assert.equal(z.zone, 'cab'); assert.deepEqual(z.things, [{ item: 'stand', why: 'old' }])
  const after = [...log, { id: 'z', kind: 'zone.checked', zone: 'cab', at: now }]
  assert.equal(nextZone(project(after), fold(after), ['cab', 'bag'], now), null)
})
test('a home is suggested after three equal reports, and nothing moves', () => {
  const base = fromFixture(d).filter(e => ['place.add', 'item.add'].includes(e.kind)), at = k => ({ id: 'x' + k, kind: 'seen', item: 'head', place: 'front', at: `2026-01-0${k}T10:00:00Z` })
  assert.deepEqual(homeHints(project([...base, at(1), at(2)]), () => true), [])
  const inv = project([...base, at(1), at(2), at(3)]); assert.deepEqual(homeHints(inv, () => true), [{ item: 'head', place: 'front', count: 3 }])
  assert.equal(inv.items.get('head').home, 's03'); assert.deepEqual(strays(inv), ['head'])
  assert.deepEqual(homeHints(project([...base, at(1), at(2), at(3), { ...at(4), place: 's03' }]), () => true), [], 'it went home since')
})
