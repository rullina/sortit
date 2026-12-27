import test from 'node:test'
import assert from 'node:assert/strict'
import { pasteRows, reviewPaste, pasteEvents, editPaste, submitPaste } from './paste.js'
import { createStore } from './store.js'
import { seedEvents } from './seed.js'
import { locate } from '../inventory/index.js'
import demo from './demo.js'

function fixture(ids = []) {
  const disk = { read() { return this.data }, write(data) { this.data = data } }
  const store = createStore(disk)
  store.replace(seedEvents(demo, Date.parse('2026-01-01T00:00:00Z')))
  if (ids.length) assert.ok(store.send(ids.map(item => ({ kind: 'item.add', item, label: 'Tripod' }))).ok)
  const { inv } = store.view
  const cab = inv.places.get('cab').label, shelf = inv.places.get('s03').label
  return { inv, cab, shelf, disk, store, review: (text, picks = {}) => reviewPaste(pasteRows(text, inv), picks) }
}
const events = review => pasteEvents(review, '')

test('two identical labels produce separate IDs, sightings and counts in one reversible batch', () => {
  const { inv, cab, shelf, disk, store, review } = fixture()
  const rows = review(cab + ':\r\nTripod x3\r\n\r\nTripod x2; ' + cab + ', ' + shelf)
  assert.deepEqual(rows.preview.map(r => [r.line, r.count, r.place]), [[2, 3, 'cab'], [4, 2, 's03']])
  const batch = pasteEvents(rows, ' Gear ')
  const [a, , b] = batch
  assert.notEqual(a.item, b.item)
  assert.deepEqual([a.category, a.home, b.category, b.home], ['Gear', null, 'Gear', null])
  assert.equal(store.send(batch, 'paste').saved, true)
  const again = createStore(disk).view.inv
  assert.deepEqual([locate(again, a.item).place, locate(again, b.item).place], ['cab', 's03'])
  assert.equal(store.undo().ids.length, 4)
  assert.deepEqual([...createStore(disk).view.inv.items], [...inv.items])
})

test('one or many existing matches require selection regardless of order', () => {
  for (const ids of [['a'], ['a', 'b'], ['b', 'a']]) {
    const { cab, review } = fixture(ids), text = 'trIPod; ' + cab
    assert.deepEqual(events(review(text)), [])
    assert.deepEqual(events(review(text, { 1: { target: 'id:a' } })), [{ kind: 'seen', item: 'a', place: 'cab', source: 'tap' }])
    assert.equal(events(review(text, { 1: { target: 'new' } }))[0].kind, 'item.add')
    assert.deepEqual(events(review(text, { 1: { target: 'id:other' } })), [])
  }
})

test('explicit known observations never change home, imply packed, or survive one undo', () => {
  const { cab, inv, store, disk, review } = fixture()
  const text = inv.items.get('head').label + '; ' + cab + '\nTripod'
  const batch = events(review(text, { 1: { target: 'id:head' } }))
  assert.deepEqual(batch.map(e => e.kind), ['seen', 'item.add'])
  assert.ok(store.send(batch).saved)
  const next = createStore(disk).view.inv, at = locate(next, 'head')
  assert.deepEqual([at.place, at.exact, next.items.get('head').home], ['cab', false, 's03'])
  assert.equal(store.undo().ids.length, 2)
  const restored = createStore(disk).view.inv
  assert.equal(locate(restored, 'head').place, 's03')
  assert.equal(restored.items.size, inv.items.size)
})

test('conflicting IDs, count mismatch or missing destination block the whole batch', () => {
  const { cab, review } = fixture(['a', 'b']), same = { target: 'id:a', place: 'cab' }
  assert.deepEqual(events(review('Tripod\nTripod', { 1: same, 2: same })), [])
  assert.deepEqual(events(review('Tripod x3\nBox', { 1: same })), [])
  assert.deepEqual(events(review('Tripod; Lost\nBox', { 1: { target: 'id:a' } })), [])
  const both = events(review(cab + ':\nTripod\nTripod', { 2: same, 3: { target: 'id:b' } }))
  assert.deepEqual(both.map(e => e.item), ['a', 'b'])
})

