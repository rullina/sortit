import test from 'node:test'
import assert from 'node:assert/strict'
import { appendAll, project, staleFit } from '../../inventory/index.js'
import { fitPlaces, recordPlacement } from '../../web/fit-places.js'

const place = (place, type = 'shelf', fields = {}) => ({
  kind: 'place.add', place, type, label: place, parent: 'room', ...fields
})
const card = (item, fields = {}) => ({ kind: 'item.add', item, label: 'Футляр', ...fields })
const seen = (item, place) => ({ kind: 'seen', item, place })
function log(...events) {
  const list = [
    place('home', 'home', { parent: null }), place('room', 'room', { parent: 'home', label: 'Кабинет' }),
    card('target', { sizeMm: [20, 10, 5] }), ...events
  ].map((e, i) => ({ id: 'qa-' + i, ...e }))
  assert.deepEqual(appendAll([], list).receipts.filter(r => r.status !== 'accepted'), [])
  return list
}
const setup = (...events) => project(log(...events))
const ids = rows => rows.map(r => r.id)
const find = (rows, id) => {
  const row = rows.find(r => r.id === id)
  assert.ok(row, 'Expected place ' + id)
  return row
}

test('only storage and non-floor surfaces qualify, excluding people and bags throughout their subtrees', () => {
  const excluded = [
    place('owner', 'person', { parent: null }), place('bag', 'bag'), place('active', 'box'), place('pocket', 'pocket')
  ]
  const inv = setup(
    place('shelf'), place('cabinet', 'cabinet'), place('desk', 'surface'), place('box', 'box'),
    place('other', 'unknown'),
    ...excluded.flatMap(p => [
      p, place(p.place + '-child', 'box', { parent: p.place }),
      place(p.place + '-nested', 'shelf', { parent: p.place + '-child' })
    ])
  )
  assert.deepEqual(ids(fitPlaces(inv, 'target', { bags: ['active'] })).sort(), ['box', 'cabinet', 'desk', 'shelf'])
  assert.ok(ids(fitPlaces(inv, 'target')).includes('active'))
})

test('a measured box on the floor remains usable during unpacking, the floor itself does not', () => {
  for (const base of [place('floor', 'floor'), place('floor', 'surface', { label: 'На полу · у двери' })]) {
    const inv = setup(base, place('box', 'box', { parent: 'floor', innerMm: [25, 15, 10] }))
    const rows = fitPlaces(inv, 'target')
    assert.deepEqual(ids(rows), ['box'])
    assert.deepEqual([rows[0].state, rows[0].outer], ['fits', null])
  }
})

test('duplicate names retain their IDs and path numbers after ranking, without moving anything', () => {
  const inv = setup(
    place('a', 'shelf', { label: 'Полка', innerMm: [19, 18, 10] }),
    place('b', 'shelf', { label: 'Полка', innerMm: [25, 12, 9] }),
    seen('target', 'a')
  )
  const before = structuredClone(inv)
  const rows = fitPlaces(inv, 'target')
  assert.deepEqual(rows.map(r => [r.id, r.label, r.state, r.current, r.occupied]), [
    ['b', 'Кабинет · Полка · №2', 'fits', false, false],
    ['a', 'Кабинет · Полка', 'blocked', true, false]
  ])
  assert.deepEqual(fitPlaces(inv, 'target'), rows)
  assert.deepEqual(inv, before)
})

test('rank by geometry, then occupancy, missing dimensions and label', () => {
  const shelf = (id, innerMm = null) => place(id, 'shelf', { innerMm })
  const inv = setup(
    shelf('a', [19, 11, 6]), shelf('b'), shelf('c', [20, 11, 6]),
    shelf('d', [22, 12, 7]), shelf('g', [22, 12, 7]), shelf('e', [22, 12, null]),
    shelf('f', [22, 12, 7]), card('other'), seen('other', 'd')
  )
  assert.deepEqual(ids(fitPlaces(inv, 'target')), ['f', 'g', 'd', 'c', 'e', 'b', 'a'])
})

