import test from 'node:test'
import assert from 'node:assert/strict'
import { project } from '../../inventory/index.js'
import { cableTags } from '../labels.js'
import { foldClothes, cleanCount } from '../../care/clothes.js'
import { pendingHomes, cableList, washState, nextBatch } from './order-actions.js'

const events = list => list.map((row,i)=>({id:'e'+i,...row}))
const thing = (item,fields={}) => ({kind:'item.add',item,label:item,...fields})
const shelf = (place, type='surface') => ({kind:'place.add',place,type,label:place})
const seen = (item,place)=>({kind:'seen',item,place})

test('pending homes exclude retired items, attachments, loans, bags and doubtful sightings',()=>{
  const log=events([
    shelf('box'),shelf('person','person'),shelf('bag','bag'),
    thing('camera'),thing('retired'),thing('withHome',{home:'box'}),thing('borrowed',{owner:'A'}),thing('remote'),thing('lost'),thing('packed'),thing('lens'),thing('book'),
    seen('camera','box'),seen('remote','person'),seen('lost','box'),seen('packed','bag'),
    {kind:'item.retire',item:'retired'},{kind:'absent',item:'lost',place:'box'},{kind:'attached',item:'lens',to:'camera'}
  ])
  const inv=project(log)
  assert.deepEqual(pendingHomes(inv,'bag').map(r=>[r.item.id,r.place]),[['book',undefined],['camera','box']])
  assert.equal(inv.items.get('camera').home,undefined)
})

test('cables use the print code, catch Cyrillic/Latin lookalikes and reserve archived numbers',()=>{
  const cable=(item,label, count=1)=>thing(item,{look:'cable',label,count})
  const inv=project(events([cable('a','HDMI К01'),cable('b','USB K01'),cable('c','Старый К02'),{kind:'item.retire',item:'c'},cable('d','Провод',2),thing('x')]))
  const r=cableList(inv,[])
  assert.equal(r.suggestion,'К03')
  assert.deepEqual(r.list.map(x=>x.issue),['duplicate','duplicate','group'])
  for (const x of r.list) assert.deepEqual(cableTags(inv,[],[x.i.id]).map(t=>t.big),[x.code,x.code])
})

test('a timed partial load waits for explicit unloading and drying; another load stays independent',()=>{
  const log=events([thing('socks',{count:6}),thing('tee'),{kind:'cloth.set',item:'socks',state:'worn',n:2},{kind:'cloth.set',item:'tee',state:'worn'}])
  const state=t=>washState(project(log),log,t)
  const start=nextBatch(state(0).worn,['e2'],'start',1000,1)
  assert.equal(start.length,1)
  log.push({...start[0],id:'cycle-1'})
  assert.equal(state(60999).due,0)
  assert.equal(state(61000).due,1)
  assert.equal(state(61000).worn[0].item.id,'tee')
  assert.equal(cleanCount(foldClothes(log),project(log).items.get('socks')),4)
  const unload=nextBatch(state(62000).wash,['cycle-1'],'unload')
  log.push({...unload[0],id:'unload'})
  assert.equal(state(62000).due,0)
  assert.equal(state(62000).drying[0].e.n,2)
  const clean=nextBatch(state(65000).drying,['unload'],'clean')
  assert.deepEqual(clean,[{kind:'cloth.set',item:'socks',state:'clean'}])
  log.push({...clean[0],id:'clean'})
  assert.equal(state(66000).drying.length,0)
  log.push({kind:'void',id:'undo',of:'clean'})
  assert.equal(state(66000).drying.length,1)
})

test('new reports, archives and undo invalidate stale selection and timers',()=>{
  const log=events([thing('x'),{kind:'cloth.set',item:'x',state:'wash',checkAt:2000},{kind:'cloth.set',item:'x',state:'wash',checkAt:7000}])
  const state=()=>washState(project(log),log,3000)
  assert.equal(state().due,0)
  assert.deepEqual(nextBatch(state().wash,['e1'],'unload'),[])
  log.push({kind:'void',id:'u',of:'e2'})
  assert.equal(state().due,1)
  log.push({kind:'item.retire',id:'r',item:'x'})
  assert.equal(state().due,0)
})

test('no batch submitted for invalid timing, empty selection or wrong phase',()=>{
  const log=events([thing('x'),{kind:'cloth.set',item:'x',state:'worn'}])
  const {worn}=washState(project(log),log,0)
  for(const n of [0,-1,NaN,1.5,1441]) assert.deepEqual(nextBatch(worn,['e1'],'start',0,n),[])
  assert.deepEqual(nextBatch(worn,[],'start',0,90),[])
  assert.deepEqual(nextBatch(worn,['e1'],'clean'),[])
})
