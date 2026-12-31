import test from 'node:test'
import assert from 'node:assert/strict'
import { readNotes, whenSaid } from './notes.js'

const now = +new Date(2026, 0, 14, 21, 0), at = (d, h, m = 0) => +new Date(2026, 0, d, h, m) // a Wednesday
const places = [{ id: 'home', label: 'Квартира' }, { id: 'desk', parent: 'home', label: 'Рабочий стол' }, { id: 'cab', parent: 'home', label: 'Шкаф 01' }, { id: 's2', parent: 'cab', label: 'Полка 02' }, { id: 'hall', parent: 'home', label: 'Обувница' }]
const items = [{ id: 'cam', label: 'Камера А' }, { id: 'keys', label: 'Ключи' }, { id: 'tee', label: 'Футболка белая', soft: true }, { id: 'stand', label: 'Стойка С01', aliases: ['штатив'] }, { id: 'c1', label: 'Кабель К01', aliases: ['чёрный кабель'] }, { id: 'c2', label: 'Кабель К02', aliases: ['чёрный кабель'] }]
const read = t => readNotes(t, { items, places, wearable: i => !!i.soft, now })

test('the time a sentence is about', () => {
  for (const [t, a] of [['вчера вечером', at(13, 20)], ['Вчера в 14:30 положил', at(13, 14, 30)], ['позавчера', at(12, 12)], ['сегодня утром', at(14, 9)], ['два часа назад', now - 72e5], ['полчаса назад', now - 18e5], ['в понедельник', at(12, 12)], ['в среду', at(7, 12)], ['[12.01, 18:05]', at(12, 18, 5)], ['в 8 утра', at(14, 8)], ['в 23:30', at(13, 23, 30)], ['ключи на столе', null], ['полка 02', null]]) assert.equal(whenSaid(t, now).at, a, t)
  assert.equal(whenSaid('Вчера вечером камеру положил на стол', now).rest, 'камеру положил на стол')
})
test('a dictated paragraph becomes lines with their own time', () => {
  const r = read('Вчера вечером камеру положил на рабочий стол, а ключи в обувницу. Потом отдал Саше штатив до пятницы. Сегодня утром белую футболку в стирку. Завтра в 9 еду на съёмку, ночую две ночи. Где паспорт?')
  assert.deepEqual(r.map(x => [x.kind, x.at]), [['move', at(13, 20)], ['move', at(13, 20)], ['loan', at(13, 20)], ['cloth', at(14, 9)], ['trip', at(14, 9)], ['skip', at(14, 9)]])
  assert.deepEqual(r[0].event, { kind: 'seen', item: 'cam', place: 'desk' }); assert.equal(r[1].event.place, 'hall'); assert.equal(r[2].loan.item, 'stand'); assert.equal(r[3].state, 'worn'); assert.ok(r.slice(0, 5).every(x => x.ready))
})
test('"it" is the last thing named, two black cables stay a question, new things are offered', () => {
  const r = read('Взял камеру на полку 02. Нет, переложил её на рабочий стол.\nЧёрный кабель убрал в шкаф\nкупил отвёртку\nне нашёл ключи')
  assert.equal(r[1].event.item, 'cam'); assert.equal(r[1].event.place, 'desk'); assert.equal(r[2].ready, false); assert.deepEqual(r[2].items, ['c1', 'c2']); assert.deepEqual(r[2].places, ['cab']); assert.equal(r[3].kind, 'new'); assert.equal(r[3].name, 'Отвёртка'); assert.equal(r[4].kind, 'lost')
})
test('one sentence may hold laundry, a loan and a move', () => {
  const r = read('Отдал Саше штатив, камеру, до пятницы, у Лены взял дрель на неделю, ключи положил на рабочий стол, белую футболку в стирку. Пришёл домой, поел.')
  assert.deepEqual(r.map(x => x.kind), ['loan', 'loan', 'loan', 'move', 'cloth', 'skip']); assert.deepEqual([r[0].loan.item, r[1].loan.item, r[1].loan.who, r[2].loan.name, r[2].loan.who, r[3].event.item], ['stand', 'cam', 'Саша', 'Дрель', 'Лена', 'keys'])
})
test('empty and strange texts do not break it', () => { for (const t of ['', '   \n ', '...', '14.05', '32.13 положил', 'ее его их', '🙂 да', 'а'.repeat(3000)]) assert.ok(Array.isArray(read(t)), t) })
