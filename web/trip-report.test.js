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

// Exercise the actual report and send callbacks without starting the browser shell.
const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8')
const bind = new Function('store', 'tripReports', 'locate', `
  const { inv, trips } = store.view, trip = trips.get('A'), tab = 'things', say = () => {}, REASONS = {}
  ${app.slice(app.indexOf('  const path ='), app.indexOf('  const undo ='))}
  return events => report(events, 'Reported')
`)
const picker = store => bind(store, tripReports, locate)
const swap = { kind: 'trip.edit', trip: 'A', bag: 'bag', received: at(6) }

for (const leg of ['out', 'back']) {
  const legs = leg === 'out' ? [] : [leave]
  test(leg + ' retained picker cannot assign a shared bag, even after a sync', () => {
    for (const synced of [false, true]) {
      const { s, open } = run(plan('A'), ...legs)
      const pick = picker(s), other = open()
      assert.ok(other.send(plan('B')).saved)
      if (synced) s.sync()
      const n = other.log.length
      assert.ok(pick([sight, extra]))
      const { inv, trips } = open().view
      assert.deepEqual(s.log.slice(n).map(e => e.kind), ['seen', 'seen'])
      assert.equal(locate(inv, 'head').place, 'front')
      for (const t of trips.values()) assert.equal(check(inv, t).ready, false)
      assert.ok(s.undo())
      assert.equal(locate(open().view.inv, 'head').place, 'cab')
    }
  })
  test(leg + ' stale picker cannot follow a bag swap away and back', () => {
    const { s, open } = run(plan('A'), ...legs)
    const pick = picker(s), other = open()
    assert.ok(other.send([{ ...swap, bag: 'cab' }, swap]).saved)
    assert.ok(pick([sight]))
    assert.equal(s.log.at(-1).kind, 'seen')
    assert.ok(picker(s)([sight]))
    assert.equal(s.log.at(-1).kind, 'packed')
    assert.equal(check(s.view.inv, s.view.trips.get('A')).ready, true)
  })
  test(leg + ' dated observations respect the latest bag boundary before any list change', () => {
    const { propose } = run(plan('A', 'cab'), ...legs, swap)
    const before = [sight, extra, attachment].map(e => ({ ...e, at: at(5) }))
    assert.deepEqual(propose('A', ...before), { extra: [], out: before })
    for (const time of [at(6), at(7)]) {
      const report = propose('A', { ...extra, at: time })
      assert.equal(report.out[0].kind, 'packed')
      assert.equal(report.extra[0].kind, leg === 'out' ? 'trip.need' : 'trip.gain')
    }
  })
}
test('replacing the log rejects a retained picker even with identical IDs', () => {
  for (const synced of [false, true]) {
    const { s, open } = run(plan('A'))
    const pick = picker(s), other = open()
    other.replace(other.log)
    if (synced) s.sync()
    assert.equal(pick([sight]), false)
    assert.deepEqual(open().log, other.log)
    assert.equal(s.undoable, null)
  }
})
test('a stored millisecond cannot prove a later fractional boundary', () => {
  const fraction = digits => at(6).replace('Z', digits + 'Z')
  for (const boundary of [plan('A'), swap, leave]) {
    const { propose } = run(...(boundary === swap ? [plan('A', 'cab')] : boundary === leave ? [plan('A')] : []),
      { ...boundary, at: fraction('001') })
    const older = { ...extra, at: at(6) }
    assert.deepEqual(propose('A', older), { extra: [], out: [older] })
    assert.equal(propose('A', { ...extra, at: at(7) }).out[0].kind, 'packed')
  }
  const { propose } = run({ ...plan('A'), at: fraction('000') })
  assert.equal(propose('A', { ...sight, at: at(6) }).out[0].kind, 'packed')
})
