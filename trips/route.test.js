import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fromFixture } from '../inventory/fixture.js'
import { project, within } from '../inventory/index.js'
import { fold, foldKits, check } from './index.js'
import { collection, quickOptions, recentExit, reviewKit, waypoints } from './route.js'

const d = JSON.parse(readFileSync(new URL('../contracts/v1/room-trip.json', import.meta.url)))
const log = fromFixture(d).map(e => e.place === 'bag' && e.kind === 'place.add' ? { ...e, type: 'bag' } : e)
const through = id => log.slice(0, log.findIndex(e => e.id === id) + 1)
const plan = { id: 'p', kind: 'trip.plan', trip: 't', title: 'Test', bag: 'bag', need: d.trip.required }
const kit = { id: 'k', kind: 'kit.save', kit: 'daily', label: 'Renamed', items: [...d.trip.required] }
const view = events => ({ inv: project(events), trips: fold(events), kits: foldKits(events) })
const out = (...extra) => quickOptions(view([...through('obs2'), ...extra]))

test('a renamed daily kit is stable, competing kits require a choice', () => {
  assert.equal(out().direct, false)
  assert.equal(out(kit).direct, true)
  const other = { ...kit, id: 'k2', kit: 'alt', label: 'На каждый день' }
  assert.equal(out(other).direct, true)
  for (const q of [out(kit, other), out(other, kit)]) {
    assert.equal(q.direct, false)
    assert.equal(q.kit, null)
    assert.equal(q.choices.length, 2)
  }
})

test('empty, stale, partly retired and critical part omissions require review', () => {
  assert.equal(out({ ...kit, items: [] }).direct, false)
  assert.deepEqual(out({ ...kit, items: ['x', 'head'] }).stale, ['x'])
  const stale = out(kit, { id: 'r', kind: 'item.retire', item: 'head' })
  assert.equal(stale.direct, false)
  assert.deepEqual(stale.stale, ['head'])
  const missing = out({ ...kit, items: ['stand', 'stand'] })
  assert.equal(missing.direct, false)
  assert.deepEqual(missing.need, ['stand'])
  assert.deepEqual(missing.parts, ['head'])
  assert.deepEqual(reviewKit(project(log), new Set([...missing.need, ...missing.parts])).parts, [])
  assert.deepEqual(kit.items, d.trip.required)
})

test('no bag, busy preferred bag and a free alternative require an explicit choice', () => {
  assert.equal(out(kit, { id: 'b', kind: 'place.edit', place: 'bag', type: 'box' }).direct, false)
  const dep = { id: 'dep', kind: 'trip.depart', trip: 't', leg: 'out', took: ['stand'] }
  assert.equal(out(kit, plan).direct, true)
  assert.equal(out(kit, plan, dep).direct, false)
  const q = out(kit, plan, dep, { id: 'alt', kind: 'place.add', place: 'spare', label: 'Spare', type: 'bag' })
  assert.equal(q.direct, false)
  assert.deepEqual(q.free.map(b => b.id), ['spare'])
})

test('repeat taps resume the current quick list only', () => {
  const now = Date.parse('2026-12-27T12:00:00Z')
  const quick = { ...plan, title: 'Выход, 12:00', leaveAt: new Date(now + 600000).toISOString() }
  const resume = (extras, bag = 'bag', need = plan.need, time = now) => recentExit(fold([quick, ...extras]), 't', bag, need, time)?.id
  assert.equal(resume([], 'bag', ['head', 'stand']), 't')
  assert.equal(resume([], 'other'), undefined)
  assert.equal(resume([], 'bag', ['head']), undefined)
  assert.equal(resume([], 'bag', plan.need, now + 600001), undefined)
  assert.equal(resume([{ id: 'd', kind: 'trip.depart', leg: 'out', trip: 't', took: ['head'] }]), undefined)
  assert.equal(recentExit(fold([quick]), 'unrelated', 'bag', plan.need, now), undefined)
})

function collect(events) {
  const { inv, trips } = view(events), trip = trips.get('t'), c = check(inv, trip)
  const stops = collection(inv, trip, c.missing, id => within(inv, id, 'room') ? 'room' : null, trips)
  assert.deepEqual(stops.flatMap(s => s.list.map(m => m.item)).sort(), c.missing.map(m => m.item).sort())
  return { c, stops, points: waypoints(stops, place => [place]) }
}

test('same-room correction drops the old waypoint and never falls back to the home shelf', () => {
  const shelf = collect([...through('obs1'), plan]), cabinet = collect([...through('obs2'), plan])
  assert.deepEqual(shelf.points, [{ id: 'room', at: ['s03'] }])
  assert.deepEqual(cabinet.points, [{ id: 'room', at: ['cab'] }])
  assert.equal(cabinet.stops[0].list[0].last.exact, false)
  assert.equal(cabinet.stops[1].room, null)
  assert.equal(cabinet.stops[1].list[0].item, 'stand')
  assert.deepEqual(collect([...through('obs2'), plan, { id: 'u', kind: 'void', of: 'obs2' }]).points, shelf.points)
})

test('G01 stays missing after the stand on each leg and routing adds no evidence', () => {
  for (const f of d.trip.checks) {
    const events = [...through(f.after), plan]
    if (f.after >= 'obs5') events.push({ id: 'd', kind: 'trip.depart', trip: 't', leg: 'out', took: d.trip.outboundSnapshot })
    const before = JSON.stringify(events), { c } = collect(events)
    assert.deepEqual(c.missing.map(m => m.item).sort(), [...f.missing].sort(), f.after)
    if (f.missing.length === 1) {
      assert.equal(c.missing[0].last.place, f.focus)
      assert.equal(c.missing[0].hostPacked, true)
    }
    assert.equal(JSON.stringify(events), before)
  }
})

test('doubt, absence from home, loans, retirement and missing IDs stay visible off the walk', () => {
  const one = { ...plan, need: ['head'] }
  const find = (...extra) => collect([...through('obs2'), one, ...extra])
  const away = { ...plan, id: 'p2', trip: 'away', bag: 'other' }
  const cases = [
    find({ id: 'a', kind: 'absent', item: 'head', place: 'cab' }),
    find(away, { id: 'd', kind: 'trip.depart', trip: 'away', leg: 'out', took: ['head'] }),
    find({ ...away, bag: 'bag' }, { id: 'd', kind: 'trip.depart', trip: 'away', leg: 'out', took: [] }, { id: 's', kind: 'seen', item: 'head', place: 'front' }),
    find({ id: 'f', kind: 'place.add', place: 'friend', type: 'person', label: 'Friend' }, { id: 's', kind: 'seen', item: 'head', place: 'friend' }),
    find({ id: 'r', kind: 'item.retire', item: 'head' }),
    collect([...through('obs2'), { ...plan, need: ['unknown'] }])
  ]
  for (const { points, stops, c } of cases) {
    assert.deepEqual(points, [])
    assert.ok(stops[0].reason)
    assert.equal(c.missing.length, 1)
    assert.equal(c.ready, false)
  }
  assert.equal(cases[0].stops[0].list[0].last.place, 'cab')
  assert.equal(cases[2].stops[0].reason, 'Не дома')
  assert.equal(cases[3].stops[0].reason, 'Не дома')
})
