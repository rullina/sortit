// The browser resolves "three" through its import map. Use the same vendored module in Node.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as module from 'node:module'

const hooks = module.registerHooks?.({
  resolve(name, context, next) {
    if (name !== 'three') return next(name, context)
    return { url: new URL('./vendor/three.module.min.js', import.meta.url).href, shortCircuit: true }
  }
})
const { Kit, DetailChange } = hooks ? await import('./kit.js').finally(() => hooks.deregister()) : {}
const options = { skip: hooks ? false : 'The local Three.js import map requires Node 22.15 or later' }
const origin = [0, 0, 0]
function model(lite) {
  return new Kit(lite)
    .box(0.9, 0.55, 0.4, origin, 'white', { r: 0.04 })
    .cyl(0.012, 0.3, origin, 'steel')
    .ball(0.024, origin, 'lamp')
    .ring(0.05, 0.003, origin, 'steel')
    .slot('shelf', [0, 0.55, 0], 0.8, 0.35)
}
const arrays = group => group.children.filter(o => o.isMesh).map(o =>
  Object.values(o.geometry.attributes).map(a => a.array))

test('Lite and Full share slots and materials but cache distinct meshes', options, () => {
  const low = model(true), high = model(false)
  const ref = arrays(low.group('studio')), group = high.group('studio'), full = arrays(group)
  assert.deepEqual(low.slots, high.slots)
  assert.ok(ref.every(([a], i) => a.length < full[i][0].length))
  assert.equal(group.children[2].material.name, 'lamp@studio')
  const original = group.children.map(o => [o, o.material])
  let disposed = 0
  for (const o of group.children) o.geometry.addEventListener('dispose', () => disposed++)
  assert.equal(Kit.needsDetail(group, true), true)
  const down = new DetailChange()
  down.stage(group, model(true).group('studio'))
  assert.deepEqual(arrays(group), full)
  assert.equal(disposed, 0)
  down.apply()
  assert.equal(disposed, original.length)
  assert.equal(Kit.needsDetail(group, true), false)
  assert.deepEqual(arrays(group), ref)
  const up = new DetailChange()
  up.stage(group, model(false).group('studio'))
  up.apply()
  assert.deepEqual(arrays(group), full)
  for (const [i, [mesh, mat]] of original.entries()) {
    assert.equal(group.children[i], mesh)
    assert.equal(mesh.material, mat)
  }
})

test('Explicit profiles remain fixed and incompatible batches leave old geometry intact', options, () => {
  const fixed = new Kit().cyl(0.02, 0.1, origin, 'ink', { seg: 6 }).group()
  const mesh = fixed.children[0], original = mesh.geometry
  assert.equal(Kit.needsDetail(fixed, true), false)
  assert.throws(() => new DetailChange().stage(fixed, new Kit(true).ball(0.02, origin, 'steel').group()), /material batches/)
  assert.equal(mesh.geometry, original)
})

test('Tilted cushions and ring depth retain their modeled extrema', options, () => {
  const bounds = lite => {
    const group = new Kit(lite)
      .box(0.4, 0.36, 0.13, origin, 'ink', { r: 0.06, rx: -0.3, ry: 0.3 })
      .ring(0.2, 0.022, origin, 'steel', { up: true })
      .group()
    return group.children.map(({ geometry }) => {
      geometry.computeBoundingBox()
      return geometry.boundingBox
    })
  }
  assert.deepEqual(bounds(false), bounds(true))
})
