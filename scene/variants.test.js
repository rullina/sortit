import test from 'node:test'
import assert from 'node:assert/strict'
import { freeName, sameLook, variantsOf } from './variants.js'

const ev = (id, kind, o) => ({ id, kind, at: `2026-01-01T00:00:0${id}Z`, ...o })
test('variants are saved, renamed, changed and removed, and an undo brings one back', () => {
  const log = [ev(1, 'variant.save', { variant: 'a', label: 'Диван к окну', moves: { sofa: { at: [1, 2], rot: 90 }, bad: { at: ['x', 1] } }, looks: { room: { wall: 'nonsense' } } }), ev(2, 'variant.save', { variant: 'b', label: 'Вариант 1' }), ev(3, 'variant.name', { variant: 'a', label: 'У окна' })]
  let v = variantsOf(log); assert.deepEqual([...v.keys()], ['a', 'b']); assert.equal(v.get('a').label, 'У окна'); assert.deepEqual(Object.keys(v.get('a').moves), ['sofa']); assert.equal(freeName(v), 'Вариант 2')
  v = variantsOf([...log, ev(4, 'variant.save', { variant: 'a', moves: {} })]); assert.equal(v.get('a').label, 'У окна'); assert.deepEqual(v.get('a').moves, {})
  const gone = [...log, ev(4, 'variant.drop', { variant: 'a' })]; assert.ok(!variantsOf(gone).has('a')); assert.ok(variantsOf([...gone, ev(5, 'void', { of: 4 })]).has('a'))
})
test('two looks are the same whatever the order they were made in', () => {
  assert.ok(sameLook({ moves: { a: { at: [1, 1], rot: 0 }, b: { at: [2, 2], rot: 360 } } }, { moves: { b: { at: [2, 2] }, a: { at: [1.001, 1], rot: 0 } }, looks: { x: {} } })); assert.ok(sameLook(null, { moves: {}, looks: {} })); assert.ok(!sameLook({ moves: { a: { at: [1, 1] } } }, {}))
})
