import test from 'node:test'
import assert from 'node:assert/strict'
import { ledger, byInitial, indexHint, evidence, followSelection } from './loom.js'
import { createStore } from './store.js'
import { seedEvents } from './seed.js'
import demo from './demo.js'
import { depart } from '../trips/index.js'
import { within, pathLabel } from '../inventory/index.js'

function setup(need = ['head', 'stand']) {
  const now = Date.parse('2026-12-27T16:00:00Z')
  let disk
  const store = createStore({ read: () => disk, write: v => { disk = v } }, { now: () => new Date(now).toISOString() })
  store.replace(seedEvents({ ...demo, trip: { ...demo.trip, need } }, now))
  const send = e => assert.ok(store.send(e).ok)
  const trip = () => store.view.trips.get('demo-trip')
  const read = () => ledger(store.view.inv, trip(), p => ['studio', 'store', 'hall'].find(r => within(store.view.inv, p, r)))
  const pack = (item, leg = 'out') => send({ kind: 'packed', item, place: item === 'head' ? 'front' : 'bag', trip: 'demo-trip', leg })
  const hint = () => indexHint(store.view.inv, 'head', p => pathLabel(store.view.inv, p))
  return { read, send, pack, hint, selected: () => evidence(store.view.inv, 'head'), leave: () => send(depart(store.view.inv, trip(), 'out')) }
}
test('Cabinet-only report keeps one studio check after packing the stand', () => {
  const { read, send, pack, hint, leave } = setup()
  send({ kind: 'seen', item: 'head', place: 'cab' })
  assert.match(hint(), /Шкаф 01 · без уточнения$/)
  pack('stand')
  assert.deepEqual([...read().counts], [['studio', 1]])
  assert.ok(read().light('studio') > read().light('store'))
  pack('head')
  assert.ok(read().review.ready)
  assert.equal(read().counts.size, 0)
  leave()
  pack('stand', 'back')
  assert.deepEqual(read().review.missing.map(m => m.item), ['head'])
  assert.equal(read().counts.size, 0)
  pack('head', 'back')
  assert.ok(read().review.ready)
})
test('A disputed report, a stale bag sighting and a missing trip never light the room', () => {
  const { read, send, hint } = setup(['head'])
  send({ kind: 'seen', item: 'head', place: 'cab' })
  send({ kind: 'absent', item: 'head', place: 'cab' })
  assert.equal(hint(), 'Уточните место')
  assert.equal(read().counts.size, 0)
  assert.equal(read().review.missing.length, 1)
  send({ kind: 'seen', item: 'head', place: 'front' })
  assert.equal(read().counts.size, 0)
  assert.equal(read().review.missing.length, 1)
  assert.equal(ledger(null, null).review, null)
})
test('The letter index excludes retired items and preserves unique IDs and numeric order', () => {
  const items = new Map(['Кабель 11', 'Кабель 2', 'Кабель 2', 'Ёж', '01', 'Ящик'].map((label, id) => [id, { label, id, retired: id === 5 }]))
  const index = byInitial({ items })
  assert.deepEqual(index.get('К').map(i => i.id), [1, 2, 0])
  assert.equal(index.get('#')[0].id, 4)
  assert.ok(index.has('Ё'))
  assert.ok(!index.has('Я'))
})

test('A host dispute hides the location but keeps the required check', () => {
  const { read, send, selected, hint } = setup(['head'])
  send({ kind: 'attached', item: 'head', to: 'stand' })
  assert.equal(read().counts.get('store'), 1)
  send({ kind: 'absent', item: 'stand', place: 'corner' })
  assert.equal(hint(), 'Уточните место')
  assert.equal(selected(), null)
  assert.equal(read().counts.size, 0)
  send({ kind: 'seen', item: 'stand', place: 'corner' })
  assert.equal(read().counts.get('store'), 1)
  send({ kind: 'attached', item: 'stand', to: 'cam' })
  send({ kind: 'absent', item: 'cam', place: 'cab' })
  assert.equal(hint(), 'Уточните место')
  assert.equal(selected(), null)
  assert.equal(read().counts.size, 0)
  assert.deepEqual(read().review.missing.map(m => m.item), ['head'])
})

test('A loan inside a room and retired records have no room or pin', () => {
  const { read, send, selected } = setup(['head'])
  send({ kind: 'place.add', place: 'loan', parent: 'studio', type: 'person', label: 'Loan' })
  send({ kind: 'seen', item: 'head', place: 'loan' })
  assert.equal(selected(), null)
  assert.equal(read().counts.size, 0)
  send({ kind: 'seen', item: 'head', place: 's03' })
  send({ kind: 'item.retire', item: 'head' })
  assert.equal(selected(), null)
  assert.equal(read().counts.size, 0)
  assert.equal(read().review.missing.length, 1)
})

test('Frame the cabinet only once when the same selection loses precision', () => {
  const { send, selected } = setup()
  const calls = [], viewer = { highlight: m => calls.push(['highlight', m]), focus: m => calls.push(['focus', m]) }
  let previous = followSelection(viewer, null, 'head', selected())
  send({ kind: 'seen', item: 'head', place: 'cab' })
  assert.equal(followSelection(null, previous, 'head', selected()), null)
  assert.equal(followSelection(viewer, 'stand', 'head', selected()), null)
  assert.equal(followSelection(viewer, previous, null, null), null)
  assert.deepEqual(calls, [])
  previous = followSelection(viewer, previous, 'head', selected())
  followSelection(viewer, previous, 'head', selected())
  assert.deepEqual(calls, [['highlight', { item: 'head' }], ['focus', { item: 'head' }]])
})
