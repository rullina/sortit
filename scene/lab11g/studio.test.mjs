import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fixture} from './fixture.mjs'
import {readTrip,visible,anchor,resolveHit,camera,interpolate,projection} from './model.mjs'
import {serve,routes,verify,receipts} from './serve.mjs'
const trip=JSON.parse(readFileSync(new URL('../../contracts/v1/room-trip.json',import.meta.url)))
const f=n=>({...readTrip(trip,n),offset:0})
test('all six immutable observations agree with the fixture, including fresh return checks',()=>{
  const before=JSON.stringify(trip)
  for(const c of trip.trip.checks){
    const state=f(Number(c.after.slice(-1)))
    assert.equal(state.place,c.focus)
    assert.deepEqual(state.missing,c.missing)
    assert.equal(state.packed,state.n>=3)
    assert.equal(anchor(state)===null,c.focus==='cab')
    const parts=fixture.parts.filter(p=>visible(p,state))
    assert.equal(parts.some(p=>p.id==='stand'),!state.packed)
    assert.equal(parts.filter(p=>p.id==='head').length,c.focus==='cab'?0:5)
  }
  assert.equal(f(1).place,'s03')
  for(const n of [0,1.1,7,undefined])assert.throws(()=>f(n))
  assert.throws(()=>readTrip({...trip,synthetic:false},4))
  assert.equal(JSON.stringify(trip),before)
})
test('unique geometry keys, one alpha surface, exact 55 × 65 × 55 mm visual envelope',()=>{
  const parts=fixture.parts
  assert.equal(new Set(parts.map(p=>p.key)).size,parts.length)
  assert.deepEqual(parts.filter(p=>p.alpha<1).map(p=>p.key),['window'])
  for(const p of parts){
    assert.ok(p.size.every(v=>v>0)&&p.p.every(Number.isFinite))
    assert.ok(['box','cylinder','sphere'].includes(p.shape))
  }
  for(const only of ['front','s03']){
    const head=parts.filter(p=>p.only===only)
    const size=[0,1,2].map(i=>Math.round(1000*(Math.max(...head.map(p=>p.p[i]+p.size[i]/2))-Math.min(...head.map(p=>p.p[i]-p.size[i]/2)))))
    assert.deepEqual(size,trip.asset.sizeMm)
    assert.notDeepEqual(size,trip.packing.envelopeMm)
  }
})
test('opaque surfaces stop rays, coarse observations discard stale part hits',()=>{
  assert.equal(resolveHit(['window','front-ball','body'],f(4)),'head')
  assert.equal(resolveHit(['window','lining','front-ball'],f(4)),'front')
  assert.equal(resolveHit(['body','front-ball','window'],f(4)),'bag')
  assert.equal(resolveHit(['s03-ball','back'],f(2)),'cab')
  assert.equal(resolveHit(['s03-ball'],f(2)),null)
  assert.equal(resolveHit(['s03-ball'],f(1)),'head')
  assert.equal(resolveHit(['stand0'],f(3)),null)
  assert.equal(resolveHit(['stand0'],f(2)),'stand')
})
test('camera fits both resolutions, including moved cabinet, pocket and interrupted destinations',()=>{
  for(const [w,h] of [[960,600],[720,540]]){
    for(const offset of [0,.2]){
      for(const view of ['front','rear','s03','cab']){
        const cam=camera(view,offset,w,h)
        const bounds=view==='cab'?[[.45,.9,.25],[-.78+offset,.90,-.18]]:
          view==='s03'?[[.41,.12,.12],[-.78+offset,1.04,-.055]]:
          view==='rear'?[[.08,.07,.01],[.44,.904,-.077]]:[[.084,.08,.01],[.44,.904,.2765]]
        for(let b=0;b<8;b++){
          const p=bounds[1].map((v,i)=>v+bounds[0][i]*(b&(1<<i)?1:-1))
          const [x,y,z]=projection(p,cam)
          assert.ok(x>0&&x<w&&y>0&&y<h&&z>cam.near&&z<cam.far,JSON.stringify({view,w,h,x,y,z}))
        }
      }
      const mid=interpolate(camera('room'),camera('s03'),.34)
      assert.deepEqual(interpolate(mid,camera('cab'),0),mid)
      assert.deepEqual(interpolate(mid,camera('cab'),1),camera('cab'))
      assert.deepEqual(camera('s03',0),camera('s03'))
    }
  }
})
test('room frames every corner of the furniture at both buffer sizes',()=>{
  for(const [w,h] of [[960,600],[720,540]]){
    for(const offset of [0,.2]){
      const cam=camera('room',offset,w,h)
      for(const {key,p,size,movable,id} of fixture.parts){
        if(id==='room')continue
        for(let b=0;b<8;b++){
          const corner=p.map((v,i)=>v+(movable&&i===0?offset:0)+(b&(1<<i)?1:-1)*size[i]/2)
          const [x,y,z]=projection(corner,cam)
          assert.ok(x>0&&x<w&&y>0&&y<h&&z>cam.near&&z<cam.far,JSON.stringify({key,w,h,x,y,z}))
        }
      }
    }
  }
})
test('only the Babylon runtime gets a module-local storage guard, licenses and pins stay intact',async t=>{
  const {server,url}=await serve()
  t.after(()=>server.close())
  for(const {file,bytes,sha256} of receipts){
    const res=await fetch(url+'vendor/'+file)
    assert.equal(res.status,200)
    const body=Buffer.from(await res.arrayBuffer())
    assert.equal(Number(res.headers.get('content-length')),body.length)
    if(file==='babylon/babylon.js'){
      assert.equal(body.length,9118177)
      assert.equal(createHash('sha256').update(body).digest('hex'),'0d0b7e4177388b0100bafb9d08ed0a8f5382c1ee64f1e403689f52f3a4637470')
      assert.equal(body.subarray(0,-bytes).toString(),'// Sortit 11G modified module scope to disable storage probe\nconst localStorage=undefined;\n')
    }else assert.equal(body.length,bytes)
    assert.equal(createHash('sha256').update(body.subarray(-bytes)).digest('base64'),sha256)
  }
})
test('loopback serves only allowlisted files and detects offline package changes',async t=>{
  const files=routes()
  verify(files)
  files.set('/vendor/'+receipts[0].file,files.get('/index.html'))
  assert.throws(()=>verify(files))
  const {server,url}=await serve()
  t.after(()=>server.close())
  for(const path of ['/','/model.mjs','/trip.json','/manifest.json','/manrope.woff2','/OFL.txt']){
    const res=await fetch(new URL(path,url))
    assert.equal(res.status,200)
    assert.match(res.headers.get('content-security-policy'),/default-src 'self'/)
    await res.arrayBuffer()
  }
  for(const path of ['.git/config','%2e%2e%2fREADME.md','pins.mjs','serve.mjs','vendor/','scene/viewer.js']){
    assert.equal((await fetch(url+path)).status,404)
  }
  assert.equal((await fetch(url,{method:'POST'})).status,405)
})

