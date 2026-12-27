import test from 'node:test'
import assert from 'node:assert/strict'
import { createStore } from './store.js'
import { seedEvents } from './seed.js'
import demo from './demo.js'
import { contents, locate, within } from '../inventory/index.js'
import { check, depart } from '../trips/index.js'
import { roomWork, light, canPin, followSelection, focusLocation, syncRoomTags } from './hush.js'

function setup() {
  let disk
  const store = createStore({ read: () => disk, write: v => { disk = v } })
  store.replace(seedEvents({ ...demo, trip: { ...demo.trip, need: ['stand', 'head'] } }))
  const send = event => assert.equal(store.send(event).ok, true)
  const read = () => {
    const { inv, trips } = store.view, trip = trips.get(demo.trip.trip)
    const roomOf = id => {
      for (let p = inv.places.get(id); p; p = inv.places.get(p.parent)) if (p.type === 'room') return p.id
      return null
    }
    const list = check(inv, trip)
    return { inv, trip, list, work: roomWork(inv, trip, list, roomOf), pin: canPin(inv, 'head', locate(inv, 'head')) }
  }
  const pack = (item, leg = 'out') => send({ kind: 'packed', trip: demo.trip.trip, leg, item, place: item === 'head' ? 'front' : 'bag' })
  return { read, send, pack, store }
}

test('A cabinet keeps a room cue without an item pin. A separate head still needs its own checks.', () => {
  const { read, send, pack } = setup()
  assert.equal(read().pin, true)
  send({ kind: 'seen', item: 'head', place: 'cab' })
  assert.equal(read().pin, false)
  assert.equal(read().work.size, 2)
  pack('stand')
  const { work } = read()
  assert.deepEqual([...work], [['studio', ['head']]])
  assert.ok(light(work, 'studio') > light(work, 'store'))
  pack('head')
  const { inv, trip, list, pin } = read()
  assert.equal(pin, true)
  assert.equal(list.ready, true)
  assert.equal(read().work.size, 0)
  send(depart(inv, trip, 'out'))
  pack('stand', 'back')
  assert.deepEqual(read().list.missing.map(m => m.item), ['head'])
  assert.equal(read().work.size, 0)
  pack('head', 'back')
  assert.equal(read().list.ready, true)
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
  assert.equal(canPin(inv, 'head', null), false)
})

test('The same selected item backs out from shelf to cabinet just once', () => {
  const { read, send } = setup()
  const calls = [], viewer = { highlight: mark => calls.push(['highlight', mark]), focus: mark => calls.push(['focus', mark]) }
  const shelf = locate(read().inv, 'head')
  let last = followSelection(viewer, null, 'head', shelf)
  send({ kind: 'seen', item: 'head', place: 'cab' })
  const cabinet = locate(read().inv, 'head')
  assert.equal(followSelection(null, last, 'head', cabinet), null)
  assert.equal(followSelection(viewer, 'stand', 'head', cabinet), null)
  assert.equal(followSelection(viewer, last, null, null), null)
  assert.deepEqual(calls, [])
  last = followSelection(viewer, last, 'head', cabinet)
  followSelection(viewer, last, 'head', cabinet)
  assert.deepEqual(calls, [['highlight', { item: 'head' }], ['focus', { item: 'head' }]])
})

test('Attached items lose room cues and pins for a disputed ancestor, then recover on sighting', () => {
  const { send, read } = setup()
  send({ kind: 'attached', item: 'head', to: 'stand' })
  assert.equal(read().pin, true)
  send({ kind: 'absent', item: 'stand', place: 'corner' })
  assert.equal(read().work.size, 0)
  assert.equal(read().pin, false)
  send({ kind: 'attached', item: 'stand', to: 'cam' })
  assert.equal(read().work.get('studio').length, 2)
  send({ kind: 'absent', item: 'cam', place: 'cab' })
  assert.equal(read().work.size, 0)
  assert.equal(read().pin, false)
  assert.equal(read().list.missing.length, 2)
  assert.equal(focusLocation(read().inv, 'head'), null)
  send({ kind: 'seen', item: 'cam', place: 's02' })
  assert.equal(read().pin, true)
  send({ kind: 'item.retire', item: 'cam' })
  assert.equal(read().pin, false)
  assert.equal(read().work.size, 0)
})

test('A loan inside a room cannot light that room or pin the item', () => {
  const { send, read } = setup()
  send({ kind: 'place.add', place: 'person', label: 'Example', type: 'person', parent: 'studio' })
  send({ kind: 'place.add', place: 'case', label: 'Case', type: 'box', parent: 'person' })
  send({ kind: 'seen', item: 'head', place: 'case' })
  assert.equal(read().work.has('studio'), false)
  assert.equal(read().pin, false)
  assert.equal(read().list.missing.length, 2)
})

test('Missing and cyclic sources cannot generate a pin', () => {
  const { inv } = setup().read()
  const record = locate(inv, 'head')
  assert.equal(canPin(inv, 'missing', record), false)
  assert.equal(canPin(inv, 'head', { ...record, via: 'missing' }), false)
  assert.equal(canPin(inv, 'head', { ...record, via: 'head' }), false)
})

test('Reopening Home restores its room tags without a render loop', () => {
  const tags = [{ key: 'r-studio' }], updates = []
  const app = { tags: [], setTags(next) { updates.push(next); this.tags = next } }
  syncRoomTags(app, tags)
  syncRoomTags(app, tags)
  app.tags = []
  syncRoomTags(app, tags)
  syncRoomTags(app, tags)
  assert.deepEqual(updates, [tags, tags])
})

test('Disputed cabinet and unknown locations cannot trigger another camera move or highlight', () => {
  const { read, send } = setup()
  const viewer = { focus: () => assert.fail('unexpected focus'), highlight: () => assert.fail('unexpected highlight') }
  assert.equal(focusLocation(read().inv, 'head').place, 's03')
  send({ kind: 'seen', item: 'head', place: 'cab' })
  assert.equal(focusLocation(read().inv, 'head').place, 'cab')
  send({ kind: 'absent', item: 'head', place: 'cab' })
  const { inv } = read()
  assert.equal(focusLocation(inv, 'head'), null)
  assert.equal(focusLocation(inv, 'unknown'), null)
  assert.equal(followSelection(viewer, 'head', 'head', locate(inv, 'head')), null)
  assert.equal(followSelection(viewer, 'head', 'head', null), null)
})

test('The Studio lamp counts seven departure checks separately from nineteen inventory items', () => {
  const { store } = setup()
  store.replace(seedEvents(demo))
  const { inv, trips } = store.view, trip = trips.get(demo.trip.trip)
  const work = roomWork(inv, trip, check(inv, trip), place => within(inv, place, 'studio') ? 'studio' : null)
  assert.equal(work.get('studio').length, 7)
  assert.equal(contents(inv, 'studio', true).length, 19)
})
