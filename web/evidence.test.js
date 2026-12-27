import test from 'node:test'
import assert from 'node:assert/strict'
import { project, locate } from '../inventory/index.js'
import { sceneState, selectionMark, viewerMark, focusTarget, pinPoint, flatPlaces, nearFurniture } from './evidence.js'

const place = (place, parent, type) => ({ kind: 'place.add', label: place, place, parent, type })
const seen = (item, place) => ({ kind: 'seen', item, place })
const absent = (item, place) => ({ kind: 'absent', item, place })
const attached = (item, to) => ({ kind: 'attached', item, to })
const sel = { item: 'head' }, shelf = seen('head', 's03'), mount = attached('head', 'stand')
const fixture = (...events) => project([
  place('room', null, 'room'), place('cab', 'room', 'cabinet'), place('s03', 'cab', 'shelf'),
  place('rack', 'room', 'cabinet'), place('me', 'room', 'person'), place('pocket', 'me', 'pocket'),
  ...['head', 'stand', 'base'].map(item => ({ kind: 'item.add', label: item, item, home: 's03' })),
  ...events
].map((event, id) => ({ ...event, id: String(id + 1) })))
const viewer = { hasSlot: id => id === 's03', at: { isExact: () => true, item: id => id, place: id => id } }

function hidden(inv) {
  const mark = selectionMark(inv, sel)
  assert.equal(mark, null)
  assert.equal(viewerMark(viewer, mark), null)
  assert.equal(pinPoint(viewer, mark), null)
  assert.equal(sceneState(inv, viewer).items.some(i => i.id === sel.item), false)
  assert.equal(flatPlaces(inv, sel).size, 0)
}

test('a known shelf survives an unrelated absence and third-party ownership', () => {
  const inv = fixture(shelf, absent('head', 'rack'), { kind: 'item.edit', item: 'head', owner: 'other' })
  const mark = selectionMark(inv, sel)
  assert.deepEqual(viewerMark(viewer, mark), sel)
  assert.equal(pinPoint(viewer, mark), 'head')
  assert.equal(sceneState(inv, viewer).items[0].place, 's03')
  assert.deepEqual([...flatPlaces(inv, sel)], ['s03', 'cab', 'room'])
})

test('coarse selection frames the cabinet without a shelf or point', () => {
  const inv = fixture(shelf, seen('head', 'cab')), mark = selectionMark(inv, sel)
  const coarse = { ...viewer, at: { isExact: () => false } }
  assert.deepEqual(viewerMark(coarse, mark), sel)
  assert.equal(sceneState(inv, coarse).items[0].place, 'cab')
  assert.equal(pinPoint(coarse, mark), null)
  const near = flatPlaces(inv, sel)
  assert.deepEqual([...near], ['cab', 'room'])
  assert.equal(nearFurniture(inv, near, { shelves: ['s03'] }), true)
  assert.equal(nearFurniture(inv, near, { place: 'rack' }), false)
  assert.equal(pinPoint(viewer, selectionMark(inv, { place: 'cab' })), 'cab')
})

test('a viewer point at a parent or a coarse slot cannot supply item precision', () => {
  const mark = selectionMark(fixture(shelf), sel), missing = { ...viewer, hasSlot: () => false }
  assert.equal(viewerMark(missing, mark), null)
  assert.equal(pinPoint(missing, mark), null)
  const inv = fixture(seen('head', 'cab')), custom = { ...viewer, hasSlot: () => true }
  assert.equal(sceneState(inv, custom).items.length, 0)
  assert.equal(viewerMark(custom, selectionMark(inv, sel)), null)
})

test('automatic focus uses the destination slot while the moving item keeps its highlight', () => {
  const v = { ...viewer, hasSlot: id => ['s03', 'corner'].includes(id) }
  const start = selectionMark(fixture(shelf), sel)
  const end = selectionMark(fixture(shelf, place('corner', 'room', 'surface'), seen('head', 'corner')), sel)
  assert.deepEqual(focusTarget(v, sel, null, start, true), sel)
  assert.deepEqual(focusTarget(v, sel, start, end), { place: 'corner' })
  assert.deepEqual(focusTarget(v, sel, end, start), { place: 's03' })
  assert.deepEqual(viewerMark(v, end), sel)
  assert.equal(pinPoint(v, end), 'head')
  assert.deepEqual(focusTarget(viewer, sel, start, end), { all: true })
})

test('automatic focus leaves unrelated updates and replacement selections alone', () => {
  const start = selectionMark(fixture(shelf), sel)
  const inv = fixture(shelf, seen('stand', 's03')), other = { item: 'stand' }
  const next = selectionMark(inv, other)
  assert.equal(focusTarget(viewer, sel, start, selectionMark(inv, sel)), null)
  assert.equal(focusTarget(viewer, {}, start, null), null)
  assert.equal(focusTarget(viewer, other, start, next), null)
  assert.deepEqual(focusTarget(viewer, other, start, next, true), other)
  assert.deepEqual(focusTarget(viewer, sel, start, null), { all: true })
  const cabinet = selectionMark(fixture(shelf, seen('head', 'cab')), sel)
  assert.deepEqual(focusTarget({ ...viewer, at: { isExact: () => false } }, sel, start, cabinet), sel)
})

test('direct and inherited disputes leave history intact and hide current targets', () => {
  const inv = fixture(shelf, absent('head', 'cab'))
  hidden(inv)
  assert.equal(locate(inv, 'head').place, 's03')
  const path = [seen('base', 's03'), attached('stand', 'base'), mount]
  assert.equal(pinPoint(viewer, selectionMark(fixture(...path), sel)), 'head')
  hidden(fixture(...path, absent('stand', 'cab')))
  hidden(fixture(...path, absent('base', 'cab')))
  const restored = fixture(...path, absent('base', 'cab'), seen('base', 's03'))
  assert.equal(pinPoint(viewer, selectionMark(restored, sel)), 'head')
})

test('seeing the stand cannot clear a dispute about the attached head', () => {
  const path = [seen('stand', 's03'), mount, absent('head', 'cab'), seen('stand', 's03')]
  hidden(fixture(...path))
  assert.equal(pinPoint(viewer, selectionMark(fixture(...path, shelf), sel)), 'head')
})

test('unknown, retired, person and broken paths cannot fall back to the usual home', () => {
  hidden(fixture())
  hidden(fixture(mount))
  hidden(fixture(shelf, { kind: 'item.retire', item: 'head' }))
  hidden(fixture(seen('stand', 's03'), mount, { kind: 'item.retire', item: 'stand' }))
  hidden(fixture(seen('head', 'me')))
  hidden(fixture(seen('head', 'pocket')))
  const missing = fixture(shelf)
  missing.places.delete('cab')
  hidden(missing)
  const cycle = fixture(shelf)
  cycle.places.get('cab').parent = 's03'
  hidden(cycle)
  const hosts = fixture(shelf, mount)
  hosts.hosts.set('stand', { to: 'head' })
  hidden(hosts)
})
