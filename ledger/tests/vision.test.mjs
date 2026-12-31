import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {photoBytes,photoRows,visionService} from '../vision.mjs'
import {openLedger} from '../store.mjs'
import {createStore} from '../../web/store.js'
import {reviewRows,saveRows} from '../../web/photo-intake.js'
import {locate} from '../../inventory/index.js'
const jpeg=readFileSync(new URL('./fixtures/canvas.jpg', import.meta.url))
const body=jpeg.toString('base64')
const cmd={op:'analyze',confirmed:true,body}
const rows=[{label:'Кабель USB-C',count:2,uncertain:false},{label:'Наушники',count:1,uncertain:true}]
const db=t=>{const d=new DatabaseSync(':memory:');t.after(()=>d.close());return d}
test('browser metadata removed and over-limit, truncated, non-JPEG or appended data refused',()=>{
 const clean=photoBytes(body)
 assert.ok(clean.length<jpeg.length)
 assert.equal(clean.includes(Buffer.from('ICC_PROFILE')),false)
 assert.equal(clean.readUInt16BE(0),0xffd8)
 const huge=Buffer.from(clean);huge.writeUInt16BE(1025,huge.indexOf(Buffer.from([255,192]))+7)
 for(const b of [huge,Buffer.from('no'),clean.subarray(0,-5),Buffer.concat([jpeg,jpeg])])assert.throws(()=>photoBytes(b.toString('base64')))
})
test('uncertain rows stay unselected, untrusted extra fields never leave parser',()=>{
 const parsed=photoRows(rows.map(r=>({...r,selected:true,price:100000,extra:{}})))
 assert.deepEqual(parsed.map(r=>r.selected),[true,false])
 assert.equal(parsed[1].price,undefined)
 for(const bad of [null,Array(31).fill(rows[0]),[{...rows[0],count:-1}],[{...rows[0],count:1.5}],[{...rows[0],label:' '}],[{...rows[0],uncertain:'yes'}]])assert.throws(()=>photoRows(bad))
})
test('explicit consent, concurrent calls, retry after cancel, cache, zero writes on inference', async t=>{
 let calls=0
 const d=db(t)
 const run=visionService(d,async bytes=>{calls++;assert.ok(bytes.length>1000);return rows})
 await assert.rejects(run({...cmd,confirmed:false}))
 assert.equal(calls,0)
 const c=new AbortController(), p=run(cmd,c.signal)
 await assert.rejects(run(cmd),e=>e.status===409)
 c.abort()
 // First run may have already completed by now, but never produces two calls.
 await p.catch(()=>{})
 const next=await run(cmd)
 assert.equal(next.cached,true)
 assert.equal(calls,1)
 assert.equal(d.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type='table'").get().n,0)
})
test('failed or cancelled calls are not cached',async t=>{
 let n=0
 const c=new AbortController()
 const run=visionService(db(t),async()=>{if(!n++)throw Error('offline');if(n===2)c.abort();return rows})
 await assert.rejects(run(cmd))
 await assert.rejects(run(cmd,c.signal))
 assert.equal((await run(cmd)).cached,false)
 assert.equal(n,3)
})
test('single versioned draft contains rows only and rejects stale overwrite',async t=>{
 const d=db(t),run=visionService(d)
 assert.deepEqual(await run({op:'read'}),{revision:0,rows:null})
 const r=await run({op:'save',rows:photoRows(rows),revision:0,body})
 assert.equal(r.revision,1)
 assert.equal((await run({op:'read'})).rows[1].selected,false)
 assert.ok(d.prepare('SELECT body FROM photo_draft').get().body.length<300)
 await assert.rejects(run({op:'clear',revision:0}),e=>e.status===409)
 assert.equal((await run({op:'clear',revision:1})).rows,null)
})
test('only reviewed names and counts produce inventory events. Reject repeated entries and undo atomically',t=>{
 const l=openLedger(':memory:');t.after(()=>l.close())
 const store=createStore({read:()=>JSON.stringify({gen:'qa',events:l.log()}),commit:(events,revision)=>l.write({action:'append',events,revision})})
 const app={get inv(){return store.view.inv},get trips(){return store.view.trips},send:(...a)=>store.send(...a).ok}
 const review=photoRows(rows)
 app.send([{kind:'place.add',place:'home',type:'home',label:'Дом'},{kind:'place.add',place:'a',type:'room',parent:'home',label:'Кухня'}])
 assert.throws(()=>saveRows(app,[review[0],review[0]],'a'))
 assert.throws(()=>saveRows(app,review,'missing'))
 assert.equal(l.read().rows.length,0)
 assert.ok(saveRows(app,review,'a'))
 const current=l.read().rows
 assert.equal(current.length,1)
 assert.equal(current[0].count,2)
 assert.equal(locate(app.inv,current[0].id).place,'a')
 assert.equal(reviewRows(app,review)[0].blocked,true)
 assert.ok(reviewRows(app,[{label:'USB-C кабель',count:1}])[0].blocked)
 assert.throws(()=>saveRows(app,review,'a'))
 assert.ok(store.undo());assert.equal(l.read().rows.length,0)
})
test('one analysis per collage, frame limits and separate prompt cache keys',async t=>{
 const counts=[]
 const run=visionService(db(t),async (bytes,signal,n)=>{counts.push(n);return rows})
 for (const frames of [0,1.2,5,'2',-1]) await assert.rejects(run({...cmd,frames}))
 for (const frames of [1,2,3,4]){
  assert.equal((await run({...cmd,frames})).cached,false)
  assert.equal((await run({...cmd,frames})).cached,true)
 }
 assert.deepEqual(counts,[1,2,3,4])
})
