// Independent CPU reference using the exact Three environment and exported meshes.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(process.argv[2])
require(path.join(root, 'runtime/vendor/three.js'))
const T = globalThis.THREE
const s = require(path.join(root, 'fixture/scene.json'))
const { panelCube } = require('./babylon.js')
const size = 64, env = s.environment
const start = performance.now()
const { faces, gain } = panelCube(env)
const ms = performance.now() - start
assert.equal(T.REVISION, '160')
assert.equal(gain, 3)
assert.deepEqual(faces.map(f => f.length), Array(6).fill(size * size * 4))
console.log('Cube fill only, ms', +ms.toFixed(2), 'base bytes', 6 * size ** 2 * 4,
  'RGBA8 with mips', (4 * size ** 2 - 1) / 3 * 6 * 4)
const lod = s.materials.filter(d => d.metalness >= .5).map(m => ({
  name: m.name, roughness: m.roughness, nominalLevel: Math.max(0,Math.log2(size * (m.roughness ** 2 + .0005)))
})).sort((a,b)=>a.roughness-b.roughness)
console.log('Nominal shader LOD, no specular AA',lod)
assert.deepEqual(lod.map(m=>m.name),['chrome','brass','steel','darkmetal'])
assert.ok(lod.every((m,i)=>!i || lod[i-1].nominalLevel < m.nominalLevel))

// Independent major-axis addressing, including the sign of the vertical axis.
function texel({ x, y, z }) {
  const m = Math.max(Math.abs(x), Math.abs(y), Math.abs(z))
  const [face, u, v] = Math.abs(x) === m ? x > 0 ? [0, -z, -y] : [1, z, -y] :
    Math.abs(y) === m ? y > 0 ? [2, x, z] : [3, x, -z] : z > 0 ? [4, x, -y] : [5, -x, -y]
  const index = a => Math.min(size-1, Math.floor((a / m + 1) * size / 2))
  const offset = 4 * (size * index(v) + index(u))
  return Array.from(faces[face].slice(offset, offset + 3), value => value * gain / 255)
}
const panels = env.planes.map(({ position, size, color }, i) => {
  const plane = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({ side: T.DoubleSide }))
  plane.position.fromArray(position)
  plane.lookAt(0, 0, 0)
  plane.updateMatrixWorld()
  plane.name = i
  const center = texel(plane.position)
  console.log('Panel', i, 'linear RGB', center)
  assert.ok(center.every((value,k) => Math.abs(value - color[k]) <= gain / 510))
  assert.ok(texel(plane.position.clone().negate()).every(value => value < .05))
  return plane
})
console.log('Unlit background RGB before and after quantization',env.background,texel(new T.Vector3(0,-1,0)))
const ray = new T.Raycaster()
let worst = 0, mean = 0, differing = 0
const count = 40000, hits = [0,0,0]
for (let i = 0; i < count; i++) {
  const dir = new T.Vector3().setFromSphericalCoords(1, Math.acos(2 * (i + .5) / count - 1), i * Math.PI * (3 - Math.sqrt(5)))
  ray.ray.direction.copy(dir)
  const panel = ray.intersectObjects(panels, false)[0]?.object.name
  if (panel != null) ++hits[panel]
  const ref = panel == null ? env.background : env.planes[panel].color
  const error = Math.max(...texel(dir).map((v,k) => Math.abs(v - ref[k])))
  mean += error / count
  worst = Math.max(worst, error)
  if (error > gain / 510 + 1e-12) differing++
}
console.log('Nearest base texel vs sharp Three panel rays', { count, hits, meanMaxChannelError: mean,
  worstMaxChannelError: worst, overQuantizationBound: differing })
assert.ok(mean < .05 && differing < .10 * count && hits.every(n => n > 100))

// Count directions reaching blue reflection on visible metal at pixel centers.
// This bypasses mip, BRDF, shadow, display and alpha. No rendered-pixel claim.
const bytes = fs.readFileSync(path.join(root,'fixture/scene.bin'))
const binary = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)
const meshes = []
for (const [id,n] of s.nodes.entries()) {
  if (!n.visible || n.type !== 'Mesh' || s.materials[n.material].type !== 'MeshStandardMaterial') continue
  const g = s.geometries[n.geometry], geom = new T.BufferGeometry()
  for (const attr of ['position','normal']) geom.setAttribute(attr,new T.BufferAttribute(new Float32Array(binary,...g[attr]),3))
  geom.setIndex(new T.BufferAttribute(new Uint32Array(binary,...g.index),1))
  const mesh = new T.Mesh(geom, new T.MeshBasicMaterial({ side: s.materials[n.material].side }))
  mesh.name = id
  mesh.matrixWorld.fromArray(n.world)
  meshes.push(mesh)
}
function probe(pose, test) {
  const width = 560
  const c = s.cameras[pose], camera = new T.PerspectiveCamera(c.fov, 1, c.near, c.far)
  camera.position.fromArray(c.position)
  camera.quaternion.fromArray(c.quaternion)
  camera.updateMatrixWorld()
  const targets = meshes.filter(m => test(s.nodes[m.name]) && s.materials[s.nodes[m.name].material].metalness >= .5)
  const stats = { pose, targets: targets.map(m => m.name), visible: 0, blue: 0, warm: 0, peakBlue: 0 }
  const ndc = new T.Vector2()
  for (let y = 0; y < width; ++y) for (let x = 0; x < width; ++x) {
    ray.setFromCamera(ndc.set((2*x+1)/width-1, 1-(2*y+1)/width), camera)
    if (!ray.intersectObjects(targets,false).length) continue
    const hit = ray.intersectObjects(meshes,false)[0]
    if (!targets.includes(hit.object)) continue
    const normal = hit.normal.applyNormalMatrix(new T.Matrix3().getNormalMatrix(hit.object.matrixWorld))
    const [r,g,b] = texel(ray.ray.direction.clone().reflect(normal))
    ++stats.visible
    if (b > .5 && b > 1.5 * r) ++stats.blue
    if (r > .5 && r > 1.5 * b) ++stats.warm
    stats.peakBlue = Math.max(stats.peakBlue, b)
  }
  assert.ok(stats.visible > 0)
  console.log('Visible metal rays before shading',stats)
}
probe('exact', n => n.item === 'head')
probe('overview', n => n.furniture === 'fridge')
