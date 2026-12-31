import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openLedger} from '../store.mjs'
import {passport} from '../passport.mjs'
import {service} from '../server.mjs'
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
const layout={id:'private-home',rooms:[]}
const event=(item,label='Ёлочная гирлянда')=>({item,kind:'item.add',label,count:1,purchaseKop:60000,id:randomUUID(),received:new Date().toISOString()})
// Two one-pixel fixtures exercise deduplication without household photos.
const bytes='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAANSURBVBhXY/jPwPAfAAUAAf+mXJtdAAAAAElFTkSuQmCC'
const setup=t=>{const l=openLedger(':memory:');t.after(()=>l.close());return l}
const append=(...events)=>({action:'append',revision:0,events})
test('append checks current and same-batch duplicates without partial writes',t=>{
 let l=setup(t)
 assert.throws(()=>l.write(append(event('a'),event('b','елочная  гирлянда'))),e=>e.status===422)
 assert.equal(l.read().revision,0)
 l.write(append(event('a')))
 assert.throws(()=>l.write(append(event('b'))),e=>e.status===409)
 const cmd={...append(event('b')),revision:1}
 assert.throws(()=>l.write(cmd),e=>e.status===422)
 assert.throws(()=>l.write({...cmd,review:{item:'b',matches:['c']}}))
 l.write({...cmd,review:{item:'b',matches:['a']}})
 assert.equal(l.read().rows.length,2)
})
test('save action, explicit choice and edit',t=>{
 const l=setup(t),cmd={action:'save',data:{label:'USB-C кабель'},revision:0}
 const id=l.write(cmd).changed
 assert.throws(()=>l.write({...cmd,revision:1}),e=>e.status===422)
 l.write({...cmd,id,revision:1})
 l.write({...cmd,revision:2,allowDuplicate:true})
 assert.equal(l.read().rows.length,2)
})
test('atomic rollback on bad image, same bytes with different name blocked',t=>{
 const l=setup(t),p=passport(l.db,layout)
 let cmd={...append(event('a')),photo:{id:'a',body:bytes}}
 assert.throws(()=>l.write({...cmd,photo:{id:'a',body:'AAAA'}}))
 assert.equal(l.read().revision,0)
 l.write(cmd)
 assert.throws(()=>l.write({...append(event('b','Телевизор')),revision:1,photo:{id:'b',body:bytes}}),e=>e.status===422)
 assert.equal(l.read().revision,1)
 assert.deepEqual(p.photoList(),['a'])
 const extra={op:'photo',attach:true,id:'a',body:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAANSURBVBhXY2Bg+P8fAAMCAf/Jsq3uAAAAAElFTkSuQmCC'}
 p.write(extra);p.write(extra)
 assert.equal(p.photoList().length,2)
 assert.equal(Buffer.from(p.photo('a').body).toString('base64'),bytes)
})
const when=(ms=0)=>new Date(Date.now()+ms).toISOString()
const signal={op:'signal',id:'water-kitchen-sink',state:'normal',rev:0,ttl:5,at:when(-10000)}
test('source, time, point, expiry and revision safeguards',t=>{
 const l=setup(t),p=passport(l.db,layout)
 for(const bad of [{id:'extinguisher-entry'},{id:'test'},{ttl:0},{ttl:1.1},{ttl:525601},{state:'broken'},{source:'device'},{at:when(3600000)},{at:'garbage'}])assert.throws(()=>p.write({...signal,...bad}))
 p.write(signal)
 assert.throws(()=>p.write(signal),e=>e.status===409)
 assert.throws(()=>p.write({...signal,rev:1,at:when(-20000)}))
 assert.equal(p.signals()[0].source,'manual')
 assert.equal(p.snapshot().cards.some(i=>i.id===signal.id),false)
})
test('alarm survives disconnect and clear, manual normal required',t=>{
 const l=setup(t),p=passport(l.db,layout)
 p.write({...signal,state:'alarm'})
 for(const state of ['unknown','offline'])assert.throws(()=>p.write({...signal,rev:1,state}))
 assert.equal(p.signals()[0].state,'alarm')
 p.write({...signal,rev:1,at:when()})
 assert.equal(p.signals()[0].state,'normal')
 assert.equal(l.db.prepare('select count(*) n from sensor_log').get().n,2)
})
test('real HTTP backup contains alarms, ledger and original image',async t=>{
 const s=service(':memory:',{layout})
 await new Promise(r=>s.listen(0,'127.0.0.1',r))
 t.after(()=>s.close())
 const req=async(path,data)=>{
 const response=await fetch('http://127.0.0.1:'+s.address().port+path,data?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)}:{})
 assert.equal(response.status,200)
 return response
 }
 const rev=(await (await req('/api')).json()).revision
 await req('/api',{...append(event('a')),revision:rev,photo:{id:'a',body:bytes}})
 await req('/passport',{...signal,state:'alarm'})
 const buf=Buffer.from(await (await req('/backup')).arrayBuffer())
 const dir=mkdtempSync(join(tmpdir(),'sortit-flow-'))
 const path=join(dir,'copy.sqlite')
 writeFileSync(path,buf)
 const d=new DatabaseSync(path,{readOnly:true})
 t.after(()=>{d.close();rmSync(dir,{recursive:true,force:true})})
 assert.equal(d.prepare('pragma integrity_check').get().integrity_check,'ok')
 assert.equal(d.prepare('select state from sensor_log').get().state,'alarm')
 assert.equal(d.prepare('select count(*) n from ledger').get().n,1)
 assert.equal(Buffer.from(d.prepare('select body from item_photos').get().body).toString('base64'),bytes)
})
