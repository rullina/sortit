import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { toPack } from './bag-input.js'
import { preview, request } from './bag-plan.js'

const require = createRequire(import.meta.url)
const catalog = require('../packing/things.js'), solver = require('../packing/solver.js')

test('a first-use sock gets its own placement, stock and first-use shoes still nest ordinary socks', t => {
  let ticks = 0
  t.mock.method(performance, 'now', () => ++ticks)
  for (const flag of ['control', 'host', 'child']) {
    const items = [
      { id: 'host', label: 'Shoe', pack: 'shoeL', soon: flag === 'host' },
      { id: 'child', label: 'Sock', pack: 'sock1', soft: true, soon: flag === 'child' },
      { id: 'top', label: 'Box', sizeMm: [50, 40, 20], massG: 100 }
    ]
    const input = request(items, i => toPack(i, catalog))
    const spec = catalog.BAGS.backpack
    const result = solver.solve(spec, input.things, { ms: 48, seed: 7 })
    const plan = preview(input, spec, result, solver)
    assert.deepEqual(plan.steps.map(s => s.id).sort(), ['child', 'host', 'top'])
    assert.deepEqual(plan.left, [])
    assert.deepEqual(plan.layout.nested, flag === 'child' ? [] : [{ id: 'child', host: 'host' }])
    if (flag === 'child') assert.ok(plan.layout.placed.some(q => plan.layout.items[q.i].id === 'child'))
  }
})
