import test from 'node:test'
import assert from 'node:assert/strict'
import { createStore } from './store.js'
import { seedEvents } from './seed.js'
import demo from './demo.js'
import { depart } from '../trips/index.js'
import { departure, known, reframe, itemPass, tally } from './transit.js'

function setup(need = ['stand', 'head']) {
  let disk
  const store = createStore({ read: () => disk, write: value => { disk = value } })
  store.replace(seedEvents({ ...demo, trip: { ...demo.trip, need } }))
  const read = () => {
    const { inv, trips } = store.view, trip = trips.get(demo.trip.trip)
    const roomOf = id => {
      for (let p = inv.places.get(id); p; p = inv.places.get(p.parent)) if (p.type === 'room') return p.id
      return null
    }
    return { inv, trip, ...departure(inv, trip, roomOf) }
  }
  const send = event => assert.equal(store.send(event).ok, true)
  const pack = (item, leg = 'out') => send({ kind: 'packed', trip: demo.trip.trip, leg, item, place: item === 'head' ? 'front' : 'bag' })
  return { read, send, pack, store }
}

test('Proof starts over on return and the stand alone never confirms the head', () => {
  const { read, send, pack } = setup()
  send({ kind: 'seen', item: 'head', place: 'cab' })
  pack('stand')
  assert.deepEqual([...read().rooms], [['studio', 1]])
  assert.equal(read().total, 2)
  assert.deepEqual(read().result.packed, ['stand'])
  pack('head')
  const { inv, trip, rooms, result } = read()
  assert.equal(result.packed.length, 2)
  assert.equal(rooms.size, 0)
  send(depart(inv, trip, 'out'))
  assert.equal(read().index, 1)
  assert.equal(read().result.packed.length, 0)
  pack('stand', 'back')
  assert.deepEqual(read().result.missing.map(m => m.item), ['head'])
  assert.equal(read().rooms.size, 0)
  pack('head', 'back')
  assert.equal(read().result.packed.length, 2)
})

test('Exceptions stay separate from confirmed items and viewing changes nothing', () => {
  const { read, send, pack, store } = setup()
  pack('stand')
  send({ kind: 'trip.settle', trip: demo.trip.trip, leg: 'out', item: 'head', as: 'lost' })
  const before = JSON.stringify(store.log)
  const { total, open, result } = read()
  assert.equal(total, 2)
  assert.equal(open, 1)
  assert.deepEqual(result.packed, ['stand'])
  assert.equal(result.missing.length, 0)
  assert.equal(JSON.stringify(store.log), before)
})

test('No trip and empty lists carry no proof', () => {
  const { inv, total, result } = setup([]).read()
  assert.equal(total, 0)
  assert.equal(result.ready, false)
  assert.equal(departure(inv, null).rooms.size, 0)
})

test('Disputes, including those on a host, stop lights and pins without erasing checks', () => {
  const { send, read } = setup(['head'])
  send({ kind: 'absent', item: 'head', place: 's03' })
  assert.equal(known(read().inv, 'head'), null)
  assert.equal(read().rooms.size, 0)
  send({ kind: 'seen', item: 'head', place: 'front' })
  assert.equal(read().rooms.size, 0)
  send({ kind: 'seen', item: 'stand', place: 'cab' })
  send({ kind: 'attached', item: 'head', to: 'stand' })
  assert.equal(read().rooms.size, 1)
  send({ kind: 'absent', item: 'stand', place: 'cab' })
  assert.equal(known(read().inv, 'head'), null)
  assert.equal(read().rooms.size, 0)
  assert.equal(read().result.missing.length, 1)
})

test('Reject invalid host chains, retired records and person ancestry', () => {
  const { inv } = setup().read()
  const cyclic = { ...inv, hosts: new Map([['head', { to: 'stand' }], ['stand', { to: 'head' }]]) }
  assert.equal(known(cyclic, 'head'), null)
  const people = new Map(inv.places).set('cab', { type: 'person' })
  assert.equal(known({ ...inv, places: people }, 'head'), null)
  const stale = new Map(inv.items).set('head', { retired: true })
  assert.equal(known({ ...inv, items: stale }, 'head'), null)
  assert.equal(known(inv, 'unknown'), null)
})

test('Widen the same selection once after precision drops', () => {
  const { send, read } = setup()
  const calls = [], viewer = { highlight: x => calls.push(x.item), focus: x => calls.push(x.item) }
  let last = reframe(viewer, null, 'head', known(read().inv, 'head'))
  send({ kind: 'seen', item: 'head', place: 'cab' })
  const coarse = known(read().inv, 'head')
  assert.equal(coarse.exact, false)
  reframe(viewer, 'stand', 'head', coarse)
  reframe(null, last, 'head', coarse)
  assert.equal(calls.length, 0)
  last = reframe(viewer, last, 'head', coarse)
  reframe(viewer, last, 'head', coarse)
  assert.deepEqual(calls, ['head', 'head'])
})

const passFor = (board, id = 'head') => itemPass(board.inv, board.trip, board, id)
const stripFor = board => tally(board.inv, board.trip)

test('The item stub links only a pending outbound check to a mapped room', () => {
  const { read, pack, send } = setup()
  send({ kind: 'seen', item: 'head', place: 'cab' })
  pack('stand')
  assert.equal(passFor(read()).station, 'studio')
  assert.equal(passFor(read()).separate, true)
  assert.equal(passFor(read(), 'stand').state, 'confirmed')
  assert.equal(passFor(read(), 'cam').state, 'outside')
  send({ kind: 'absent', item: 'head', place: 'cab' })
  assert.equal(passFor(read()).station, null)
  assert.equal(passFor(read()).state, 'pending')
  pack('head')
  const { inv, trip } = read()
  send(depart(inv, trip, 'out'))
  pack('stand', 'back')
  assert.equal(passFor(read()).station, null)
  assert.equal(passFor(read()).state, 'pending')
  assert.deepEqual(stripFor(read()), { leg: 'back', number: 2, confirmed: 1, total: 2, exceptions: 0, open: 0 })
})

test('Trip-wide open obligations survive departure without crediting the next leg', () => {
  const { read, send, pack, store } = setup()
  pack('stand')
  send({ kind: 'trip.settle', trip: demo.trip.trip, leg: 'out', item: 'head', as: 'left' })
  assert.deepEqual(passFor(read()), { state: 'exception', as: 'left', open: true })
  assert.deepEqual(stripFor(read()), { leg: 'out', number: 1, confirmed: 1, total: 2, exceptions: 1, open: 1 })
  const { inv, trip } = read()
  send(depart(inv, trip, 'out'))
  const before = JSON.stringify(store.log)
  assert.deepEqual(stripFor(read()), { leg: 'back', number: 2, confirmed: 0, total: 1, exceptions: 0, open: 1 })
  assert.deepEqual(passFor(read()), { state: 'prior', as: 'left' })
  assert.equal(JSON.stringify(store.log), before)
})

test('Used items and absent plans never imply confirmation', () => {
  const { read, send } = setup(['head'])
  send({ kind: 'trip.settle', trip: demo.trip.trip, leg: 'out', item: 'head', as: 'used' })
  assert.deepEqual(stripFor(read()), { leg: 'out', number: 1, confirmed: 0, total: 1, exceptions: 1, open: 0 })
  assert.deepEqual(passFor(read()), { state: 'exception', as: 'used', open: false })
  const { inv } = read()
  assert.equal(tally(inv, null), null)
  assert.equal(itemPass(inv, null, departure(inv, null), 'head'), null)
  assert.equal(stripFor(setup([]).read()).total, 0)
})
