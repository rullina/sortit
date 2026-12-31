import test from 'node:test'
import assert from 'node:assert/strict'
import { project } from '../inventory/index.js'
import { foldClothes } from './clothes.js'
import { choice, dress, foldOutfits, onMe, wearState } from './outfits.js'

let n = 0; const ev = (kind, o, h = 0) => ({ id: 'e' + ++n, kind, at: new Date(Date.UTC(2026, 0, 1, h)).toISOString(), ...o })
const base = [ev('place.add', { place: 'home', parent: null, label: 'Дом', type: 'home' }), ev('place.add', { place: 'w', parent: 'home', label: 'Шкаф', type: 'cabinet' }), ev('place.add', { place: 'me', parent: null, label: 'На себе', type: 'person' }), ev('place.add', { place: 'sasha', parent: null, label: 'Саша', type: 'person' }),
  ...[['t1', 'shirt'], ['t2', 'shirt'], ['j', 'pants'], ['s', 'shoes']].flatMap(([item, look]) => [ev('item.add', { item, label: item, look, category: 'Одежда' }), ev('seen', { item, place: 'w' }, 1)]),
  ev('outfit.save', { outfit: 'a', label: 'А', items: ['s', 'j', 't1'] }), ev('outfit.save', { outfit: 'b', label: 'Б', items: ['t2', 'j'] })]
const view = (...more) => { const log = [...base, ...more]; return [project(log), foldClothes(log), foldOutfits(log)] }
test('an outfit is ready when every thing is clean and at hand, a dirty one offers another', () => {
  const [inv, c, o] = view(ev('cloth.set', { item: 't1', state: 'worn' }, 2)), d = dress(inv, c, o.get('a')); assert.deepEqual(d.rows.map(r => [r.id, r.state]), [['t1', 'worn'], ['j', 'ok'], ['s', 'ok']]); assert.deepEqual(d.rows[0].instead, ['t2']); assert.equal(d.ready, false)
  assert.deepEqual(choice([...o.values()], inv, c).map(x => x.id), ['b', 'a'])
})
test('worn long ago comes before worn yesterday, things with others are away', () => {
  const [inv, c, o] = view(ev('outfit.worn', { outfit: 'a', items: [] }, 5), ev('outfit.worn', { outfit: 'b', items: [] }, 3)); assert.deepEqual(choice([...o.values()], inv, c).map(x => x.id), ['b', 'a']); assert.equal(o.get('a').n, 1)
  const [i2, c2] = view(ev('seen', { item: 'j', place: 'sasha' }, 4), ev('seen', { item: 't1', place: 'me' }, 4)); assert.equal(wearState(i2, c2, 'j'), 'away'); assert.equal(wearState(i2, c2, 't1'), 'on'); assert.deepEqual(onMe(i2).map(i => i.id), ['t1']); assert.equal(wearState(i2, c2, 't2', id => id === 't2'), 'away')
})
