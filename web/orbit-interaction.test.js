import test from 'node:test'
import assert from 'node:assert/strict'
import { chain } from '../inventory/index.js'
import { depart } from '../trips/index.js'
import { createStore } from './store.js'
import { seedEvents } from './seed.js'
import demo from './demo.js'
import { orbitWork } from './orbit.js'
import { anchor, inventoryRows, roomMatches, tripRows } from './orbit-interaction.js'

function setup() {
  const store = createStore({ read: () => null, write: () => {} })
  store.replace(seedEvents({ ...demo, trip: { ...demo.trip, need: ['head', 'stand'] } }))
  const state = () => {
    const { inv, trips } = store.view
    return { inv, trip: trips.get('demo-trip'), roomOf: id => chain(inv, id).find(p => p.type === 'room')?.id }
  }
  const send = event => assert.ok(store.send(event).ok)
  const route = () => tripRows(state(), orbitWork(state()))
  return { state, send, route, store }
}

test('room search is independent of trip, excludes stale results and never selects by number prefix', () => {
  const { state, store } = setup(), app = { ...state(), trip: null }
  const before = JSON.stringify(store.log)
  const rows = inventoryRows(app)
  const head = app.inv.items.get('head')
  assert.deepEqual(roomMatches(rows, head.aliases[0], 'studio').map(r => r.item.id), ['head'])
  assert.deepEqual(roomMatches(rows, head.label, 'hall'), [])
  assert.deepEqual(roomMatches(rows, head.label + '9999'), [])
  const many = Array.from({ length: 600 }, (_, i) => ({ item: { label: 'Adapter ' + (i + 1) } }))
  assert.equal(roomMatches(many, 'adapter 6').length, 1)
  assert.equal(roomMatches(many, 'ADAPTER 600')[0].item.label, 'Adapter 600')
  assert.deepEqual(roomMatches(many, 'Adapter 9999'), [])
  assert.deepEqual(tripRows(app, orbitWork(app)), [])
  assert.equal(JSON.stringify(store.log), before)
})

test('nearby uses the current record, prioritizes the same place and never lists itself', () => {
  const { state, send } = setup()
  send({ kind: 'seen', item: 'stand', place: 's03' })
  const near = inventoryRows(state(), 'head')
  assert.equal(near[0].place, 's03')
  assert.ok(near.findIndex(row => row.item.id === 'cam') < near.findIndex(row => row.place === 'desk'))
  assert.ok(near.some(row => row.item.id === 'stand'))
  assert.ok(near.every(row => row.item.id !== 'head' && row.room === 'studio'))
  send({ kind: 'seen', item: 'head', place: 'cab' })
  assert.deepEqual(anchor(state(), 'head'), { room: 'studio', place: 'cab' })
  send({ kind: 'absent', item: 'head', place: 'cab' })
  assert.deepEqual(inventoryRows(state(), 'head'), [])
  assert.equal(anchor(state(), 'stand').place, 's03')
})

test('host disputes, people and bag sightings stay separate from apartment targets', () => {
  const { state, send, route } = setup()
  send({ kind: 'attached', item: 'head', to: 'stand' })
  assert.equal(anchor(state(), 'head').place, 'corner')
  send({ kind: 'absent', item: 'stand', place: 'corner' })
  assert.ok(route().every(row => !row.place && !row.room))
  send({ kind: 'place.add', place: 'person-test', type: 'person', parent: null, label: 'Person' })
  send({ kind: 'seen', item: 'head', place: 'person-test' })
  send({ kind: 'seen', item: 'stand', place: 'front' })
  assert.equal(route().length, 2)
  assert.ok(route().every(row => !row.place && !row.room))
  const offMap = roomMatches(inventoryRows(state()), '', null).map(r => r.item.id)
  assert.ok(offMap.includes('stand') && offMap.includes('head'))
})

test('trip groups track light counts and reset after departure without carrying room claims', () => {
  const { state, send, route } = setup()
  const pack = item => send({ kind: 'packed', item, place: 'bag', trip: 'demo-trip', leg: 'out' })
  for (const [room, ids] of orbitWork(state()).rooms) {
    assert.deepEqual(roomMatches(route(), '', room).map(row => row.item.id), ids)
  }
  pack('stand')
  assert.deepEqual(route().map(row => row.item.id), ['head'])
  pack('head')
  assert.deepEqual(route(), [])
  send(depart(state().inv, state().trip, 'out'))
  assert.equal(route().length, 2)
  assert.ok(route().every(row => !row.place && !row.room))
})
