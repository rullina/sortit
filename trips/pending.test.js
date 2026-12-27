import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fromFixture } from '../inventory/fixture.js'
import { project, locate } from '../inventory/index.js'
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
