import assert from 'node:assert/strict'
import { test } from 'node:test'
import { points } from './points.js'
import { describeSignal, isSensor, localSignalTime, manualSignalTime, signalLegend, signalTime, validTtl } from './signal.js'

const at = '2026-12-28T18:00:00.000Z'
const now = Date.parse(at)
const normal = { state: 'normal', at, ttl: 1, rev: 1, source: 'manual' }
const color = (signal, time = now) => describeSignal(signal, time).color

test('only water and smoke points have a signal', () => {
  assert.deepEqual(points.filter(isSensor).map(p => p.id), [
    'water-kitchen-sink', 'water-bath-tub', 'water-wc-toilet',
    'smoke-blue', 'smoke-rose', 'smoke-hall',
  ])
  assert.equal(isSensor({ kind: 'extinguisher' }), false)
})

test('normal expires at the exact TTL boundary', () => {
  const fresh = describeSignal(normal, now + 59999)
  assert.equal(fresh.color, signalLegend.normal.color)
  assert.equal(fresh.expires, now + 60000)
  assert.equal(color(normal, now + 60000), signalLegend.stale.color)
  assert.equal(color(normal, now + 60001), signalLegend.stale.color)
})

test('future, malformed and absent normal timestamps never render green', () => {
  assert.equal(color(normal, now - 1), signalLegend.unknown.color)
  for (const at of [undefined, 'garbage', '2026-02-30T18:00:00Z', '2026-12-28T18:00:00', '2026-12-28T24:00:00Z']) {
    assert.equal(color({ ...normal, at }), signalLegend.unknown.color)
  }
  assert.equal(signalTime('2026-12-28T18:00:00Z'), now)
  assert.equal(signalTime('2026-12-28T18:00:00+00:00'), now)
})

test('only an integer TTL in the supported minute range is valid', () => {
  for (const ttl of [1, 525600]) {
    assert.equal(validTtl(ttl), true)
    assert.equal(color({ ...normal, ttl }), signalLegend.normal.color)
  }
  for (const ttl of [undefined, 0, 1.5, 525601, '60']) {
    assert.equal(validTtl(ttl), false)
    assert.equal(color({ ...normal, ttl }), signalLegend.unknown.color)
  }
})

test('alarm persists through expiry and invalid timing, until the server returns normal', () => {
  const alarm = { ...normal, state: 'alarm' }
  assert.equal(color(alarm, now + 999999999), signalLegend.alarm.color)
  assert.equal(color({ ...alarm, at: null, ttl: 0 }), signalLegend.alarm.color)
  assert.equal(color({ ...normal, rev: 2 }), signalLegend.normal.color)
})

test('offline is amber and cleared or absent is grey', () => {
  assert.equal(color({ ...normal, state: 'offline' }), signalLegend.stale.color)
  assert.equal(color({ ...normal, state: 'unknown' }), signalLegend.unknown.color)
  assert.equal(color(undefined), signalLegend.unknown.color)
})

test('manual time is explicit, saved in UTC, and retains precision when TTL is edited', () => {
  assert.equal(manualSignalTime('', undefined, now), null)
  assert.equal(manualSignalTime('2026-02-30T12:00', undefined, now), null)
  assert.equal(manualSignalTime(localSignalTime(now + 1000), undefined, now), null)
  assert.equal(manualSignalTime(localSignalTime(now).slice(0, 16), undefined, now), at)
  assert.equal(manualSignalTime(localSignalTime(now), at, now), at)
  const precise = '2026-12-28T18:00:00.123Z'
  assert.equal(manualSignalTime(localSignalTime(now), precise, now + 123), precise)
})
