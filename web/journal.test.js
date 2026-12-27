import test from 'node:test'
import assert from 'node:assert/strict'
import { entries, reviewCorrection } from './journal.js'
import { createStore, readBackup } from './store.js'

const at = ms => new Date(Date.UTC(2026, 11, 27, 12, 0, 0, ms)).toISOString()
const seen = (id, ms = 0) => ({ id, received: at(ms), kind: 'seen', item: 'key', place: 'box' })
const ids = row => row.events.map(e => e.id)
const row = store => entries(store.log).find(g => g.id === 'a')
function setup() {
  let data
  const open = () => createStore({ read: () => data, write: text => { data = text } })
  const store = open()
  store.replace([{ id: 'box', kind: 'place.add', place: 'box', label: 'Box' },
    { id: 'key', kind: 'item.add', item: 'key', label: 'Key' }, seen('a')])
  return { store, open }
}

test('unmarked records never share correction rights through receipt time', () => {
  for (const delay of [0, 1, 2, 3]) {
    const { store, open } = setup()
    store.merge([seen('b', delay), seen('c', delay * 2)])
    const old = open(), selected = row(old), review = reviewCorrection(old, selected)
    assert.deepEqual(ids(selected), ['a'])
    assert.ok(old.send(review.take(old, row(old))).saved)
    assert.deepEqual(open().log.filter(e => e.kind === 'void').map(e => e.of), ['a'])
    assert.equal(review.take(old, selected), null)
  }
})

test('only reciprocal, complete action members are reviewed and withdrawn together', () => {
  const { store, open } = setup()
  const a = { ...seen('a'), journalAction: ['b'] }, b = { ...seen('b', 5000), journalAction: 'a' }
  store.replace([...store.log.slice(0, -1), a, seen('c')])
  assert.equal(reviewCorrection(store, row(store)), null)
  store.merge([b])
  const copy = open(), selected = row(copy)
  assert.deepEqual(selected.members.map(m => m.id), ['a', 'b'])
  assert.equal(reviewCorrection(copy, { ...selected, events: [a] }), null)
  const review = reviewCorrection(copy, selected)
  assert.ok(copy.send(review.take(copy, row(copy))).saved)
  assert.deepEqual(open().log.filter(e => e.kind === 'void').map(e => e.of), ['a', 'b'])
})

test('duplicate unmarked IDs and forged membership fail closed', () => {
  const { store } = setup()
  store.replace([...store.log, seen('a', 1)])
  assert.ok(entries(store.log).filter(g => g.id === 'a').every(g => !g.loose))
  store.replace([...store.log.slice(0, -1), seen('b')])
  assert.equal(reviewCorrection(store, { ...row(store), events: [seen('a'), seen('b')] }), null)
})

test('a change to any replay input requires another review, even with reused IDs', () => {
  for (const change of [
    s => { s.replace(s.log) },
    s => { s.replace(structuredClone(s.log), s.gen) },
    s => { s.log.at(-1).note = 'replacement' },
    s => { s.log[0].label = 'renamed' },
    s => { s.merge([seen('b', 2)]) },
    s => { s.merge([{ ...seen('b', 2), kind: 'void', of: 'a' }]) },
    s => { s.log.at(-1).journalAction = ['b']; s.log.push({ ...seen('b'), journalAction: 'a' }) }
  ]) {
    const { store } = setup()
    const original = row(store), review = reviewCorrection(store, original)
    change(store)
    assert.ok(!review.matches(store, row(store)))
    assert.equal(review.take(store, original), null)
    assert.equal(review.take(store, row(store)), null)
  }
})

test('cancellation and repeated callbacks cannot consume a later review', () => {
  const { store } = setup(), original = row(store)
  const first = reviewCorrection(store, original)
  first.cancel()
  const second = reviewCorrection(store, original)
  assert.equal(first.take(store, original), null)
  assert.deepEqual(second.take(store, original), [{ kind: 'void', of: 'a' }])
  assert.equal(second.take(store, original), null)
})

test('restoring an unmarked backup with reused IDs requires a fresh review', () => {
  const { store, open } = setup(), peer = open()
  const original = row(store), review = reviewCorrection(store, original)
  const prior = [...peer.log.slice(0, -1), { ...seen('a'), note: 'prior copy' }, seen('b')]
  const imported = readBackup(JSON.stringify({ format: 'sortit-log', version: 1, events: prior }))
  assert.deepEqual(imported.bad, [])
  peer.replace(imported.events)
  store.sync()
  assert.equal(review.take(store, original), null)
  assert.equal(review.take(store, row(store)), null)
  assert.deepEqual(open().log, prior)
  const next = reviewCorrection(store, row(store))
  assert.deepEqual(open().log, prior)
  assert.ok(store.send(next.take(store, row(store))).saved)
  const after = open().log
  assert.deepEqual(after.slice(0, -1), prior)
  assert.deepEqual(after.filter(e => e.kind === 'void').map(e => e.of), ['a'])
})
