const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(process.argv[2])
const build = require('./babylon.js')
const B = require(path.join(root, 'runtime/vendor/babylon.js'))
const s = require(path.join(root, 'fixture/scene.json'))
const bytes = fs.readFileSync(path.join(root, 'fixture/scene.bin'))
const maps = s.maps.map(({ width, height }) => ({ width, height, getContext: () => ({
  getImageData: () => ({data: new Uint8ClampedArray(width * height * 4)})
}) }))
const size = { renderWidth: 600, renderHeight: 600 }
const engine = new B.NullEngine(size)
const frame = (pose = 'overview', task = 'one', coarse = pose === 'coarse', width = 600) => ({
  pose, task, coarse, width, height: width, camera: s.cameras[pose],
  overrides: coarse ? s.cameras.coarse.overrides : {}
})
// NullEngine has no canvas. Stub size, renderer name and texture readiness only.
engine.setSize = (w, h) => { size.renderWidth = w; size.renderHeight = h }
engine.getGlInfo = () => ({renderer: 'software stub'})
const binary = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
const before = JSON.stringify(s)
const near = (a, b, tolerance = 1e-5) => {
  assert.equal(a.length, b.length)
  a.forEach((x, i) => assert.ok(Math.abs(x - b[i]) < tolerance, x + ' differs from ' + b[i]))
}

