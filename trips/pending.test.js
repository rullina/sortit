import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fromFixture } from '../inventory/fixture.js'
import { project, locate } from '../inventory/index.js'
import { homePlacement } from './after.js'
import { createStore, readBackup } from '../web/store.js'
import { fold, currentLeg, check, depart, due, legsFor, openEnds, unpacking } from './index.js'

const fixture = JSON.parse(readFileSync(new URL('../contracts/v1/room-trip.json', import.meta.url)))
const initial = fromFixture(fixture).slice(0, -4)
const plan = { id: 'p', kind: 'trip.plan', trip: 't', title: 'Test', bag: 'bag', need: ['stand', 'head'] }
const pack = (item, leg, place = 'bag') => ({ id: leg + item, kind: 'packed', trip: 't', item, place, leg })
const voidOf = of => ({ kind: 'void', id: 'void-' + of, of })
const absent = (item, place) => ({ id: 'abs-' + item + place, kind: 'absent', item, place })
const home = { id: 'home', kind: 'trip.home', trip: 't' }
const close = { id: 'close', kind: 'trip.close', trip: 't' }
function view(log) {
  const events = JSON.parse(JSON.stringify(log)), inv = project(events), trip = fold(events).get('t')
  return { trip, inv, c: check(inv, trip), ends: openEnds(inv, trip), unpack: unpacking(inv, trip) }
}
function leave(log, id) {
  const { inv, trip } = view(log)
  return [...log, { id, ...depart(inv, trip, currentLeg(trip)) }]
}
const out = (stops = []) => leave([...initial, { ...plan, legs: legsFor(stops) }, pack('stand', 'out'), pack('head', 'out', 'front')], 'd0')
const skipped = () => leave([...out(['A', 'B']), pack('stand', 's1')], 'd1')
const road = () => leave([...skipped(), pack('stand', 'back')], 'd2')
const pending = log => view(log).ends.filter(e => e.pending).map(e => [e.item, e.origin])

test('outbound omissions stay excluded, each later skip preserves one independent head check', () => {
  const short = leave([...initial, plan, pack('stand', 'out')], 'short')
  assert.deepEqual(short.at(-1).took, ['stand'])
  assert.equal(short.at(-1).pendingVersion, undefined)
  assert.deepEqual(due(view(short).trip, 'back'), ['stand'])
  assert.deepEqual(pending(short), [])
  const log = skipped()
  assert.deepEqual(log.at(-1), { id: 'd1', kind: 'trip.depart', trip: 't', leg: 's1', took: ['stand'], without: ['head'], pendingVersion: 1 })
  assert.deepEqual(view(log).trip.departed.get('out').took, fixture.trip.outboundSnapshot)
  const back = [...log, pack('stand', 'back')]
  assert.deepEqual(view(back).c.missing.map(m => [m.item, m.hostPacked]), [['head', true]])
  assert.equal(view(back).c.ready, false)
  const proven = [...back, pack('head', 'back', 'front')]
  assert.equal(view(proven).c.ready, true)
  assert.deepEqual(pending(proven), [])
  assert.deepEqual(pending([...proven, voidOf('backhead')]), [['head', 'd1']])
  assert.deepEqual(pending(leave(proven, 'd2')), [])
  for (const l of [log, road(), [...road(), home], [...road(), home, close], [...road(), ...road()]]) {
    assert.deepEqual(pending(l), [['head', 'd1']])
    assert.equal(view(l).trip.settled.size, 0)
    assert.equal(view(l).c.ready, false)
  }
  assert.deepEqual(view([...road(), home]).unpack.map(x => x.item), ['stand'])
  assert.deepEqual(pending([...road(), voidOf('d1')]), [['head', 'd2']])
  assert.deepEqual(pending([...log, voidOf('d1')]), [])
})

