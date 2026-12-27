import assert from 'node:assert/strict'
import test from 'node:test'
import demo from '../web/demo.js'
import { seedEvents } from '../web/seed.js'
import { createStore } from '../web/store.js'
import { check, currentLeg, due } from '../trips/index.js'
import { project, locate } from '../inventory/index.js'
import { foldClothes } from './clothes.js'
import { choice, dress, foldOutfits, onMe, selectedRows, wearEvents } from './outfits.js'

const item = (item, look, count = 1) => ({ kind: 'item.add', item, look, count, label: item })
const seen = (item, place = 'rail') => ({ kind: 'seen', item, place })
const save = (...items) => ({ kind: 'outfit.save', outfit: 'day', label: 'Day', items })
const base = [
  { kind: 'place.add', place: 'rail', label: 'Rail' },
  { kind: 'place.add', place: 'me', type: 'person', label: 'Me' },
  item('tee', 'shirt'), seen('tee'), item('other', 'shirt'), seen('other'),
  item('pairs', 'socks', 3), seen('pairs'), save('pairs', 'tee')
]
function read(...changes) {
  const events = [...base, ...changes].map((e, n) => ({ id: 'row' + n, ...e }))
  const inv = project(events), saved = foldOutfits(events).get('day'), clothes = foldClothes(events)
  return { inv, saved, clothes, ...dress(inv, clothes, saved) }
}

test('retirement blocks the saved set until corrected, edited or replaced for one wear', () => {
  assert.equal(read().ready, true)
  const retire = { id: 'retire', kind: 'item.retire', item: 'tee' }
  const { inv, saved, clothes, ready, rows } = read(retire)
  assert.equal(ready, false)
  assert.deepEqual(rows.find(r => r.id === 'tee'), { id: 'tee', state: 'unavailable', instead: ['other'] })
  assert.deepEqual(saved.items, ['pairs', 'tee'])
  assert.equal(locate(inv, 'tee').place, 'rail')
  assert.equal(choice([saved, { ...saved, id: 'alt', items: ['other'] }], inv, clothes)[0].id, 'alt')
  assert.equal(read(retire, { kind: 'void', of: 'retire' }).ready, true)
  const edit = { id: 'edit', ...save('pairs', 'other') }
  assert.equal(read(retire, edit).ready, true)
  assert.equal(read(retire, edit, { kind: 'void', of: 'edit' }).ready, false)
  assert.equal(read(retire, { kind: 'outfit.worn', outfit: 'day', items: ['other', 'pairs'] }).ready, false)
})

test('missing and reclassified pieces stay visible without speculative alternatives', () => {
  const missing = read(save('pairs', 'gone'))
  assert.equal(missing.ready, false)
  assert.deepEqual(missing.rows.find(r => r.id === 'gone'), { id: 'gone', state: 'unavailable', instead: [] })
  assert.equal(read(save('gone')).ready, false)
  assert.equal(read(save()).ready, false)
  assert.equal(read({ kind: 'item.edit', item: 'tee', look: 'towel' }).ready, false)
})

test('a missing location, later absence or empty stock cannot supply an outfit', () => {
  const dirty = { kind: 'cloth.set', item: 'tee', state: 'wash' }
  const absent = { kind: 'absent', item: 'other', place: 'me' }
  const doubt = read(dirty, seen('other', 'me'), absent)
  assert.deepEqual(onMe(doubt.inv), [])
  assert.deepEqual(doubt.rows[0].instead, [])
  assert.deepEqual(read(dirty, seen('other', 'me'), absent, seen('other')).rows[0].instead, ['other'])
  assert.deepEqual(read(dirty, { kind: 'item.retire', item: 'other' }, item('unseen', 'shirt'), item('empty', 'shirt', 0), seen('empty')).rows[0].instead, [])
  assert.equal(read(item('unseen', 'shirt'), save('unseen')).ready, false)
})

test('one clean counted unit is enough, zero is not', () => {
  const wash = n => ({ kind: 'cloth.set', item: 'pairs', n, state: 'wash' })
  assert.equal(read(wash(2)).ready, true)
  assert.equal(read(wash(3)).ready, false)
  assert.equal(read({ kind: 'item.edit', item: 'pairs', count: 0 }).ready, false)
})

test('temporary selections reject a repeated alternative and stale links after replay', () => {
  const swaps = new Map([['tee', 'other'], ['tee3', 'other']])
  const missing = [item('tee3', 'shirt'), save('tee', 'tee3'), { kind: 'item.retire', item: 'tee' }]
  const selected = changes => selectedRows(read(...missing, ...changes).rows, swaps)
  assert.deepEqual(selected([]).map(r => [r.chosen, r.available]), [['other', true], ['tee3', false]])
  assert.ok(selected([{ kind: 'cloth.set', item: 'other', state: 'wash' }]).every(r => !r.available))
})

test('demo swap records the actual shirt and one pair without proving departure, survives reload and undo', () => {
  let raw
  const storage = { read: () => raw, write: value => { raw = value } }
  const store = createStore(storage)
  store.replace(seedEvents(demo))
  const { inv, outfits, clothes, trips } = store.view, trip = trips.get('demo-trip')
  const outfit = outfits.get('set'), { rows } = dress(inv, clothes, outfit)
  const wear = swaps => wearEvents(inv, clothes, outfit.id, selectedRows(rows, swaps), trip, due(trip, currentLeg(trip)))
  assert.deepEqual(wear(new Map()), [])
  const events = wear(new Map([['tee2', 'tee']]))
  assert.equal(events.some(e => e.kind === 'packed'), false)
  assert.equal(store.send(events).saved, true)
  const reload = () => createStore(storage).view
  const after = reload(), active = after.trips.get(trip.id)
  assert.equal(locate(after.inv, 'tee').place, 'me')
  assert.equal(locate(after.inv, 'tee2').place, 'w02')
  assert.equal(locate(after.inv, 'socks').place, 'w03')
  assert.equal(after.clothes.get('socks').n, 3)
  assert.equal(after.outfits.get('set').n, 1)
  assert.deepEqual(after.outfits.get('set').items, outfit.items)
  assert.ok(active.wear.has('tee'))
  assert.ok(check(after.inv, active).missing.some(r => r.item === 'tee'))
  store.undo()
  const before = reload()
  assert.equal(locate(before.inv, 'tee').place, 'w02')
  assert.equal(before.clothes.get('socks').n, 2)
  assert.equal(before.outfits.get('set').n, 0)
  assert.equal(before.trips.get(trip.id).wear.has('tee'), false)
})
