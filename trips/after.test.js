import test from 'node:test'
import assert from 'node:assert/strict'
import { project } from '../inventory/index.js'
import { fold, unpacking, stage } from './index.js'
import { overdue, silence, sweep } from './after.js'

const at = (d, h = 9) => `2026-12-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:00:00Z`, now = d => Date.parse(at(d))
const base = [
  { id: 'p1', kind: 'place.add', place: 'room', label: 'Комната', type: 'room', at: at(1) }, { id: 'p2', kind: 'place.add', place: 'bag', parent: 'room', label: 'Рюкзак', type: 'bag', at: at(1) }, { id: 'p3', kind: 'place.add', place: 'desk', parent: 'room', label: 'Стол', type: 'surface', at: at(1) },
  ...[['cam', 'camera', 'Съёмка'], ['brush', 'brush', 'Уход'], ['wall', 'charger', 'Питание']].map(([item, look, category], k) => ({ id: 'i' + k, kind: 'item.add', item, label: item, look, category, home: 'desk', at: at(1) })),
  { id: 't1', kind: 'trip.plan', trip: 't', title: 'Съёмка', bag: 'bag', leaveAt: at(5), nights: 1, need: ['cam', 'brush', 'wall'], at: at(2) }
]
const out = [...['cam', 'brush', 'wall'].map((item, k) => ({ id: 'o' + k, kind: 'packed', item, place: 'bag', leg: 'out', trip: 't', at: at(5, 8) })), { id: 'd1', kind: 'trip.depart', trip: 't', leg: 'out', took: ['cam', 'brush', 'wall'], at: at(5) }]

test('the look around names each thing once, by where it usually stays behind', () => {
  const log = [...base, ...out, { id: 'l1', kind: 'trip.look', trip: 't', leg: 'back', spot: 'bath', at: at(6) }], trip = fold(log).get('t'), spots = sweep(project(log), trip, 'back')
  assert.deepEqual(spots.map(s => [s.id, s.items.join(), s.done]), [['power', 'wall', false], ['bath', 'brush', true], ['bed', '', false], ['hooks', '', false], ['set', 'cam', false], ['tables', '', false]])
  assert.equal(sweep(project(log), { ...trip, nights: 0 }, 'back').some(s => s.id === 'bed'), false, 'no night, no bed')
  assert.equal(sweep(project(log), trip, 'out').some(s => s.done), false, 'one stop does not speak for another')
})
test('a plan that went quiet is a question, never an answer', () => {
  const plan = fold(base).get('t'); assert.equal(overdue(plan, now(5)), null); assert.equal(overdue(plan, now(6)), 'left')
  const gone = fold([...base, ...out]).get('t'); assert.equal(overdue(gone, now(6)), null); assert.equal(overdue(gone, now(9)), 'home')
})
test('home without a check: everything that left is still to be found', () => {
  const log = [...base, ...out, { id: 'h', kind: 'trip.home', trip: 't', at: at(9) }], trip = fold(log).get('t')
  assert.equal(stage(trip), 'unpack'); assert.deepEqual(unpacking(project(log), trip).map(u => [u.item, u.put]), [['cam', false], ['brush', false], ['wall', false]])
})
test('silence counts only what the person wrote', () => {
  assert.equal(silence(base.map(e => ({ ...e, source: 'example' })), now(9)), null); assert.equal(silence(base, now(9)), 7)
})
