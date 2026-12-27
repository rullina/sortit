import test from 'node:test'
import assert from 'node:assert/strict'
import { planTrip, kitDraft } from '../capture/plan.js'
import { check, fold, foldKits, forgottenParts } from './index.js'
import demo from '../web/demo.js'
import { seedEvents } from '../web/seed.js'

const now = new Date(2026, 11, 26, 21).getTime()
const log = seedEvents(demo, now), kits = foldKits(log)
const draft = text => planTrip(text, { kits: [...kits.values()], now })

test('day trip excludes a negated overnight kit, including a correction to zero nights', () => {
  for (const words of ['без ночёвки', 'не ночую', 'на один день', 'на 0 ночей']) {
    const d = draft('Завтра в 9 снимаю интервью ' + words)
    assert.deepEqual(d.kits, ['shoot'], words)
    assert.equal(d.nights, 0)
  }
  assert.deepEqual(draft('Снимаю интервью с ночёвкой').kits, ['shoot', 'night'])
})

test('invalid dates and times cannot roll over or fall back to an invented departure', () => {
  for (const words of ['31 февраля в 9', '31.04 в 8', '15.13 в 9', 'завтра в 29:90', 'завтра в 7:61']) {
    const d = draft(words + ' еду на съёмку')
    assert.equal(d.leaveAt, null, words)
    assert.equal(d.timing, 'invalid')
    assert.deepEqual(d.kits, ['shoot'])
  }
})

test('draft distinguishes omitted and estimated time from a precise day and hour', () => {
  assert.equal(draft('Еду к Саше').timing, 'unknown')
  for (const words of ['Завтра', 'В 7', 'Завтра вечером', 'В пятницу около 8']) assert.equal(draft(words + ' еду в офис').timing, 'estimated')
  const d = draft('5 января в 8:25 снимаю интервью, ночую три ночи, сначала к Саше, потом в студию')
  assert.equal(d.timing, 'exact')
  assert.equal(d.leaveAt, new Date(2027, 0, 5, 8, 25).toISOString())
  assert.equal(d.nights, 3)
  assert.deepEqual(d.kits, ['shoot', 'night'])
  assert.deepEqual(d.stops, ['Саше', 'студию'])
})

const items = new Map(demo.items.map(i => [i.id, i]))

test('removing either overlapping kit keeps shared items and independent choices', () => {
  for (const keep of ['shoot', 'night']) {
    const selected = new Set(['shoot', 'night']), manual = new Set(['cam', 'brush'])
    const first = kitDraft(kits, items, { manual, selected })
    assert.equal(first.need.size, 17)
    selected.delete(keep === 'shoot' ? 'night' : 'shoot')
    const second = kitDraft(kits, items, { manual, selected })
    assert.deepEqual(second.need, new Set(['cam', 'brush', ...kits.get(keep).items]))
    assert.ok(second.need.has('keys') && second.need.has('charger'))
    assert.deepEqual(manual, new Set(['cam', 'brush']))
    assert.equal(first.need.size, 17)
  }
})

test('correcting a phrase withdraws stale suggestions only and respects deliberate omissions', () => {
  const selected = new Set(['daily']), manual = new Set(['tee']), skipped = new Set(['head'])
  const preview = text => kitDraft(kits, items, { manual, selected, skipped, suggested: new Set(draft(text).kits) })
  const first = preview('Снимаю интервью, ночую три ночи')
  assert.ok(first.need.has('socks'))
  const next = preview('Снимаю интервью без ночёвки')
  assert.ok(!next.need.has('socks') && next.need.has('tee') && next.need.has('phones'))
  assert.deepEqual(next.omitted, ['head'])
  assert.ok(!next.need.has('head'))
  assert.deepEqual(forgottenParts({ items }, { need: [...next.need] }).filter(id => id === 'head'), ['head'])
})

test('retired, missing and empty kit entries stay visible as omissions, never checked', () => {
  const rows = [{ id: 'first', items: ['stand', 'head', 'gone'] }, { id: 'second', items: ['head'] }, { id: 'empty', items: [] }]
  const inv = new Map(items).set('head', { ...items.get('head'), retired: true })
  const d = kitDraft(rows, inv, { selected: new Set(rows.map(k => k.id)) })
  assert.deepEqual(d.need, new Set(['stand']))
  assert.deepEqual(d.unavailable, ['head', 'gone'])
  assert.deepEqual(d.rows.map(r => r.chosen), [true, false, false])
  assert.deepEqual(d.rows[0].absent, ['head', 'gone'])
})

test('the suggested shoot kit has separate unproven stand and head requirements', () => {
  const d = kitDraft(kits, items, { suggested: new Set(draft('Снимаю интервью').kits) })
  const trip = fold([{ id: 'p', kind: 'trip.plan', trip: 't', bag: 'bag', need: [...d.need] }]).get('t')
  const status = check({ items, sightings: new Map(), hosts: new Map(), doubts: new Map(), places: new Map() }, trip)
  assert.deepEqual(status.packed, [])
  assert.equal(status.ready, false)
  assert.deepEqual(status.missing.filter(m => ['head', 'stand'].includes(m.item)).map(m => m.item), ['head', 'stand'])
})
