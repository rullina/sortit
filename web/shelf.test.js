import test from 'node:test'
import assert from 'node:assert/strict'
import { createStore } from './store.js'
import { seedEvents } from './seed.js'
import demo from './demo.js'
import { locate } from '../inventory/index.js'
import { shelfReview, shelfEvents, reopenedShelves } from './shelf.js'

function walk() {
  let disk
  const storage = { read: () => disk, write: value => { disk = value } }
  const store = createStore(storage)
  store.replace(seedEvents(demo))
  return {
    store, reload: () => createStore(storage),
    review: (place, text = '', marks = {}) => shelfReview(store.view.inv, place, text, new Map(Object.entries(marks)))
  }
}

test('blank keyboard submission cannot confirm an empty shelf or its expected contents', () => {
  const { review } = walk()
  const empty = review('s01'), listed = review('s02')
  assert.deepEqual(shelfEvents(empty), [])
  assert.deepEqual(shelfEvents(listed), [])
  assert.deepEqual(shelfEvents(empty, true), [{ kind: 'zone.checked', zone: 's01' }])
  assert.deepEqual(shelfEvents(listed, true).map(e => e.item || e.zone), ['cam', 'lens', 'mic', 'recv', 's02'])
})

test('a partial pass keeps untouched evidence and reopens an older check through reload and undo', () => {
  const { store, review, reload } = walk()
  assert.ok(store.send(shelfEvents(review('s02'), true)).saved)
  const before = locate(store.view.inv, 'recv')
  const notes = review('s02', '', { cam: 'absent', lens: 'seen' })
  assert.equal(notes.pending, 2)
  assert.deepEqual(shelfEvents(notes, true).map(e => [e.kind, e.item]), [['absent', 'cam'], ['seen', 'lens']])
  assert.ok(store.send(shelfEvents(notes, true)).saved)
  const copy = reload()
  assert.ok(reopenedShelves(copy.log, copy.view.inv).has('s02'))
  assert.deepEqual(locate(copy.view.inv, 'recv'), before)
  assert.ok(locate(copy.view.inv, 'cam').doubt)
  assert.equal(review('s02').all, false)
  assert.deepEqual(shelfEvents(review('s02'), true), [])
  assert.ok(store.undo())
  assert.equal(locate(store.view.inv, 'cam').doubt, null)
  assert.equal(reopenedShelves(store.log, store.view.inv).has('s02'), false)
})

test('a conflict blocks the whole pass, then correction earns exactly one observation', () => {
  const { store, review } = walk()
  const label = store.view.inv.items.get('cam').label
  assert.deepEqual(shelfEvents(review('s02', label + ', New', { cam: 'absent' }), true), [])
  const events = shelfEvents(review('s02', label, { cam: 'seen' }))
  assert.deepEqual(events, [{ kind: 'seen', item: 'cam', place: 's02', source: 'round' }])
})

test('new twins get distinct IDs, existing twins require individual review', () => {
  const { store, review, reload } = walk()
  const events = shelfEvents(review('s01', 'Cord, cord'))
  const ids = events.filter(e => e.kind === 'seen').map(e => e.item)
  assert.equal(new Set(ids).size, 2)
  assert.ok(store.send(events).saved)
  assert.equal(review('s01').all, false)
  assert.deepEqual(shelfEvents(review('s02', 'Cord, Torch'), true), [])
  assert.deepEqual(shelfEvents(review('s01', '', { [ids[0]]: 'absent' })).map(e => e.item), [ids[0]])
  assert.ok(store.undo())
  const after = reload().view.inv
  for (const id of ids) assert.equal(after.items.has(id), false)
})

test('a repeated identity, conflicting count, heading or named destination cannot silently redirect a walk', () => {
  const { store, review } = walk()
  const label = store.view.inv.items.get('umbrella').label
  for (const text of [label + ', ' + label, label + ' x3', label + ' x0', 'Heading:\nCable', 'Cable\tBag', ',,']) {
    assert.deepEqual(shelfEvents(review('s01', text), true), [], text)
  }
  assert.equal(review('s01', label).rows[0].from, 'shoes')
  assert.deepEqual(shelfEvents(review('s01', label)).map(e => e.kind), ['seen', 'zone.checked'])
})

test('coarse and attached locations survive unrelated checks, no packing or implicit loan return', () => {
  const { store, review, reload } = walk()
  const name = id => store.view.inv.items.get(id).label
  assert.ok(store.send({ kind: 'seen', item: 'head', place: 'cab' }).saved)
  assert.deepEqual(review('s03').here, [])
  assert.ok(store.send(shelfEvents(review('s03'), true)).saved)
  assert.equal(locate(reload().view.inv, 'head').place, 'cab')
  assert.ok(store.send([
    { kind: 'attached', item: 'head', to: 'stand' },
    { kind: 'place.add', place: 'alex', type: 'person', label: 'Alex' },
    { kind: 'seen', item: 'cam', place: 'alex' }
  ]).saved)
  for (const id of ['head', 'cam']) assert.deepEqual(shelfEvents(review('s01', name(id)), true), [])
  const report = shelfEvents(review('s01', name('stand')))
  assert.deepEqual(report.map(e => e.kind), ['seen', 'zone.checked'])
  assert.ok(store.send(report).saved)
  assert.equal(locate(reload().view.inv, 'head').via, 'stand')
})
