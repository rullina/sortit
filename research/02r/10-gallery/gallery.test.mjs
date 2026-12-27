import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

const groups = ['find', 'carry', 'space', 'time']
const local = path => new URL(path, import.meta.url)
const missing = groups.filter(group => !existsSync(local(group + '.mjs')))
const pending = missing.length ? 'Waiting for ' + missing.join(', ') : false

test('local entry, restrictive policy, live findings and keyboard targets', () => {
  const html = readFileSync(local('index.html'), 'utf8')
  for (const token of ["default-src 'none'", "form-action 'none'", "base-uri 'none'",
    'data-result', 'data-art', 'data-reset', 'role="status"', 'tabindex="-1"',
    'aria-keyshortcuts="ArrowLeft"', 'aria-keyshortcuts="ArrowRight"']) assert.ok(html.includes(token), token)
  assert.deepEqual([...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(m => m[1]),
    ['data:,', './gallery.css', './gallery.mjs'])
  const css = readFileSync(local('gallery.css'), 'utf8')
  assert.doesNotMatch(css, /@import|url\s*\(/i)
  assert.match(css, /:focus-visible/)
})

function text(value) {
  assert.equal(typeof value, 'string')
  assert.ok(value.trim().length)
  assert.doesNotMatch(value, /\b(?:NaN|Infinity|undefined)\b/)
}

function inspect(view) {
  for (const field of ['result', 'detail', 'art']) text(view[field])
  assert.match(view.art, /<\w/)
  assert.doesNotMatch(view.art, /<\s*(?:svg|script|style|image|foreignObject|a)\b|\s(?:on\w+|(?:xlink:)?href|style)\s*=|url\(\s*[^#]/i)
  assert.ok(Array.isArray(view.actions) && view.actions.length >= 2 && view.actions.length <= 4)
  assert.equal(new Set(view.actions.map(a => a.id)).size, view.actions.length)
  for (const action of view.actions) {
    text(action.id)
    text(action.label)
    if ('disabled' in action) assert.equal(typeof action.disabled, 'boolean')
  }
}

for (const [i, name] of groups.entries()) {
  test(name + ' • five independent interactive drawings', { skip: missing.includes(name) }, async () => {
    const { default: items } = await import('./' + name + '.mjs')
    assert.equal(items.length, 5)
    for (const [offset, item] of items.entries()) {
      assert.equal(item.id, String(i * 5 + offset + 1).padStart(2, '0'))
      for (const key of ['title', 'question', 'limit']) text(item[key])
      const seed = structuredClone(item.initial)
      const initial = item.view(item.initial)
      inspect(initial)
      assert.ok(!initial.actions[0].disabled)
      const seen = [seed]
      for (let n = 0; n < Math.min(12, seen.length); n++) {
        const state = seen[n]
        const snapshot = structuredClone(state)
        const view = item.view(state)
        inspect(view)
        for (const action of view.actions.filter(a => !a.disabled)) {
          const next = item.step(state, action.id)
          assert.notEqual(next, state)
          assert.deepEqual(next, item.step(state, action.id))
          assert.deepEqual(state, snapshot)
          const changed = item.view(next)
          inspect(changed)
          if (n === 0 && action.id === initial.actions[0].id) {
            assert.notEqual(changed.result, initial.result, item.title)
            assert.notEqual(changed.art, initial.art, item.title)
          }
          if (!seen.some(other => JSON.stringify(other) === JSON.stringify(next))) seen.push(next)
        }
      }
      assert.ok(seen.length >= 3, item.title)
      assert.deepEqual(seed, item.initial)
      assert.deepEqual(initial, item.view(item.initial))
    }
  })
}

test('twenty unique routes, wraparound and invalid fragment recovery', { skip: pending }, async () => {
  const { exhibits, indexFor, neighbor } = await import('./gallery.mjs')
  assert.equal(exhibits.length, 20)
  assert.equal(new Set(exhibits.map(e => e.title)).size, 20)
  assert.equal(new Set(exhibits.map(e => e.question)).size, 20)
  for (const [i, item] of exhibits.entries()) assert.equal(indexFor('#' + item.id), i)
  for (const hash of ['', '#00', '#2', '#21', '#20x', '#NaN', '#%20']) assert.equal(indexFor(hash), 0)
  assert.equal(neighbor(0, -1), '20')
  assert.equal(neighbor(19, 1), '01')
  assert.equal(neighbor(4, 1), '06')
})

test('isolated state, undo, reset and a 30-step history cap', { skip: pending }, async () => {
  const { exhibits, trial } = await import('./gallery.mjs')
  for (const item of exhibits) {
    const a = trial(item)
    const b = trial(item)
    const initial = b.view()
    const id = initial.actions[0].id
    a.change(id)
    assert.notDeepEqual(a.view(), initial)
    assert.deepEqual(b.view(), initial)
    a.undo()
    a.undo()
    assert.deepEqual(a.view(), initial)
    a.change(id)
    a.reset()
    assert.deepEqual(a.view(), initial)
    assert.equal(a.canUndo(), false)
  }
  const sequence = trial(exhibits[0])
  for (let i = 0; i < 32; i++) sequence.change(sequence.view().actions.find(a => !a.disabled).id)
  for (let i = 0; i < 30; i++) sequence.undo()
  assert.equal(sequence.canUndo(), false)
})