test('unknown and ambiguous places stay unresolved, including under a known header', () => {
  const { cab, shelf, review } = fixture()
  const list = review(cab + ':\nTripod; Unknown\nTripod; ' + shelf + '\nTripod, Unknown\nTripod')
  assert.ok(list.preview[1].options.length > 1)
  assert.deepEqual(list.preview.map(r => r.place), ['', '', '', 'cab'])
  assert.equal(events(list).filter(e => e.kind === 'seen').length, 1)
  assert.deepEqual(events(review('Tripod; ' + cab, { 1: { place: '' } })).map(e => e.kind), ['item.add'])
})

test('unconfirmed headers, questions and impossible counts never imply observations', () => {
  const { cab, review } = fixture()
  const list = review(cab + '?:\nTripod\nTripod?\nTripod x0\nTripod x9999999999999999999999\nTripod x10')
  assert.equal(list.skipped, 3)
  assert.deepEqual(events(list).map(e => [e.kind, e.count]), [['item.add', 1], ['item.add', 10]])
})

test('one manual correction does not affect a duplicate or transfer after a text edit', () => {
  const { inv, cab, review } = fixture()
  const draft = { inv, text: 'Tripod; ' + cab + '\nTripod', picks: { 1: { place: 's03' } } }
  assert.deepEqual(review(draft.text, draft.picks).preview.map(r => r.place), ['s03', ''])
  assert.deepEqual(editPaste(draft, draft.text + '\nBox', inv).picks, draft.picks)
  assert.deepEqual(editPaste(draft, 'Tripod; Lost\nTripod', inv).picks, {})
  assert.deepEqual(editPaste(draft, draft.text, fixture().inv).picks, {})
})

test('mixed paste saves only included rows and preserves known items', () => {
  const { review, cab } = fixture(['a'])
  const list = review('New\nTripod; ' + cab + '\nSkip', { 3: { target: '' } })
  assert.deepEqual([list.fresh, list.moved, list.skipped], [1, 0, 2])
  assert.deepEqual(events(list).map(e => e.label), ['New'])
})

test('an existing attached head cannot be silently detached by a paste', () => {
  const { store, cab } = fixture()
  assert.ok(store.send({ kind: 'attached', item: 'head', to: 'stand' }).ok)
  const { inv } = store.view
  const rows = pasteRows(inv.items.get('head').label + '; ' + cab, inv)
  assert.ok(rows[0].matches[0].disabled)
  assert.deepEqual(events(reviewPaste(rows, { 1: { target: 'id:head' } })), [])
  assert.equal(locate(inv, 'head').via, 'stand')
})

test('a rejected batch has no partial additions, and a failed write has no saved receipt', () => {
  const { store, disk, review } = fixture(), start = store.log.length
  const batch = events(review('Tripod\nTripod'))
  assert.equal(store.send([...batch, { kind: 'seen', item: batch[1].item, place: 'unknown' }]).ok, false)
  assert.equal(store.log.length, start)
  disk.write = () => { throw new Error('quota') }
  const result = store.send(batch)
  assert.equal(result.ok, true)
  assert.equal(result.saved, false)
  assert.equal(createStore(disk).log.length, start)
  assert.equal(store.undo().ids.length, 2)
})

test('an exact model suffix cannot be silently converted to a quantity', () => {
  const { store, cab } = fixture()
  assert.ok(store.send([
    { kind: 'item.add', item: 'model', label: 'Camera X3' },
    { kind: 'seen', item: 'model', place: 'cab' },
    { kind: 'item.add', item: 'camera', label: 'Camera', count: 3 }
  ]).ok)
  const { inv } = store.view
  for (const line of ['Camera X3; Shelf', 'camera x3', '1. Camera X3, ' + cab, 'Camera X3. - ' + cab]) {
    const rows = pasteRows(line, inv)
    assert.deepEqual(events(reviewPaste(rows, {})), [], line)
    assert.deepEqual(events(reviewPaste(rows, { 1: { target: 'id:camera', place: 's03' } })), [], line)
    assert.deepEqual(events(reviewPaste(rows, { 1: { target: 'id:model', place: 's03' } })),
      [{ kind: 'seen', item: 'model', place: 's03', source: 'tap' }], line)
  }
})