test('current and occupied use the latest observation per ID and count child places', () => {
  const inv = setup(
    place('shelf'), place('box', 'box', { parent: 'shelf' }), place('desk', 'surface'), place('old'),
    card('peer'), seen('peer', 'old'), seen('peer', 'box'),
    card('gone'), seen('gone', 'desk'), { kind: 'item.retire', item: 'gone' },
    seen('target', 'desk'), seen('target', 'box')
  )
  const rows = fitPlaces(inv, 'target')
  assert.deepEqual(ids(rows.filter(r => r.current)), ['box'])
  assert.deepEqual(ids(rows.filter(r => r.occupied)).sort(), ['box', 'shelf'])
  const parent = setup(place('cabinet', 'cabinet'), place('section', 'shelf', { parent: 'cabinet' }),
    seen('target', 'cabinet'))
  assert.deepEqual(ids(fitPlaces(parent, 'target').filter(r => r.current)), ['cabinet'])
})

test('a home, a disputed sighting or an attachment is no direct observation', () => {
  for (const history of [
    [{ kind: 'item.edit', item: 'target', home: 'shelf' }],
    [seen('target', 'shelf'), { kind: 'absent', item: 'target', place: 'shelf' }],
    [card('host'), seen('host', 'shelf'), { kind: 'attached', item: 'target', to: 'host' }]
  ]) {
    const inv = setup(place('shelf'), ...history)
    assert.equal(find(fitPlaces(inv, 'target'), 'shelf').current, false)
  }
})

test('item may turn on its base, but its box cannot turn on the shelf', () => {
  const inv = setup(
    place('shelf', 'shelf', { innerMm: [33, 24, 16] }),
    place('box', 'box', { parent: 'shelf', innerMm: [13, 24, 8], outerMm: [22, 30, 12] })
  )
  assert.equal(find(fitPlaces(inv, 'target'), 'box').inner.state, 'blocked')
  const row = find(fitPlaces(inv, 'target', { rotate: true, margin: 2 }), 'box')
  assert.deepEqual(row.inner, { state: 'fits', rotated: true, gaps: [3, 4, 3], axis: 0, missing: [] })
  assert.deepEqual(row.outer, { state: 'blocked', rotated: false, gaps: [11, -6, 4], axis: 1, missing: [] })
  assert.deepEqual([row.state, row.rotated, row.gaps, row.axis], ['blocked', true, [11, -6, 4], 1])
})

test('all 16 inner and outer state pairs report the limiting measurement, inner first on ties', () => {
  const states = ['fits', 'tight', 'unknown', 'blocked']
  const widths = [23, 22, null, 19], heights = [15, 14, null, 11]
  for (const [i, width] of widths.entries()) for (const [j, height] of heights.entries()) {
    const inv = setup(
      place('shelf', 'shelf', { innerMm: [32, 22, height] }),
      place('box', 'box', { parent: 'shelf', innerMm: [width, 14, 9], outerMm: [28, 18, 12] })
    )
    const row = find(fitPlaces(inv, 'target', { margin: 2 }), 'box')
    const expected = [states[i], states[j], states[Math.max(i, j)]]
    assert.deepEqual([row.inner.state, row.outer.state, row.state], expected)
    const limit = j > i ? row.outer : row.inner
    assert.deepEqual([row.axis, row.gaps, row.missing], [limit.axis, limit.gaps, limit.missing])
  }
})

test('a room, an indirect shelf and a standalone place need no outer check', () => {
  const inv = setup(
    place('shelf'), place('holder', 'box', { parent: 'shelf' }),
    place('nested', 'box', { parent: 'holder', innerMm: [24, 13, 7] }),
    place('room-box', 'box', { innerMm: [24, 13, 7] }),
    place('loose', 'box', { parent: null, innerMm: [24, 13, 7] })
  )
  const rows = fitPlaces(inv, 'target')
  for (const id of ['nested', 'room-box', 'loose']) {
    const row = find(rows, id)
    assert.deepEqual([row.state, row.outer], ['fits', null])
  }
  assert.equal(find(rows, 'shelf').outer, null)
})

