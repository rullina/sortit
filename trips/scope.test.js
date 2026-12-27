import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fromFixture } from '../inventory/fixture.js'
import { project } from '../inventory/index.js'
import { check, depart, fold, openEnds } from './index.js'

const seed = fromFixture(JSON.parse(readFileSync(new URL('../contracts/v1/room-trip.json', import.meta.url)))).slice(0, -4)
const plan = { kind: 'trip.plan', trip: 'A', bag: 'bag', need: ['head'] }
const mark = { kind: 'packed', item: 'head', place: 'front', leg: 'out', trip: 'A' }
const change = bag => ({ kind: 'trip.edit', trip: 'A', bag })
const move = (to, place = 'front') => ({ kind: 'place.move', place, to })
const undo = of => ({ kind: 'void', of })
const at = n => new Date(1700000000000 + n).toISOString()
const out = { kind: 'trip.depart', leg: 'out', trip: 'A', took: ['head'] }
function expect(log, ready, pending = false) {
  const events = [...seed, { kind: 'place.add', place: 'other', label: 'B', type: 'bag' }, ...log]
    .map((e, i) => ({ id: 'scope' + i, ...e }))
  const inv = project(events), trip = fold(events).get('A'), c = check(inv, trip)
  const d = depart(inv, trip, c.leg)
  assert.equal(c.ready, ready)
  assert.deepEqual(d.took, ready ? ['head'] : [])
  assert.deepEqual(d.without, ready ? [] : ['head'])
  assert.deepEqual(openEnds(inv, trip).map(o => o.item), pending ? ['head'] : [])
}

for (const leg of ['out', 'back']) {
  const start = leg === 'out' ? [plan] : [plan, out]
  const proof = { ...mark, leg }, other = { ...proof, place: 'other' }
  test(leg + ' requires a fresh check after selecting a previously loaded bag', () => {
    const edited = [...start, other, change('other')]
    expect(edited, false)
    expect([...edited, other], true)
  })
  test(leg + ' invalidates a check after switching away and back, but not after undo or a no-op', () => {
    const log = [...start, proof, { ...change('other'), id: 'switch' }]
    expect([...log, change('bag')], false)
    expect([...log, undo('switch')], true)
    expect([...start, proof, change('bag')], true)
  })
  test(leg + ' distinguishes transferring a pocket from moving the whole bag', () => {
    const log = [...start, move('other'), proof, move('bag')]
    expect(log, false)
    expect([...log, proof], true)
    expect([...start, proof, move('cab', 'bag')], true)
  })
  test(leg + ' cannot reuse a previous independent check after detachment', () => {
    const log = [...start, proof, { ...proof, item: 'stand' },
      { kind: 'attached', item: 'head', to: 'stand', trip: 'A', leg },
      { kind: 'detached', item: 'head', id: 'detach' }]
    expect(log, false)
    expect([...log, undo('detach')], true)
    expect([...log, proof], true)
  })
  test(leg + ' rejects dated unscoped evidence before the leg boundary', () => {
    const dated = start.map((e, i) => ({ ...e, at: at(i + 2) }))
    const legacy = { ...proof, trip: undefined, at: at(1), received: at(9) }
    expect([...dated, legacy], false)
    expect([...dated, { ...legacy, at: at(4) }], true)
    expect([{ ...legacy, at: undefined, received: undefined }, ...start], true)
  })
}

test('a stale mark cannot discharge an earlier skipped check', () => {
  const start = [{ ...plan, legs: [{ id: 'out' }, { id: 'stop' }, { id: 'back' }] }, out,
    { ...out, leg: 'stop', pendingVersion: 1, took: [], without: ['head'] }]
  const proof = { ...mark, leg: 'back' }
  const log = [...start, proof, change('other'), change('bag')]
  expect(log, false, true)
  expect([...log, proof], true)
})

test('compare report times across offsets and break ties by receipt order', () => {
  const boundary = { ...plan, at: '2026-12-27T12:00:00Z' }
  const previous = { ...mark, at: '2026-12-27T13:00:00+02:00' }
  const tied = { ...mark, at: '2026-12-27T14:00:00+02:00' }
  expect([boundary, previous], false)
  expect([tied, boundary], false)
  expect([boundary, tied], true)
})

test('a current host cannot validate an old attachment from before departure', () => {
  const head = { kind: 'attached', item: 'head', to: 'stand', leg: 'back', at: at(2) }
  const host = { ...mark, item: 'stand', leg: 'back', at: at(4) }
  const log = [{ ...plan, at: at(1) }, { ...out, at: at(3) }, host, head]
  expect(log, false)
  expect([...log, { ...head, trip: 'A', at: at(5) }], true)
})