test('zero suffixes with punctuation cannot become fresh items or observations', () => {
  const { review } = fixture()
  for (const line of ['Head x0.; Shelf', 'Head X00, Shelf', 'Head ×0. - Shelf', 'Head x0.\tShelf', '- 0 Head']) {
    assert.deepEqual(events(review(line)), [], line)
    assert.deepEqual(events(review(line, { 1: { target: 'new', place: 's03' } })), [], line)
  }
  const list = review('Head x0.; Shelf\nCord x10\nCord x2')
  assert.deepEqual(events(list).map(e => [e.label, e.count]), [['Cord', 10], ['Cord', 2]])
})

test('a disk change before notification blocks stale submission and refresh clears old picks', () => {
  const { inv, store, disk, cab, review } = fixture(['a'])
  const draft = { inv, text: 'Tripod; ' + cab, picks: { 1: { target: 'id:a', place: 's03' } } }
  const selected = review(draft.text, draft.picks)
  assert.ok(selected.ready)
  const other = createStore(disk)
  assert.ok(other.send({ kind: 'item.add', item: 'b', label: 'Tripod' }).saved)
  const expected = disk.data
  assert.equal(store.view.inv, inv)
  let sends = 0
  const app = { store, send(batch) { sends++; return store.send(batch).ok } }
  assert.equal(submitPaste(app, draft, selected, '', 'paste'), 'stale')
  assert.equal(sends, 0)
  assert.equal(disk.data, expected)
  assert.notEqual(store.view.inv, inv)
  const refresh = editPaste(draft, draft.text, store.view.inv)
  assert.deepEqual(refresh.picks, {})
  const rows = pasteRows(refresh.text, refresh.inv)
  assert.deepEqual(rows[0].matches.map(i => i.id), ['a', 'b'])
  assert.equal(submitPaste(app, refresh, reviewPaste(rows, refresh.picks), '', 'paste'), 'rejected')
  assert.equal(sends, 0)
  const revised = reviewPaste(rows, { 1: { target: 'id:b' } })
  assert.equal(submitPaste(app, refresh, revised, '', 'paste'), 'sent')
  assert.equal(sends, 1)
  assert.equal(locate(createStore(disk).view.inv, 'b').place, 'cab')
  assert.equal(locate(createStore(disk).view.inv, 'a'), null)
  assert.equal(submitPaste(app, refresh, revised, '', 'paste'), 'stale')
  assert.equal(sends, 1)
})

test('repairing a misspelling rechecks identity and cannot carry the old row choice', () => {
  const { inv, cab, review } = fixture(['a', 'b'])
  const draft = { inv, text: 'Tripodd; ' + cab + '\nTripod', picks: { 1: { target: 'new', place: 's03' }, 2: { target: 'id:a', place: 's03' } } }
  const corrected = editPaste(draft, 'Tripod; ' + cab + '\nTripod', inv)
  assert.deepEqual(corrected.picks, {})
  const revised = review(corrected.text, corrected.picks)
  assert.equal(revised.skipped, 2)
  assert.deepEqual(events(revised), [])
})

test('a peer loan or a replacement reusing the same item ID forces a fresh review', () => {
  for (const replace of [false, true]) {
    const { inv, store, disk, cab, review } = fixture(['a'])
    const draft = { inv, text: 'Tripod; ' + cab, picks: { 1: { target: 'id:a' } } }
    const selected = review(draft.text, draft.picks)
    assert.ok(selected.ready)
    const peer = createStore(disk)
    if (replace) peer.replace([...peer.log])
    assert.ok(peer.send([
      { kind: 'place.add', place: 'alex', type: 'person', label: 'Alex' },
      { kind: 'seen', item: 'a', place: 'alex' }
    ]).saved)
    const saved = disk.data
    assert.equal(submitPaste({ store, send: () => assert.fail('stale send') }, draft, selected, '', 'paste'), 'stale')
    assert.equal(disk.data, saved)
    assert.equal(locate(store.view.inv, 'a').place, 'alex')
    assert.equal(locate(createStore(disk).view.inv, 'a').place, 'alex')
    assert.deepEqual(editPaste(draft, draft.text, store.view.inv).picks, {})
  }
})

test('unknown model-like codes require review while explicit quantities remain distinct', () => {
  const { review } = fixture()
  const list = review('Camera X3; Shelf\nRX100\nBox3\nCord x3\nCord ×2')
  assert.equal(list.skipped, 3)
  assert.deepEqual(events(list).map(e => [e.label, e.count]), [['Cord', 3], ['Cord', 2]])
})
