import test from 'node:test'
import assert from 'node:assert/strict'
import exhibits from './space.mjs'

const [walk, sight, sweep, cable, shelf] = exhibits
const run = (item, ...actions) => item.view(actions.reduce(item.step, item.initial))

test('all 28 states have repeatable controls and a distinct finding after every action', () => {
  assert.deepEqual(exhibits.map(item => item.id), ['11', '12', '13', '14', '15'])
  const counts = exhibits.map(item => {
    const states = [item.initial]
    for (const state of states) {
      assert.ok(states.length < 10)
      Object.freeze(state)
      const v = item.view(state)
      for (const field of [item.title, item.question, item.limit, v.art, v.result, v.detail]) {
        assert.ok(typeof field === 'string' && field.length)
        assert.doesNotMatch(field, /undefined|NaN|Infinity/)
      }
      assert.ok(v.actions.length >= 2 && v.actions.length <= 4)
      assert.doesNotMatch(v.art, /<svg|<script|href=|on\w+=/)
      for (const [, size] of v.art.matchAll(/font-size="(\d+)"/g)) assert.ok(Number(size) >= 16)
      for (const { id, label } of v.actions) {
        assert.ok(id && label)
        const next = item.step(state, id)
        assert.notEqual(next, state)
        assert.deepEqual(next, item.step(state, id))
        assert.notEqual(item.view(next).art, v.art)
        assert.notEqual(item.view(next).result, v.result)
        if (!states.some(other => JSON.stringify(other) === JSON.stringify(next))) states.push(next)
      }
      assert.deepEqual(v, item.view(state))
    }
    return states.length
  })
  assert.deepEqual(counts, [4, 4, 6, 8, 6])
})

test('11 · removing the last crossing prevents a direct fallback through the wall', () => {
  assert.equal(run(walk).result, '8 m via north · 2 open')
  assert.equal(run(walk, 'north').result, '14 m via south · 1 open')
  assert.equal(run(walk, 'north', 'south').result, 'Both routes blocked')
  assert.equal(run(walk, 'north', 'south', 'north').result, '8 m via north · 1 open')
})

test('12 · compare the shadow against independently integrated visible floor strips', () => {
  // Before the screen the whole floor is visible. Past it, side strips taper to zero.
  for (const [actions, visible] of [
    [[], 15 + 4.5 * 3 / 2], [['far'], 25 + 5 * 2],
    [['wide'], 15 + 0.75 / 2], [['wide', 'far'], 25 + 1.25 / 2]
  ]) {
    assert.equal(run(sight, ...actions).result, 'About ' + Math.round(2 * visible) + '% visible')
  }
})

test('13 · both end poses miss the stool while the swing hits, touches or clears it', () => {
  for (const [i, distance] of [96, 108, 122].entries()) {
    const moves = Array(i).fill('move')
    assert.ok(distance / Math.sqrt(2) > 18)
    assert.equal(run(sweep, ...moves).result, ['12 cm overlap', 'Exact contact at 45°', '14 cm gap'][i])
    // At 30° the nearest point is the tip. Check its distance by the cosine rule.
    const gap = Math.sqrt(90 ** 2 + distance ** 2 - 180 * distance * Math.cos(Math.PI / 12)) - 18
    assert.equal(run(sweep, ...moves, 'half').result, Number(gap.toFixed(1)) + ' cm gap')
  }
})

test('14 · reach, loop reserve and equality are separate cases', () => {
  assert.equal(run(cable).result, '30 cm beyond the loop')
  assert.match(run(cable, 'extra').detail, /reaches B but loses loop/)
  assert.equal(run(cable, 'extra').result, '10 cm short')
  assert.match(run(cable, 'south').detail, /ends before B/)
  const short = run(cable, 'south')
  assert.match(short.art, /M80 87V219H440V171"/)
  assert.match(short.art, /M440 171V111"[^>]+stroke-dasharray="5 8"/)
  assert.match(short.detail, /50 cm.*20 cm/)
  assert.match(run(cable, 'extra').art, /M80 87V39H440V111"/)
  assert.doesNotMatch(run(cable, 'south', 'long').art, /stroke-dasharray="5 8"/)
  assert.equal(run(cable, 'south', 'long').result, 'Exactly enough for the loop')
  assert.equal(run(cable, 'south', 'long', 'extra').result, '40 cm short')
})

test('15 · independently advance to the next slot after each divider', () => {
  for (const [i, pitch] of [10, 15, 5].entries()) {
    for (const thickness of [2, 4]) {
      let x = 0
      for (const width of [22, 31, 17]) {
        x += width + thickness
        while (x % pitch) x++
      }
      const waste = x - 70 - thickness * 3
      const { art, result } = run(shelf, ...Array(i).fill('pitch'), ...(thickness === 4 ? ['thick'] : []))
      assert.match(art, /M405 62V234/)
      assert.equal(result, x > 90 ? (x - 90) + ' cm over · ' + waste + ' cm trapped'
        : waste + ' cm trapped · ' + (90 - x) + ' cm free')
    }
  }
  assert.equal(run(shelf, 'pitch').result, '15 cm over · 29 cm trapped')
})
