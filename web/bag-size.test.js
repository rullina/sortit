import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { toPack } from './bag-input.js'
import { fit, loadOf, preview, request } from './bag-plan.js'
import { plannerSpecOf } from './bags.js'

const require = createRequire(import.meta.url)
const catalog = require('../packing/things.js'), solver = require('../packing/solver.js')
const small = { look: 'backpack', sizeMm: [200, 125, 250], massG: 400, limitG: 5000 }
const rigid = (pack, sizeMm) => ({ id: 'u', label: 'Unit', massG: 70, soft: false, pack, sizeMm })
const shoe = { id: 'L', label: 'Shoe', pack: 'shoeL', massG: 360 }
const sock = { id: 'S', label: 'Sock', pack: 'sock1', massG: 60 }
const convert = item => toPack(item, catalog)

test.beforeEach(t => {
  let ticks = 0
  t.mock.method(performance, 'now', () => ++ticks)
})
function run(items, place = small) {
  const original = structuredClone(items)
  const input = request(items, convert), spec = plannerSpecOf(place, catalog.BAGS)
  const result = solver.solve(spec, input.things, { ms: 48, seed: 7 })
  const plan = preview(input, spec, result, solver)
  assert.deepEqual(items, original)
  assert.deepEqual([...plan.steps.map(s => s.id), ...plan.left].sort(), input.things.map(i => i.id).sort())
  return { plan, fit: fit(input, result), load: loadOf(input, place) }
}

for (const [pack, sizeMm] of [['phones', [251, 115, 62]], ['phones', [259, 119, 67]], ['tee1', [261, 103, 19]]]) {
  test(pack + ' cannot shrink a rigid ' + sizeMm[0] + ' mm edit into a 250 mm bag', () => {
    for (const source of [pack, null]) {
      const { plan, fit, load } = run([rigid(source, sizeMm)])
      assert.deepEqual(plan.left, ['u'])
      assert.deepEqual(plan.steps, [])
      assert.equal(fit, 'partial')
      assert.equal(load.total, 470)
    }
  })
}

test('rigid measurements can turn upright with no fold or squeeze', () => {
  for (const source of ['mic', 'phones', 'tee1', null]) {
    const { plan, fit } = run([rigid(source, [213, 63, 47])])
    assert.equal(fit, 'estimate')
    assert.equal(plan.steps[0].id, 'u')
    assert.ok(!plan.steps[0].fold && !plan.by.get('u').soft)
    const q = plan.layout.placed[0]
    assert.equal(plan.layout.items[q.i].shapes[q.si].turn[2], 0)
    assert.ok(Math.abs(q.zTop - q.z - 21.3) < 1e-5)
  }
  assert.deepEqual(convert(rigid(null, [13, 3, 1])).size, [1.3, 0.3, 0.1])
})

test('declining a cloth sample without a rigid size keeps the item unresolved and weighed', () => {
  const { plan, fit, load } = run([{ ...rigid('tee1', null), n: 2 }])
  assert.equal(fit, 'unknown')
  assert.deepEqual(plan.unknown, ['Unit × 2'])
  assert.equal(load.total, 540)
  assert.deepEqual(plan.steps, [])
})

for (const [name, pair] of [
  ['smaller host', [{ ...shoe, sizeMm: [100, 40, 30] }, sock]],
  ['longer child', [shoe, { ...sock, sizeMm: [310, 15, 10] }]],
  ['two resized children', [shoe, { ...sock, sizeMm: [90, 70, 20], n: 2 }]],
  ['rigid child', [shoe, { ...sock, soft: false, sizeMm: [90, 70, 20] }]]
]) {
  test(name + ' cannot use a sample shoe cavity', () => {
    const { plan } = run(pair, {})
    assert.deepEqual(plan.layout.nested, [])
    assert.equal(plan.steps.length, 1 + (pair[1].n || 1))
    assert.ok(Math.abs(plan.sits.kg - (360 + 60 * (pair[1].n || 1)) / 1000) < 1e-8)
  })
}

test('stock sock still nests in the stock shoe', () => {
  assert.deepEqual(run([shoe, sock], {}).plan.layout.nested, [{ id: 'S', host: 'L' }])
})

test('edited rigid samples preserve rotation limits, priority, protection and fallback mass', () => {
  const cam = convert({ ...rigid('cam', [150, 160, 110]), massG: null })
  assert.deepEqual(cam.lay, ['up', 'side'])
  assert.ok(cam.fragile && cam.must)
  assert.equal(cam.kg, 1.35)
  assert.equal(convert(rigid('phones', [251, 115, 62])).soon, true)
  assert.ok(convert({ ...sock, soft: true }).forms.length)
})