test('home resolution identifies this trip, origin, item and an actual sighting, even after closure', () => {
  const log = [...road(), home, close]
  const found = { id: 'found', kind: 'seen', item: 'head', trip: 't', origin: 'd1', place: 'cab' }
  for (const patch of [{ trip: undefined }, { trip: 'other' }, { origin: 'wrong' }, { item: 'stand' }, { kind: 'absent' }]) {
    assert.deepEqual(pending([...log, { ...found, ...patch }]), [['head', 'd1']])
  }
  assert.deepEqual(pending([...log, found]), [])
  assert.deepEqual(pending([...log, found, voidOf(found.id)]), [['head', 'd1']])
  assert.deepEqual(pending([...log, found, absent('head', 'cab')]), [['head', 'd1']])
  for (const as of ['used', 'gave', 'left', 'lent', 'lost']) {
    const settled = [...log, { id: 's', kind: 'trip.settle', trip: 't', item: 'head', leg: 'back', origin: 'd1', as }]
    assert.deepEqual(pending(settled), [])
    assert.deepEqual(view(settled).ends.map(e => e.as), ['used', 'gave'].includes(as) ? [] : [as])
    assert.deepEqual(pending([...settled, voidOf('s')]), [['head', 'd1']])
    assert.deepEqual(pending([...settled, { id: 'un', kind: 'trip.settle', trip: 't', item: 'head', leg: 'back', as: null }]), [['head', 'd1']])
  }
})

test('a loan or legacy lost report is an exception, never proof of presence', () => {
  const log = [...out(), pack('stand', 'back')]
  for (const as of ['left', 'lent', 'lost', 'unknown']) {
    const active = [...log, { id: 'l', kind: 'trip.settle', item: 'head', leg: 'back', trip: 't', as }]
    assert.equal(view(active).c.ready, false)
    assert.deepEqual(view(active).c.packed, ['stand'])
    const old = [...active, { id: 'd', kind: 'trip.depart', leg: 'back', trip: 't', took: ['stand'], without: ['head'] }]
    assert.equal(view(old).trip.settled.get('head').as, as)
    assert.equal(view(old).ends.length, 1)
    if (as === 'lost') assert.equal(view(old).ends[0].legacy, true)
  }
  const old = [...log, { id: 'd', kind: 'trip.depart', leg: 'back', trip: 't', took: ['stand'], without: ['head'] }]
  assert.deepEqual(pending(old), [['head', 'd']])
  assert.deepEqual(pending([...log, { ...old.at(-1), pendingVersion: 77 }]), [['head', 'd']])
})

test('empty return, gained and unknown IDs persist, home alone proves nothing', () => {
  const log = [...out(), { id: 'g', kind: 'trip.gain', trip: 't', item: 'gift', leg: 'back' }]
  const left = leave(log, 'd')
  assert.deepEqual(left.at(-1).took, [])
  assert.deepEqual(pending([...left, home]).map(([id]) => id).sort(), ['gift', 'head', 'stand'])
  assert.deepEqual(view([...left, home]).unpack, [])
  const early = view([...log, home])
  assert.deepEqual(early.unpack.map(u => [u.item, u.put]), [['stand', false], ['head', false], ['gift', false]])
  assert.deepEqual(early.ends.map(e => e.item).sort(), ['gift', 'head', 'stand'])
  const returned = leave([...out(), pack('stand', 'back'), pack('head', 'back')], 'd')
  const undone = [...returned, home, voidOf('backhead'), voidOf('outhead')]
  assert.equal(view(undone).unpack.find(u => u.item === 'head').put, false)
  assert.equal(view([...undone, voidOf('obs1'), voidOf('obs2')]).unpack.find(u => u.item === 'head').put, false)
  assert.equal(view([...undone, { id: 'put', kind: 'seen', item: 'head', place: 'cab' }]).unpack.find(u => u.item === 'head').put, true)
})

