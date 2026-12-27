import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import carry from './carry.mjs'

const [zip, stack, balance, trip, bags] = carry
const v1 = JSON.parse(readFileSync(new URL('../../../contracts/v1/room-trip.json', import.meta.url), 'utf8'))
const run = (item, ...ids) => ids.reduce((state, id) => item.step(state, id), item.initial)
const show = (item, ...ids) => item.view(run(item, ...ids))

test('06–10 • traverse every enabled action with deterministic, distinct results and drawings', () => {
  assert.deepEqual(carry.map(i => i.id), ['06', '07', '08', '09', '10'])
  assert.equal(new Set(carry.map(i => i.title)).size, 5)
  for (const item of carry) {
    const states = new Set([JSON.stringify(item.initial)])
    for (const key of states) {
      const s = JSON.parse(key)
      const v = item.view(s)
      assert.equal(v.actions.length >= 2 && v.actions.length <= 4, true)
      assert.ok(v.actions.some(a => !a.disabled))
      assert.ok(v.detail.length && v.result.length && v.art.includes('<text'))
      assert.doesNotMatch(v.art, /NaN|undefined|Infinity|<svg|href|<script|style=/)
      for (const a of v.actions.filter(a => !a.disabled)) {
        const next = item.step(s, a.id)
        assert.notEqual(next, s)
        assert.deepEqual(next, item.step(s, a.id))
        assert.equal(JSON.stringify(s), key)
        const changed = item.view(next)
        assert.notEqual(v.result, changed.result, item.id + a.id)
        assert.notEqual(v.art, changed.art, item.id + a.id)
        states.add(JSON.stringify(next))
      }
      assert.ok(states.size <= 100, 'state space stays bounded')
    }
    assert.ok(states.size >= 3)
  }
})

test('06 • v1 protected face blocks the 70 mm slot even when the proxy clears', () => {
  const { envelopeMm, clearOpeningMm, narrowOpeningMm, expected } = v1.packing
  assert.deepEqual(envelopeMm, [80, 90, 80])
  assert.equal(v1.packing.rotation, 'fixed')
  assert.ok(v1.asset.sizeMm[0] < narrowOpeningMm[0])
  assert.deepEqual([clearOpeningMm, narrowOpeningMm].map(([w]) =>
    show(zip, String(w)).result.split(' ')[0].toLowerCase()), expected)
  assert.match(show(zip, '100').result, /10 mm/)
  assert.match(show(zip, '80').result, /no width to spare/)
  assert.equal(show(zip).result, 'Blocked by 10 mm')
})

test('07 • lifting the head twice exposes it but puts the jacket one layer down', () => {
  assert.match(show(stack).detail, /Jacket → Lamp/)
  assert.equal(show(stack, 'raise').result, '1 layer above the head')
  assert.equal(show(stack, 'raise', 'raise').result, 'Head comes out first')
  const order = run(stack, 'raise', 'raise', 'next', 'next')
  assert.deepEqual(order.topFirst, ['Head', 'Jacket', 'Lamp', 'Pouch'])
  assert.equal(stack.view(order).result, '1 layer above the jacket')
  assert.equal(show(stack, 'lower').result, '3 layers above the head')
})

test('08 • shorter left arm balances 1.2 kg against 0.8 kg, swapping then breaks balance', () => {
  assert.equal(show(balance).result, '30 mm left of centre')
  assert.equal(show(balance, 'swap').result, '30 mm right of centre')
  assert.match(show(balance, 'left').detail, /120 kg·mm on the left and 120 kg·mm on the right/)
  assert.equal(show(balance, 'left').result, 'Equal moments centre the load')
  assert.equal(show(balance, 'left', 'swap').result, '50 mm right of centre')
})

test('09 • replay v1 after obs2 through obs6, preserve cabinet granularity and stale leg checks', () => {
  let state = trip.initial
  const names = { cab: 'Cabinet 01', front: 'Front pocket' }
  for (const check of v1.trip.checks) {
    const event = v1.events.find(e => e.id === check.after)
    if (event.leg === 'back' && !state.took) {
      state = trip.step(state, 'turn')
      assert.deepEqual(state.took, v1.trip.outboundSnapshot)
      assert.equal(trip.view(state).result, 'Return needs stand and head')
    }
    if (event.kind === 'packed') state = trip.step(state, event.item)
    const v = trip.view(state)
    assert.ok(v.detail.includes(names[check.focus]))
    assert.doesNotMatch(v.art.replace(/<[^>]*>/g, " "), /Shelf|03/i)
    const leg = state.took ? 'Return' : 'Outbound'
    assert.equal(v.result, leg + (check.missing.length ? ' needs ' + check.missing.join(' and ') : ' checks complete'))
  }
  assert.deepEqual(run(trip, 'stand', 'turn'), run(trip, 'stand'))
  assert.equal(show(trip, 'head').result, 'Outbound needs stand')
  const correction = trip.step(state, 'head')
  assert.equal(trip.view(correction).result, 'Return needs head')
  assert.deepEqual(correction.took, v1.trip.outboundSnapshot)
  assert.match(trip.view(correction).detail, /Front pocket/)
})

test('09 • clearing a check keeps the latest named sighting on each leg', () => {
  assert.match(show(trip).detail, /obs2.*Cabinet 01/)
  assert.match(show(trip).actions[1].label, /obs4.*Head in pocket/)
  const checked = run(trip, 'stand', 'head')
  assert.equal(checked.lastHead, 'obs4')
  const cleared = trip.step(checked, 'head')
  const pending = trip.view(cleared)
  assert.equal(pending.result, 'Outbound needs head')
  assert.match(pending.art, /obs4.*Front pocket/)
  assert.doesNotMatch(pending.detail, /Cabinet/)
  assert.deepEqual(trip.step(cleared, 'turn'), cleared)
  const back = trip.step(trip.step(cleared, 'head'), 'turn')
  assert.equal(trip.view(back).result, 'Return needs stand and head')
  assert.match(trip.view(back).actions[1].label, /obs6.*Head in pocket/)
  const stand = trip.step(back, 'stand')
  assert.equal(stand.lastHead, 'obs4')
  const retry = trip.step(trip.step(stand, 'head'), 'head')
  assert.equal(trip.view(retry).result, 'Return needs head')
  assert.match(trip.view(retry).detail, /obs6.*Front pocket/)
  assert.deepEqual(retry.took, v1.trip.outboundSnapshot)
})

test('10 • independent labelled bag enumeration rejects the two-bag volume bound', () => {
  const sizes = [6, 6, 6, 2]
  function possible(capacity, count) {
    for (let code = 0; code < count ** sizes.length; code++) {
      const sums = Array(count).fill(0)
      sizes.forEach((size, i) => { sums[Math.floor(code / count ** i) % count] += size })
      if (sums.every(s => s <= capacity)) return true
    }
    return false
  }
  assert.equal(possible(10, 2), false)
  for (const c of [5, 10, 12, 20]) {
    const minimum = [1, 2, 3, 4].find(n => possible(c, n))
    const view = show(bags, String(c))
    if (minimum) {
      assert.ok(view.result.startsWith('Minimum of ' + minimum + ' bag'))
      const totals = Array.from(view.art.matchAll(/>([0-9]+) \/ ([0-9]+) L</g), m => Number(m[1]))
      assert.equal(totals.length, minimum)
      assert.ok(totals.every(t => t <= c))
      assert.equal(totals.reduce((a, b) => a + b), 20)
    } else assert.match(view.result, /exceeds/)
  }
})
