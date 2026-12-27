import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fromFixture } from '../inventory/fixture.js'
import { project } from '../inventory/index.js'
import { check, depart, fold } from './index.js'

const fixture = fromFixture(JSON.parse(readFileSync(new URL('../contracts/v1/room-trip.json', import.meta.url))))
const ids = ['stand', 'head']
const seed = [...fixture.slice(0, fixture.findIndex(e => e.id === 'obs3')),
  { kind: 'place.add', place: 'other', label: 'B', type: 'bag' },
  { kind: 'place.add', place: 'me', label: 'Self', type: 'person' },
  { kind: 'place.add', place: 'friend', label: 'Friend', type: 'person' }]
const plan = (trip = 'A') => ({ kind: 'trip.plan', trip, need: ids, bag: 'bag', wear: ['stand'] })
const pack = (item, place = 'front', leg = 'out') => ({ kind: 'packed', trip: 'A', item, place, leg })
const ride = { kind: 'attached', item: 'head', to: 'stand', leg: 'out', trip: 'A' }
const out = { kind: 'trip.depart', trip: 'A', leg: 'out', took: ids }
const at = n => new Date(1700000000000 + n).toISOString()
const undo = of => ({ kind: 'void', of })
function expect(events, packed, trip = 'A') {
  const log = [...seed, ...events].map((e, i) => ({ id: 'e' + i, ...e }))
  const inv = project(log), t = fold(log).get(trip), c = check(inv, t), d = depart(inv, t, c.leg)
  assert.deepEqual(c.packed, packed)
  assert.equal(c.ready, packed.length === ids.length)
  assert.deepEqual(d.took, packed)
  assert.deepEqual(d.without.sort(), ids.filter(id => !packed.includes(id)).sort())
}

test('undated v1 checks before the plan survive only in a single-trip log', () => {
  const marks = fixture.filter(e => e.kind === 'packed')
  expect([...marks, plan(), out], ids)
  const shared = [...marks, plan(), out, plan('B'), { ...out, trip: 'B' }]
  expect(shared, [])
  expect(shared, [], 'B')
})
test('every attachment needs its own trip and leg', () => {
  const log = [plan(), plan('B'), pack('stand')]
  for (const change of [{ trip: undefined }, { trip: 'B' }, { leg: 'back' }])
    expect([...log, { ...ride, ...change }], ['stand'])
  expect([...log, ride], ids)
  expect([...log, ride], [], 'B')
})
test('change bag, recheck and undo without dropping an explicit worn check', () => {
  const log = [plan(), pack('stand', 'me'), pack('head'), { kind: 'trip.edit', trip: 'A', bag: 'other', id: 'edit' }]
  expect(log, ['stand'])
  const again = [...log, { ...pack('head', 'other'), id: 'new' }]
  expect(again, ids)
  expect([...again, undo('new')], ['stand'])
  expect([...again, undo('new'), undo('edit')], ids)
  expect([plan(), pack('stand', 'friend'), pack('head', 'me')], [])
})
test('a bag edit or a moved pocket cannot turn existing marks into checks', () => {
  const change = { kind: 'trip.edit', trip: 'A', bag: 'other' }
  expect([plan(), pack('head', 'other'), change], [])
  expect([plan(), pack('head'), change, { ...change, bag: 'bag' }], [])
  const move = { kind: 'place.move', place: 'front', to: 'other' }
  expect([plan(), move, pack('head'), { ...move, to: 'bag' }], [])
  expect([plan(), pack('head'), { kind: 'place.move', place: 'bag', to: 'cab' }], ['head'])
})
test('return checks need a prior departure, even for a late report and tied clock', () => {
  const head = pack('head', 'front', 'back'), stand = pack('stand', 'bag', 'back')
  const log = [plan(), { ...out, at: at(3) }, { ...head, at: at(2), received: at(5) }, { ...stand, at: at(4) }]
  expect(log, ['stand'])
  const next = [...log, { ...head, at: at(6), id: 'proof' }]
  expect(next, ids)
  expect([...next, undo('proof')], ['stand'])
  expect([plan(), ...[head, out, stand].map(e => ({ ...e, received: at(3) }))], ['stand'])
  expect([plan(), { ...out, at: at(3) }, { ...ride, leg: 'back', at: at(1) }, { ...stand, at: at(4) }], ['stand'])
})
test('a dated report before the plan and a detached old sighting are stale', () => {
  expect([{ ...plan(), at: at(3) }, { ...pack('head'), at: at(2) }], [])
  expect([plan(), pack('head'), ride, { kind: 'detached', item: 'head' }], [])
})
for (const leg of ['out', 'back']) test(leg + ' searches preserve location without proving presence', () => {
  const log = [plan(), ...(leg === 'out' ? [] : [out]), pack('stand', 'front', leg), { ...ride, leg }]
  const miss = { id: 'miss', kind: 'absent', item: 'stand', place: 'bag' }
  expect([...log, { ...miss, place: 'cab' }], ids)
  expect([...log, miss], [])
  expect([...log, miss, pack('stand', 'front', leg)], ids)
  expect([...log, miss, undo('miss')], ids)
  expect([...log, { ...miss, item: 'head' }, pack('stand', 'front', leg)], ['stand'])
})
