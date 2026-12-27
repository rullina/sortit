import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import vm from 'node:vm'
import {make} from './adapter.mjs'
import {fixture,anchors} from '../../../11g-00-studio/scene/lab11g/fixture.mjs'
import {anchor,camera,interpolate,projection,readTrip,resolveHit,visible} from '../../../11g-00-studio/scene/lab11g/model.mjs'
import {serve} from '../../../11g-00-studio/scene/lab11g/serve.mjs'

const trip=JSON.parse(readFileSync(new URL('../../contracts/v1/room-trip.json',import.meta.url)))
const raw=readFileSync(new URL('../../../../evidence/11G/vendor/babylon/babylon.js',import.meta.url))
const sha=b=>createHash('sha256').update(b).digest('base64')
assert.equal(sha(raw),'0lLdHRblaNEZQnMXnCJzQcYC5b41NuuE4RixYNcog6A=')
const prefix='// Sortit 11G modified module scope to disable storage probe\nconst localStorage=undefined;\n'
const guarded=prefix+raw

async function load(source){
  const data=new Map([['test','keep']]),writes=[]
  const localStorage={
    getItem:k=>data.get(k)??null,
    setItem(k,v){writes.push(['set',k,v]);data.set(k,v)},
    removeItem(k){writes.push(['remove',k]);data.delete(k)},
    clear(){writes.push(['clear']);data.clear()}
  }
  const context=vm.createContext({localStorage,performance,setTimeout,clearTimeout,URL,Blob,
    addEventListener(){},removeEventListener(){}})
  context.window=context.self=context
  if(vm.SourceTextModule){
    const module=new vm.SourceTextModule(source,{context})
    await module.link(()=>assert.fail('Unexpected import'))
    await module.evaluate()
  }else vm.runInContext('"use strict";\n'+source,context)
  assert.equal(context.localStorage,localStorage)
  assert.equal(context.BABYLON.Engine.Version,'9.40.0')
  return {B:context.BABYLON,writes,data}
}

test('raw UMD negative control removes an existing synthetic key',async()=>{
  const {writes,data}=await load(raw.toString())
  assert.deepEqual(writes,[['set','test',''],['remove','test']])
  assert.equal(data.has('test'),false)
})

test('loopback module preserves existing storage and original pinned payload',async t=>{
  const {server,url}=await serve()
  t.after(()=>server.close())
  const response=await fetch(url+'vendor/babylon/babylon.js',{redirect:'error'})
  assert.equal(response.status,200)
  const body=Buffer.from(await response.arrayBuffer())
  assert.equal(sha(body),sha(guarded))
  const {writes,data}=await load(body.toString())
  assert.deepEqual(writes,[])
  assert.equal(data.get('test'),'keep')
  t.diagnostic('Served SHA-256 (Base64) '+sha(body))
})

test('native Babylon route and independent camera projection',async t=>{
  const {B,writes,data}=await load(guarded)
  const original=JSON.stringify(fixture)
  for(const [width,height] of [[960,600],[720,540]]){
    const engine=new B.NullEngine({renderWidth:width,renderHeight:height,textureSize:1024})
    const a=make(B,engine,fixture)
    const frame=(view,n,offset=0,lamp=true)=>({...camera(view,offset,width,height),...readTrip(trip,n),offset,lamp})
    const mesh=key=>a.scene.getMeshByName(key)
    let worst=0,rays=0
    function submit(f){
      a.draw(f)
      assert.equal(engine.getRenderWidth(),width)
      assert.equal(engine.getRenderHeight(),height)
      for(const part of fixture.parts){
        const m=mesh(part.key)
        assert.equal(m.isEnabled(),visible(part,f),part.key)
        assert.equal(m.metadata.id,part.id)
        assert.equal(m.position.x,part.p[0]+(part.movable?f.offset:0))
      }
      return f
    }
    function ray(f,id,p=anchor(f)){
      const [x,y]=projection(p,f)
      const [u,v]=a.project(p)
      const delta=Math.hypot(x-u,y-v)
      assert.ok(delta<1,'projection error '+delta)
      worst=Math.max(worst,delta)
      const hits=Array.from(a.pick(x,y))
      assert.equal(resolveHit(hits,f),id,hits.join(', '))
      rays++
      return hits
    }
    try{
      await new Promise((resolve,reject)=>{
        a.scene.onReadyTimeoutDuration=9000
        a.scene.onReadyTimeoutObservable.addOnce(()=>reject(Error('Scene preparation timed out')))
        a.scene.executeWhenReady(resolve)
      })
      assert.equal(a.scene.meshes.length,fixture.parts.length)
      const task=a.scene.getLightByName('task')
      const shadowMap=task.getShadowGenerator().getShadowMap()
      assert.equal(shadowMap.getSize().width,1024)
      assert.equal(task.falloffType,B.Light.FALLOFF_GLTF)
      for(const p of fixture.parts){
        const m=mesh(p.key)
        assert.ok(m.material instanceof B.PBRMaterial)
        assert.equal(m.material.roughness,p.roughness)
        assert.equal(m.material.metallic,p.metalness)
        assert.equal(shadowMap.renderList.includes(m),p.cast)
        assert.equal(m.receiveShadows,p.receive)
      }
      const room=submit(frame('room',4))
      ray(room,'head')
      const moving=submit(interpolate(room,frame('s03',1),.43))
      ray(moving,'head')
      const interrupted=submit(interpolate(moving,frame('cab',2),0))
      assert.deepEqual(interrupted.eye,moving.eye)
      assert.equal(anchor(interrupted),null)
      const cab=submit(frame('cab',2))
      ray(cab,'cab',cab.target)
      // The physical shelf is still selectable. The former head location is unknown.
      assert.ok(!ray(cab,'s03',anchors.s03).some(key=>key.startsWith('s03-')))
      for(const offset of [0,.2,0])assert.equal(ray(submit(frame('s03',1,offset)),'head')[0],'s03-ball')
      assert.deepEqual(submit(frame('cab',3)).missing,['head'])
      const front=submit(frame('front',4))
      assert.deepEqual(ray(front,'head').slice(0,2),['window','front-ball'])
      assert.equal(ray(front,'front',[.485,.885,.2765])[0],'window')
      assert.equal(ray(submit(frame('rear',4)),'bag')[0],'body')
      assert.equal(mesh('window').material.disableDepthWrite,true)
      assert.equal(mesh('window').material.alpha,.25)
      for(const on of [true,false,true]){
        submit(frame('desk',4,0,on))
        assert.equal(task.intensity,on?5:0)
        assert.equal(mesh('bulb').material.emissiveColor.r>0,on)
      }
      const pending=submit(frame('front',5))
      assert.deepEqual(pending.missing,['head'])
      ray(pending,'head')
      assert.deepEqual(submit(frame('front',6)).missing,[])
      t.diagnostic(width+' x '+height+' / '+rays+' rays / max error '+worst+' px / filter '+a.info.filter)
    }finally{a.dispose()}
    assert.equal(B.Engine.Instances.length,0)
  }
  assert.equal(JSON.stringify(fixture),original)
  assert.deepEqual(writes,[])
  assert.equal(data.get('test'),'keep')
})
