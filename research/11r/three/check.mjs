import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const runtime = process.argv[2]
if (!runtime) throw new Error('Usage: node check.mjs <runtime directory>')
globalThis.window = globalThis
for (const file of ['vendor/three.js', 'fixture/data.js']) await import(pathToFileURL(resolve(runtime, file)))
const T = window.THREE
const data = window.apartmentScene
assert.equal(data.source, '2155444f6d7597b64202627a297b8b1f1c65eeb1')
function freeze(object) {
  if (!object || typeof object !== 'object') return
  Object.freeze(object)
  for (const child of Object.values(object)) freeze(child)
}
freeze(data)
const binary = window.apartmentBinary
const before = binary.slice(0)
const maps = data.maps.map(({ width, height }) => Object.freeze({ width, height }))
let scene, camera, shadowUpdates, disposed = false
class StubRenderer {
  shadowMap = {}
  debug = {}
  info = { render: {} }
  constructor({ canvas }) { this.canvas = canvas }
  setSize(width, height) { Object.assign(this.canvas, { width, height }) }
  setRenderTarget() {}
  async compileAsync() {}
  render(s, c) {
    if (!c.isPerspectiveCamera) return
    scene = s
    camera = c
    scene.updateMatrixWorld()
    shadowUpdates = 0
    scene.traverse(o => {
      if (o.shadow?.needsUpdate) { shadowUpdates++; o.shadow.needsUpdate = false }
    })
  }
  dispose() { disposed = true }
}
class StubPMREM {
  fromScene(s, sigma) {
    assert.equal(s.children.length, 3)
    assert.equal(sigma, data.environment.sigma)
    return new T.WebGLRenderTarget(1, 1)
  }
  dispose() {}
}
window.THREE = { ...T, WebGLRenderer: StubRenderer, PMREMGenerator: StubPMREM }
await import('./three.js')
const canvas = {
  width: 640, height: 640,
  getContext: () => ({
    getExtension: name => name === 'EXT_color_buffer_float',
    getParameter: () => 'Software',
    getInternalformatParameter: () => new Int32Array([8, 4, 2]),
    isContextLost: () => false
  })
}
function frame(pose, task = 'one', coarse = pose === 'coarse', edge = 640) {
  return { width: edge, height: edge, task, pose, coarse, camera: data.cameras[pose],
    overrides: coarse ? data.cameras.coarse.overrides : {} }
}
const open = (target, images) => window.createThree(target, data, binary, images, frame('overview'))
await assert.rejects(open({ getContext: () => null }, maps), /WebGL 2/)
await assert.rejects(open(canvas, maps.slice(1)), /textures/)
const adapter = await open(canvas, maps)
assert.equal(adapter.info.samples, 4)
assert.deepEqual(adapter.info.shadowSizes, [[1024, 1024], ...Array(6).fill([256, 256])])
adapter.draw(frame('overview'))
assert.equal(shadowUpdates, 7)
const all = []
scene.traverse(o => all.push(o))
assert.equal(all.length, data.nodes.length)
const visible = all.filter(o => o.isMesh && o.visible)
const triangles = visible.reduce((n, m) => n + m.geometry.index.count / 3, 0)
assert.equal(visible.length, 341)
assert.equal(triangles, 144510)
assert.equal(visible.filter(m => m.material.transparent).length, 11)
assert.equal(all.filter(o => o.isSprite && o.visible).length, 4)
const close = (a, b) => assert.ok(a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-10))
const usedMaps = new Set()
for (const [i, o] of all.entries()) {
  const n = data.nodes[i]
  assert.equal(o.userData.index, i)
  assert.equal(o.parent?.userData.index ?? -1, n.parent)
  assert.equal(o.type, n.type)
  assert.equal(o.visible, n.visible)
  assert.equal(o.castShadow, n.castShadow)
  assert.equal(o.receiveShadow, n.receiveShadow)
  close(o.matrixWorld.elements, n.world)
  if (o.isMesh) {
    const g = data.geometries[n.geometry]
    for (const k of ['position', 'normal', 'uv', 'index']) {
      const a = (k === 'index' ? o.geometry.index : o.geometry.getAttribute(k)).array
      assert.strictEqual(a.buffer, binary)
      assert.deepEqual([a.byteOffset, a.length], g[k])
    }
  }
  if (o.isDirectionalLight) close(o.target.position.toArray(), data.lights[n.light].target)
  if (!o.material) continue
  const m = data.materials[n.material]
  assert.equal(o.material.type, m.type)
  for (const k of ['depthTest', 'depthWrite', 'transparent', 'blending', 'side']) assert.equal(o.material[k], m[k])
  if (o.material.color) close(o.material.color.toArray(), m.color)
  for (const k of ['map', 'bumpMap', 'emissiveMap']) {
    if (!(k in m)) continue
    usedMaps.add(m[k])
    const texture = o.material[k]
    assert.strictEqual(texture.image, maps[m[k]])
    for (const prop of ['colorSpace', 'wrapS', 'wrapT', 'flipY', 'generateMipmaps', 'anisotropy', 'minFilter', 'magFilter']) {
      assert.equal(texture[prop], data.maps[m[k]][prop])
    }
  }
}
assert.equal(usedMaps.size, 20)
console.log('Nodes', all.length, 'visible mesh triangles', triangles, 'mapped images', usedMaps.size)

