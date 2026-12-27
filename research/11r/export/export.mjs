// Node 24+, no packages or browser. Run from the 2155444 research worktree.
import { capture, mapProgram } from './capture.mjs'
import { packGeometry } from './geometry.mjs'
import { Box3, Vector3 } from '../../../scene/vendor/three.module.min.js'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { endianness } from 'node:os'
import assert from 'node:assert/strict'

const source = '2155444f6d7597b64202627a297b8b1f1c65eeb1'
const root = fileURLToPath(new URL('../../../',import.meta.url))
assert.ok(process.argv[2],'Provide an output directory outside the repository')
const out = resolve(process.argv[2])
assert.ok(!out.toLowerCase().startsWith(root.toLowerCase()) && out !== resolve(root))
assert.equal(endianness(),'LE')
execFileSync('git',['diff','--quiet',source,'--','scene','web','inventory','equipment','care','trips'],{cwd:root})
const {layout, viewer, scene, camera, environment, draw, coarse, items:liveItems, places:livePlaces, mapName} = await capture()
const fields = (o,keys) => Object.fromEntries(keys.split(' ').filter(k=>o[k]!==undefined).map(k=>[k,o[k]]))
const rooms = layout.rooms.map(r=>({...fields(r,'id rects tag power'),point:viewer.at.room(r.id).toArray()}))
const furniture = layout.furniture.map(f=>fields(f,'id type place at rot size shelves'))
const places = livePlaces.map(p=>({...fields(p,'id type parent'),point:viewer.at.place(p.id)?.toArray()??null}))
const items = liveItems.map(i=>{
  const point = viewer.at.item(i.id)?.toArray()??null
  const foot = point ? viewer.highlight({item:i.id}).foot.toArray() : null
  return {...fields(i,'id place look'),point,foot,room:viewer.roomOf(i.place)}
})
viewer.highlight(null)
const levels = {zero:{},one:{}}
for (const {id} of rooms) {
  levels.zero[id] = 0.16
  levels.one[id] = id === 'studio' ? 1.15 : 0.16
}
viewer.setLights(levels.zero)
draw()
const nodes = [], hierarchy = new Map(), materials = [], mats = new Map(), maps = [], textures = new Map()
const lights = [], lamps = new Map()
const geometry = packGeometry()
function addTexture(t) {
  if (textures.has(t)) return textures.get(t)
  const record = {name:mapName(t),...fields(t,'colorSpace wrapS wrapT flipY generateMipmaps anisotropy minFilter magFilter'),
    repeat:t.repeat.toArray(), offset:t.offset.toArray(), width:t.image.width, height:t.image.height}
  const id = maps.push(record)-1
  textures.set(t,id)
  return id
}
function addMaterial(m) {
  if (mats.has(m)) return mats.get(m)
  assert.ok(m.isMaterial)
  const record = {
    ...fields(m,'type name opacity transparent depthTest depthWrite side blending bumpScale alphaTest'),
    color:m.color?.toArray()??[1,1,1], emissive:m.emissive?.toArray()??[0,0,0],
    roughness:m.roughness??1, metalness:m.metalness??0, envMapIntensity:m.envMapIntensity??0,
    emissiveIntensity:m.emissiveIntensity??0
  }
  for (const key of ['map','bumpMap','emissiveMap']) if (m[key]) record[key] = addTexture(m[key])
  const id = materials.push(record)-1
  mats.set(m,id)
  return id
}
let point = 0
function addLight(o) {
  const record = {
    ...fields(o,'type distance decay intensity castShadow'),color:o.color.toArray(),
    position:o.position.toArray(), target:o.target?.position.toArray(), groundColor:o.groundColor?.toArray()
  }
  if (o.isPointLight && point < rooms.length) {
    const r = layout.rooms[point++]
    const [x,z,y] = r.lamp
    assert.deepEqual(record.position,[x,y,z])
    record.room = r.id
  }
  if (o.shadow) record.shadow = {
    ...fields(o.shadow,'bias normalBias radius'),mapSize:o.shadow.mapSize.toArray(),
    camera:fields(o.shadow.camera,'left right top bottom near far fov')
  }
  const id = lights.push(record)-1
  lamps.set(o,id)
  return id
}
const transforms = o => ({
  position:o.position.toArray(), quaternion:o.quaternion.toArray(), scale:o.scale.toArray(),
  matrix:o.matrix.toArray(), world:o.matrixWorld.toArray()
})
scene.traverse(o=>{
  const parent = hierarchy.get(o.parent)??-1
  const visible = o.visible && (parent<0 || nodes[parent].visible)
  const node = {parent, ...fields(o,'type renderOrder castShadow receiveShadow'),
    visible, ...transforms(o), ...fields(o.userData,'furniture room')}
  const thing = o.userData.thing
  if (thing) node[thing.kind] = thing.id
  if (o.isMesh) node.geometry = geometry.add(o.geometry)
  if (o.material) node.material = addMaterial(o.material)
  if (o.isLight) node.light = addLight(o)
  hierarchy.set(o,nodes.push(node)-1)
})
const box = new Box3()
for (const [o,i] of hierarchy) if (nodes[i].furniture==='cabinet' && o.isMesh) box.expandByObject(o,true)
const cabinet = {min:box.min.toArray(),max:box.max.toArray()}
assert.ok(!box.isEmpty())
viewer.setLights(levels.one)
draw()
for (const [o,i] of lamps) lights[i].one = o.intensity
for (const [m,i] of mats) {
  const diff = {}
  for (const key of ['opacity','emissiveIntensity']) if (m[key]!==undefined && materials[i][key]!==m[key]) diff[key] = m[key]
  if (Object.keys(diff).length) materials[i].one = diff
}
function pose(focus) {
  if (focus) { viewer.focus(focus,true); draw() }
  const dir = camera.getWorldDirection(new Vector3())
  // Lantern's pose() aims at the floor. Keep the unrounded camera quaternion as ground truth.
  const target = camera.position.clone().addScaledVector(dir,-camera.position.y/dir.y)
  const overrides = {}
  const seen = new Set()
  scene.traverseVisible(o=>seen.add(o))
  for (const [o,i] of hierarchy) {
    const before = nodes[i]
    const changes = {}
    if (seen.has(o)!==before.visible) changes.visible = seen.has(o)
    if (!o.matrixWorld.elements.every((x,j)=>x===before.world[j])) Object.assign(changes,transforms(o))
    if (Object.keys(changes).length) overrides[i]=changes
  }
  return {position:camera.position.toArray(),target:target.toArray(),quaternion:camera.quaternion.toArray(),
    ...fields(camera,'fov aspect near far'),projection:camera.projectionMatrix.toArray(),overrides}
}
const cameras = {overview:pose(),studio:pose({room:'studio'}),exact:pose({item:'head'})}
coarse()
cameras.coarse = pose()
const data = {version:1,source,rooms,furniture,items,places,nodes,materials,maps,geometries:geometry.geometries,
  lights,environment,levels,background:scene.background.toArray(),cameras,cabinet}
const script = mapProgram([...textures.keys()],mapName)
const bin = geometry.bytes()
const json = JSON.stringify(data,(k,v)=>{
  if (typeof v==='number') assert.ok(Number.isFinite(v),'Nonfinite '+k)
  return v
})
viewer.dispose()
const check = process.argv[3] === '--check'
if (!check) mkdirSync(out,{recursive:true})
for (const [file,content] of [['scene.json',json],['maps.js',script],['scene.bin',bin]]) {
  if (check) assert.ok(readFileSync(join(out,file)).equals(Buffer.from(content)),file+' differs')
  else writeFileSync(join(out,file),content)
}
console.log(check?'Byte match':'Wrote','scene.json, maps.js, scene.bin',json.length,script.length,bin.length)
console.log('Pose deltas',Object.entries(cameras).map(([name,c])=>[name,Object.keys(c.overrides).map(i=>[i,nodes[i].item??nodes[i].type]).flat()]))
console.log('Sizes',Object.fromEntries(Object.entries(data).filter(([,v])=>Array.isArray(v)).map(([k,v])=>[k,v.length])))
