import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createStore, readBackup } from './store.js'
import { seedEvents } from './seed.js'
import demo from './demo.js'
import { locate, append, pathLabel } from '../inventory/index.js'
import { check, currentLeg, forgottenParts } from '../trips/index.js'
import { parse } from '../capture/index.js'
import { problems, collision } from '../scene/plan.js'

const memory = (v = null) => ({ v, read() { return this.v }, write(s) { this.v = s } }), T0 = Date.parse('2026-05-05T10:00:00Z')
const open = m => { const s = createStore(m); if (s.fresh) s.replace(seedEvents(demo, T0)); return s }

test('every example event is accepted', () => {
  let log = []; for (const e of seedEvents(demo, T0)) { const r = append(log, e); assert.equal(r.status, 'accepted', JSON.stringify([e, r.reason])); log = r.events }
})
test('a reload brings the same state back', () => {
  const m = memory(), a = open(m); a.send({ kind: 'seen', item: 'head', place: 'cab', utterance: 'Головку убрал в шкаф' })
  const b = createStore(m); assert.equal(b.fresh, false); assert.equal(locate(b.view.inv, 'head').place, 'cab'); assert.equal(locate(b.view.inv, 'head').before.place, 's03')
})
test('a group is written whole or not at all, and undone as one', () => {
  const s = open(memory()), n = s.log.length
  const bad = s.send([{ kind: 'seen', item: 'cam', place: 'desk' }, { kind: 'seen', item: 'cam', place: 'nowhere' }])
  assert.equal(bad.ok, false); assert.equal(s.log.length, n)
  s.send([{ kind: 'seen', item: 'cam', place: 'desk' }, { kind: 'seen', item: 'lens', place: 'desk' }]); assert.equal(locate(s.view.inv, 'lens').place, 'desk')
  s.undo(); assert.equal(locate(s.view.inv, 'cam').place, 's02'); assert.equal(locate(s.view.inv, 'lens').place, 's02'); assert.equal(s.undoable, null)
})
test('a full disk is reported, not hidden', () => {
  const m = memory(), s = open(m); m.write = () => { throw new Error('quota') }
  const r = s.send({ kind: 'seen', item: 'cam', place: 'desk' }); assert.equal(r.ok, true); assert.equal(r.saved, false); assert.equal(s.trouble, 'write')
})
test('two tabs do not lose each other’s reports', () => {
  const m = memory(), a = open(m), b = createStore(m); a.send({ kind: 'seen', item: 'cam', place: 'desk' }); b.send({ kind: 'seen', item: 'lens', place: 'coffee' })
  const c = createStore(m); assert.equal(locate(c.view.inv, 'cam').place, 'desk'); assert.equal(locate(c.view.inv, 'lens').place, 'coffee')
})
test('a backup is checked before it replaces anything', () => {
  const s = open(memory()), r = readBackup(s.export()); assert.equal(r.events.length, s.log.length); assert.equal(r.bad.length, 0)
  assert.ok(readBackup('nope').error); assert.ok(readBackup('{"a":1}').error); assert.ok(readBackup('[{"id":"1","kind":"seen","item":"x","place":"y"}]').error)
})
test('the joint scenario on the example home', () => { // docs/WORKSTREAMS.md, integration order 3
  const s = open(memory()), ctx = () => ({ items: [...s.view.inv.items.values()], places: [...s.view.inv.places.values()] }), trip = () => s.view.trips.get('demo-trip'), chk = () => check(s.view.inv, trip())
  const say = t => { const [p] = parse(t, ctx()); assert.equal(p.status, 'ready', JSON.stringify([t, p.status, p.places?.map(x => x.id), p.items?.map(x => x.id)])); return p.event }
  s.send(say('Головку убрал в шкаф 01')); assert.equal(pathLabel(s.view.inv, locate(s.view.inv, 'head').place, ' · ', 2), 'Шкаф 01'); assert.equal(locate(s.view.inv, 'head').exact, false)
  const pack = (leg, ids) => s.send(ids.map(item => ({ kind: 'packed', item, place: 'bag', leg, trip: 'demo-trip' })))
  pack('out', trip().need.filter(i => i !== 'head')); assert.deepEqual(chk().missing.map(m => [m.item, m.hostPacked]), [['head', true]])
  s.send({ ...say('головку в передний карман'), kind: 'packed', leg: 'out', trip: 'demo-trip' }); assert.equal(chk().ready, true)
  s.send({ kind: 'trip.depart', trip: 'demo-trip', leg: 'out', took: chk().packed }); assert.equal(currentLeg(trip()), 'back'); assert.equal(chk().packed.length, 0)
  pack('back', trip().need.filter(i => i !== 'head')); assert.deepEqual(chk().missing.map(m => m.item), ['head'])
  pack('back', ['head']); assert.equal(chk().ready, true)
})
test('the example trip lists every removable part', () => { const s = open(memory()); assert.deepEqual(forgottenParts(s.view.inv, s.view.trips.get('demo-trip')), []) })
test('phrases people will try on the example home', () => {
  const s = open(memory()), ctx = { items: [...s.view.inv.items.values()], places: [...s.view.inv.places.values()] }
  for (const [t, item, place] of [['камеру положил на рабочий стол', 'cam', 'desk'], ['ключи лежат на полке для ключей', 'keys', 'keyrail'], ['зонт в прихожей', 'umbrella', 'hall'], ['жёлтый кабель убрал в коробку 07', 'c04', 'k07'], ['наушники вернул на место', 'phones', 'chest'], ['ноутбук на кухонном столе', 'lap', 'ktable'], ['положил паспорт в комод', 'pass', 'chest'], ['кабель к02 убрал в шкаф 01 на первую полку', 'c02', 's01']]) {
    const [p] = parse(t, ctx); assert.equal(p.status, 'ready', JSON.stringify([t, p.status, p.ask, p.items?.map(x => x.id), p.places?.map(x => x.id)])); assert.deepEqual([p.event.item, p.event.place], [item, place], t)
  }
  const [q] = parse('Где чёрный кабель?', ctx); assert.deepEqual(q.items.map(i => i.id), ['c01', 'c02'])
  assert.equal(parse('Есть запасной USB-C?', ctx)[0].items[0].id, 'c04')
})
test('the example layout is sound: every shelf exists and nothing stands in a wall', () => {
  const L = JSON.parse(readFileSync(new URL('../scene/layouts/demo.json', import.meta.url))); assert.deepEqual(problems(L), [])
  const s = open(memory()), places = s.view.inv.places
  for (const f of L.furniture) { for (const p of [f.place, f.rail, ...(f.shelves || [])].filter(Boolean)) assert.ok(places.has(p), p); const c = collision(L, f); assert.equal(c, null, f.id + ' × ' + c) }
})
test('labels: a flag for each end, whole pages, a readable PDF', async () => {
  const { short, cableTags, sheet, pdf } = await import('./labels.js'), items = new Map([['c', { label: 'Кабель К05', ends: ['USB-C', 'HDMI'], lengthM: 1.5 }], ['a', { label: 'Роутер' }], ['b', { label: 'Ноутбук' }]])
  assert.deepEqual(['Кабель К05', 'Полка 02', 'Чемодан', 'Коробка 07', 'Свет Ф01'].map(short), ['К05', '02', 'Чемодан', '07', 'Ф01'])
  assert.deepEqual(cableTags({ items }, [{ id: 'c', from: 'a.порт 1', to: 'b.a' }], ['c']).map(t => t.small), ['Роутер, порт 1', 'Ноутбук']); assert.equal(cableTags({ items }, [], ['c'])[1].small, 'USB-C и HDMI, 1,5 м')
  const s = sheet(Array.from({ length: 70 }, () => ({ kind: 'cable' }))); assert.equal(s.at(-1).page, 1); assert.ok(s.every(p => p.x + p.w <= 200 && p.y + p.h <= 287))
  const raw = new TextDecoder('latin1').decode(pdf([{ bytes: new Uint8Array([255, 216, 200, 217]), w: 2, h: 3 }, { bytes: new Uint8Array(9), w: 2, h: 3 }])), table = raw.slice(raw.indexOf('xref\n')), offsets = [...table.matchAll(/(\d{10}) 00000 n/g)].map(m => +m[1])
  offsets.forEach((o, i) => assert.ok(raw.slice(o).startsWith(`${i + 1} 0 obj`))); assert.equal(+/startxref\n(\d+)/.exec(raw)[1], raw.indexOf('xref\n'))
})
test('the journal groups what was written together, tells it in words and shows the past', async () => {
  const { entries, until } = await import('./journal.js'), { locate, project, pathLabel } = await import('../inventory/index.js'), T = (h, m = 0) => new Date(Date.UTC(2026, 0, 2, h, m)).toISOString()
  const log = [{ id: '1', kind: 'place.add', place: 'h', parent: null, label: 'Дом', received: T(1) }, { id: '2', kind: 'place.add', place: 's', parent: 'h', label: 'Стол', received: T(1) }, { id: '3', kind: 'place.add', place: 'b', parent: 'h', label: 'Полка', received: T(1) }, { id: '4', kind: 'item.add', item: 'k', label: 'Ключи', received: T(2) }, { id: '5', kind: 'item.add', item: 'z', label: 'Зонт', received: T(2) },
    { id: '6', kind: 'seen', item: 'k', place: 's', received: T(3) }, { id: '7', kind: 'seen', item: 'z', place: 's', received: T(3) }, { id: '8', kind: 'seen', item: 'k', place: 'b', received: T(5), utterance: 'ключи на полку' }, { id: '9', kind: 'seen', item: 'z', place: 'b', at: T(4), received: T(6) }, { id: 'a', kind: 'seen', item: 'z', place: 's', received: T(7) }, { id: 'v', kind: 'void', of: 'a', received: T(8) }]
  // The three batches were deliberately written together. Equal timestamps alone do not prove that.
  const membership = [['2', '3'], '1', '1', ['5'], '4', ['7'], '6']
  membership.forEach((journalAction, i) => { log[i].journalAction = journalAction })
  const inv = project(log), list = entries(log, p => pathLabel(inv, p, ' · ')); assert.deepEqual(list.map(g => g.text), ['Зонт: Стол', 'Ключи: Полка', 'Зонт: Полка', 'Ключи, Зонт: Стол', 'Новые вещи: Ключи, Зонт', 'Новое место: Дом, Стол, Полка'])
  assert.deepEqual([list[0].gone, list[1].said, list[2].late, list[3].loose, list[4].loose], [true, 'ключи на полку', true, true, false])
  const at = (t, i) => locate(project(until(log, t)), i)?.place; assert.deepEqual([at(T(3), 'k'), at(T(4), 'z'), at(T(5), 'k'), at(T(7), 'z')], ['s', 'b', 'b', 'b'])
})
