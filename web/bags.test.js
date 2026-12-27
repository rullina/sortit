import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { balance, kindOf, specOf, wrongSize } from './bags.js'
const { BAGS, THINGS, resolve } = createRequire(import.meta.url)('../packing/things.js'), Solver = createRequire(import.meta.url)('../packing/solver.js')

test('a measured bag keeps its kind and takes its own size', () => {
  const s = specOf({ look: 'backpack', sizeMm: [300, 160, 450] }, BAGS); assert.deepEqual([s.w, s.d, s.h, s.id], [30, 16, 45, 'backpack']); assert.ok(s.pockets.every(p => p.w <= 30)); assert.ok(s.rtx < BAGS.backpack.rtx)
  assert.equal(specOf({ look: 'suitcase' }, BAGS), BAGS.suitcase); assert.equal(specOf({ look: 'crate' }, BAGS).id, 'backpack'); assert.equal(specOf({ look: 'duffel', sizeMm: [1, 1, 1] }, BAGS), BAGS.duffel); assert.equal(kindOf(null), 'backpack')
  assert.match(wrongSize('backpack', [34, 220, 53]), /Толщина/); assert.equal(wrongSize('backpack', [34, 22, 53]), null)
})
test('the smallest and the largest allowed bags still work in the solver', () => {
  for (const [look, sizeMm] of [['backpack', [200, 80, 250]], ['backpack', [500, 400, 900]], ['suitcase', [300, 200, 120]], ['duffel', [250, 150, 150]], ['duffel', [1000, 500, 500]]]) {
    const spec = specOf({ look, sizeMm }, BAGS), r = Solver.solve(spec, THINGS.slice(0, 3).map(t => resolve(t, {})), { ms: 1500, seed: 1 }); assert.equal(r.plan.length + r.left.length + r.parts.pockets.length + r.parts.nested.length, 3, look)
  }
})
test('a heavy thing on one side or far from the back is noticed', () => {
  const s = BAGS.backpack; assert.deepEqual(balance(s, [{ kg: 3, x: 17, y: 18, z: 25 }]).bad, []); assert.equal(balance(s, []), null)
  assert.match(balance(s, [{ kg: 3, x: 30, y: 18, z: 25 }]).bad.join(), /справа/); assert.match(balance(s, [{ kg: 3, x: 17, y: 4, z: 48 }]).bad.join(), /от спины[^]*высоко/); assert.match(balance(BAGS.suitcase, [{ kg: 5, x: 45, y: 18, z: 10 }]).bad.join(), /ручки/)
})
