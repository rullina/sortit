import test from 'node:test'
import assert from 'node:assert/strict'
import { createStore } from './store.js'
import { seedEvents } from './seed.js'
import demo from './demo.js'
import { locate } from '../inventory/index.js'
import { check, depart } from '../trips/index.js'
import { selectionMark } from './evidence.js'
import { roomWork, light, usable } from './focus.js'

function setup() {
  let disk
  const storage = { read: () => disk, write: v => { disk = v } }
  let store = createStore(storage)
  const reopen = () => {
    const log = store.log
    store = createStore(storage)
    assert.deepEqual(store.log, JSON.parse(JSON.stringify(log)))
    return read()
  }
  store.replace(seedEvents({ ...demo, trip: { ...demo.trip, need: ['stand', 'head'] } }))
  const send = event => assert.equal(store.send(event).ok, true)
  const read = () => {
    const { inv, trips } = store.view, trip = trips.get(demo.trip.trip)
    const roomOf = id => {
      for (let p = inv.places.get(id); p; p = inv.places.get(p.parent)) if (p.type === 'room') return p.id
      return null
    }
    const list = check(inv, trip)
    return { inv, trip, list, work: roomWork(inv, trip, list, roomOf), pin: !!selectionMark(inv, { item: 'head' })?.exact }
  }
  const pack = (item, leg = 'out') => send({ kind: 'packed', trip: demo.trip.trip, leg, item, place: item === 'head' ? 'front' : 'bag' })
  return { read, send, pack, store, reopen }
}

test('A cabinet keeps a room cue without an item pin. A separate head still needs its own checks.', () => {
  const { read, send, pack, reopen } = setup()
  assert.equal(read().pin, true)
  send({ kind: 'seen', item: 'head', place: 'cab' })
  assert.equal(read().pin, false)
  assert.equal(reopen().work.size, 2)
  assert.equal(locate(read().inv, 'head').place, 'cab')
  assert.equal(read().pin, false)
  pack('stand')
  const { work, list: outbound } = reopen()
  assert.equal(outbound.ready, false)
  assert.deepEqual(outbound.missing.map(m => [m.item, m.hostPacked]), [['head', true]])
  assert.deepEqual([...work], [['studio', ['head']]])
  assert.ok(light(work, 'studio') > light(work, 'store'))
  pack('head')
  const { inv, trip, list, pin } = read()
  assert.equal(pin, true)
  assert.equal(list.ready, true)
  assert.equal(read().work.size, 0)
  send(depart(inv, trip, 'out'))
  assert.deepEqual(reopen().list.missing.map(m => m.item).sort(), ['head', 'stand'])
  pack('stand', 'back')
  assert.deepEqual(reopen().list.missing.map(m => m.item), ['head'])
  assert.equal(read().work.size, 0)
  pack('head', 'back')
  assert.equal(reopen().list.ready, true)
})

test('A disputed sighting or an unchecked item in a bag stays pending without a room light', () => {
  const { send, pack, read } = setup()
  pack('stand')
  send({ kind: 'absent', item: 'head', place: 's03' })
  assert.equal(read().pin, false)
  assert.equal(read().work.size, 0)
  send({ kind: 'seen', item: 'head', place: 'front' })
  assert.equal(read().work.size, 0)
  assert.equal(read().list.ready, false)
})

test('Reading the display never records a move. No trip or no sightings leaves ambient light only.', () => {
  const { read, store } = setup()
  const raw = JSON.stringify(store.log)
  const { inv, trip } = read()
  assert.equal(JSON.stringify(store.log), raw)
  assert.equal(roomWork(inv, trip, { missing: [{ item: 'head', last: null }] }, () => 'studio').size, 0)
  const none = roomWork(inv, null, null)
  assert.equal(light(none, 'studio'), light(none, 'kitchen'))
  assert.equal(selectionMark(inv, { item: 'unknown' }), null)
})

test('A host disputed on its shelf does not give an attached part a room, a pin or a completed check', () => {
  const { read, send, reopen } = setup()
  send({ kind: 'seen', item: 'stand', place: 's03' })
  send({ kind: 'attached', item: 'head', to: 'stand' })
  assert.equal(usable(read().inv, 'head'), true)
  send({ kind: 'absent', item: 'stand', place: 's03' })
  const { inv, work, list } = reopen()
  assert.equal(usable(inv, 'head'), false)
  assert.equal(work.size, 0)
  assert.equal(list.missing.length, 2)
  send({ kind: 'seen', item: 'stand', place: 'cab' })
  assert.equal(usable(read().inv, 'head'), true)
  assert.equal(read().pin, false)
  assert.deepEqual(read().work.get('studio').sort(), ['head', 'stand'])
})

test('Unmapped sightings stay in the checklist. A room can be lit independently of selection.', () => {
  const { read, send } = setup()
  send({ kind: 'seen', item: 'stand', place: 'cab' })
  const { inv, list, trip, work } = read()
  assert.equal(work.size, 1)
  assert.deepEqual(work.get('studio').sort(), ['head', 'stand'])
  assert.equal(roomWork(inv, trip, list, () => null).size, 0)
  assert.ok(light(work, 'studio') > light(work, 'kitchen'))
  assert.equal(list.missing.length, 2)
})

test('A loan filed inside a room keeps the item pending without an apartment cue', () => {
  const { pack, send, reopen } = setup()
  pack('stand')
  send({ kind: 'place.add', place: 'loan', type: 'person', label: 'Borrower', parent: 'studio' })
  send({ kind: 'seen', item: 'head', place: 'loan' })
  const { inv, work, list } = reopen()
  assert.equal(locate(inv, 'head').place, 'loan')
  assert.equal(usable(inv, 'head'), false)
  assert.equal(work.size, 0)
  assert.deepEqual(list.missing.map(m => m.item), ['head'])
  send({ kind: 'seen', item: 'head', place: 'cab' })
  assert.deepEqual(reopen().work.get('studio'), ['head'])
})
