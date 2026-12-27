import test from 'node:test'
import assert from 'node:assert/strict'
import { fold, levelNow, plan } from './index.js'

const item = { id: 'bank', power: { hours: 4 } }
const start = { id: 's', kind: 'charge.start', item: item.id, at: '2026-12-27T05:00:00Z' }
const reading = level => ({ id: 'r', kind: 'charge.reading', item: item.id, at: start.at, level })
const elapsed = (events, hours) => levelNow(fold(events), item, Date.parse(start.at) + hours * 36e5)
const dock = [{ id: 'dock', channels: 1 }]
const schedule = (level, left, chargers = dock, hours = 4) => plan([{ id: item.id, hours, level }], chargers, left)

test('elapsed time alone cannot replace a missing or invalid reading', () => {
  for (const hours of [0, 3, 4, 5]) {
    assert.equal(elapsed([start], hours), null)
    for (const value of [null, -1, 2, NaN, '1']) assert.equal(elapsed([start, reading(value)], hours), null)
  }
})

test('a full observation stands on its own and can be undone', () => {
  const log = [start, reading(1)]
  assert.equal(schedule(elapsed(log, 5), 0, []).jobs[0].status, 'full')
  assert.equal(elapsed([...log, { id: 'v', kind: 'void', of: 'r' }], 5), null)
})

test('unknown charge reserves the whole window, even after an elapsed cycle', () => {
  const level = elapsed([start], 5), exact = schedule(level, 4), late = schedule(level, 1)
  assert.equal(exact.ready, true) // schedule feasibility only
  assert.equal(exact.jobs[0].unknown, true)
  assert.equal(exact.jobs[0].status, 'in-time')
  assert.equal(exact.ends, 4)
  assert.equal(late.ready, false)
  assert.equal(late.jobs[0].status, 'late')
  assert.equal(late.jobs[0].unknown, true)
  assert.equal(late.jobs[0].reach, 0.25)
  assert.equal(schedule(level, 6, []).jobs[0].status, 'no-charger')
})

test('time on a charger cannot promote a partial reading to full', () => {
  const log = [start, reading(0.25)]
  for (const hours of [0, 1, 3, 4, 5, 48]) {
    const level = elapsed(log, hours)
    assert.equal(level, 0.25)
    const late = schedule(level, 1)
    assert.equal(late.jobs[0].status, 'late')
    assert.equal(late.jobs[0].unknown, false)
    assert.equal(late.jobs[0].reach, 0.5)
    assert.equal(late.ends, 3)
    assert.equal(schedule(level, 3).jobs[0].status, 'in-time')
    assert.equal(schedule(level, 6, []).jobs[0].status, 'no-charger')
  }
})

test('only a new reading changes the recorded level, and undo restores it', () => {
  const later = { ...reading(0.25), at: '2026-12-27T07:00:00Z' }
  const full = { ...reading(1), id: 'f', at: '2026-12-27T08:00:00Z' }
  assert.equal(elapsed([start, later], 3), 0.25)
  assert.equal(elapsed([start, later, full], 5), 1)
  assert.equal(elapsed([start, later, full, { id: 'v', kind: 'void', of: 'f' }], 5), 0.25)
  assert.equal(elapsed([reading(0.25), { ...start, at: later.at }], 1), 0.25)
})

test('malformed entries cannot replace a valid reading, including zero', () => {
  for (const level of [0, 0.25]) {
    const invalid = { ...reading(2), id: 'bad', at: '2026-12-27T08:00:00Z' }
    assert.equal(elapsed([start, reading(level), invalid], 5), level)
  }
})

test('invalid duration cannot turn an unknown charge into a full one', () => {
  for (const hours of [null, 0, -2, Infinity]) assert.equal(schedule(null, 1, dock, hours).jobs[0].status, 'unknown-time')
})
