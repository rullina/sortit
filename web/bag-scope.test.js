import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { plannerSpecOf } from './bags.js'
import { toPack } from './bag-input.js'
import { fit, loadOf, preview, request } from './bag-plan.js'
import { clearance } from './bag-measure.js'

const require = createRequire(import.meta.url)
const catalog = require('../packing/things.js'), solver = require('../packing/solver.js')
const small = { look: 'backpack', sizeMm: [200, 100, 250], massG: 450 }
const fields = (prefix, size) => Object.fromEntries(size.map((v, i) => [prefix + 'WDH'[i], String(v)]))

test.beforeEach(t => {
  let ticks = 0
  t.mock.method(performance, 'now', () => ++ticks)
})

function check(target, innerMm, clearOpeningMm, expected, envelopeMm = [123, 45, 99], bag = small) {
  const front = target === 'front', measured = { innerMm, clearOpeningMm }
  const place = front ? { ...bag, pockets: [{ id: 'front', ...measured }] } : { ...bag, ...measured }
  const item = { id: 'u#1', label: 'Unit', sizeMm: [120, 40, 95], massG: 20 }
  const form = { target, rotation: 'xy', ...fields('case', envelopeMm), ...fields('inner', innerMm), ...fields('open', clearOpeningMm) }
  const declared = { ...item, envelopeMm, rotation: form.rotation, ...(front && { pocket: target }) }
  const original = structuredClone({ place, declared })
  const dialog = clearance(item, bag, form, catalog, solver)
  assert.equal(dialog.state, expected)
  const spec = plannerSpecOf(place, catalog.BAGS)
  const input = request([declared], i => toPack(i, catalog))
  const result = solver.solve(spec, input.things, { seed: 7, ms: 48 })
  const plan = preview(input, spec, result, solver)
  assert.equal(fit(input, result), expected)
  assert.deepEqual(plan.steps.map(s => s.id), expected === 'candidate' ? [item.id] : [])
  assert.deepEqual(plan.left, expected === 'candidate' ? [] : [item.id])
  assert.equal(loadOf(input, place).total, 470)
  assert.deepEqual({ place, declared }, original)
}

test('an unverified 220 mm front compartment cannot place a 210 mm case in a 200 mm bag', () => {
  check('front', [220, 80, 120], [220, 80], 'unknown', [210, 45, 99])
})

for (const target of ['front', 'main']) {
  for (const [field, n] of [['inner', 3], ['opening', 2]]) {
    for (let axis = 0; axis < n; axis++) {
      test(target + ' ' + field + ' axis ' + axis + ' exceeding the recorded bag by 1 mm is unresolved', () => {
        const inner = [190, 80, 120], opening = [190, 80]
        const size = field === 'inner' ? inner : opening
        size[axis] = small.sizeMm[axis] + 1
        check(target, inner, opening, 'unknown')
      })
    }
  }
  test(target + ' compares exact bounds, keeps aperture exclusions and never invents a bag measurement', () => {
    check(target, [200, 80, 120], [200, 80], 'candidate', [200, 45, 99])
    check(target, [200, 100, 250], [200, 100], 'candidate')
    check(target, [200, 80, 120], [199, 80], 'blocked', [200, 45, 99])
    check(target, [195, 80, 120], [200, 80], 'candidate', [190, 45, 99])
    check(target, [220, 80, 120], [220, 80], 'candidate', [210, 45, 99], { ...small, sizeMm: null })
  })
}