test('missing inner or outer dimensions never fall back to sizeMm or to each other', () => {
  const sizeMm = [40, 30, 20]
  const events = [
    place('shelf', 'shelf', { innerMm: [50, 40, 30] }),
    place('box', 'box', { parent: 'shelf', sizeMm, innerMm: sizeMm }),
    place('empty', 'box', { sizeMm, outerMm: sizeMm })
  ]
  const rows = fitPlaces(setup(...events), 'target')
  const box = find(rows, 'box')
  assert.deepEqual([box.inner.state, box.outer.state, box.state, box.missing], ['fits', 'unknown', 'unknown', [0, 1, 2]])
  assert.equal(find(rows, 'empty').state, 'unknown')
  const updated = setup(...events, { kind: 'place.edit', place: 'box', outerMm: [45, 35, 25] })
  assert.equal(find(fitPlaces(updated, 'target'), 'box').state, 'fits')
})

test('unmeasured items stay unknown unless a known axis already rules out the place', () => {
  const inv = setup(
    place('shelf', 'shelf', { innerMm: [25, 17, 10] }), card('blank'),
    card('partial', { sizeMm: [20, null, 11] })
  )
  const blank = find(fitPlaces(inv, 'blank'), 'shelf')
  assert.deepEqual([blank.state, blank.axis, blank.missing], ['unknown', null, [0, 1, 2]])
  const partial = find(fitPlaces(inv, 'partial', { rotate: true }), 'shelf')
  assert.deepEqual([partial.state, partial.axis, partial.missing], ['blocked', 2, [1]])
})

test('only explicit confirmation plans a single stamped observation for fits or tight', () => {
  const events = log(place('from'), seen('target', 'from'), place('to', 'box', { innerMm: [13, 25, 9] }))
  const inv = project(events), before = structuredClone(inv)
  for (const margin of [0, 3]) {
    const options = { rotate: true, margin }
    const batch = recordPlacement(inv, 'target', 'to', options, events.length)
    assert.deepEqual(batch, [{ kind: 'seen', item: 'target', place: 'to', source: 'tap', fitStamp: events.length }])
    assert.deepEqual(inv, before)
    assert.equal(staleFit(events, batch), false)
    const updated = [...events, { ...batch[0], id: 'confirmed' }]
    assert.equal(staleFit(updated, batch), true)
    const after = project(updated)
    assert.deepEqual(ids(fitPlaces(after, 'target', options).filter(r => r.current)), ['to'])
    assert.throws(() => recordPlacement(after, 'target', 'to', options, updated.length))
  }
})

test('confirmation rechecks geometry, rotation, active bags and destination ID', () => {
  const events = log(
    place('turn', 'box', { innerMm: [13, 25, 9] }), place('partial', 'box', { innerMm: [30, 20, null] }),
    place('shelf', 'shelf', { innerMm: [30, 20, 10] }),
    place('too-tall', 'box', { parent: 'shelf', innerMm: [24, 13, 8], outerMm: [26, 16, 12] })
  )
  const inv = project(events), before = structuredClone(inv)
  for (const [id, options] of [['turn', {}], ['turn', { rotate: true, bags: ['turn'] }],
    ['missing', {}], ['too-tall', {}], ['partial', {}]]) {
    assert.throws(() => recordPlacement(inv, 'target', id, options, events.length), id)
  }
  assert.deepEqual(inv, before)
})

test('unknown, retired and depleted IDs give no options, unsafe transfers cannot be recorded', () => {
  const events = log(
    place('to', 'shelf', { innerMm: [24, 13, 8] }), place('source'),
    card('gone'), { kind: 'item.retire', item: 'gone' }, card('empty', { count: 0 }),
    card('many', { count: 2, sizeMm: [20, 10, 5] }), card('borrowed', { owner: 'Друг', sizeMm: [20, 10, 5] }),
    seen('target', 'source'), { kind: 'absent', item: 'target', place: 'source' }
  )
  const inv = project(events)
  for (const id of ['missing', 'gone', 'empty']) assert.deepEqual(fitPlaces(inv, id), [])
  for (const id of ['missing', 'gone', 'empty', 'many', 'borrowed', 'target']) {
    assert.throws(() => recordPlacement(inv, id, 'to', {}, events.length), id)
  }
})
