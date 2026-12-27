import test from 'node:test'
import assert from 'node:assert/strict'
import { createStore } from './store.js'
import { seedEvents } from './seed.js'
import seed from './demo.js'
import { depart } from '../trips/index.js'
import { orbitWork, showItemPin, known, followSelection } from './orbit.js'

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

test('a disputed host removes both attached item cues without clearing the check', () => {
  const { work, state, send } = setup(pair)
  send({ kind: 'seen', item: 'stand', place: 's03' })
  send({ kind: 'attached', item: 'head', to: 'stand' })
  assert.equal(showItemPin(state().inv, 'head'), true)
  send({ kind: 'absent', item: 'stand', place: 's03' })
  assert.equal(showItemPin(state().inv, 'head'), false)
  assert.equal(work().rooms.size, 0)
  assert.equal(work().pending.missing.length, 2)
})

test('cyclic, missing, retired or personal locations have no precise anchor', () => {
  const { inv } = setup(pair).state()
  const hosts = new Map([['head', { to: 'stand' }], ['stand', { to: 'head' }]])
  assert.equal(known({ ...inv, hosts }, 'head'), null)
  assert.equal(known({ ...inv, hosts: new Map([['head', { to: 'missing' }]]) }, 'head'), null)
  assert.equal(known({ ...inv, items: new Map(inv.items).set('head', { retired: true }) }, 'head'), null)
  assert.equal(known({ ...inv, places: new Map(inv.places).set('cab', { type: 'person' }) }, 'head'), null)
})

test('frame the cabinet once only for the same selected item', () => {
  const { state, send } = setup(pair)
  const calls = [], viewer = { highlight: x => calls.push(['highlight', x.item]), focus: x => calls.push(['focus', x.item]) }
  let prev = followSelection(viewer, null, 'head', known(state().inv, 'head'))
  send({ kind: 'seen', item: 'head', place: 'cab' })
  const current = known(state().inv, 'head')
  followSelection(null, prev, 'head', current)
  followSelection(viewer, 'stand', 'head', current)
  followSelection(viewer, prev, 'head', null)
  assert.deepEqual(calls, [])
  prev = followSelection(viewer, prev, 'head', current)
  followSelection(viewer, prev, 'head', current)
  assert.deepEqual(calls, [['highlight', 'head'], ['focus', 'head']])
})
