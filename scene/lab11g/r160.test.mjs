import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {build,make} from './adapter.mjs'
import {fixture} from '../../../11g-00-studio/scene/lab11g/fixture.mjs'
import {camera,readTrip,projection,anchor,interpolate,resolveHit} from '../../../11g-00-studio/scene/lab11g/model.mjs'
import {routes,receipts} from '../../../11g-00-studio/scene/lab11g/serve.mjs'

// Load the actual served bytes, checking the host manifest and the product copy first.
const files=routes()
for(const name of ['three.module.min.js','THREE-LICENSE.txt']){
  const pin=receipts.find(p=>p.file==='three/'+name)
  const bytes=readFileSync(files.get('/vendor/'+pin.file))
  assert.equal(createHash('sha256').update(bytes).digest('base64'),pin.sha256)
  assert.deepEqual(bytes,readFileSync(new URL('../vendor/'+name,import.meta.url)))
}
const T=await import(pathToFileURL(files.get('/vendor/three/three.module.min.js')))
assert.equal(T.REVISION,'160')
const trip=JSON.parse(readFileSync(files.get('/trip.json')))
const initial=JSON.stringify([trip,fixture])
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)

for(const [w,h] of [[960,600],[720,540]]){
  test('r160 native camera and triangle replay '+w+'x'+h,t=>{
    const model=build(T,fixture)
    t.after(()=>model.release())
    const meshes=model.scene.children.filter(m=>m.isMesh)
    const frame=(n,view,offset=0)=>({...readTrip(trip,n),...camera(view,offset,w,h),offset,lamp:true})
    const update=f=>{
      model.update(f)
      for(const mesh of meshes){
        const part=fixture.parts.find(p=>p.key===mesh.name)
        assert.equal(mesh.userData.id,part.id)
        const dx=part.movable?f.offset:0
        close(mesh.position.x,part.p[0]+dx)
        if(part.id==='stand')assert.equal(mesh.visible,f.n<3)
        if(part.id==='head')assert.equal(mesh.visible,part.only===f.place)
      }
    }
    const pixel=(point,f)=>{
      const [x,y,d]=projection(point,f)
      assert.ok(x>0&&x<w&&y>0&&y<h&&d>f.near&&d<f.far,JSON.stringify({point,x,y,d}))
      const native=model.project(point)
      close(native[0],x)
      close(native[1],y)
      return [x,y]
    }
    const fit=(f,ids)=>{
      const targets=meshes.filter(m=>m.visible&&ids.includes(m.userData.id))
      assert.ok(targets.length)
      for(const mesh of targets){
        const {min,max}=new T.Box3().setFromObject(mesh)
        for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z])
          pixel([x,y,z],f)
      }
    }
    const probe=(f,point,id,first=[])=>{
      const xy=pixel(point,f)
      const keys=model.pick(...xy)
      assert.deepEqual(keys.slice(0,first.length),first)
      assert.equal(resolveHit(keys,f),id)
      assert.equal(new Set(keys).size,keys.length)
      assert.equal(resolveHit(model.pick(...xy.map(Math.round)),f),id)
      return keys
    }
    const room=frame(4,'room'),shelf=frame(1,'s03'),cab=frame(2,'cab')
    update(room)
    probe(room,anchor(room),'head',['window','front-ball'])
    const mid=interpolate(room,shelf,.34)
    update(mid)
    const last=model.camera.matrixWorld.clone()
    update(interpolate(mid,cab,0))
    assert.ok(last.equals(model.camera.matrixWorld))
    update(interpolate(mid,cab,1))
    assert.deepEqual(model.camera.position.toArray(),cab.eye)
    assert.equal(anchor(cab),null)
    fit(cab,['cab','s03'])
    const old=model.pick(...pixel(anchor(shelf),cab))
    assert.ok(!old.some(k=>model.scene.getObjectByName(k).userData.id==='head'))
    assert.equal(resolveHit(['s03-ball'],cab),null)
    for(const offset of [0,.2,0]){
      const moved=frame(1,'s03',offset)
      update(moved)
      fit(moved,['s03','head'])
      probe(moved,anchor(moved),'head',['s03-ball'])
    }
    for(const n of [2,3]){
      const desk=frame(n,'desk')
      update(desk)
      probe(desk,[.138,.782,.155],n===2?'stand':'desk')
      assert.deepEqual(desk.missing,n===2?['stand','head']:['head'])
    }
    for(const n of [4,5,6]){
      const front=frame(n,'front')
      update(front)
      fit(front,['front','head'])
      probe(front,anchor(front),'head',['window','front-ball'])
      probe(front,[.485,.885,.2765],'front',['window','lining'])
      assert.equal(front.leg,n===4?'out':'back')
      assert.deepEqual(front.missing,n===5?['head']:[])
      const rear=frame(n,'rear')
      update(rear)
      fit(rear,['front','head'])
      probe(rear,anchor(rear),'bag',['body','lining','front-ball','window'])
    }
    assert.equal(JSON.stringify([trip,fixture]),initial)
  })
}

test('r160 scene materials, task lamp and resource disposal',()=>{
  const m=build(T,fixture)
  const meshes=m.scene.children.filter(o=>o.isMesh)
  assert.equal(meshes.length,fixture.parts.length)
  const resources=new Set()
  for(const mesh of meshes){
    const p=fixture.parts.find(p=>p.key===mesh.name),mat=mesh.material
    assert.ok(mat.isMeshStandardMaterial)
    assert.equal(mat.opacity,p.alpha)
    assert.equal(mat.transparent,p.key==='window')
    assert.equal(mat.depthWrite,p.key!=='window')
    assert.equal(mesh.castShadow,p.cast)
    assert.equal(mesh.receiveShadow,p.receive)
    assert.equal(mat.roughness,p.roughness)
    assert.equal(mat.metalness,p.metalness)
    resources.add(mat)
    resources.add(mesh.geometry)
  }
  assert.equal(m.spot.intensity,5)
  assert.equal(m.spot.castShadow,true)
  assert.deepEqual(m.spot.shadow.mapSize.toArray(),[1024,1024])
  close(m.spot.angle*180/Math.PI,52)
  for(const lamp of [true,false,true]){
    m.update({...readTrip(trip,4),...camera('desk'),offset:0,lamp})
    assert.equal(m.spot.visible,lamp)
    assert.equal(m.scene.getObjectByName('bulb').material.emissiveIntensity,lamp?2:0)
  }
  const remaining=new Set(resources)
  for(const r of resources)r.addEventListener('dispose',()=>assert.ok(remaining.delete(r)))
  m.release()
  assert.equal(remaining.size,0)
  assert.equal(m.scene.children.length,0)
})
test('make rejects a blocked WebGL2 canvas before constructing the renderer',async()=>{
  const canvas={getContext(type){assert.equal(type,'webgl2');return null}}
  await assert.rejects(make(T,canvas,fixture),/WebGL 2 unavailable/)
})
