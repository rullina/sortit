import test from 'node:test'
import assert from 'node:assert/strict'
import { guess, similar } from './guess.js'
import { parseList } from '../capture/index.js'
import fs from 'node:fs'

const drawn = fs.readFileSync(new URL('../scene/things.js', import.meta.url), 'utf8')

test('a name is enough for a picture, a section and cloth', () => {
  assert.deepEqual(guess('Футболка чёрная'), { category: 'Одежда', look: 'shirt', soft: true, color: 'ink' }); assert.deepEqual(guess('Зарядка для ноутбука').look, 'charger'); assert.equal(guess('Ключ на 10').look, 'tool'); assert.equal(guess('Ключи').category, 'Важное')
  assert.deepEqual(guess('Нечто'), { category: 'Разное', look: 'box' }); for (const n of ['Носки', 'Джинсы', 'Зубная щётка', 'Полотенце', 'Кабель', 'Петлички']) assert.match(drawn, new RegExp('\\b' + guess(n).look + '\\b'), n)
})
test('a size is borrowed only from something alike', () => { assert.equal(similar('Ноутбук'), 'lap'); assert.equal(similar('Кроссовки'), null); assert.equal(similar('Гантель'), null) })
test('a number in front of a listed thing is how many there are', () => {
  assert.deepEqual(parseList('4 батарейки\n2 аккумулятора\n3 кабеля usb-c\n5 ножей\n2 шт. изоленты\n3D-ручка\nКабель 2 шт', {}).map(r => [r.label, r.count]), [['Батарейки', 4], ['Аккумуляторы', 2], ['Кабели USB-C', 3], ['Ножи', 5], ['Изоленты', 2], ['3D-ручка', 1], ['Кабель', 2]])
})
