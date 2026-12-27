import test from 'node:test'
import assert from 'node:assert/strict'
import { createStore } from './store.js'
import { seedEvents } from './seed.js'
import seed from './demo.js'
import { depart } from '../trips/index.js'
import { orbitWork, showItemPin } from './orbit.js'

function setup(sample = seed) {
  const store = createStore({ read: () => null, write: () => {} })
  store.replace(seedEvents(sample))
  const send = event => assert.ok(store.send(event).ok)
  const state = () => {
    const { inv, trips } = store.view, trip = trips.get('demo-trip')
    const roomOf = place => {
      let p = inv.places.get(place)
      while (p && p.parent !== 'home') p = inv.places.get(p.parent)
      return p?.id
    }
    return { inv, trip, roomOf }
  }
  return { send, state, work: () => orbitWork(state()) }
}
const pack = item => ({ kind: 'packed', item, place: item === 'head' ? 'front' : 'bag', trip: 'demo-trip', leg: 'out' })
const pair = { ...seed, trip: { ...seed.trip, need: ['head', 'stand'] } }

test('shelf to cabinet preserves the room without a precise pin', () => {
  const { work, state, send } = setup(pair)
  assert.ok(showItemPin(state().inv, 'head'))
  send({ kind: 'seen', item: 'head', place: 'cab' })
  assert.equal(showItemPin(state().inv, 'head'), false)
  send(pack('stand'))
  assert.deepEqual([...work().rooms], [['studio', ['head']]])
  send(pack('head'))
  assert.equal(work().rooms.size, 0)
  send(depart(state().inv, state().trip, 'out'))
  assert.equal(work().pending.missing.length, 2)
  assert.equal(work().rooms.size, 0)
})

test('disputed locations and unconfirmed bag contents stay pending without room lights', () => {
  const { work, state, send } = setup(pair)
  send({ kind: 'absent', item: 'head', place: 's03' })
  send({ kind: 'seen', item: 'stand', place: 'bag' })
  assert.equal(showItemPin(state().inv, 'head'), false)
  assert.equal(work().pending.missing.length, 2)
  assert.equal(work().unmapped, 2)
  assert.equal(work().rooms.size, 0)
})

test('no trip has no room work or unresolved checks', () => {
  const { work } = setup({ ...seed, trip: null })
  assert.deepEqual(work(), { pending: null, rooms: new Map(), unmapped: 0 })
})
