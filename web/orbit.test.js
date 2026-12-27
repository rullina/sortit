import test from 'node:test'
import assert from 'node:assert/strict'
import { createStore } from './store.js'
import { seedEvents } from './seed.js'
import seed from './demo.js'
import { depart } from '../trips/index.js'
import { orbitWork, showItemPin, known, followSelection, neighborhood, selectionPlace, tripBreakdown } from './orbit.js'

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

test('nearby checks preserve identity and expose a late selection and its neighbors', () => {
  const ids = Object.freeze(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'])
  const { index, list } = neighborhood(ids, 'g')
  assert.equal(index, 6)
  assert.deepEqual(list.slice(0, 3), ['f', 'g', 'h'])
  assert.deepEqual(list.slice().sort(), [...ids])
  assert.deepEqual(neighborhood(ids, 'other'), { index: -1, list: [...ids] })
})

test('a disputed selection is not oriented by its home and stays counted separately', () => {
  const { work, state, send } = setup(pair)
  const selected = () => selectionPlace({ ...state(), sel: { item: 'head' } })
  assert.equal(selected(), 's03')
  send({ kind: 'seen', item: 'head', place: 'cab' })
  assert.equal(selected(), 'cab')
  send({ kind: 'absent', item: 'head', place: 'cab' })
  assert.equal(selected(), undefined)
  const summary = tripBreakdown(work())
  assert.equal(summary.total, 2)
  assert.equal(summary.unmapped, 1)
  assert.equal(summary.groups.length, 1)
  assert.equal(summary.groups[0].count, 1)
})

test('a completed outbound checklist hides the strip and return checks have no room claims', () => {
  const { work, state, send } = setup(pair)
  send(pack('stand'))
  send(pack('head'))
  assert.equal(tripBreakdown(work()), null)
  send(depart(state().inv, state().trip, 'out'))
  assert.deepEqual(tripBreakdown(work()), { total: 2, repeat: true })
  send({ ...pack('stand'), leg: 'back' })
  assert.deepEqual(tripBreakdown(work()), { total: 1, repeat: true })
})

test('the narrow strip preserves all room totals and reserves a separate unresolved count', () => {
  const rooms = new Map(Array.from({ length: 9 }, (_, i) => [String(i), [i]]))
  const data = tripBreakdown({ pending: { missing: Array(11) }, rooms, unmapped: 2 })
  assert.equal(data.groups.length, 3)
  assert.equal(data.others.length, 6)
  assert.equal(data.groups.concat(data.others).reduce((n, g) => n + g.count, data.unmapped), data.total)
})
