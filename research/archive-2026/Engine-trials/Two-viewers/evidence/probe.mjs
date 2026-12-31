// Node-only local research. No WebGL or renderer timing. Usage in README.md.
import { createRequire } from 'node:module'
import { resolve, join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { readFileSync as read } from 'node:fs'
import { gzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
const dir = resolve(process.argv[2] || 'vendor')
const digest = b => createHash('sha256').update(b).digest('base64')
const manifest = JSON.parse(read(new URL('./pins.json', import.meta.url)))
const parts = manifest.map(({file,sha256}) => {
  const bytes = read(join(dir,file))
  assert.equal(digest(bytes),sha256,file)
  return {file,bytes:bytes.length,gzip:gzipSync(bytes,{level:9}).length,sha256}
})
const bytes = read(fileURLToPath(import.meta.url))
const own = {bytes:bytes.length,gzip:gzipSync(bytes,{level:9}).length,sha256:digest(bytes)}
const T = await import(pathToFileURL(join(dir,'three/three.module.min.js')))
const B = createRequire(import.meta.url)(join(dir,'babylon/babylon.js'))
assert.equal(T.REVISION,'160')
assert.equal(B.Engine.Version,'9.40.0')
B.Logger.LogLevels=0
const W=960,H=600, angle=34
// Poses and front anchors match 11G model.mjs. Boxes deliberately isolate ray policy.
const poses={front:[[.491,.972,.722],[.44,.905,.235]],rear:[[.44,.906,-.433],[.44,.906,.032]],s03:[[-.47,1.19,.99],[-.78,1.063,-.05]]}
const kinds={head:[.055,.065,.055],window:[.15,.14,.003],body:[.341,.431,.218]}
const positions={front:[.44,.865,.225],s03:[-.738,.9985,-.037],window:[.44,.9025,.2765],body:[.44,.984,.032]}
const ids=['head','twin']
function plan(place){
  const p=place==='s03'?positions.s03:positions.front
  return [p,[p[0]+.065,p[1],p[2]]]
}
function three(place){
  const s=new T.Scene(),c=new T.PerspectiveCamera(angle,W/H,.01,30)
  const box=(key,point)=>{
    const material=new T.MeshStandardMaterial({color:0xb96024,transparent:key==='window',opacity:key==='window'?.25:1,depthWrite:key!=='window'})
    const geom=new T.BoxGeometry(...kinds[key])
    const m=key==='head'?new T.InstancedMesh(geom,material,2):new T.Mesh(geom,material)
    m.name=key
    if(key==='head')plan(place).forEach((p,i)=>{m.setMatrixAt(i,new T.Matrix4().makeTranslation(...p));m.setColorAt(i,new T.Color(i?0x00ff00:0xff0000))})
    else m.position.set(...point)
    s.add(m)
    return m
  }
  if(place!=='s03'){box('body',positions.body);box('window',positions.window)}
  if(place!=='cab'){
    const m=box('head')
    assert.notEqual(m.instanceColor.getX(0),m.instanceColor.getX(1))
  }
  s.updateMatrixWorld(true)
  return {
    ray(view,p){
      c.position.set(...poses[view][0]);c.lookAt(...poses[view][1]);c.updateMatrixWorld(true)
      const v=new T.Vector3(...p).project(c)
      const r=new T.Raycaster();r.setFromCamera(new T.Vector2(v.x,v.y),c)
      return {pixel:[(1+v.x)*W/2,(1-v.y)*H/2],hits:r.intersectObjects(s.children).map(h=>ids[h.instanceId]||h.object.name)}
    },
    dispose(){for(const o of s.children){o.geometry.dispose();o.material.dispose();o.dispose?.()}s.clear();assert.equal(s.children.length,0)}
  }
}
function babylon(place){
  const engine=new B.NullEngine({renderWidth:W,renderHeight:H,textureSize:64})
  const s=new B.Scene(engine);s.useRightHandedSystem=true
  const c=new B.FreeCamera('camera',new B.Vector3(0,0,1),s)
  s.activeCamera=c;c.fov=angle*Math.PI/180;c.minZ=.01;c.maxZ=30
  function box(key,p) {
    const [width,height,depth]=kinds[key]
    const m=B.MeshBuilder.CreateBox(key,{width,height,depth},s)
    const mat=new B.PBRMaterial(key,s)
    mat.albedoColor=new B.Color3(.7,.3,.1)
    if(key==='window'){mat.alpha=.25;mat.disableDepthWrite=true}
    m.material=mat;m.position.set(...p)
    return m
  }
  if(place!=='s03'){box('body',positions.body);box('window',positions.window)}
  if(place!=='cab'){
    const [p,q]=plan(place),m=box('head',p)
    m.registerInstancedBuffer('color',4)
    m.instancedBuffers.color=new B.Color4(1,0,0,1)
    const twin=m.createInstance('twin');twin.position.set(...q)
    twin.instancedBuffers.color=new B.Color4(0,1,0,1)
    assert.equal(twin.material,m.material);assert.notEqual(twin.instancedBuffers.color.r,m.instancedBuffers.color.r)
  }
  s.meshes.forEach(m=>m.computeWorldMatrix(true))
  return {
    ray(view,p){
      c.position.set(...poses[view][0]);c.setTarget(new B.Vector3(...poses[view][1]))
      s.setTransformMatrix(c.getViewMatrix(true),c.getProjectionMatrix(true))
      const a=B.Vector3.Project(new B.Vector3(...p),B.Matrix.Identity(),s.getTransformMatrix(),new B.Viewport(0,0,W,H))
      const hits=s.multiPick(a.x,a.y,undefined,c).sort((a,b)=>a.distance-b.distance).map(h=>h.pickedMesh.name)
      return {pixel:[a.x,a.y],hits}
    },
    dispose(){s.dispose();engine.dispose();assert.equal(engine.scenes.length,0)}
  }
}
function resolveId(hits){
  if(hits[0]!=='window')return hits[0]||null
  return ids.includes(hits[1])?hits[1]:'front'
}
const checks=[]
for(const [name,make] of Object.entries({three,babylon})){
  const room=make('s03'), bag=make('front')
  function check(api,view,p,expected,tag){
    const a=api.ray(view,p),actual=resolveId(a.hits)
    assert.equal(actual,expected,name+' '+tag+' '+JSON.stringify(a))
    if(tag==='front')assert.deepEqual(a.hits.slice(0,2),['window','head'])
    if(tag==='rear')assert.equal(a.hits[0],'body')
    checks.push({name,tag,expected,actual,pixel:a.pixel.map(x=>+x.toFixed(4)),hits:a.hits})
  }
  check(room,'s03',positions.s03,'head','shelf')
  check(bag,'front',positions.front,'head','front')
  check(bag,'front',plan('front')[1],'twin','twin')
  check(bag,'front',[.44,.95,.2765],'front','clear window')
  check(bag,'rear',positions.front,'body','rear')
  room.dispose()
  check(bag,'front',positions.front,'head','other scene alive')
  const replacement=make('cab')
  check(replacement,'front',positions.front,'front','coarse, no head')
  replacement.dispose();bag.dispose()
  const fresh=make('front')
  check(fresh,'front',positions.front,'head','rebuilt')
  fresh.dispose()
}
assert.equal(B.Engine.Instances.length,0)
for(const a of checks.filter(x=>x.name==='three')){
  const b=checks.find(x=>x.tag===a.tag&&x.name==='babylon')
  assert.ok(Math.hypot(a.pixel[0]-b.pixel[0],a.pixel[1]-b.pixel[1])<.01)
}
const distribution=Object.fromEntries(['three','babylon'].map(e=>{
  const list=parts.filter(p=>p.file.startsWith(e+'/'))
  return [e,{raw:list.reduce((s,p)=>s+p.bytes,0),gzip:list.reduce((s,p)=>s+p.gzip,0)}]
}))
console.log(JSON.stringify({node:process.version,zlib:process.versions.zlib,scope:'CPU rays, stored instance color values, dispose and rebuild only. No GPU.',distribution,parts,probe:own,checks},null,2))

