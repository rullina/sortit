import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fromFixture } from '../inventory/fixture.js'
import { locate } from '../inventory/index.js'
import { check, depart } from '../trips/index.js'
import { createStore } from './store.js'
import { tripReports } from './trip-report.js'

const fixture = fromFixture(JSON.parse(readFileSync(new URL('../contracts/v1/room-trip.json', import.meta.url))))
const seed = fixture.slice(0, fixture.findIndex(e => e.id === 'obs3'))
const plan = (trip, bag = 'bag') => ({ kind: 'trip.plan', trip, bag, need: ['head'] })
const at = n => new Date(1700000000000 + n).toISOString()
const leave = { kind: 'trip.depart', trip: 'A', leg: 'out', took: ['head'], at: at(4) }
const sight = { kind: 'seen', item: 'head', place: 'front' }
const attachment = { kind: 'attached', item: 'head', to: 'stand' }
const extra = { ...sight, item: 'stand' }
function run(...events) {
  const disk = { read() { return this.value }, write(v) { this.value = v } }
  const open = () => createStore(disk, { now: () => at(10) })
  const s = open()
  assert.ok(s.send([...seed, ...events].map(e => ({ received: at(1), ...e }))).saved)
  const { inv, trips } = s.view
  const propose = (id, ...list) => tripReports(inv, trips, trips.get(id), list)
  return { propose, s, open }
}
for (const leg of ['out', 'back']) test(leg + ' shared bag keeps the report without allocating it to either trip', () => {
  const { propose, s, open } = run(plan('A'), plan('B'), ...(leg === 'out' ? [] : [leave]))
  for (const choice of ['A', 'B']) {
    assert.deepEqual(propose(choice, sight, extra, attachment), { extra: [], out: [sight, extra, attachment] })
  }
  const { out } = propose('A', sight)
  assert.ok(s.send(out).saved)
  const verify = packed => {
    const { inv, trips } = open().view
    assert.equal(locate(inv, 'head').place, 'front')
    assert.deepEqual(depart(inv, trips.get('A'), leg).took, packed)
    assert.equal(check(inv, trips.get('B')).ready, false)
  }
  verify([])
  assert.ok(s.send({ ...sight, kind: 'packed', trip: 'A', leg, source: 'tap' }).saved)
  verify(['head'])
  s.undo()
  verify([])
})
test('a unique matching bag can credit only the displayed trip', () => {
  const { propose } = run(plan('A'), plan('B', 'cab'))
  assert.deepEqual(propose('A', sight).out, [{ ...sight, kind: 'packed', trip: 'A', leg: 'out' }])
  assert.deepEqual(propose('B', sight).out, [sight])
  assert.deepEqual(propose('A', attachment).out, [attachment])
  assert.deepEqual(run(plan('A'), plan('B', 'front')).propose('A', sight).out, [sight])
})
test('ordinary checks, additions and attachments still work when the other plan has ended', () => {
  for (const kind of ['trip.home', 'trip.close']) {
    const { propose } = run(plan('A'), plan('B'), { kind, trip: 'B' })
    assert.deepEqual(propose('A', { ...extra, status: 'ready' }, attachment), {
      extra: [{ kind: 'trip.need', trip: 'A', item: 'stand' }],
      out: [{ ...extra, kind: 'packed', trip: 'A', leg: 'out' }, { ...attachment, trip: 'A', leg: 'out' }]
    })
    assert.deepEqual(propose('B', sight).out, [sight])
  }
  assert.deepEqual(run().propose(null, sight).out, [sight])
})
test('dated history never creates an old check, gain or need on a newer leg', () => {
  const before = [sight, extra, attachment].map(e => ({ ...e, at: at(0) }))
  assert.deepEqual(run(plan('A')).propose('A', ...before), { extra: [], out: before })
  const { propose } = run(plan('A'), leave)
  const stale = before.map(e => ({ ...e, at: at(3) }))
  assert.deepEqual(propose('A', ...stale), { extra: [], out: stale })
  assert.deepEqual(propose('A', { ...extra, at: at(5) }).extra, [{ kind: 'trip.gain', trip: 'A', item: 'stand', leg: 'back' }])
})
