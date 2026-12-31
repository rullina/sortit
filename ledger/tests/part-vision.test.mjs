import test from 'node:test'
import assert from 'node:assert/strict'
import {visionService} from '../vision.mjs'
import {comparePhotos,loadPartPhoto,comparePartBlobs} from '../../web/part-vision.js'

// Synthetic baseline JPEG. Three 8×8 gray tiles, with a gutter in the middle.
const body='/9j/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAALCAAIABgBAREA/8QAJgABAAAAAAAAAAAAAAAAAAAACBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQAAPwA/kAQD/9k='
const jpeg=Buffer.from(body,'base64')
const cmd={op:'compare',confirmed:true,frames:2,body}
const answer={verdict:'possible',evidence:'Видны похожие пазы.',check:'Сверь расстояние между пазами.'}
const meta=Buffer.from([255,225,0,6,69,120,105,102])
const marked=Buffer.concat([jpeg.subarray(0,2),meta,jpeg.subarray(2)]).toString('base64')
const left='/photo/part',right='/photo/extra%3Aitem%3A123'
const blob=id=>new File([jpeg],id,{type:'image/jpeg'})

test('only an explicitly approved two-frame JPEG reaches the worker',async t=>{
  const worker=t.mock.fn()
  const run=visionService(null,worker)
  const odd=Buffer.from(jpeg),tall=Buffer.from(jpeg)
  const sof=jpeg.indexOf(Buffer.from([255,192]))
  odd.writeUInt16BE(23,sof+7)
  tall.writeUInt16BE(509,sof+5)
  const hidden=Buffer.concat([jpeg.subarray(0,-2),meta,jpeg.subarray(-2)])
  const wrong=[odd,tall,hidden,Buffer.concat([jpeg,jpeg])].map(b=>({body:b.toString('base64')}))
  for(const fields of [...wrong,{body:''},{body:'a'.repeat(2097153)},{frames:1},{frames:null},{frames:'2'},
    {confirmed:false},{confirmed:1},{confirmed:undefined},{crop:false},{crop:true},{name:'extra'},{op:'unknown'}])
    await assert.rejects(run({...cmd,...fields}),{status:400})
  await assert.rejects(run(cmd,AbortSignal.abort()),{status:499})
  assert.equal(worker.mock.callCount(),0)
})

test('strip metadata, share no results with inventory, never persist comparisons',async()=>{
  const calls=[]
  const run=visionService(null,async(bytes,signal,frames,crop,mode)=>{
    assert.deepEqual(bytes,jpeg)
    calls.push([frames,crop,mode])
    return mode==='compare'?answer:[]
  })
  const ordinary={...cmd,op:'analyze'}
  assert.equal((await run(ordinary)).cached,false)
  for(const input of [cmd,{...cmd,body:marked}])assert.deepEqual(await run(input),answer)
  assert.equal((await run(ordinary)).cached,true)
  assert.deepEqual(calls,[[2,false,undefined],[2,false,'compare'],[2,false,'compare']])
})

test('comparison shares the worker lock and discards late answers after cancellation',async()=>{
  const c=new AbortController(),pending=Promise.withResolvers()
  const run=visionService(null,async(_,signal)=>signal===c.signal?pending.promise:answer)
  const task=run(cmd,c.signal)
  await assert.rejects(run(cmd),{status:409})
  await assert.rejects(run({...cmd,op:'analyze'}),{status:409})
  c.abort()
  pending.resolve(answer)
  await assert.rejects(task,{status:499})
  assert.deepEqual(await run(cmd),answer)
})

test('reject malformed, non-Russian, overlong or actionable worker fields',async()=>{
  let value
  const run=visionService(null,async()=>value)
  for(value of [null,[],{...answer,verdict:'confirmed'},{...answer,item:'link'},{...answer,check:' '},
    {...answer,check:'yes'},{...answer,evidence:'\nтекст'},{...answer,check:'Смотри https://example.invalid'},
    {...answer,evidence:'<b>текст</b>'},{...answer,evidence:'я'.repeat(241)},{...answer,check:'я'.repeat(161)}])
    await assert.rejects(run(cmd),{status:502})
  for(const verdict of ['possible','unlikely','unclear']){
    value={...answer,verdict,check:' '+answer.check}
    assert.deepEqual(await run(cmd),{...answer,verdict})
  }
})