async function run() {
  assert.equal(B.Engine.Version, '9.40.0')
  assert.equal(s.source, '2155444f6d7597b64202627a297b8b1f1c65eeb1')
  const { scene, nodes, api } = build(B, engine, s, binary, maps, frame())
  for (const t of scene.textures) t.isReady = () => true
  scene.onReadyTimeoutDuration = 10000
  await new Promise((resolve, reject) => {
    scene.onReadyTimeoutObservable.addOnce(() => reject(Error('NullEngine warmup timeout')))
    scene.executeWhenReady(resolve)
  })
  api.draw(frame())
  const { info } = api
  assert.deepEqual([nodes.length, info.meshes, info.glowPlanes, info.activeMeshes, info.activeTriangles],
    [567, 341, 4, 345, 144518])
  assert.deepEqual([info.maps, info.lights, info.shadows.length], [20, 8, 7])
  assert.deepEqual([...info.mapNames].sort(), s.maps.map(m => m.name).sort())
  assert.equal(info.shadows[0].size, 1024)
  assert.equal(info.shadows.filter(s => s.cube).length, 6)
  const cabinet = nodes[141].subMeshes[0].effect
  assert.match(cabinet.defines, /#define POINTLIGHT7/)
  assert.match(cabinet.defines, /#define SHADOW7/)
  assert.match(cabinet.defines, /#define TONEMAPPING 2/)
  assert.match(nodes[565].subMeshes[0].effect.fragmentSourceCode, /1\.0 - shadow;/)
  let alpha = 0, nTriangles = 0
  for (const [i, obj] of nodes.entries()) {
    const n = s.nodes[i]
    assert.equal(obj.parent, nodes[n.parent] || null)
    assert.equal(obj.metadata.index, i)
    assert.equal(obj.metadata.item, n.item)
    if (!n.visible) continue
    if (n.type === 'Sprite') {
      assert.equal(obj.material.alphaMode, B.Engine.ALPHA_ADD)
      near(obj.getAbsolutePosition().asArray(), n.world.slice(12, 15))
      continue
    }
    near(obj.computeWorldMatrix(true).asArray(), n.world)
    if (n.type !== 'Mesh') continue
    const g = s.geometries[n.geometry], d = s.materials[n.material]
    for (const [kind, spec] of [['position',g.position],['normal',g.normal],['uv',g.uv]]) {
      assert.deepEqual(obj.getVerticesData(kind), new Float32Array(binary, ...spec))
    }
    assert.deepEqual(obj.getIndices(), new Uint32Array(binary, ...g.index))
    nTriangles += obj.getTotalIndices() / 3
    if (d.transparent) ++alpha
    assert.equal(obj.material.transparencyMode, d.transparent ? B.Material.MATERIAL_ALPHABLEND : B.Material.MATERIAL_OPAQUE)
    assert.equal(obj.material.disableDepthWrite, !d.depthWrite)
    assert.equal(obj.material.backFaceCulling, d.side === 0)
    assert.equal(obj.material.sideOrientation, B.Material.CounterClockWiseSideOrientation)
    assert.equal(obj.receiveShadows, n.receiveShadow)
    if (d.type === 'MeshStandardMaterial') {
      near(obj.material.albedoColor.asArray(), d.color)
      assert.equal(obj.material.metallic, d.metalness)
      assert.equal(obj.material.roughness, d.roughness)
    }
    for (const l of scene.lights) {
      const sg = l.getShadowGenerator()
      if (sg) assert.equal(sg.getShadowMap().renderList.includes(obj), n.castShadow)
    }
  }
  assert.deepEqual([alpha, nTriangles], [11,144510])
  console.log('567 nodes, 341 visible mesh geometries, 11 alpha meshes, 4 glows, 144518 triangles')
  console.log('20 maps, 8 active lights, 7 caster lists, 6 cube projections, shader defines and catcher hook')
  const head = s.items.find(i => i.id === 'head')
  const aim = head.point.map((x, k) => (x + head.foot[k]) / 2)
  const cab = s.places.find(p => p.id === 'cab').point
  const lights = s.lights.filter(l => l.intensity || l.one)
  for (const f of [frame(), frame('studio'), frame('exact'), frame('exact', 'zero', false, 523),
    frame('coarse'), frame('studio', 'zero', true), frame('overview', 'one', true), frame('exact'), frame()]) {
    api.draw(f)
    near(scene.activeCamera.getProjectionMatrix().asArray(), f.camera.projection)
    for (const [i, light] of scene.lights.entries()) {
      const src = lights[i]
      const intensity = f.task === 'one' ? src.one : src.intensity
      near([light.intensity], [src.groundColor ? intensity / Math.PI : intensity])
    }
    for (const [i, obj] of nodes.entries()) {
      const n = s.nodes[i], mat = s.materials[n.material]
      if (n.item === 'head') assert.equal(obj.isEnabled(), !f.coarse)
      if (mat?.one) for (const key of Object.keys(mat.one)) {
        assert.equal(obj.material[key === 'opacity' ? 'alpha' : key], f.task === 'one' ? mat.one[key] : mat[key])
      }
    }
    const target = f.pose === 'coarse' ? cab : aim
    const xy = api.project(target)
    const hits = api.pick(...xy)
    const nearest = s.nodes[hits[0]]
    if (f.pose === 'exact') {
      near(xy.map(v => v / f.width), [.452011373425, .473643682954])
      assert.equal(nearest.item, 'head')
    }
    if (f.pose === 'coarse') {
      near(xy.map(v => v / f.width), [.453093585022, .442516276046])
      assert.equal(nearest.furniture, 'cabinet')
    }
    for (const i of [...hits, ...api.pick(...api.project(aim)), ...api.pick(f.width / 2, f.height / 2)]) {
      assert.ok(s.nodes[i].visible && s.nodes[i].type === 'Mesh' && ![552,564,565].includes(i))
      if (f.coarse) assert.notEqual(s.nodes[i].item, 'head')
    }
    console.log(f.pose, f.task, f.width, f.coarse ? 'cab' : 's03', xy.map(x => +x.toFixed(4)), hits[0], nearest.item || nearest.furniture)
  }
  // Default Babylon barycentric padding extended a plant leaf over books and a curtain.
  const cases = [
    [frame('studio', 'zero', false, 640), 77, 209, 'cur1', [214, 203, 28]],
    [frame('overview', 'one', false, 640), 72.10408948536895, 265.9600104536422, 'books', [164, 165, 30, 28]],
    [frame('overview', 'zero', true, 640), 72.10408948536895, 265.9600104536422, 'books', [164, 165, 30, 28]]
  ]
  const actual = cases.map(([f, x, y]) => {
    api.draw(f)
    const hits = api.pick(x, y)
    return [s.nodes[hits[0]]?.furniture, hits]
  })
  console.log('Leaf boundary, studio and overview at 640 px', JSON.stringify(actual))
  assert.deepEqual(actual, cases.map(c => c.slice(3)))
  api.dispose()
  assert.ok(scene.isDisposed)
  assert.equal(JSON.stringify(s), before)
  assert.deepEqual(Buffer.from(binary), bytes)
  console.log('PASS. NullEngine only. Size, renderer name, texture readiness and canvas pixels stubbed. No WebGL or pixel test.')
}
run().catch(e => { console.error(e.stack.slice(0,1800)); engine.dispose(); process.exitCode = 1 })
