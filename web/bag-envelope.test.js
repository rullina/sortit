import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { toPack } from './bag-input.js'
import { fit, loadOf, preview, request, status } from './bag-plan.js'
import { searchLane } from './bag-search.js'
import { plannerSpecOf as specOf } from './bags.js'

const require = createRequire(import.meta.url)
const { packing: p, asset } = require('../contracts/v1/room-trip.json')
const Catalog = require('../packing/things.js'), Solver = require('../packing/solver.js')
const item = { id: p.item, label: 'G01', pack: 'head', sizeMm: asset.sizeMm, massG: p.massG,
  envelopeMm: p.envelopeMm, pocket: p.pocket, rotation: p.rotation }
const compartment = { innerMm: p.innerMm, clearOpeningMm: p.clearOpeningMm }
const bag = (edit = {}) => ({ look: 'backpack', pockets: [{ id: p.pocket, ...compartment, ...edit }] })
const convert = i => toPack(i, Catalog)
test('06L raw 201 mm prism cannot use a 200 mm grid, including replay', () => {
  const spec = { w: 20, d: 10, h: 10, corner: 0, rbx: 0, rby: 0, rtx: 0, rty: 0 }
  const box = w => ({ id: 'box', kg: 0.02, lay: ['up'], prims: [{ c: [0, 0, 0], h: [w / 20, 5, 5] }] })
  const trial = w => Solver.solve(spec, [box(w)], { ms: 30, seed: 7 })
  const exact = trial(200)
  assert.equal(exact.plan.length, 1)
  assert.deepEqual(trial(201).left, ['box'])
  const replay = Solver.replay(Solver.makeBag(spec), Solver.prepare([box(201)]), exact.plan, 0)
  assert.deepEqual(replay.placed, [])
})

test('ordinary bag sizes and protected dimensions never round down a 201 mm item to 200', () => {
  const place = { look: 'backpack', sizeMm: [200, 100, 250] }
  const box = { id: 'box', label: 'Box', sizeMm: [201, 50, 201] }
  assert.equal(run(place, [{ ...box, sizeMm: [200, 50, 200] }]).fit, 'estimate')
  assert.equal(run(place, [box]).fit, 'partial')
  const measured = { innerMm: [200, 100, 100], clearOpeningMm: [200, 100] }
  const fixed = { ...box, rotation: 'fixed', envelopeMm: [201, 100, 100] }
  assert.equal(run({ sizeMm: measured.innerMm }, [{ ...box, sizeMm: fixed.envelopeMm }]).fit, 'unknown')
  assert.equal(run({ sizeMm: [200, null, 250] }, [box]).fit, 'unknown')
  // Both old declarations contradict the bare 201 mm height. Neither proves clearance.
  assert.equal(run(measured, [fixed]).fit, 'unknown')
  assert.equal(run(measured, [box]).fit, 'unknown')
  assert.equal(run(measured, [{ ...fixed, envelopeMm: [200, 100, 100] }]).fit, 'unknown')
  // Keep the 1 mm exclusion and exact-edge control with a consistent bare measurement.
  const valid = { ...fixed, sizeMm: [200, 50, 100] }
  assert.equal(run(measured, [valid]).fit, 'blocked')
  assert.equal(run(measured, [{ ...valid, envelopeMm: [200, 100, 100] }]).fit, 'candidate')
})

