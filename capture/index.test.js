import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse, parseList, stem } from './index.js'
import { readNotes } from './notes.js'

const d = JSON.parse(readFileSync(new URL('../contracts/v1/room-trip.json', import.meta.url)))
const places = [...d.places, { id: 's01', parent: 'cab', label: 'Полка 01' }, { id: 'cab2', parent: 'room', label: 'Шкаф 02' }, { id: 't03', parent: 'cab2', label: 'Полка 03' }, { id: 'desk', parent: 'room', label: 'Стол' }]
const items = [...d.items, { id: 'c01', label: 'Кабель К01', aliases: ['чёрный кабель'] }, { id: 'c02', label: 'Кабель К02', aliases: ['чёрный кабель'] }, { id: 'cam', label: 'Камера А', home: 's01' }, { id: 'mic', label: 'Петлички' }]
const p = t => parse(t, { items, places }), one = t => { const r = p(t); assert.equal(r.length, 1, JSON.stringify(r)); return r[0] }

test('the shared sample becomes a cabinet-level proposal', () => {
  const r = one(d.events[1].utterance)
  assert.equal(r.items[0].id, 'head')
  // two cabinets exist here, so the phrase alone is not enough
  assert.equal(r.status, 'pending'); assert.deepEqual(r.places.map(x => x.id), ['cab', 'cab2'])
  assert.deepEqual(parse(d.events[1].utterance, { items: d.items, places: d.places })[0].event, { kind: 'seen', item: 'head', place: 'cab' })
})
test('two black cables stay undecided', () => {
  const r = one(d.capture.ambiguous.utterance)
  assert.equal(r.status, d.capture.ambiguous.outcome); assert.deepEqual(r.items.map(i => i.id), d.capture.ambiguous.candidates); assert.equal(r.event, null)
})
test('numbers and ordinals reach the exact shelf', () => {
  assert.equal(one('Головку положил в шкаф 01 на третью полку').event.place, 's03')
  assert.equal(one('кабель к02 лежит в шкафу 2, на полке 3').event.place, 't03')
  assert.equal(one('кабель к02 лежит в шкафу 2, на полке 3').event.item, 'c02')
  assert.equal(one('Убрал камеру на полку 3').status, 'pending')
})
test('word order does not matter', () => {
  assert.deepEqual(one('В рюкзак положил головку').event, { kind: 'seen', item: 'head', place: 'bag' })
  assert.deepEqual(one('в рюкзак головку').event, { kind: 'seen', item: 'head', place: 'bag' })
  assert.deepEqual(one('камера теперь на столе').event, { kind: 'seen', item: 'cam', place: 'desk' })
})
test('several things in one phrase', () => {
  assert.deepEqual(p('стойку, головку и камеру убрал в шкаф 01').map(r => [r.event.item, r.event.place]), [['stand', 'cab'], ['head', 'cab'], ['cam', 'cab']])
  assert.deepEqual(p('Камеру положил в рюкзак, а головку в передний карман').map(r => [r.event.item, r.event.place]), [['cam', 'bag'], ['head', 'front']])
})
test('plans, refusals and losses write nothing', () => {
  for (const t of ['надо убрать головку в шкаф 01', 'Завтра положу камеру в рюкзак', 'положу головку в рюкзак']) { const r = one(t); assert.equal(r.status, 'future', t); assert.equal(r.event, undefined) }
  assert.equal(one('не положил головку в рюкзак').status, 'negated'); assert.equal(one('потерял камеру').status, 'negated'); assert.equal(one('не нашёл головку').status, 'negated')
})
test('a denied destination cannot move a thing or report it missing', () => {
  for (const text of ['Головку положил не в передний карман', 'головка не на столе', 'камеру вернул не домой']) {
    const r = one(text)
    assert.equal(r.status, 'negated', text)
    assert.equal(r.event, undefined)
    assert.deepEqual(r.items, [])
    assert.deepEqual(readNotes(text, { items, places }).map(row => row.kind), ['skip'])
  }
  assert.deepEqual(one('Головку положил в передний карман').event, { kind: 'seen', item: 'head', place: 'front' })
  assert.equal(one('не нашёл головку').items[0].id, 'head')
  for (const text of ['стойку и головку положил не в рюкзак', 'стойку положил не в рюкзак и головку']) {
    assert.deepEqual(p(text).map(r => r.status), ['negated', 'negated'])
  }
  assert.equal(one('головку положил в рюкзак, не в передний карман').event.place, 'bag')
})
test('questions are searches', () => {
  assert.equal(one('Где головка от стойки?').items[0].id, 'head'); assert.equal(one('где камера').items[0].id, 'cam')
  assert.deepEqual(one('Что в шкафу 01?').places.map(x => x.id), ['cab'])
})
test('home, attach, detach, purchase, stranger', () => {
  assert.equal(one('камеру вернул на место').event.place, 's01')
  assert.deepEqual(one('Прикрутил головку к стойке').event, { kind: 'attached', item: 'head', to: 'stand' })
  assert.deepEqual(one('снял головку').event, { kind: 'detached', item: 'head' })
  const n = one('купил штатив в рюкзак'); assert.equal(n.status, 'new'); assert.equal(n.name, 'штатив')
  const u = one('положил отвёртку на стол'); assert.equal(u.status, 'unknown'); assert.equal(u.name, 'отвертку'); assert.equal(u.places[0].id, 'desk')
})
test('stems join the forms people say', () => {
  for (const [a, b] of [['головку', 'головка'], ['петличек', 'петлички'], ['полке', 'полка'], ['ключами', 'ключи'], ['носок', 'носки'], ['третья', '3'], ['03', '3'], ['К04', 'к4']]) assert.equal(stem(a), stem(b), a)
})
test('empty text is nothing', () => assert.deepEqual(p('  '), []))
test('"all" covers every match, the first word outweighs a description', () => {
  const list = [{ id: 'a', label: 'Кабель А' }, { id: 'b', label: 'Кабель Б' }, { id: 'c', label: 'Батарея', aliases: ['батарея кабеля'] }]
  assert.deepEqual(parse('все кабели убрал в рюкзак', { items: list, places }).map(r => [r.event.item, r.event.place]), [['a', 'bag'], ['b', 'bag']])
  assert.deepEqual(parse('кабель убрал в рюкзак', { items: list, places })[0].items.map(i => i.id), ['a', 'b'])
})

test('a pasted list becomes one row per thing', () => {
  const r = parseList('Зонт, шкаф 01\n- Кабель жёлтый x3 на столе\n1. Петлички - шкаф 02, полка 03\nЛампа на прищепке\n\nШкаф 01, полка 01:\nБатарейки 4 шт\nКлей; гараж\nбатарейки', { items, places })
  assert.deepEqual(r.map(x => [x.label, x.count, x.place, x.said, x.known]), [
    ['Зонт', 1, 'cab', 'шкаф 01', null], ['Кабель жёлтый', 3, 'desk', 'на столе', null], ['Петлички', 1, 't03', 'шкаф 02, полка 03', 'mic'],
    ['Лампа на прищепке', 1, null, '', null], ['Батарейки', 4, 's01', 'Шкаф 01, полка 01', null], ['Клей', 1, null, 'гараж', null]])
})
test('a list keeps a doubtful place as a question', () => {
  const [a, b, c] = parseList('Зонт в шкафу\nЗонт красный, большой\nКоврик в синем шкафу', { items, places })
  assert.equal(a.place, null); assert.deepEqual(a.options, ['cab', 'cab2']); assert.equal(b.label, 'Зонт красный, большой'); assert.equal(c.label, 'Коврик в синем шкафу')
})
