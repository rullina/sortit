import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { project, append } from '../inventory/index.js'
import { fromFixture } from '../inventory/fixture.js'
import { fold, check, depart, currentLeg, stage, forgottenParts, unpacking, openEnds, due, legsFor, stopsOf, quantity, trouble, substitutes } from './index.js'

const d = JSON.parse(readFileSync(new URL('../contracts/v1/room-trip.json', import.meta.url)))
const all = fromFixture(d), plan = { id: 't0', kind: 'trip.plan', trip: 't', title: 'Съёмка', bag: 'bag', need: d.trip.required }
const upTo = id => all.slice(0, all.findIndex(e => e.id === id) + 1)
const look = (log, leg) => { const inv = project(log), trip = fold(log).get('t'); return { inv, trip, c: check(inv, trip, leg) } }
const add = (log, ...es) => es.reduce((l, e) => { const r = append(l, e); assert.equal(r.status, 'accepted', r.reason); return r.events }, log)

test('missing things match every fixture check, on both legs', () => {
  for (const f of d.trip.checks) {
    const log = [...upTo(f.after), plan], leg = f.after >= 'obs5' ? 'back' : 'out'
    if (leg === 'back') log.push({ id: 'dep', kind: 'trip.depart', trip: 't', leg: 'out', took: d.trip.outboundSnapshot })
    const { c } = look(log, leg)
    assert.deepEqual(c.missing.map(m => m.item).sort(), [...f.missing].sort(), f.after)
    assert.equal(c.ready, !f.missing.length)
  }
})
test('the stand alone never closes the check for its head', () => {
  const { c } = look([...upTo('obs3'), plan], 'out')
  assert.equal(c.ready, false); assert.equal(c.missing[0].item, 'head'); assert.equal(c.missing[0].hostPacked, true)
})
test('leaving freezes what really went, and the return starts from zero', () => {
  let log = [...upTo('obs4'), plan], a = look(log, 'out')
  log = add(log, { id: 'dep', ...depart(a.inv, a.trip, 'out') })
  a = look(log)
  assert.equal(currentLeg(a.trip), 'back'); assert.equal(stage(a.trip), 'return')
  assert.deepEqual(a.c.missing.map(m => m.item).sort(), ['head', 'stand'])
  // changing the plan afterwards does not rewrite history
  log = add(log, { id: 'n', kind: 'trip.need', trip: 't', item: 'head', on: false })
  assert.deepEqual(due(fold(log).get('t'), 'back').sort(), ['head', 'stand'])
})
test('an attachment counts only if it was seen on this leg', () => {
  const base = [...upTo('obs2'), plan]
  const old = [...base, { id: 'a', kind: 'attached', item: 'head', to: 'stand' }, { id: 's', kind: 'packed', item: 'stand', place: 'bag', leg: 'out' }]
  assert.deepEqual(look(old, 'out').c.missing.map(m => m.item), ['head'])
  const now = [...base, { id: 'a', kind: 'attached', item: 'head', to: 'stand', leg: 'out' }, { id: 's', kind: 'packed', item: 'stand', place: 'bag', leg: 'out' }]
  assert.equal(look(now, 'out').c.ready, true)
})
test('taking a thing out of the bag reopens the check', () => {
  const log = add([...upTo('obs4'), plan], { id: 'z', kind: 'seen', item: 'head', place: 'cab' })
  assert.deepEqual(look(log, 'out').c.missing.map(m => m.item), ['head'])
})
test('purchases become due, consumption closes, a loan stays open', () => {
  let log = add([...upTo('obs4'), plan], { id: 'i', kind: 'item.add', item: 'gift', label: 'Кружка' })
  const a = look(log, 'out')
  log = add(log, { id: 'dep', ...depart(a.inv, a.trip, 'out') }, { id: 'g', kind: 'trip.gain', trip: 't', leg: 'back', item: 'gift' }, { id: 'l', kind: 'trip.settle', trip: 't', leg: 'back', item: 'stand', as: 'lent' })
  let r = look(log)
  assert.deepEqual(r.c.missing.map(m => m.item).sort(), ['gift', 'head']); assert.equal(r.c.settled[0].open, true)
  assert.deepEqual(openEnds(r.inv, r.trip).map(o => o.item), ['stand'])
  log = add(log, { id: 'u', kind: 'trip.settle', trip: 't', leg: 'back', item: 'gift', as: 'used' })
  assert.deepEqual(openEnds(project(log), fold(log).get('t')).map(o => o.item), ['stand'])
})
test('parts left off the list are asked about', () => {
  const log = [...upTo('obs2'), { ...plan, need: ['stand'] }], { inv, trip } = look(log, 'out')
  assert.deepEqual(forgottenParts(inv, trip), ['head'])
})
test('at home a thing counts as put away only when it was seen outside the bag', () => {
  let log = [...upTo('obs6'), plan, { id: 'd1', kind: 'trip.depart', trip: 't', leg: 'out', took: ['stand', 'head'] }, { id: 'd2', kind: 'trip.depart', trip: 't', leg: 'back', took: ['stand', 'head'] }, { id: 'h', kind: 'trip.home', trip: 't' }]
  assert.equal(stage(fold(log).get('t')), 'unpack')
  log = add(log, { id: 'p', kind: 'seen', item: 'head', place: 's03' })
  assert.deepEqual(unpacking(project(log), fold(log).get('t')).map(u => [u.item, u.put]), [['stand', false], ['head', true]])
})
test('reload keeps both legs', () => {
  const log = [...upTo('obs6'), plan, { id: 'd1', kind: 'trip.depart', trip: 't', leg: 'out', took: ['stand', 'head'] }], again = JSON.parse(JSON.stringify(log))
  assert.deepEqual(look(again, 'back').c.packed.sort(), ['head', 'stand']); assert.deepEqual([...fold(again).get('t').departed.keys()], ['out'])
})
test('an empty list is never ready', () => assert.equal(look([...upTo('obs2'), { ...plan, need: [] }], 'out').c.ready, false))