test('bare dimensions must fit the case on corresponding axes before any xy turn', () => {
  for (const front of [true, false]) {
    const measured = { innerMm: [110, 104, 84], clearOpeningMm: [54, 100] }
    const place = front ? bag(measured) : measured
    const unit = { id: 'optic', label: 'Optic', massG: 217, fragile: true,
      envelopeMm: [93, 47, 57], rotation: 'xy', ...(front && { pocket: p.pocket }) }
    for (const sizeMm of [[94, 45, 56], [101, 45, 56], [90, 45, 85], [90, 45], [90, null, 56], [45, 90, 56]]) {
      const { plan, input, fit } = run(place, [{ ...unit, sizeMm }])
      assert.equal(fit, 'unknown')
      assert.deepEqual(plan.steps, [])
      assert.deepEqual(input.unknown, [unit.label])
      assert.deepEqual(input.protection, [unit.label])
      assert.equal(input.mass.known, 217)
    }
    for (const sizeMm of [null, [90, 45, 56], unit.envelopeMm]) {
      assert.equal(run(place, [{ ...unit, sizeMm }]).fit, 'candidate')
      assert.equal(run(place, [{ ...unit, sizeMm, rotation: 'fixed' }]).fit, 'blocked')
    }
  }
})
test.beforeEach(t => {
  let ticks = 0
  t.mock.method(performance, 'now', () => ++ticks)
})
function run(place, items = [item]) {
  const input = request(items, convert), spec = specOf(place, Catalog.BAGS)
  const r = Solver.solve(spec, input.things, { ms: 30, seed: 7 })
  const plan = preview(input, spec, r, Solver)
  assert.deepEqual([...plan.steps.map(s => s.id), ...r.left].sort(), input.things.map(i => i.id).sort())
  return { state: status(input, r), fit: fit(input, r), plan, r, spec, input }
}

test('v1 protected G01 uses neither the visual proxy nor the catalogue sample', () => {
  const before = structuredClone(item)
  const yes = run(bag()), no = run(bag({ clearOpeningMm: p.narrowOpeningMm }))
  assert.deepEqual([yes.fit, no.fit], p.expected)
  assert.equal(yes.plan.kg, 0.23)
  assert.deepEqual(yes.r.parts.pockets[0].sizeMm, p.envelopeMm)
  assert.equal(yes.r.parts.pockets[0].pocket, p.pocket)
  assert.deepEqual(no.r.left, [p.item])
  assert.deepEqual(no.r.parts.main, [])
  assert.deepEqual(no.plan.steps, [])
  assert.deepEqual(item, before)
})

test('each opening and interior axis accepts equality and blocks a 1 mm deficit', () => {
  for (const [key, size] of [['clearOpeningMm', [80, 90]], ['innerMm', [80, 90, 80]]]) {
    assert.equal(run(bag({ [key]: size })).fit, 'candidate')
    for (let j = 0; j < size.length; j++) {
      const smaller = size.map((v, i) => v - (i === j))
      assert.equal(run(bag({ [key]: smaller })).fit, 'blocked')
    }
  }
  const turn = bag({ clearOpeningMm: [90, 80] })
  assert.equal(run(turn).fit, 'blocked')
  const xy = run(turn, [{ ...item, rotation: 'xy' }])
  assert.equal(xy.fit, 'candidate')
  assert.deepEqual(xy.r.parts.pockets[0].sizeMm, [90, 80, 80])
})

test('missing or malformed constraints cannot use a sample, switch pocket or fall back to main', () => {
  for (const key of ['clearOpeningMm', 'innerMm']) {
    for (const value of [undefined, null, '90', [], ['80', 100], [81.1, 100], [Infinity, 100], [80, 90, -1]]) {
      assert.equal(run(bag({ [key]: value })).fit, 'unknown')
    }
  }
  for (const place of [{}, { pockets: null }, { pockets: {} }, { pockets: [null] },
    { pockets: [...bag().pockets, ...bag().pockets] }, bag({ id: 'side' })]) assert.equal(run(place).fit, 'unknown')
  for (const edit of [{ envelopeMm: null }, { envelopeMm: [80, 90] }, { envelopeMm: [80, 90, 0] },
    { rotation: null }, { rotation: 'any' }, { pocket: '' }, { pocket: 'side' }]) {
    assert.equal(run(bag(), [{ ...item, ...edit }]).fit, 'unknown')
  }
  const sample = { id: 'bank', pack: 'bank', label: 'Battery' }
  assert.equal(run({}, [sample]).fit, 'estimate')
  assert.equal(run(bag(), [sample]).fit, 'unknown')
  assert.equal(run(bag(), [{ ...item, n: 2 }]).fit, 'partial')
})

