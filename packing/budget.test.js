const test = require('node:test')
const assert = require('node:assert/strict')
const { BAGS, THINGS, resolve } = require('./things.js')
const Solver = require('./solver.js')

const bag = BAGS.backpack
const things = ['shoeL', 'sock1', 'lap'].map(id => resolve(THINGS.find(t => t.id === id)))

function partition(result, input = things) {
  const { plan, parts, left } = result
  const placed = plan.map(q => parts.main[q.i]).concat(parts.pockets.map(p => p.id))
  for (const n of parts.nested) assert.ok(placed.includes(n.host), 'nested item needs a placed host')
  assert.deepEqual([...placed, ...parts.nested.map(n => n.id), ...left].sort(), input.map(t => t.id).sort())
}

test('a slow comparison phase skips seeding but still has a layout to refine', t => {
  let now = 0
  t.mock.method(performance, 'now', () => now)
  const run = Solver.search(bag, things, { ms: 10, seed: 1 })
  for (let k = 0; k < 9; k++) assert.equal(run.next().done, false)
  now = 1.2 // past 10% seeding cutoff, before the first restart at 16%
  const step = run.next()
  assert.ok(step.value.best.gene)
  now = 10
  const end = run.next()
  assert.equal(end.done, true)
  partition(Solver.finish(end.value))
})

test('expiry before any candidate leaves the main items and their contents unplaced', t => {
  let now = 0
  t.mock.method(performance, 'now', () => now++)
  const result = Solver.solve(bag, things, { ms: 1 })
  partition(result)
  assert.equal(result.stats.tried, 0)
  assert.equal(result.timedOut, true)
  assert.deepEqual(result.plan, [])
  assert.deepEqual(result.left.sort(), ['shoeL', 'sock1'])
  assert.deepEqual(result.parts.pockets.map(p => p.id), ['lap'])
})

test('a yield can consume the remaining budget without losing the completed candidate', t => {
  let now = 0
  t.mock.method(performance, 'now', () => now)
  const run = Solver.search(bag, things, { ms: 1 })
  assert.equal(run.next().done, false)
  now = 1
  const end = run.next()
  assert.equal(end.done, true)
  const result = Solver.finish(end.value)
  assert.equal(result.stats.tried, 1)
  assert.equal(result.plan.length, 1)
  assert.equal(result.parts.nested.length, 1)
  partition(result)
})

test('a restart cannot continue evaluating after its yield exhausts the budget', t => {
  let now = 0
  t.mock.method(performance, 'now', () => now)
  const run = Solver.search(bag, things, { ms: 10 })
  for (let k = 0; k < 10; k++) assert.equal(run.next().done, false)
  now = 2
  const restart = run.next()
  assert.equal(restart.value.stats.tried, 11)
  now = 10
  const end = run.next()
  assert.equal(end.done, true)
  assert.equal(end.value.stats.tried, 11)
  partition(Solver.finish(end.value))
})

test('zero budget does not silently start a default-length search', t => {
  let now = 0
  t.mock.method(performance, 'now', () => now += 1000)
  const result = Solver.solve(bag, things, { ms: 0 })
  assert.equal(result.stats.tried, 0)
  assert.equal(result.timedOut, true)
  partition(result)
})

test('an unplaced shoe cannot carry a sock, even after a completed search', t => {
  let now = 0
  t.mock.method(performance, 'now', () => now++)
  const result = Solver.solve({ ...bag, w: 20, d: 8, h: 25 }, things, { ms: 200 })
  partition(result)
  assert.deepEqual(result.left.sort(), ['shoeL', 'sock1'])
})

test('generator cancellation stops evaluation and leaves the next run independent', t => {
  let now = 0
  t.mock.method(performance, 'now', () => now++)
  const before = structuredClone(things)
  const run = Solver.search(bag, things, { ms: 100 })
  const { stats } = run.next().value
  assert.deepEqual(run.return(), { done: true, value: undefined })
  assert.equal(run.next().done, true)
  assert.equal(stats.tried, 1)
  const result = Solver.solve(bag, things, { ms: 100 })
  partition(result)
  assert.deepEqual(things, before)
})

test('empty and pocket-only requests need no search and do not time out', () => {
  for (const input of [[], [things[2]]]) {
    const result = Solver.solve(bag, input, { ms: 0 })
    partition(result, input)
    assert.equal(result.stats.tried, 0)
    assert.ok(!result.timedOut)
    assert.deepEqual(result.left, [])
  }
})
