import test from 'node:test'
import assert from 'node:assert/strict'
import { pendingPages, crossReferences, letterTarget, tripIndex } from './loom-interaction.js'
import { seedEvents } from './seed.js'
import { createStore } from './store.js'
import demo from './demo.js'
import { check, depart } from '../trips/index.js'

test('Letters wrap, accept localized case and ignore unrelated input', () => {
  const letters = ['#', 'Ё', 'К', 'М']
  for (const [key, at, expected] of [['ArrowLeft', 0, 3], ['ArrowRight', 3, 0], ['Home', 2, 0], ['End', 2, 3], ['ё', 0, 1], ['Enter', 0, -1], ['/', 1, -1], ['x', 1, -1]]) {
    assert.equal(letterTarget(key, letters, at), expected)
  }
  assert.equal(letterTarget('Home', [], 0), -1)
})

test('References use record IDs and preserve numeric order and detached relationships', () => {
  const items = new Map(['Cable 11', 'Cable 2', 'Cable 2', 'Stand', 'Gone'].map((label, id) => [id, { id, label, retired: id === 4 }]))
  const inv = { items }
  items.get(2).fits = 3
  const card = crossReferences(inv, 2)
  assert.equal(card.position, 2)
  assert.equal(card.total, 3)
  assert.deepEqual(card.adjacent.map(i => i.id), [1, 0])
  assert.equal(card.related.id, 3)
  assert.equal(crossReferences(inv, 4), null)
  items.get(3).retired = true
  assert.equal(crossReferences(inv, 2).related, null)
  const { pages, unavailable } = pendingPages(inv, { missing: [{ item: 4 }, { item: 2 }, { item: 9 }] })
  assert.deepEqual(unavailable, ['Gone', 9])
  assert.deepEqual(pages.get('C').map(i => i.id), [2])
  assert.equal(pendingPages(inv, null).pages.size, 0)
  assert.equal(tripIndex(null, null, null), null)
  assert.equal(tripIndex(null, null, { missing: [] }), null)
})

test('Pending index resets on return and never counts the stand as a head check', () => {
  const now = Date.parse('2026-12-27T16:00:00Z')
  let disk
  const store = createStore({ read: () => disk, write: v => { disk = v } }, { now: () => new Date(now).toISOString() })
  store.replace(seedEvents({ ...demo, trip: { ...demo.trip, need: ['head', 'stand'] } }, now))
  const trip = () => store.view.trips.get('demo-trip')
  function remaining() {
    const before = disk
    const { inv } = store.view
    const { pages } = pendingPages(inv, check(inv, trip()))
    assert.equal(disk, before)
    return [...pages.values()].flat().map(i => i.id).sort()
  }
  for (const leg of ['out', 'back']) {
    assert.deepEqual(remaining(), ['head', 'stand'])
    for (const item of ['stand', 'head']) {
      assert.ok(store.send({ kind: 'packed', item, place: item === 'head' ? 'front' : 'bag', trip: 'demo-trip', leg }).ok)
      assert.deepEqual(remaining(), item === 'stand' ? ['head'] : [])
    }
    if (leg === 'out') assert.ok(store.send(depart(store.view.inv, trip(), leg)).ok)
  }
})
