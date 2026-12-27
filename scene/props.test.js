import { test } from 'node:test'
import assert from 'node:assert/strict'
import { placement, sharedPiece, linkPoint, focusElevation } from './props/siting.js'
import { BUILD, sizeOf } from './furniture.js'

test('a shared cabinet, missing slot or room cannot confer a shelf', () => {
  const F = {}, a = { F }, b = { F }
  const rooms = new Map([['studio', {}]])
  const slots = new Map([['s03', [a]], ['cab', [a, b]], ['studio', [a]]])
  assert.equal(placement('s03', slots, rooms), a)
  for (const id of ['cab', 'studio', 'missing']) assert.equal(placement(id, slots, rooms), null)
  assert.equal(sharedPiece([a, b]), F)
  assert.equal(sharedPiece([a, { F: {} }]), null)
  assert.equal(sharedPiece([]), null)
})

test('a schematic connection needs a visible body at both ends', () => {
  for (const spot of [null, { exact: true }, { exact: false, foot: {} }]) assert.equal(linkPoint(spot), null)
  const foot = { clone: () => ({ lerp: (p, t) => 0.74 + (p - 0.74) * t }) }
  const y = linkPoint({ exact: true, foot, p: 0.76 })
  assert.ok(y > 0.74 && y < 0.76)
})

test('look over the laptop only for small exact desk objects', () => {
  const target = { exact: true, foot: {}, F: { f: { type: 'desk' } }, size: 0.12 }
  assert.equal(focusElevation(target), 1.45)
  assert.equal(focusElevation({ ...target, size: 0.23 }), 0.62)
  assert.equal(focusElevation({ ...target, exact: false }), 0.5)
  assert.equal(focusElevation({ ...target, F: undefined }), 0.62)
})

test('the cabinet keeps the given shelf order, including single and shared shelves', () => {
  for (const shelves of [['lower', 'middle', 'upper'], ['only'], undefined]) {
    const f = { type: 'cabinet', place: 'cab', shelves, led: false }
    const slots = [], kit = { box() {}, slot: (...args) => slots.push(args) }
    BUILD.cabinet(kit, f, sizeOf(f))
    assert.deepEqual(slots.map(s => s[0]), shelves || Array(4).fill('cab'))
    assert.ok(slots.every((s, i) => s[4] > 0 && (!i || s[1][1] > slots[i - 1][1][1])))
  }
})
