import test from 'node:test'
import assert from 'node:assert/strict'
import { fitRect } from '../../web/where-fit.js'

const item = Object.freeze([20, 10, 5])
const turn = Object.freeze({ rotate: true })

test('uses the total margin once per axis and reports unadjusted gaps', () => {
  assert.deepEqual(fitRect(item, [24, 13, 9], { margin: 2 }), {
    state: 'fits', rotated: false, gaps: [4, 3, 4], axis: 1, missing: []
  })
})

test('exact contact and equality to the reserve are tight', () => {
  assert.equal(fitRect(item, item).state, 'tight')
  assert.deepEqual(fitRect(item, [25, 14, 8], { margin: 3 }), {
    state: 'tight', rotated: false, gaps: [5, 4, 3], axis: 2, missing: []
  })
  assert.equal(fitRect(item, [25, 14, 8], { margin: 10 }).state, 'tight')
})

test('keeps fractional clearances and deficits without rounding', () => {
  const width = 20.000001
  const result = fitRect(item, [width, 11, 6])
  assert.equal(result.state, 'fits')
  assert.equal(result.gaps[0], width - 20)
  assert.equal(fitRect(item, [19.999999, 11, 6]).state, 'blocked')
})

test('turning is opt-in and leaves inputs, space axes and height intact', () => {
  const space = Object.freeze([12, 24, 8])
  assert.equal(fitRect(item, space).state, 'blocked')
  assert.deepEqual(fitRect(item, space, turn), {
    state: 'fits', rotated: true, gaps: [2, 4, 3], axis: 0, missing: []
  })
  assert.deepEqual(fitRect([5, 10, 20], [21, 21, 10], turn), {
    state: 'blocked', rotated: false, gaps: [16, 11, -10], axis: 2, missing: []
  })
})

test('prefers fits over tight, then the largest minimum clearance', () => {
  const space = [21, 25, 12]
  assert.equal(fitRect(item, space, { rotate: true, margin: 1 }).state, 'fits')
  assert.equal(fitRect(item, space, turn).rotated, true)
  assert.equal(fitRect(item, space, { rotate: true, margin: 5 }).rotated, true)
})

test('when both orientations fail, minimizes the worst deficit', () => {
  assert.deepEqual(fitRect(item, [8, 18, 9], turn), {
    state: 'blocked', rotated: true, gaps: [-2, -2, 4], axis: 0, missing: []
  })
})

test('a known deficit rules out a partial orientation, even with unknown height', () => {
  assert.deepEqual(fitRect(item, [15, 25, null]), {
    state: 'blocked', rotated: false, gaps: [-5, 15, null], axis: 0, missing: [2]
  })
  assert.deepEqual(fitRect(item, [15, 25, null], turn), {
    state: 'unknown', rotated: true, gaps: [5, 5, null], axis: null, missing: [2]
  })
})

test('ties on minimum gap favor fewer missing space axes', () => {
  assert.deepEqual(fitRect([null, 3, 4], [5, null, 6], turn), {
    state: 'unknown', rotated: true, gaps: [2, null, 2], axis: null, missing: [1]
  })
})

test('equivalent orientations retain the original, including with no measurements', () => {
  assert.equal(fitRect(item, [40, 50, 6], turn).rotated, false)
  assert.deepEqual(fitRect(item, [null, null, null], turn), {
    state: 'unknown', rotated: false, gaps: [null, null, null], axis: null, missing: [0, 1, 2]
  })
})

test('does not coerce invalid dimensions into evidence', () => {
  for (const value of [0, -1, NaN, Infinity, -Infinity, '30', true, {}, [], null, undefined]) {
    assert.deepEqual(fitRect(item, [value, 20, 10]), {
      state: 'unknown', rotated: false, gaps: [null, 10, 5], axis: null, missing: [0]
    })
    assert.equal(fitRect([20, value, 5], [25, 20, 10], turn).state, 'unknown')
  }
})

test('handles missing arrays, sparse sizes and oversized tuples', () => {
  for (const size of [undefined, null, 123, {}, '123', [], [1, 2, 3, 4]]) {
    assert.equal(fitRect(size, item, turn).state, 'unknown')
    assert.equal(fitRect(item, size, turn).state, 'unknown')
  }
  assert.deepEqual(fitRect(item, [25, 11]).missing, [2])
  assert.deepEqual(fitRect(item, [, 11, 8]).missing, [0])
})

test('invalid options cannot produce a positive recommendation', () => {
  for (const options of [null, false, [], 'turn', { rotate: 'false' },
    { margin: null }, { margin: -1 }, { margin: '1' }, { margin: NaN }, { margin: Infinity }]) {
    assert.equal(fitRect(item, [25, 20, 10], options).state, 'unknown')
  }
})
