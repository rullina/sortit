import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { clearance } from './bag-measure.js'

const require = createRequire(import.meta.url)
const { packing: p, items } = require('../contracts/v1/room-trip.json')
const catalog = require('../packing/things.js'), solver = require('../packing/solver.js')
const head = { ...items.find(i => i.id === p.item), pack: 'head' }
const bag = { id: 'bag', look: 'backpack' }
const form = {
  target: p.pocket, rotation: p.rotation,
  caseW: '80', caseD: '90', caseH: '80',
  innerW: '150', innerD: '140', innerH: '100', openW: '100', openD: '100'
}
const check = (changes, item = head, place = bag) => clearance(item, place, { ...form, ...changes }, catalog, solver)

test('v1 measured G01 can be tried independently of the stand, sample size or trip', () => {
  const before = structuredClone([head, bag, form])
  const yes = check({}), no = check({ openW: String(p.narrowOpeningMm[0]) })
  assert.deepEqual([yes.state, no.state], p.expected)
  assert.deepEqual(yes.size, p.envelopeMm)
  assert.equal(yes.tight, false)
  assert.deepEqual([head, bag, form], before)
})

test('front and main checks use exact edges, explicit turns and never tilt or compress', () => {
  const item = { ...head, soft: true, fragile: true, n: 2, pocket: 'side', pack: 'tee1' }
  for (const target of ['front', 'main']) {
    const equal = { target, innerW: '80', innerD: '90', innerH: '80', openW: '80', openD: '90' }
    assert.deepEqual(check(equal, item), { state: 'candidate', size: p.envelopeMm, turned: false, tight: true })
    for (const key of ['innerW', 'innerD', 'innerH', 'openW', 'openD']) {
      assert.equal(check({ ...equal, [key]: String(+equal[key] - 1) }, item).state, 'blocked')
    }
    const swap = { target, openW: '90', openD: '80' }
    assert.equal(check(swap, item).state, 'blocked')
    assert.deepEqual(check({ ...swap, rotation: 'xy' }, item),
      { state: 'candidate', size: [90, 80, 80], turned: true, tight: true })
    assert.equal(check({ target, rotation: 'xy', caseH: '101' }, item).state, 'blocked')
    assert.equal(check({ target, caseW: '201', innerW: '200', openW: '201' }, item).state, 'blocked')
  }
})

test('missing, malformed and contradicting measurements never inherit catalogue defaults', () => {
  for (const key of Object.keys(form)) {
    for (const value of [null, '', ' ', undefined, '1e2', '1.1', '1001', '.5', '-1', '0', '90 mm', 90]) {
      assert.equal(check({ [key]: value }).state, 'unknown', key + ' ' + value)
    }
  }
  assert.equal(check({}, null).reason, 'choice')
  assert.equal(check({}, head, null).reason, 'choice')
  assert.equal(check({ target: 'side' }).reason, 'choice')
  assert.equal(check({ rotation: 'any' }).reason, 'choice')
  for (const sizeMm of [[81, 70, 70], [80, 91, 80], [80, 90, 81], [null, 30, 60]]) {
    assert.equal(check({}, { ...head, sizeMm }).reason, 'case')
  }
  for (const target of ['front', 'main']) {
    const place = { ...bag, sizeMm: [200, 140, 250] }
    for (const edit of [{ innerW: '201' }, { innerD: '141' }, { innerH: '251' }, { openW: '201' }, { openD: '141' }]) {
      assert.equal(check({ target, ...edit }, head, place).reason, 'bag')
    }
    assert.equal(check({ target }, head, { ...bag, sizeMm: [200, 140, 100] }).reason, 'bag')
  }
})

test('a protected trial uses the production aperture rule without compression, nesting or layout search', () => {
  let calls = 0
  const trial = { solveParts(spec, things) {
    calls++
    assert.equal(things.length, 1)
    assert.deepEqual(things[0].envelopeMm, p.envelopeMm)
    assert.ok(!things[0].soft && !things[0].nests && !things[0].forms)
    return solver.solveParts(spec, things)
  } }
  assert.equal(clearance({ ...head, pack: 'sock1', soft: true, n: 100 }, bag, form, catalog, trial).state, 'candidate')
  assert.equal(calls, 1)
})