test('a second absence cannot erase the first, and a bag change or stale mark requires another check', () => {
  const log = [...initial, plan, pack('stand', 'out'), pack('head', 'out', 'front')]
  assert.equal(view([...log, absent('head', 'cab')]).c.ready, true)
  for (const place of ['front', 'bag']) {
    const doubt = [...log, absent('head', place), absent('head', 'cab')]
    assert.equal(view(doubt).c.ready, false)
    assert.equal(locate(view(doubt).inv, 'head').place, 'front')
    assert.equal(view([...doubt, { ...pack('head', 'out'), id: 'again' }]).c.ready, true)
  }
  const attached = [...log, { id: 'a', kind: 'attached', trip: 't', leg: 'out', item: 'head', to: 'stand' }]
  assert.equal(view(attached).c.ready, true)
  assert.deepEqual(view([...attached, absent('stand', 'bag')]).c.packed, [])
  assert.deepEqual(view([...attached, absent('head', 'bag')]).c.packed, ['stand'])
  assert.deepEqual(view([...log, { id: 'edit', kind: 'trip.edit', trip: 't', bag: 'cab' }]).c.packed, [])
  const me = [...log, { id: 'person', kind: 'place.add', place: 'me', type: 'person', label: 'Me' }, { ...pack('head', 'out', 'me'), id: 'mine' }]
  assert.equal(view(me).c.ready, true)
  const v1 = [...fromFixture(fixture).slice(0, -2), plan]
  assert.equal(view(v1).c.ready, true)
  assert.deepEqual(view([...v1, { ...plan, id: 'p2', trip: 'another' }]).c.packed, [])
  const early = [...log, pack('head', 'back'), { id: 'd', kind: 'trip.depart', leg: 'out', trip: 't', took: ['head'] }]
  assert.equal(view(early).c.ready, false)
})

test('store reload, backup, second tab, undo and duplicate replay preserve the same origin', () => {
  let raw
  const memory = { read: () => raw, write: x => { raw = x } }
  const a = createStore(memory)
  a.replace([...road(), home])
  const b = createStore(memory)
  const restored = readBackup(b.export())
  assert.deepEqual(restored.bad, [])
  assert.deepEqual(pending(restored.events), [['head', 'd1']])
  const r = b.send({ kind: 'trip.settle', trip: 't', item: 'head', leg: 'back', origin: 'd1', as: 'lost' })
  assert.ok(r.ok && r.saved)
  a.sync()
  assert.deepEqual(openEnds(a.view.inv, a.view.trips.get('t')).map(x => x.as), ['lost'])
  assert.ok(b.undo())
  a.sync()
  assert.equal(a.merge(b.log), 0)
  assert.deepEqual(pending(readBackup(createStore(memory).export()).events), [['head', 'd1']])
})
test('a scoped resolution survives neutral moves, but voiding the proof or contradicting it reopens the item', () => {
  for (const as of ['lost', 'left', 'lent', null]) {
    const log = [...road(), home, close]
    if (as) log.push({ id: 's', kind: 'trip.settle', item: 'head', leg: 'back', trip: 't', as })
    const proof = { id: 'proof', kind: 'seen', item: 'head', place: 'cab', trip: 't', origin: as ? 's' : 'd1' }
    const move = { id: 'move', kind: 'seen', item: 'head', place: 's03' }
    assert.equal(view([...log, move]).ends.length, 1)
    assert.deepEqual(view([...log, proof, move]).ends, [])
    assert.equal(view([...log, proof, move, voidOf('proof')]).ends.length, 1)
    assert.equal(view([...log, proof, absent('head', 'cab')]).ends.length, 1)
  }
})

test('a recovered or reacquired head starts a new obligation on the next leg', () => {
  for (const as of ['gave', 'lent']) {
    const active = [...out(['A', 'B']), pack('stand', 's1'), { id: 's', kind: 'trip.settle', item: 'head', leg: 's1', trip: 't', as }]
    if (as === 'lent') active.push(pack('head', 's1'))
    const log = leave(active, 'd1')
    if (as === 'gave') log.push({ id: 'g', kind: 'trip.gain', item: 'head', leg: 'back', trip: 't' })
    log.push(pack('stand', 'back'))
    const r = view(log)
    assert.deepEqual(r.ends, [])
    assert.equal(r.c.ready, false)
    assert.deepEqual(r.c.missing.map(m => [m.item, m.hostPacked]), [['head', true]])
    assert.deepEqual(pending([...leave(log, 'd2'), home, close]), [['head', 'd2']])
  }
})

