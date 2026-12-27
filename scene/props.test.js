import { test } from 'node:test'
import assert from 'node:assert/strict'
import { placement, sharedPiece, linkPoint, focusElevation, laptopOpen } from './props/siting.js'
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

test('look over the lid for the desk surface and small exact desk objects', () => {
  const target = { exact: true, foot: {}, F: { f: { type: 'desk' } }, size: 0.12 }
  assert.equal(focusElevation(target), 1.45)
  assert.equal(focusElevation({ ...target, foot: undefined }), 1.25)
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

test('the bottom wardrobe shelf clears the bed without changing upper shelves', () => {
  const t = { exact: true, F: { f: { type: 'wardrobe', shelves: ['low', 'high'] } }, foot: { y: 0.12 } }
  assert.equal(focusElevation(t), 0.45)
  assert.equal(focusElevation({ ...t, foot: { y: 0.65 } }), 0.29)
  assert.equal(focusElevation({ ...t, p: { y: 1.2 } }), 0.88)
})

test('close the display lid only when the open model exceeds free height', () => {
  const item = Object.freeze({ look: 'laptop' })
  assert.equal(laptopOpen(item, 0.202, 1), true)
  assert.equal(laptopOpen(item, 0.2, 1), false)
  assert.equal(laptopOpen(item, 0.15, 0.6), true)
  assert.equal(laptopOpen({ ...item, sizeMm: [300, 220, 30] }, 0.25, 1), false)
  assert.equal(laptopOpen({ look: 'head' }, 0.05, 1), undefined)
})

test('a low freestanding item clears the storage partition without changing shelf or coarse focus', () => {
  const t = { exact: true, foot: { y: 0 }, p: { y: 0.13 } }
  const angle = focusElevation(t)
  const clearRun = (8.8325 - 8.42) / Math.sin(0.5)
  assert.ok(clearRun * Math.tan(angle) > 1.12)
  assert.equal(focusElevation({ ...t, p: { y: 1.35 } }), 0.88)
  assert.equal(focusElevation({ ...t, F: { f: { shelves: ['s03'] } } }), 0.29)
  assert.equal(focusElevation({ exact: false }), 0.5)
  assert.equal(focusElevation({ exact: true }), 0.62)
})

test('low floor destinations clear the wall without assigning a point to a coarse observation', () => {
  const spot = { exact: true, p: { y: 0 } }
  assert.equal(focusElevation(spot), 1.30)
  assert.equal(focusElevation({ ...spot, exact: false }), 0.5)
  assert.equal(focusElevation({ ...spot, p: { y: 0.4 } }), 0.62)
  assert.equal(focusElevation({ ...spot, F: { f: { type: 'desk' } } }), 1.25)
  assert.equal(focusElevation({ ...spot, foot: { y: 0 } }), 1.05)
})
