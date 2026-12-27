const test = require('node:test')
const assert = require('node:assert/strict')
const { BAGS, THINGS, resolve } = require('./things.js')
const Solver = require('./solver.js')

const things = ['shoeL', 'sock1', 'lap'].map(id => resolve(THINGS.find(t => t.id === id)))
const ms = 2600

// After nine comparisons, the seeding cutoff and loop guard both read 2599.
// Expire on the fraction read or immediately before decoding the next layout.
for (const [stage, jump, at] of [['fraction', 3, ms + 1], ['decode', 4, ms]]) {
  test(`expiry at the ${stage} check keeps the nine completed attempts`, t => {
    let reads = 0, delayed = false
    t.mock.method(performance, 'now', () => !delayed ? 0 : ++reads < jump ? ms - 1 : at)
    const run = Solver.search(BAGS.backpack, things, { ms, seed: 7 })
    let best
    for (let i = 0; i < 9; i++) best = run.next().value.best
    delayed = true
    const end = run.next()
    assert.equal(end.value.stats.tried, 9)
    assert.equal(end.done, true)
    assert.ok(reads >= jump)
    assert.equal(end.value.best, best)
    const { plan, parts, left } = Solver.finish(end.value)
    assert.deepEqual(plan.map(q => parts.main[q.i]), ['shoeL'])
    assert.deepEqual(parts.nested, [{ id: 'sock1', host: 'shoeL' }])
    assert.deepEqual(parts.pockets.map(p => p.id), ['lap'])
    assert.deepEqual(left, [])
  })
}
