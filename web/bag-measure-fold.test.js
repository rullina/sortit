import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { toPack } from './bag-input.js'
import { request, preview } from './bag-plan.js'
import { foldOf } from './bag-measure-fold.js'

const require = createRequire(import.meta.url)
const catalog = require('../packing/things.js'), solver = require('../packing/solver.js')
const shirt = { id: 'shirt', label: 'Shirt', pack: 'tee1' }
const box = h => ({ w: 20, d: 28, h, corner: 0, rtx: 0, rbx: 0, rty: 0, rby: 0 })

test.beforeEach(t => {
  let ticks = 0
  t.mock.method(performance, 'now', () => ++ticks)
})
function run(items, spec) {
  const input = request(items, i => toPack(i, catalog))
  const r = solver.solve(spec, input.things, { ms: 160, seed: 7 })
  const plan = preview(input, spec, r, solver)
  return { plan, r, folds: plan.steps.map(s => foldOf(plan, s)) }
}

test('a turned shirt uses the replayed footprint and volume change, not the pressure dial', () => {
  const { plan, r, folds } = run([shirt], box(1.4))
  assert.equal(folds.length, 1)
  assert.ok(plan.steps[0].fold)
  const t = plan.by.get(shirt.id), target = solver.squeeze(t, r.p)
  const reduction = Math.round(100 * (1 - target / t.volume))
  assert.ok(reduction > 0 && reduction < Math.round(r.p * 100))
  assert.deepEqual(folds[0], { mode: 'fold', width: 20, depth: 28, reduction })
  assert.equal(run([shirt], box(2.1)).folds[0].reduction, 0)
})

test('a nested sock has no simulated fold, a protected case has no compression guidance', () => {
  const shoe = { id: 'shoe', label: 'Shoe', pack: 'shoeL' }
  const sock = { id: 'sock', label: 'Sock', pack: 'sock1' }
  const nested = run([shoe, sock], catalog.BAGS.backpack)
  assert.deepEqual(nested.plan.steps.map(s => s.id), ['sock', 'shoe'])
  assert.deepEqual(nested.folds, [{ mode: 'nested' }, null])
  const protectedItem = { ...shirt, fragile: true, soft: true, envelopeMm: [80, 90, 80], rotation: 'fixed' }
  const spec = { ...catalog.BAGS.backpack, innerMm: [150, 140, 100], clearOpeningMm: [100, 100] }
  const { plan, folds } = run([protectedItem], spec)
  assert.deepEqual(folds, [null])
  assert.ok(!plan.steps[0].fold)
  assert.deepEqual(run([{ ...shirt, fragile: true }], catalog.BAGS.backpack).folds, [])
})
