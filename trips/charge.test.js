import test from 'node:test'
import assert from 'node:assert/strict'
import { project } from '../inventory/index.js'
import { fold as equipment } from '../equipment/index.js'
import { check, fold } from './index.js'
import { chargePlan, prepare } from './prepare.js'

const now = Date.parse('2026-01-01T12:00:00Z'), H = 36e5
function scenario({ hours = 4, level, channels = 1, fits, on, packed, rest = 1, undo } = {}) {
  const log = [
    { kind: 'place.add', place: 'bag', label: 'Bag' },
    { kind: 'item.add', item: 'bank', label: 'Bank', power: { hours } },
    { kind: 'trip.plan', trip: 't', title: 'Trip', need: ['bank'], bag: 'bag', leaveAt: new Date(now + rest * H).toISOString() },
    { kind: 'charger.set', charger: 'dock', channels },
    level !== undefined && { kind: 'charge.reading', id: 'read', item: 'bank', level },
    on && { kind: 'charge.start', item: 'bank' },
    packed && { kind: 'packed', item: 'bank', place: 'bag', trip: 't', leg: 'out' },
    undo && { kind: 'void', of: 'read' }
  ].filter(Boolean).map((e, i) => ({ id: 'e' + i, at: new Date(now - 5 * H + i).toISOString(), ...e }))
  const inv = project(log), trip = fold(log).get('t'), gear = equipment(log)
  if (fits) gear.chargers[0].fits = fits
  const before = structuredClone({ inv, trip, gear })
  const charge = chargePlan([...inv.items.values()], gear, rest)
  const result = prepare(inv, trip, { now, charge, on: new Set(gear.charging.keys()) })
  assert.deepEqual({ inv, trip, gear }, before)
  assert.equal(check(inv, trip).ready, !!packed)
  return Object.fromEntries(result.steps.map(step => [step.id, step]))
}

test('late unknown retains no percentage even after hours on charge or an undone reading', () => {
  for (const options of [{}, { on: true }, { level: 1, undo: true }, { level: null }, { level: -1 }, { level: 1.1 }, { level: '0.5' }]) {
    const s = scenario(options)
    assert.deepEqual(s.short.short, [{ id: 'bank', reach: null }])
    if (options.on) assert.equal(s.charge, undefined)
    else assert.deepEqual(s.charge.unknown, ['bank'])
  }
})

test('direct levels anchor estimates and only an explicit full reading clears power work', () => {
  assert.equal(scenario({ level: 0 }).short.short[0].reach, 0.25)
  assert.equal(scenario({ level: 0.25, on: true }).short.short[0].reach, 0.5)
  assert.deepEqual(Object.keys(scenario({ level: 1, channels: 0 })), ['pick'])
})

test('unknown time and unavailable or excluded charger remain explicit', () => {
  for (const hours of [0, null, -1, '4', Infinity]) {
    assert.deepEqual(scenario({ hours, level: 0.25 }).verify.jobs, [{ id: 'bank', status: 'unknown-time', unknown: false }])
  }
  for (const options of [{ channels: 0 }, { fits: ['other'] }]) {
    const s = scenario(options)
    assert.deepEqual(s.verify.jobs, [{ id: 'bank', status: 'no-charger', unknown: true }])
    assert.equal(s.charge, undefined)
    assert.equal(s.verify.late, true)
  }
})

test('in-time slots do not verify a packed device or a running charger', () => {
  for (const options of [{ on: true }, { packed: true }, { on: true, packed: true, level: 0.25 }]) {
    const s = scenario({ ...options, rest: 8 })
    assert.deepEqual(s.verify.jobs, [{ id: 'bank', status: 'in-time', unknown: options.level == null }])
    assert.equal(s.charge, undefined)
    assert.equal(s.verify.late, false)
  }
})

test('a mixed queue keeps numeric estimates on measured jobs only', () => {
  const items = ['lamp', 'camera'].map(id => ({ id, power: { hours: 4 } }))
  const gear = { readings: new Map([['camera', { level: 0.25 }]]), chargers: [{ id: 'dock', channels: 2 }] }
  const charge = chargePlan(items, gear, 1)
  const trip = fold([{ kind: 'trip.plan', trip: 't', id: 'p', need: items.map(i => i.id), leaveAt: new Date(now + H).toISOString() }]).get('t')
  const { steps } = prepare(project([]), trip, { now, charge })
  assert.deepEqual(steps.find(s => s.id === 'charge').unknown, ['lamp'])
  assert.deepEqual(steps.find(s => s.id === 'short').short, [{ id: 'lamp', reach: null }, { id: 'camera', reach: 0.5 }])
})
