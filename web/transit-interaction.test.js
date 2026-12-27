import test from 'node:test'
import assert from 'node:assert/strict'
import { depart } from '../trips/index.js'
import { createStore } from './store.js'
import { seedEvents } from './seed.js'
import demo from './demo.js'
import { departure, itemPass, priorityGroups, relatedChecks } from './transit.js'

function fixture(need = ['stand', 'head', 'cam', 'bank']) {
  let disk
  const store = createStore({ read: () => disk, write: value => { disk = value } })
  store.replace(seedEvents({ ...demo, trip: { ...demo.trip, need } }))
  const send = e => assert.ok(store.send(e).ok)
  const pack = (item, leg = 'out') => send({ kind: 'packed', item, leg, trip: demo.trip.trip, place: 'bag' })
  const read = () => {
    const { inv, trips } = store.view, trip = trips.get(demo.trip.trip)
    const before = JSON.stringify(store.log)
    const board = departure(inv, trip, p => p === 's03' ? 'studio' : null)
    const groups = priorityGroups(inv, trip, board.result).map(([key, list]) => [key, list.map(r => r.id)])
    assert.equal(JSON.stringify(store.log), before)
    return { inv, trip, board, groups }
  }
  return { pack, send, read }
}

test('Stable priority groups never infer a check from a compatible item', () => {
  const { pack, read } = fixture()
  const { inv } = read()
  assert.deepEqual(read().groups, [['critical', ['head', 'cam']], ['other', ['stand', 'bank']]])
  assert.deepEqual(relatedChecks(inv, 'head').map(i => i.id), ['stand'])
  assert.ok(relatedChecks(inv, 'stand').some(i => i.id === 'head'))
  pack('stand')
  assert.deepEqual(read().groups, [['separate', ['head']], ['critical', ['cam']], ['other', ['bank']]])
  pack('head')
  assert.deepEqual(read().groups, [['critical', ['cam']], ['other', ['bank']]])
})

test('The return leg uses the actual manifest and starts with fresh checks', () => {
  const { pack, read, send } = fixture()
  pack('head')
  pack('stand')
  const { inv, trip } = read()
  send(depart(inv, trip, 'out'))
  assert.deepEqual(read().groups, [['critical', ['head']], ['other', ['stand']]])
  pack('stand', 'back')
  const back = read()
  assert.deepEqual(back.groups, [['separate', ['head']]])
  assert.equal(itemPass(back.inv, back.trip, back.board, 'head').station, null)
  pack('head', 'back')
  assert.deepEqual(read().groups, [])
})

test('Count exceptions once, then separate unresolved obligations from new checks', () => {
  const { pack, read, send } = fixture()
  pack('stand')
  for (const [item, as] of [['head', 'lost'], ['cam', 'used']]) {
    send({ kind: 'trip.settle', item, trip: demo.trip.trip, leg: 'out', as })
  }
  assert.deepEqual(read().groups, [['other', ['bank']], ['exception', ['head', 'cam']]])
  const { inv, trip } = read()
  send(depart(inv, trip, 'out'))
  assert.deepEqual(read().groups, [['other', ['stand']], ['prior', ['head']]])
})

test('Disputes retain priority without inventing a room. Unavailable IDs are never offered.', () => {
  const { send, read } = fixture(['head'])
  send({ kind: 'absent', item: 'head', place: 's03' })
  const { inv, trip, board, groups } = read()
  assert.deepEqual(groups, [['critical', ['head']]])
  assert.equal(board.stations.size, 0)
  const items = new Map(inv.items).set('head', { ...inv.items.get('head'), retired: true })
  assert.deepEqual(priorityGroups({ ...inv, items }, trip, board.result), [])
  assert.ok(!relatedChecks({ ...inv, items }, 'stand').some(i => i.id === 'head'))
  items.delete('head')
  assert.deepEqual(priorityGroups({ ...inv, items }, trip, board.result), [])
  assert.deepEqual(priorityGroups(inv, null), [])
  assert.deepEqual(fixture([]).read().groups, [])
})
