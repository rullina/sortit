import test from 'node:test'
import assert from 'node:assert/strict'
import items from './time.mjs'

const [charge, departure, laundry, stock, chores] = items
const run = (item, ...actions) => actions.reduce((s, id) => item.step(s, id), item.initial)
const result = (item, ...actions) => item.view(run(item, ...actions)).result

function reachable(item) {
  const states = new Map()
  const add = state => states.set(JSON.stringify(state), state)
  add(item.initial)
  for (const state of states.values()) {
    assert.ok(states.size < 40, item.title)
    for (const { id, disabled } of item.view(state).actions) {
      if (!disabled) add(item.step(state, id))
    }
  }
  return Array.from(states.values())
}

test('16–20 · every enabled action changes the drawing and result without mutation', () => {
  assert.deepEqual(items.map(item => item.id), ['16', '17', '18', '19', '20'])
  for (const item of items) {
    const states = reachable(item)
    assert.ok(states.length >= 3)
    for (const state of states) {
      const seed = structuredClone(state)
      const view = item.view(state)
      assert.deepEqual(view, item.view(seed))
      assert.ok(view.actions.length >= 2 && view.actions.length <= 4)
      assert.ok(view.actions.some(action => !action.disabled))
      assert.ok(view.detail && view.result && view.art.includes('<text'))
      assert.doesNotMatch(view.art, /NaN|Infinity|undefined|https?:|<script|<style|<image|<svg/i)
      assert.ok([...view.art.matchAll(/font-size="(\d+)"/g)].every(match => Number(match[1]) >= 16))
      for (const { id, label, disabled } of view.actions) {
        assert.ok(id && label)
        const next = item.step(state, id)
        assert.notEqual(next, state)
        assert.deepEqual(state, seed)
        assert.deepEqual(next, item.step(seed, id))
        if (disabled) assert.deepEqual(next, state)
        else {
          const after = item.view(next)
          assert.notEqual(after.art, view.art)
          assert.notEqual(after.result, view.result)
        }
      }
      assert.deepEqual(item.step(state, 'missing'), state)
    }
  }
})

test('16 · sharing ports can move the deadline into the uncertainty range', () => {
  assert.equal(result(charge), '70–130 min · past target')
  assert.equal(result(charge, 'ports'), '40–70 min · could run late')
  const two = charge.view(run(charge, 'ports'))
  assert.match(two.detail, /C is unknown/)
  assert.match(two.art, /C \?/)
  for (const state of reachable(charge)) {
    const { art } = charge.view(state)
    const target = art.indexOf('M268 58v141')
    assert.ok(target >= 0 && target < art.indexOf('<rect') && target < art.indexOf('>B 30<'))
  }
  assert.equal(result(charge, 'ports', 'reading'), '50 min · within target')
  assert.equal(result(charge, 'reading'), '90 min · past target')
  assert.deepEqual(run(charge, 'reading', 'ports', 'reading'), { ports: 2, spare: null })
})

test('17 · the common tail is counted once and a tie has no slack', () => {
  // 18:00 less 10 packing, 10 copying/testing and max(20,40) minutes.
  assert.equal(result(departure), 'Charge by 17:00')
  assert.equal(result(departure, 'export'), 'Both paths by 17:00')
  assert.match(departure.view(run(departure, 'export')).detail, /zero slack/)
  assert.equal(result(departure, 'export', 'charge'), 'Export by 17:00')
  assert.equal(result(departure, 'charge'), 'Both paths by 17:20')
  assert.equal(result(departure, 'charge', 'leave'), 'Both paths by 17:05')
  assert.match(departure.view(run(departure, 'leave')).art, /17:35/)
})

test('18 · one washer, finite stock, no clean credit until dry', () => {
  for (const s of reachable(laundry)) {
    assert.equal(s.clean + s.worn + s.washing, 6)
    assert.ok(Math.min(...Object.values(s)) >= 0 && s.washing <= 2)
    const disabled = Object.fromEntries(laundry.view(s).actions.map(a => [a.id, a.disabled]))
    assert.deepEqual(disabled, { wear: !s.clean, load: !s.worn || !!s.washing, dry: !s.washing })
  }
  const empty = ['load', 'wear', 'wear', 'wear']
  assert.deepEqual(run(laundry, ...empty, 'load', 'wear'), { clean: 0, worn: 4, washing: 2 })
  assert.deepEqual(run(laundry, ...empty, 'dry'), { clean: 2, worn: 4, washing: 0 })
  assert.deepEqual(run(laundry, 'load', 'dry', 'load'), { clean: 5, worn: 0, washing: 1 })
  assert.deepEqual(run(laundry, 'load', 'dry', 'load', 'dry'), { clean: 6, worn: 0, washing: 0 })
})

test('19 · verify depletion by daily subtraction, including partial days and possible non-use', () => {
  const deplete = (sheets, rate) => {
    let days = 0
    while (sheets > 0) { sheets -= rate; days++ }
    return days
  }
  for (const s of reachable(stock)) {
    const first = deplete(s.sheets, s.high)
    assert.equal(stock.view(s).result, s.low
      ? `Empty on day ${first}–${deplete(s.sheets, s.low)}`
      : `Day ${first} at earliest · no upper bound`)
  }
  assert.equal(result(stock, 'stock'), 'Empty on day 5–9')
  assert.equal(result(stock, 'high', 'low'), 'Day 2 at earliest · no upper bound')
})

test('20 · exact combinations beat oldest first, and effort can cap a longer session', () => {
  // At 8 minutes, floor alone scores 7. Towels and mail together score 9.
  for (const [actions, expected, picks] of [
    [[], '9 points · 8/8 min · 2/4 effort', 'Fold towels + Sort mail'],
    [['time'], '14 points · 12/12 min · 4/4 effort', 'Fold towels + Sort mail + Wipe desk'],
    [['time', 'effort'], '9 points · 8/12 min · 2/2 effort', 'Fold towels + Sort mail'],
    [['time', 'time'], '5 points · 5/5 min · 1/4 effort', 'Fold towels'],
    [['time', 'time', 'effort'], '5 points · 5/5 min · 1/2 effort', 'Fold towels'],
    [['effort'], '9 points · 8/8 min · 2/2 effort', 'Fold towels + Sort mail']
  ]) {
    const view = chores.view(run(chores, ...actions))
    assert.equal(view.result, expected)
    assert.equal(view.detail.split('.')[0], picks)
  }
})
