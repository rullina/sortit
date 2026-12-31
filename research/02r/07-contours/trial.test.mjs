import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { generate, referenceCount, samples, side, variants } from './samples.mjs'
import { createMatcher } from './match.mjs'
import { openTrial } from './trial.mjs'

const blank = () => new Uint8ClampedArray(side * side * 4)
const match = createMatcher(Array.from({ length: referenceCount }, (_, i) => generate(i)))

test('explicit opt-in, undo, revoke, repeat and fresh session', () => {
  const trial = openTrial()
  assert.equal(trial.view().result, null)
  trial.choose(2, 1)
  assert.equal(trial.view().result, null)
  trial.optIn()
  assert.equal(trial.view().result.guess, 2)
  trial.choose(5, 2)
  trial.undo()
  const { pixels, result, canUndo } = trial.view()
  assert.deepEqual(result, match(pixels))
  assert.equal(canUndo, false)
  trial.reset()
  assert.deepEqual(trial.view(), openTrial().view())
  trial.choose(1, 3)
  assert.equal(trial.view().result, null)
  trial.optIn()
  assert.equal(trial.view().result.reason, 'unfamiliar')
  assert.equal(openTrial().view().result, null)
  assert.throws(() => trial.choose(-1, 0), RangeError)
  assert.throws(() => trial.choose(1, 8), RangeError)
  assert.throws(() => trial.choose(blank(), 0), RangeError)
})

test('reject malformed, empty, tiny and edge-clipped masks', () => {
  assert.throws(() => match(null), RangeError)
  assert.throws(() => match(new Uint8ClampedArray(16)), RangeError)
  assert.throws(() => createMatcher([blank(), generate(1)]))
  assert.equal(match(blank()).reason, 'unusable')
  assert.equal(match(generate(2, { scale: 0.05 })).reason, 'unusable')
  assert.equal(match(generate(1, { dx: 43 })).reason, 'unusable')
})

test('two similar shapes abstain, unknown roll rejected, identical toy outline fools matcher', () => {
  for (const i of [3, 4]) {
    assert.equal(match(generate(i)).reason, 'ambiguous')
    assert.equal(match(generate(i)).guess, null)
  }
  assert.equal(match(generate(5)).reason, 'unfamiliar')
  assert.notDeepEqual(generate(6), generate(0))
  const toy = match(generate(6))
  assert.equal(toy.guess, 0)
  assert.equal(toy.ranked[0].score, 1)
})

function counts(condition) {
  let correct = 0, wrong = 0, held = 0, color = 0, falseAccept = 0, top = 0
  for (const id of samples.keys()) {
    const result = match(generate(id, condition))
    assert.equal(result.ranked.length, referenceCount)
    if (id >= referenceCount) {
      if (result.guess !== null) falseAccept++
      continue
    }
    if (result.ranked[0].id === id) top++
    if (result.color === id) color++
    if (result.guess === null) held++
    else if (result.guess === id) correct++
    else wrong++
  }
  return [correct, wrong, held, falseAccept, color, top]
}

test('same generated pixels for both methods across 28 interactive cases', () => {
  assert.deepEqual(variants.map(counts), [
    [3, 0, 2, 1, 5, 5],
    [3, 0, 2, 1, 0, 5],
    [0, 0, 5, 0, 5, 2],
    [0, 0, 5, 0, 5, 2]
  ])
})

test('21 additional perturbations outside references and interactive views', () => {
  const extra = [
    { degrees: -6, scale: .8, dx: -8, dy: 4, tintShift: 2 },
    { degrees: 12, scale: 1.07, dx: 5, dy: 6, tintShift: 3 },
    { cut: 16, dx: -3, dy: -3, tintShift: 4 }
  ]
  assert.deepEqual(extra.map(counts), [
    [2, 0, 3, 1, 0, 4], [1, 0, 4, 0, 0, 4], [0, 0, 5, 0, 0, 2]
  ])
})

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8')
test('static surface restricts connections and excludes data capture and storage APIs', () => {
  const html = read('index.html')
  assert.match(html, /http-equiv="Content-Security-Policy"/)
  for (const rule of ["default-src 'none'", "connect-src 'none'", "form-action 'none'", "base-uri 'none'"]) {
    assert.ok(html.includes(rule))
  }
  assert.doesNotMatch(html, /<(input|form|iframe|video|object|embed)\b/i)
  const source = ['ui.mjs', 'samples.mjs', 'match.mjs', 'trial.mjs'].map(read).join('\n')
  assert.doesNotMatch(source, /\b(fetch|XMLHttpRequest|WebSocket|EventSource|WebTransport|RTCPeerConnection|sendBeacon|getUserMedia|clipboard|FileReader|localStorage|sessionStorage|indexedDB|cookie|serviceWorker|Worker|postMessage|eval)\b/)
  assert.doesNotMatch(source + html + read('style.css'), /https?:\/\//i)
})