const head = data.items.find(it => it.id === 'head')
const aim = head.point.map((v, i) => (v + head.foot[i]) / 2)
const cab = data.places.find(p => p.id === 'cab').point
let lastCoarse = false
for (const f of [frame('overview', 'zero'), frame('studio'), frame('exact'), frame('exact', 'zero', false, 523),
  frame('coarse'), frame('studio', 'zero', true), frame('overview', 'one', true), frame('exact'), frame('overview')]) {
  adapter.draw(f)
  assert.equal(shadowUpdates, lastCoarse === f.coarse ? 0 : 7)
  lastCoarse = f.coarse
  assert.equal(canvas.width, f.width)
  close(camera.projectionMatrix.elements, f.camera.projection)
  for (const [i, o] of all.entries()) {
    const n = data.nodes[i]
    if (o.isLight) {
      const l = data.lights[n.light]
      assert.equal(o.intensity, f.task === 'one' ? l.one : l.intensity)
    }
    if (n.item === 'head') assert.equal(o.visible, !f.coarse)
    const m = data.materials[n.material]
    if (m?.one) for (const k of Object.keys(m.one)) assert.equal(o.material[k], f.task === 'one' ? m.one[k] : m[k])
  }
  const xy = adapter.project(f.pose === 'coarse' ? cab : aim)
  const ids = adapter.pick(...xy)
  const hit = data.nodes[ids[0]]
  console.log(f.pose, f.task, f.width, f.coarse ? 'cab' : 's03', xy.map(v => +v.toFixed(3)), ids[0], hit?.item || hit?.furniture)
  if (f.pose === 'exact') {
    close(xy.map(v => v / f.width), [0.45201137342599476, 0.47364368295386915])
    assert.equal(hit.item, 'head')
  }
  if (f.pose === 'coarse') {
    close(xy.map(v => v / f.width), [0.45309358502227736, 0.44251627604559826])
    assert.equal(hit.furniture, 'cabinet')
  }
  for (const i of [...ids, ...adapter.pick(...adapter.project(aim)), ...adapter.pick(f.width / 2, f.height / 2)]) {
    assert.ok(all[i].visible && all[i].isMesh && ![552, 564, 565].includes(i))
    if (f.coarse) assert.notEqual(data.nodes[i].item, 'head')
  }
}
for (const [point, index, id] of [
  [[7.55, 0.835, 2.2], 251, 'ktable'],
  [[9.9706, 0.8987, 5.262], 518, 'brush']
]) {
  const pixels = adapter.project(point)
  const hits = adapter.pick(...pixels)
  assert.equal(hits[0], index)
  assert.equal(data.nodes[index].item ?? data.nodes[index].furniture, id)
  assert.ok(all[index].material.transparent)
  console.log('Overview alpha hit', id, pixels.map(v => +v.toFixed(3)), hits.slice(0, 3))
}
assert.deepEqual(adapter.pick(0, 0), [])
adapter.dispose()
assert.ok(disposed)
assert.deepEqual(binary, before)
console.log('PASS. Real Three math, resources, hierarchy and raycasting. Renderer, PMREM and canvas pixels stubbed.')
