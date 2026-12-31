import test from 'node:test'
import assert from 'node:assert/strict'
import { foldSupplies, hearSupply, usualBuy } from './supplies.js'

const at = d => new Date(Date.UTC(2026, 0, d)).toISOString(), ev = (id, kind, d, o) => ({ id, kind, at: at(d), ...o })
const log = [ev('1', 'item.add', 1, { item: 'w', label: 'Салфетки', count: 10, supply: { min: 3 } }), ev('2', 'item.edit', 4, { item: 'w', count: 7 }), ev('3', 'item.edit', 7, { item: 'w', count: 4 }), ev('4', 'item.add', 1, { item: 'x', label: 'Стул' }), ev('5', 'buy.add', 2, { buy: 'b', label: 'Мыло' })]
test('the pace of use says how long it will last, the threshold says when to buy', () => {
  const s = foldSupplies(log); assert.equal(s.list.length, 1); assert.deepEqual([s.list[0].n, s.list[0].low], [4, false]); assert.equal(new Date(s.list[0].until).toISOString(), at(11)); assert.deepEqual(s.wants.map(w => w.label), ['Мыло'])
  const t = foldSupplies([...log, ev('6', 'item.edit', 8, { item: 'w', count: 3 }), ev('7', 'item.edit', 9, { item: 'w', count: 15 }), ev('8', 'buy.done', 9, { buy: 'b' })]); assert.equal(t.list[0].low, false); assert.equal(usualBuy(t.list[0]), 12); assert.deepEqual(t.wants, [])
  assert.equal(foldSupplies([...log, ev('6', 'item.edit', 8, { item: 'w', count: 0 })]).list[0].low, true); assert.equal(foldSupplies(log.slice(0, 2)).list[0].until, null)
})
test('phrases about running out and buying', () => {
  const items = [{ id: 'w', label: 'Салфетки для экранов', supply: { min: 3 } }, { id: 'a', label: 'Батарейки AA', aliases: ['пальчиковые батарейки'] }, { id: 'c1', label: 'Кабель К01' }, { id: 'c2', label: 'Кабель К02' }], h = t => { const r = hearSupply(t, items); return r && [r.kind, r.item?.id ?? null, r.n ?? null] }
  assert.deepEqual(h('Кончились салфетки'), ['left', 'w', 0]); assert.deepEqual(h('салфетки закончились.'), ['left', 'w', 0]); assert.deepEqual(h('Осталось 2 батарейки'), ['left', 'a', 2]); assert.deepEqual(h('батареек осталось две штуки'), ['left', 'a', 2]); assert.deepEqual(h('Купил батарейки 8 шт'), ['bought', 'a', 8]); assert.deepEqual(h('купила салфетки'), ['bought', 'w', null])
  assert.deepEqual(hearSupply('Надо купить изоленту, мыло и Лампочку E27', items).names, ['изолента', 'мыло', 'Лампочка E27']); assert.equal(h('кончился кабель'), null); assert.equal(h('Что купить?'), null); assert.equal(h('салфетки положил на стол'), null); assert.equal(h('не кончились салфетки'), null)
})