test('an overdue home row confirms only the selected unit at its named home', () => {
  const before = [...out(), home], { inv, trip, unpack } = view(before)
  assert.deepEqual(unpack.map(u => [u.item, u.put, u.pending]), [['stand', false, true], ['head', false, true]])
  const place = homePlacement(inv, trip, 'stand')
  assert.deepEqual(place, { kind: 'seen', item: 'stand', place: 's03', trip: 't', origin: 'home', source: 'tap' })
  assert.equal(homePlacement(inv, trip, 'no-item'), null)
  assert.equal(homePlacement(view(out()).inv, view(out()).trip, 'stand'), null)
  assert.deepEqual(pending(before), [['stand', 'home'], ['head', 'home']])
  const placed = [...before, { id: 'placed', ...place }]
  assert.deepEqual(pending(placed), [['head', 'home']])
  assert.equal(view(placed).unpack.find(u => u.item === 'stand').put, true)
  assert.equal(homePlacement(view(placed).inv, view(placed).trip, 'stand'), null)
  assert.deepEqual(pending([...placed, voidOf('placed')]), pending(before))
  for (const patch of [{ home: null }, { home: 'front' }, { home: 'bag' }, { kind: 'item.retire' }]) {
    const r = view([...before, { id: 'edit', kind: 'item.edit', item: 'stand', ...patch }])
    assert.equal(homePlacement(r.inv, r.trip, 'stand'), null)
  }
  const early = view([...skipped(), home])
  assert.equal(homePlacement(early.inv, early.trip, 'head').origin, 'd1')
  const closed = view([...before, close])
  assert.equal(homePlacement(closed.inv, closed.trip, 'stand'), null)
})

test('open dispositions stay visible on later stops until resolved, including after withdrawing the exception', () => {
  for (const as of ['lost', 'lent', 'left']) {
    const sent = [...out(['A', 'B']), pack('stand', 's1'), { id: 's', kind: 'trip.settle', trip: 't', item: 'head', leg: 's1', as }]
    const next = [...leave(sent, 'd1'), pack('stand', 'back')], { c, ends } = view(next)
    assert.deepEqual(next.at(-2).without, [])
    assert.deepEqual(c.packed, ['stand'])
    assert.deepEqual(c.settled.map(s => [s.item, s.as]), [['head', as]])
    assert.deepEqual(ends.map(e => [e.item, e.as]), [['head', as]])
    assert.equal(c.ready, false)
    const clear = { id: 'clear', kind: 'trip.settle', trip: 't', item: 'head', leg: 'back', as: null }
    const again = [...next, clear]
    assert.deepEqual(view(again).c.missing.map(m => [m.item, m.hostPacked]), [['head', true]])
    assert.equal(view(again).c.ready, false)
    assert.equal(view([...again, pack('head', 'back')]).c.ready, true)
    assert.deepEqual(view([...again, voidOf('clear')]).ends, ends)
    const past = [...leave(next, 'd2'), home, close]
    assert.deepEqual(view(past).ends.map(e => e.as), [as])
    assert.deepEqual(pending([...past, clear]).map(([id]) => id), ['head'])
    assert.deepEqual(view([...past, clear, voidOf('clear')]).ends, view(past).ends)
  }
})

test('direct editor closure without arrival keeps unchecked units and purchases distinct from canceled plans', () => {
  const before = [...skipped(), { kind: 'trip.gain', id: 'g', trip: 't', item: 'gift', leg: 'back' }]
  const closed = [...before, close]
  assert.deepEqual(pending([...initial, plan, close]), [])
  assert.deepEqual(pending(closed), [['head', 'd1'], ['stand', 'close'], ['gift', 'close']])
  assert.deepEqual(pending([...closed, voidOf('close')]), [['head', 'd1']])
  assert.deepEqual(pending([...before, home, close]), [['head', 'd1'], ['stand', 'home'], ['gift', 'home']])
  const placed = [...closed, { id: 'proof', kind: 'seen', item: 'stand', place: 'cab', trip: 't', origin: 'close' }]
  assert.deepEqual(pending(placed), [['head', 'd1'], ['gift', 'close']])
  assert.deepEqual(pending([...placed, voidOf('proof')]), pending(closed))
  const lost = [...closed, { id: 's', kind: 'trip.settle', trip: 't', item: 'gift', leg: 'back', origin: 'close', as: 'lost' }]
  assert.deepEqual(view(lost).ends.map(e => [e.item, e.as ?? 'pending']), [['head', 'pending'], ['stand', 'pending'], ['gift', 'lost']])
  assert.deepEqual(pending([...lost, voidOf('s')]), pending(closed))
  assert.deepEqual(view(closed).trip.departed.get('s1').took, ['stand'])
})

