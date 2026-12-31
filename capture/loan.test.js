import test from 'node:test'
import assert from 'node:assert/strict'
import { parseLoan, nominative } from './loan.js'

const items = [{ id: 'cam', label: 'Камера А' }, { id: 'stand', label: 'Стойка С01', aliases: ['штатив'] }, { id: 'k1', label: 'Кабель К01' }, { id: 'k2', label: 'Кабель К02' }], now = new Date(2026, 11, 27, 9).getTime(), read = (t, o) => parseLoan(t, { items, now, ...o })
const day = r => r.due && new Date(r.due).toLocaleDateString('sv')
test('who has it and until when', () => {
  const a = read('Одолжил Саше штатив до пятницы'); assert.deepEqual([a.dir, a.who, a.item, day(a)], ['out', 'Саша', 'stand', '2027-01-01'])
  const b = read('отдал камеру Ивану до 5 января'); assert.deepEqual([b.who, b.item, day(b)], ['Иван', 'cam', '2027-01-05'])
  const c = read('взял у Лены дрель на неделю'); assert.deepEqual([c.dir, c.who, c.item, c.name, day(c)], ['in', 'Лена', null, 'Дрель', '2027-01-03'])
  const d = read('отдал саше кабель', { people: ['Саша'] }); assert.deepEqual([d.who, d.item, d.options], ['Саша', null, ['k1', 'k2']])
})
test('other phrases are left alone', () => { for (const t of ['Камеру положил на стол', 'Взял камеру', 'Кому отдал камеру?', 'Отдал камеру', 'взял ключи со стола']) assert.equal(read(t), null, t) })
test('names come back to the plain form', () => { assert.deepEqual(['Саше', 'Ивану', 'Андрею', 'Марии', 'Илье'].map(n => nominative(n, 'dat')), ['Саша', 'Иван', 'Андрей', 'Мария', 'Илья']); assert.deepEqual(['Саши', 'Лены', 'Ивана', 'Андрея'].map(n => nominative(n, 'gen')), ['Саша', 'Лена', 'Иван', 'Андрей']) })