test('every stop gets its own check, from zero', () => {
  const legs = legsFor(['Саша', 'студия']); assert.deepEqual(legs.map(l => l.id), ['out', 's1', 'back']); assert.deepEqual(legsFor([]).map(l => l.id), ['out', 'back'])
  let log = [...upTo('obs4'), { ...plan, legs }], r = look(log); log = add(log, { id: 'd0', ...depart(r.inv, r.trip, 'out') }); r = look(log)
  assert.deepEqual(stopsOf(r.trip), ['Саша', 'студия']); assert.equal(currentLeg(r.trip), 's1'); assert.equal(stage(r.trip), 'return'); assert.deepEqual(r.c.missing.map(m => m.item).sort(), ['head', 'stand'])
  log = add(log, { id: 'p1', kind: 'packed', item: 'stand', place: 'bag', leg: 's1', trip: 't' }, { id: 'p2', kind: 'packed', item: 'head', place: 'bag', leg: 's1', trip: 't' }); r = look(log); assert.equal(r.c.ready, true)
  log = add(log, { id: 'd1', ...depart(r.inv, r.trip, 's1') }); r = look(log); assert.equal(currentLeg(r.trip), 'back'); assert.equal(r.c.ready, false)
})
test('nights ask for a number, the drawer sets the limit', () => {
  const socks = { perNight: 1, count: 6 }; assert.deepEqual(quantity(socks, 3), { n: 3, short: 0 }); assert.deepEqual(quantity(socks, 8), { n: 6, short: 2 }); assert.deepEqual(quantity(socks, 0), { n: 1, short: 0 }); assert.deepEqual(quantity({ count: 4 }, 3), { n: 1, short: 0 })
  const t = fold([...upTo('obs2'), { ...plan, nights: 3, qty: { a: 3 }, wear: ['stand'] }, { id: 'q', kind: 'trip.qty', trip: 't', item: 'a', n: 1 }, { id: 'w', kind: 'trip.wear', trip: 't', item: 'stand', on: false }]).get('t'); assert.equal(t.nights, 3); assert.deepEqual(t.qty, {}); assert.equal(t.wear.size, 0)
})
test('a lent or lost thing gets a free one of the same kind', () => {
  const at = n => `2026-12-27T0${n}:00:00Z`, item = (id, more) => ({ id: 'i' + id, at: at(1), kind: 'item.add', item: id, label: id, look: 'light', category: 'L', ...more }), seen = (id, place, n = 2) => ({ id: 's' + id + n, at: at(n), kind: 'seen', item: id, place })
  const log = [{ id: 'r', at: at(1), kind: 'place.add', place: 'home', parent: null, label: 'H' }, { id: 'w', at: at(1), kind: 'place.add', place: 'who', parent: null, label: 'Саша', type: 'person' }, item('a'), item('b'), item('c'), item('d', { category: 'other' }), seen('a', 'home'), seen('b', 'home'), seen('c', 'who'), seen('d', 'home'), seen('a', 'who', 3), { id: 't', at: at(4), kind: 'trip.plan', trip: 't', title: 'T', need: ['a'] }]
  const run = l => { const inv = project(l), all = [...fold(l).values()]; return { inv, t: all[0], all } }; let r = run(log); assert.deepEqual(trouble(r.inv, r.t, 'a'), { what: 'lent', who: 'Саша' }); assert.deepEqual(substitutes(r.inv, r.t, 'a'), ['b'])
  r = run([...log, { id: 'x', at: at(5), kind: 'trip.plan', trip: 'u', title: 'U', need: ['b'] }, { id: 'y', at: at(6), kind: 'trip.depart', trip: 'u', leg: 'out', took: ['b'] }]); assert.deepEqual(substitutes(r.inv, r.t, 'a', r.all), []); assert.equal(trouble(r.inv, r.t, 'b', r.all).what, 'away')
  r = run([...log, seen('a', 'home', 7), { id: 'z', at: at(8), kind: 'absent', item: 'a', place: 'home' }]); assert.equal(trouble(r.inv, r.t, 'a').what, 'lost')
})