test('an unrecorded final departure cannot be inferred from a previous leg or a home or close action', () => {
  const marks = [...out(), pack('stand', 'back'), pack('head', 'back')]
  assert.equal(view(marks).c.ready, true)
  for (const stop of [home, close]) {
    const log = [...marks, stop]
    assert.equal(view(log).c.ready, false)
    assert.deepEqual(pending(log), [['stand', stop.id], ['head', stop.id]])
    assert.equal(view([...log, voidOf(stop.id)]).c.ready, true)
  }
})

for (const leg of ['out', 'back']) {
  const start = leg === 'out' ? [...initial, plan] : out()
  const attached = (item, to, id) => ({ id, kind: 'attached', item, to, trip: 't', leg })
  const atFront = [...start, pack('stand', leg, 'front'), attached('head', 'stand', 'on')]
  const repack = { ...pack('stand', leg), id: 'move-host' }
  function expectHead(log, proven) {
    const { inv, trip, c } = view(log), d = depart(inv, trip, leg)
    assert.equal(c.ready, proven)
    assert.deepEqual(c.packed, proven ? ['stand', 'head'] : ['stand'])
    assert.deepEqual(c.missing.map(m => [m.item, m.hostPacked]), proven ? [] : [['head', true]])
    assert.deepEqual(d.took, c.packed)
    assert.deepEqual(d.without, proven ? [] : ['head'])
  }

  test(leg + ' — a front pocket miss survives moving only the stand, a new attachment and undo', () => {
    expectHead(atFront, true)
    for (const place of ['front', 'bag']) {
      const miss = absent('head', place), moved = [...atFront, miss, repack]
      expectHead([...atFront, miss], false)
      expectHead(moved, false)
      expectHead([...moved, absent('head', 'cab')], false)
      expectHead([...moved, voidOf(miss.id)], true)
      const confirmed = [...moved, attached('head', 'stand', 'new')]
      expectHead(confirmed, true)
      expectHead([...confirmed, voidOf('new')], false)
      const separate = [...moved, pack('head', leg)]
      expectHead(separate, true)
      expectHead([...separate, voidOf(leg + 'head')], false)
    }
  })

  test(leg + ' — search scope stays where it was when the item was checked', () => {
    expectHead([...atFront, absent('head', 'cab')], true)
    expectHead([...atFront, absent('head', 'cab'), repack], true)
    const other = [...start, pack('stand', leg), attached('head', 'stand', 'on'), absent('head', 'front')]
    expectHead([...other, { ...repack, place: 'front' }], true)
    const movedBag = { kind: 'place.move', id: 'relocate', place: 'bag', to: 'cab' }
    expectHead([...atFront, absent('head', 'cab'), movedBag], true)
    expectHead([...atFront, movedBag, absent('head', 'cab')], false)
    const unknown = [...start.filter(e => e.id !== 'outstand'), attached('head', 'stand', 'on')]
    assert.deepEqual(view(unknown).c.packed, [])
    assert.equal(view(unknown).c.ready, false)
  })

  test(leg + ' — a failed head check survives movement through an intermediate host', () => {
    const chain = [...start, { kind: 'item.add', id: 'i-plate', item: 'plate', label: 'Plate' },
      pack('stand', leg, 'front'), attached('plate', 'stand', 'clip'), attached('head', 'plate', 'on')]
    expectHead(chain, true)
    const moved = [...chain, absent('head', 'front'), absent('head', 'cab'), repack]
    expectHead(moved, false)
    expectHead([...moved, attached('plate', 'stand', 'new-clip')], false)
    expectHead([...moved, attached('head', 'plate', 'new')], true)
    expectHead([...chain, absent('plate', 'front'), repack], false)
    expectHead([...chain, absent('plate', 'cab'), repack], true)
  })
}
