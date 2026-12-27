import test from 'node:test'
import assert from 'node:assert/strict'
import { foldClothes, cleanCount, laundry, heard } from './clothes.js'
import { HOWTO } from './howto.js'

test('clothes: the last word wins, silence means nothing is known', () => {
  const at = h => `2026-01-01T${h}:00:00Z`, c = foldClothes([{ id: '1', at: at('10'), kind: 'cloth.set', item: 'a', state: 'worn' }, { id: '2', at: at('12'), kind: 'cloth.set', item: 'a', state: 'wash' }, { id: '3', at: at('11'), kind: 'cloth.set', item: 's', state: 'worn', n: 2 }, { id: '4', at: at('13'), kind: 'cloth.set', item: 'b', state: 'worn' }, { id: '5', kind: 'void', of: '4' }])
  assert.equal(c.get('a').state, 'wash'); assert.equal(cleanCount(c, { id: 'a' }), 0); assert.equal(cleanCount(c, { id: 's', count: 6 }), 4); assert.equal(cleanCount(c, { id: 'b' }), 1)
  assert.deepEqual(laundry({ items: new Map([['a', {}], ['s', {}]]) }, c), { worn: ['s'], wash: ['a'] })
})
test('clothes: phrases', () => { for (const [t, s] of [['белая футболка в стирке', 'wash'], ['футболку в стирку', 'worn'], ['Постирал носки', 'clean'], ['пуховик чистый', 'clean'], ['футболка грязная', 'worn'], ['футболка не чистая', null], ['где чистая футболка?', null], ['чистящее средство в ванной', null], ['ключи на столе', null]]) assert.equal(heard(t), s, t) })
test('chores: every technique has steps, an interval and says where it comes from', () => { for (const h of HOWTO) { assert.ok(h.steps.length >= 3 && h.days && h.minutes && h.why, h.id); if (h.src) assert.match(h.src[1], /^https:/) } })
