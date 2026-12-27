import test from 'node:test'
import assert from 'node:assert/strict'
import { collection, canPin, known, followSelection } from './folio.js'
import { createStore } from './store.js'
import { seedEvents } from './seed.js'
import demo from './demo.js'
import { locate } from '../inventory/index.js'
import { check, depart } from '../trips/index.js'

function example(need = ['stand', 'head']) {
  let disk
  const now = Date.parse('2026-12-27T12:00:00Z')
  const store = createStore({ read: () => disk, write: v => { disk = v } }, { now: () => new Date(now).toISOString() })
  store.replace(seedEvents({ ...demo, trip: { ...demo.trip, need } }, now))
  const view = () => {
    const { inv, trips } = store.view, trip = trips.get('demo-trip')
    const roomOf = place => {
      for (let p = inv.places.get(place); p; p = inv.places.get(p.parent)) if (p.type === 'room') return p.id
    }
    const before = disk
    const work = collection({ inv, trip, roomOf })
    assert.equal(disk, before)
    return { ...work, inv, trip, head: locate(inv, 'head') }
  }
  const send = e => assert.equal(store.send(e).ok, true)
  const pack = (item, leg = 'out') => send({ kind: 'packed', item, place: item === 'stand' ? 'bag' : 'front', trip: 'demo-trip', leg })
  return { view, send, pack }
}

test('Cabinet is actionable without a shelf pin. The stand cannot clear the head on either leg.', () => {
  const { view, send, pack } = example()
  assert.equal(canPin(view().head), true)
  send({ kind: 'seen', item: 'head', place: 'cab' })
  assert.equal(view().head.place, 'cab')
  assert.equal(canPin(view().head), false)
  pack('stand')
  const one = view()
  assert.deepEqual([...one.rooms], [['studio', 1]])
  assert.ok(one.level('studio') > one.level('store'))
  pack('head')
  const out = view()
  assert.equal(out.total, 0)
  assert.equal(out.level('studio'), out.level('store'))
  send(depart(out.inv, out.trip, 'out'))
  pack('stand', 'back')
  const back = view()
  assert.equal(back.rooms.size, 0)
  assert.deepEqual(check(back.inv, back.trip).missing.map(m => m.item), ['head'])
  pack('head', 'back')
  const done = view()
  assert.equal(check(done.inv, done.trip).ready, true)
})

test('A disputed location cannot light a room or pin an item. A fresh sighting restores both.', () => {
  const { view, send } = example(['head'])
  send({ kind: 'absent', item: 'head', place: 's03' })
  const disputed = view()
  assert.equal(disputed.elsewhere, 1)
  assert.equal(disputed.rooms.size, 0)
  assert.equal(canPin(disputed.head), false)
  send({ kind: 'seen', item: 'head', place: 's03' })
  assert.equal(view().rooms.get('studio'), 1)
  assert.equal(canPin(view().head), true)
})

test('A sighting in the bag without current leg proof stays pending off the room map.', () => {
  const { view, send } = example(['head'])
  send({ kind: 'seen', item: 'head', place: 'front' })
  const { rooms, total, elsewhere } = view()
  assert.equal(total, 1)
  assert.equal(elsewhere, total)
  assert.equal(rooms.size, 0)
})

test('No trip implies no collection work or phantom selection.', () => {
  const { rooms, total, level } = collection({ trip: null })
  assert.equal(total, 0)
  assert.equal(rooms.size, 0)
  assert.equal(level('studio'), level('store'))
  assert.equal(canPin(null), false)
})

test('The same selected item refocuses once when its location becomes coarse', () => {
  const { view, send } = example()
  const calls = []
  const viewer = { highlight: m => calls.push(['highlight', m]), focus: m => calls.push(['focus', m]) }
  const last = followSelection(viewer, null, 'head', known(view().inv, 'head'))
  send({ kind: 'seen', item: 'head', place: 'cab' })
  const cabinet = known(view().inv, 'head')
  assert.equal(followSelection(null, last, 'head', cabinet), null)
  assert.equal(followSelection(viewer, 'stand', 'head', cabinet), null)
  assert.equal(followSelection(viewer, last, null, null), null)
  assert.deepEqual(calls, [])
  const next = followSelection(viewer, last, 'head', cabinet)
  followSelection(viewer, next, 'head', cabinet)
  assert.deepEqual(calls, [['highlight', { item: 'head' }], ['focus', { item: 'head' }]])
})

test('A disputed ancestor blocks both light and pin without clearing a trip check', () => {
  const { view, send } = example(['head'])
  send({ kind: 'absent', item: 'cam', place: 's02' })
  const { inv, trip } = view()
  inv.hosts.set('head', { to: 'stand' })
  inv.hosts.set('stand', { to: 'cam' })
  assert.equal(canPin(known(inv, 'head')), false)
  const work = collection({ inv, trip, roomOf: () => 'studio' })
  assert.equal(work.total, 1)
  assert.equal(work.rooms.size, 0)
  assert.equal(work.elsewhere, 1)
})

test('Exclude missing or retired hosts, cycles and person ancestry', () => {
  const { inv } = example().view()
  inv.hosts.set('head', { to: 'gone' })
  assert.equal(known(inv, 'head'), null)
  inv.hosts.set('head', { to: 'stand' })
  inv.hosts.set('stand', { to: 'head' })
  assert.equal(known(inv, 'head'), null)
  inv.hosts.delete('stand')
  inv.items.set('stand', { ...inv.items.get('stand'), retired: true })
  assert.equal(known(inv, 'head'), null)
  inv.hosts.delete('head')
  inv.places.set('cab', { ...inv.places.get('cab'), type: 'person' })
  assert.equal(known(inv, 'head'), null)
})