test('reject outside routes, redirects by policy, duplicate keys and invalid media',async t=>{
  const get=t.mock.method(globalThis,'fetch',async()=>new Response('not a photo'))
  for(const path of ['https://example.invalid/photo/1','//other/photo/1','/document/1','/photo/..',
    '/photo/%2E%2E','/photo/a%2Fb','/photo/%zz','/photo/abc?foo','/photo/id#x',null,left+'#123'])
    await assert.rejects(comparePhotos(left,path))
  await assert.rejects(loadPartPhoto(left,AbortSignal.abort()),{name:'AbortError'})
  assert.equal(get.mock.callCount(),0)
  await assert.rejects(loadPartPhoto(left),/JPEG/)
  await assert.rejects(comparePartBlobs(blob('a'),new Blob(['a'],{type:'image/svg+xml'})),/JPEG/)
  assert.equal(get.mock.callCount(),1)
})

test('reject a forged image type and hide raw fetch failures without retry',async t=>{
  const get=t.mock.method(globalThis,'fetch',async()=>new Response('bad',{headers:{'Content-Type':'image/jpeg'}}))
  await assert.rejects(loadPartPhoto(left),/прочитать фото/)
  get.mock.mockImplementation(async()=>{throw new TypeError('raw network failure')})
  await assert.rejects(loadPartPhoto(right),/Нет связи с Sortit/)
  assert.equal(get.mock.callCount(),2)
})

function canvas(t,onRead=()=>{}){
  const reads=[],draws=[]
  const stubs={
    async createImageBitmap(file){
      reads.push(file)
      onRead()
      return {width:720,height:720,close(){}}
    },
    document:{createElement(tag){
      assert.equal(tag,'canvas')
      return {
        getContext(){return {fillRect(){},drawImage(...args){draws.push(args)}}},
        toDataURL(type){
          assert.equal(type,'image/jpeg')
          return 'data:image/jpeg;base64,'+(this.width===1024?body:reads.length)
        }
      }
    }}
  }
  for(const [name,value] of Object.entries(stubs)){
    Object.defineProperty(globalThis,name,{value,configurable:true})
    t.after(()=>{delete globalThis[name]})
  }
  return {reads,draws}
}

test('send only the approved in-memory snapshots in order, once, despite concurrent replacement',async t=>{
  const {signal}=new AbortController()
  const {reads,draws}=canvas(t)
  const original=[blob('part'),blob('parent')]
  const images=new Map([[left,original[0]],[right,original[1]]])
  const run=visionService(null,async bytes=>{assert.deepEqual(bytes,jpeg);return answer})
  const calls=[]
  t.mock.method(globalThis,'fetch',async(path,options)=>{
    calls.push(path)
    assert.equal(options.mode,'same-origin')
    assert.equal(options.redirect,'error')
    assert.equal(options.cache,'no-store')
    assert.equal(options.signal,signal)
    if(images.has(path))return {ok:true,blob:async()=>images.get(path)}
    assert.equal(path,'/vision')
    assert.equal(options.method,'POST')
    assert.deepEqual(JSON.parse(options.body),cmd)
    return Response.json(await run(JSON.parse(options.body),signal))
  })
  const a=await loadPartPhoto(left+'#123',signal),b=await loadPartPhoto(right,signal)
  assert.deepEqual(calls,[left,right])
  images.set(left,blob('replacement'))
  assert.deepEqual(await comparePartBlobs(a,b,signal),answer)
  assert.deepEqual(calls,[left,right,'/vision'])
  assert.equal(reads[0],original[0])
  assert.equal(reads[1],original[1])
  assert.deepEqual(draws.slice(-2).map(d=>d.slice(1)),[[0,0],[516,0]])
})

test('cancel during preparation before any upload or reject an invalid result without retry',async t=>{
  const c=new AbortController()
  canvas(t,()=>c.abort())
  const post=t.mock.method(globalThis,'fetch',async()=>Response.json({...answer,verdict:'yes'}))
  const a=blob('one'),b=blob('two')
  await assert.rejects(comparePartBlobs(a,a))
  await assert.rejects(comparePartBlobs(a,b,c.signal),{name:'AbortError'})
  assert.equal(post.mock.callCount(),0)
  await assert.rejects(comparePartBlobs(a,b),{status:502})
  assert.equal(post.mock.callCount(),1)
})
