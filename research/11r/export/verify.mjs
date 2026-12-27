// Compare a decoded fixture with a second live CPU capture, including Canvas2D operation streams.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import * as T from '../../../scene/vendor/three.module.min.js'
import { capture } from './capture.mjs'

const data = file => readFileSync(join(process.argv[2],file))
const s = JSON.parse(data('scene.json'))
const bin = data('scene.bin')
const clean = v => JSON.parse(JSON.stringify(v))
const read = ([offset,count],type=Float32Array) => new type(bin.buffer,bin.byteOffset+offset,count)
const digest = () => createHash('sha256')
function makeCanvas() {
  const hash = digest()
  const record = (...cmd) => hash.update(JSON.stringify(cmd))
  const gradient = type => (...args) => {
    record(type,...args)
    return { addColorStop: (...stop)=>record('stop',...stop) }
  }
  const ctx = new Proxy({
    createLinearGradient:gradient('linear'),createRadialGradient:gradient('radial'),
    getImageData(x,y,w,h) { record('pixels',x,y,w,h); return {data:new Uint8ClampedArray(w*h*4).fill(125)} },
    putImageData(img,x,y) { record('write',x,y); hash.update(img.data) }
  },{
    get:(o,k)=>o[k]??((...args)=>record(k,...args)),
    set(o,k,v) { record('=',k,v); o[k]=v; return true }
  })
  return {getContext:()=>ctx,hash}
}
const create = document.createElement
document.createElement = tag => tag==='canvas' ? Object.assign(create(),makeCanvas()) : create()
const {scene,viewer,draw,camera,coarse,items,layout} = await capture()
const sandbox = {window:{},document}
runInNewContext(data('maps.js').toString(),sandbox)
const canvases = sandbox.window.buildMaps()
assert.equal(canvases.length,s.maps.length)
assert.equal(s.version,1)
assert.equal(s.rooms.length,6)
assert.equal(s.furniture.length,44)
assert.equal(s.items.length,41)
assert.equal(s.items.filter(i=>i.point).length,38)
assert.deepEqual(s.rooms.map(r=>r.id),layout.rooms.map(r=>r.id))
assert.deepEqual(s.items.map(i=>i.id),items.map(i=>i.id))
for (const i of s.items) {
  assert.deepEqual(i.point,viewer.at.item(i.id)?.toArray()??null)
  if (i.point) assert.deepEqual(i.foot,viewer.highlight({item:i.id}).foot.toArray())
}
viewer.highlight(null)
viewer.setLights(s.levels.zero)
draw()
const objects = [], visible = new Set(), maps = new Map(), reconstructed = []
scene.traverse(o=>objects.push(o))
scene.traverseVisible(o=>visible.add(o))
assert.equal(objects.length,s.nodes.length)
let tri = 0, alpha = 0, sprites = 0
for (const [i,node] of s.nodes.entries()) {
  const o = objects[i]
  assert.equal(o.type,node.type)
  assert.equal(objects.indexOf(o.parent),node.parent)
  assert.equal(visible.has(o),node.visible)
  assert.equal(o.userData.furniture,node.furniture)
  if (o.userData.thing) assert.equal(o.userData.thing.id,node[o.userData.thing.kind])
  assert.deepEqual(clean(o.matrixWorld.elements),node.world)
  assert.deepEqual(clean(o.matrix.elements),node.matrix)
  if (o.material) {
    const m = s.materials[node.material]
    assert.equal(o.material.type,m.type)
    assert.equal(o.material.transparent,m.transparent)
    assert.equal(o.material.opacity,m.opacity)
    for (const k of ['map','emissiveMap','bumpMap']) {
      if (o.material[k]) maps.set(m[k],o.material[k].image)
      else assert.equal(m[k],undefined)
    }
  }
  if (o.isLight) assert.equal(o.intensity,s.lights[node.light].intensity)
  if (node.visible && o.isSprite) sprites++
  if (!o.isMesh) continue
  const g = s.geometries[node.geometry]
  const native = o.geometry
  const geo = new T.BufferGeometry()
  const idx = read(g.index,Uint32Array)
  assert.equal(idx.length,native.index?.count??native.attributes.position.count)
  geo.setIndex(new T.BufferAttribute(idx,1))
  for (const k of ['position','normal','uv']) {
    const original = native.attributes[k], width = original.itemSize
    const stream = read(g[k])
    geo.setAttribute(k,new T.BufferAttribute(stream,width))
    for (let j=0;j<idx.length;j++) {
      const src = (native.index?native.index.getX(j):j)*width
      const dst = idx[j]*width
      for (let c=0;c<width;c++) assert.equal(stream[dst+c],original.array[src+c])
    }
  }
  if (!node.visible) continue
  const mesh = new T.Mesh(geo,new T.MeshBasicMaterial({side:s.materials[node.material].side}))
  mesh.matrixWorld.fromArray(node.world)
  mesh.userData = node
  reconstructed.push(mesh)
  tri += idx.length/3
  if (s.materials[node.material].transparent) alpha++
}
assert.equal(maps.size,s.maps.length)
for (const [id,image] of maps) {
  const replay = canvases[id]
  assert.equal(image.width,replay.width)
  assert.equal(image.height,replay.height)
  assert.equal(image.hash.digest('hex'),replay.hash.digest('hex'),s.maps[id].name)
}
console.log('Verified',maps.size,'canvas command streams with simulated ImageData')
assert.equal(tri + sprites*2,144518)
console.log('Visible meshes',reconstructed.length,'alpha',alpha,'triangles',tri,'sprites',sprites)
viewer.setLights(s.levels.one)
draw()
for (const [i,node] of s.nodes.entries()) {
  const o = objects[i]
  if (o.isLight) assert.equal(o.intensity,s.lights[node.light].one)
  if (o.material) {
    const m = s.materials[node.material]
    const one = {...m,...m.one}
    assert.equal(o.material.opacity,one.opacity)
    assert.equal(o.material.emissiveIntensity??0,one.emissiveIntensity)
  }
}
for (const id of ['overview','studio','exact','coarse']) {
  if (id==='coarse') coarse()
  else viewer.focus(({overview:{all:true},studio:{room:'studio'},exact:{item:'head'}})[id],true)
  draw()
  const c = s.cameras[id]
  const decoded = new T.PerspectiveCamera(c.fov,c.aspect,c.near,c.far)
  decoded.position.fromArray(c.position)
  decoded.lookAt(...c.target)
  decoded.updateMatrixWorld()
  const match = (a,b) => assert.ok(a.every((x,j)=>Math.abs(x-b[j])<1e-12),id)
  match(camera.matrixWorld.elements,decoded.matrixWorld.elements)
  match(camera.projectionMatrix.elements,decoded.projectionMatrix.elements)
  const shown = new Set()
  scene.traverseVisible(o=>shown.add(o))
  const active = reconstructed.filter(m=>!(id==='coarse' && m.userData.item==='head'))
  assert.equal(active.length,[...shown].filter(o=>o.isMesh).length)
  for (const [i,node] of s.nodes.entries()) {
    const n = {...node,...c.overrides[i]}
    assert.equal(n.visible,shown.has(objects[i]))
    if (n.visible) assert.deepEqual(clean(objects[i].matrixWorld.elements),n.world)
  }
  if (id==='exact' || id==='coarse') {
    const head = s.items.find(i=>i.id==='head')
    const center = id==='exact' ? new T.Vector3(...head.point).lerp(new T.Vector3(...head.foot),0.5)
      : new T.Vector3(...s.places.find(p=>p.id==='cab').point)
    const ndc = center.project(decoded)
    assert.ok(Math.max(Math.abs(ndc.x),Math.abs(ndc.y),Math.abs(ndc.z))<1)
    const ray = new T.Raycaster()
    ray.setFromCamera(ndc,decoded)
    const hit = ray.intersectObjects(active,false)[0].object.userData
    if (id==='exact') assert.equal(hit.item,'head')
    else { assert.equal(hit.furniture,'cabinet'); assert.equal(viewer.at.item('head'),undefined) }
    console.log(id,'ray hit',hit.item??hit.furniture,'NDC',ndc.x,ndc.y)
  }
}
viewer.dispose()
console.log('Source transforms, P/N/UV indices, IDs, both light states and four camera poses matched')
for (const name of ['scene.json','scene.bin','maps.js']) console.log(name,digest().update(data(name)).digest('hex'))
