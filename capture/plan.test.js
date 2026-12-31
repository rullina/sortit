import test from 'node:test'
import assert from 'node:assert/strict'
import { planTrip, isTrip } from './plan.js'

const now = new Date(2026, 11, 26, 21, 0).getTime() // a Saturday evening
const kits = [{ id: 'shoot', label: 'Съёмка на выезде' }, { id: 'night', label: 'Одна ночь' }, { id: 'gym', label: 'Бассейн', words: ['тренировка'] }]
const p = t => { const r = planTrip(t, { kits, now }), d = r.leaveAt && new Date(r.leaveAt); return { ...r, when: d && [d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes()].join(' ') } }

test('day, hour, nights and sets are heard', () => {
  const r = p('Завтра в 9 снимаю интервью в парке, ночую две ночи у Саши')
  assert.equal(r.when, '12 27 9 0'); assert.equal(r.nights, 2); assert.deepEqual(r.kits, ['shoot', 'night']); assert.equal(r.title, 'Снимаю интервью в парке')
})
test('other ways to say when', () => {
  assert.equal(p('еду к маме в пятницу вечером').when, '1 1 19 0'); assert.equal(p('послезавтра к 6 вечера съёмка').when, '12 28 18 0'); assert.equal(p('5 января утром поездка в Чикаго').when, '1 5 9 0')
  assert.equal(p('через 3 дня в 7:45 лечу').when, '12 29 7 45'); assert.equal(p('в 8 в бассейн').when, '12 27 8 0'); assert.equal(p('поеду в студию').leaveAt, null)
})
test('days turn into nights', () => {
  assert.equal(p('еду на 3 дня').nights, 2); assert.equal(p('еду на неделю').nights, 6); assert.equal(p('еду с ночёвкой').nights, 1); assert.equal(p('еду на выходные').nights, 1); assert.equal(p('еду в офис').nights, 0)
})
test('sets match their name and their own words', () => {
  assert.deepEqual(p('завтра тренировка').kits, ['gym']); assert.deepEqual(p('иду в бассейн').kits, ['gym']); assert.deepEqual(p('еду к врачу').kits, [])
})
test('several stops keep their order', () => {
  assert.deepEqual(p('Завтра сначала к Саше, потом в студию, затем на вокзал').stops, ['Саше', 'студию', 'вокзал']); assert.deepEqual(p('Потом в студию').stops, [])
})
test('a report about a thing is not a trip', () => {
  assert.ok(isTrip('завтра снимаю интервью')); assert.ok(isTrip('Еду к Саше')); assert.ok(!isTrip('камеру положил на стол')); assert.ok(!isTrip('где съёмка?'))
})