test('main aperture preserves sub-centimetre sizes, fixed turns and exact edges', () => {
  const { pocket, ...main } = item
  const odd = { ...main, envelopeMm: [81, 89, 79] }
  const place = { innerMm: [81, 89, 79], clearOpeningMm: [81, 89] }
  const yes = run(place, [odd])
  assert.equal(yes.fit, 'candidate')
  assert.equal(yes.plan.layout.placed[0].w, 8.1)
  assert.equal(run({ ...place, clearOpeningMm: [80, 89] }, [odd]).fit, 'blocked')
  assert.equal(run({ ...place, innerMm: [81, 89, 78] }, [odd]).fit, 'blocked')
  assert.equal(run({ ...place, innerMm: null }, [odd]).fit, 'unknown')
  const xy = run({ ...compartment, clearOpeningMm: [89, 81] }, [{ ...odd, rotation: 'xy' }])
  assert.equal(xy.fit, 'candidate')
  assert.equal(xy.plan.layout.placed[0].w, 8.9)
  const zero = Solver.solve(yes.spec, yes.input.things, { ms: 0 })
  assert.equal(fit(yes.input, zero), 'timeout')
  assert.deepEqual(zero.left, [item.id])
})

test('bag and comparison searches invalidate the cached candidate when an opening changes', async () => {
  const input = request([item], convert), lane = searchLane(() => { throw Error('flat') }, Solver)
  const check = async place => fit(input, await lane.solve(specOf(place, Catalog.BAGS), input.things, 50))
  assert.equal(await check(bag()), 'candidate')
  assert.equal(await check(bag({ clearOpeningMm: p.narrowOpeningMm })), 'blocked')
  assert.equal(await check(bag({ clearOpeningMm: null })), 'unknown')
  assert.equal(await check(bag()), 'candidate')
})

test('the gross mass includes all requested copies, unplaced items and the empty bag', () => {
  const place = { ...bag(), massG: 500, limitG: 960 }
  const { input, plan } = run(place, [{ ...item, n: 2 }])
  assert.equal(plan.left.length, 1)
  assert.equal(loadOf(input, place).state, 'within')
  assert.equal(loadOf(input, place).total, 960)
  assert.equal(loadOf(input, { ...place, limitG: 959 }).state, 'over')
  assert.equal(loadOf(input, { ...place, massG: null }).state, 'unknown')
  assert.equal(loadOf(input, { ...place, limitG: -1 }).state, 'unrated')
  const unknown = request([{ id: 'u', label: 'Unit', massG: 461 }], convert)
  assert.equal(loadOf(unknown, place).state, 'over')
  for (const massG of [null, '100', -1, Infinity, NaN]) {
    const estimated = request([{ ...item, massG }], convert)
    assert.equal(loadOf(estimated, place).state, 'unknown')
    assert.equal(loadOf(estimated, { ...place, limitG: 600 }).state, 'estimated-over')
  }
})

test('fragile soft items require a protected case. Unrelated clothes still fold', () => {
  const base = { id: 'x', label: 'Unit', fragile: true, sizeMm: [80, 90, 80] }
  for (const pack of [null, 'cam', 'stand']) assert.equal(convert({ ...base, pack }).fragile, true)
  for (const soft of [{ ...base, soft: true }, { ...base, pack: 'sock1' }]) {
    const result = run({}, [soft])
    assert.equal(result.fit, 'unknown')
    assert.deepEqual(result.plan.steps, [])
    assert.deepEqual(result.input.protection, [base.label])
  }
  const protectedCase = run(bag(), [{ ...item, soft: true, fragile: true }])
  assert.equal(protectedCase.fit, 'candidate')
  assert.ok(!protectedCase.plan.steps[0].fold)
  const towel = convert({ ...base, soft: true, fragile: false })
  assert.ok(!towel.needsCase && towel.forms.length)
})

test('balance includes nested mass at the host and centres measured main cases', () => {
  const nested = run({}, [{ id: 'a', label: 'Shoe', pack: 'shoeL', massG: 300 },
    { id: 'b', label: 'Sock', pack: 'sock1', massG: 200 }])
  assert.equal(nested.r.parts.nested.length, 1)
  assert.equal(nested.plan.sits.kg, 0.5)
  const { pocket, ...main } = item
  const { plan, spec } = run({ innerMm: p.innerMm, clearOpeningMm: [80, 90] }, [main])
  assert.ok(Math.abs(plan.sits.at[0] - spec.w / 2) < 1e-8)
  assert.ok(Math.abs(plan.sits.at[1] - spec.d / 2) < 1e-8)
})
