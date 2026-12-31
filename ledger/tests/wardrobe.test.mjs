import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {mkdtempSync,rmSync} from 'node:fs'
import {backup,DatabaseSync} from 'node:sqlite'
import {join} from 'node:path'
import {openLedger} from '../store.mjs'
import {project} from '../../inventory/index.js'
import {stats} from '../../web/valuation.js'
import {asCm,asMm,validateProfile,readProfile,profileOf,isClothing,wearLog,notesByItem} from '../../web/wardrobe.js'

let clock=Date.now()-3600000
const event=(kind,fields={},item='a')=>({id:randomUUID(),received:new Date(++clock).toISOString(),kind,item,...fields})
const sample={brand:'Пример',size:'L',reference:true,mm:{chest:565,sleeve:604,fromNeck:881}}
const add=(fields={},item)=>event('item.add',{category:'Одежда',label:'Худи',count:1,...fields},item)
const memo=(text='Удобно',fields={},item)=>event('wardrobe.note',{text,...fields},item)
const append=(l,...events)=>l.write({action:'append',revision:l.log().length,events})
const setup=t=>{const l=openLedger(':memory:');t.after(()=>l.close());return l}
test('cm accept decimal commas and reject unrepresentable values',()=>{
 assert.equal(asMm(' 56,5 ','chest'),565)
 assert.equal(asMm('0.1','chest'),1)
 assert.equal(asMm('400','chest'),4000)
 assert.equal(asMm(' ','waist'),null)
 for(const mm of [1,21,33,56,604,881,1000,4000])assert.equal(asMm(asCm(mm),'inseam'),mm)
 for(const s of ['-5','3,11','0','400.1','1e2','17см','Infinity','-0'])assert.throws(()=>asMm(s,'waist'))
})
test('simple card and optional attributes read from pre-existing inventory',()=>{
 const plain=readProfile(()=> '')
 assert.deepEqual(plain,{brand:'',size:'',reference:false,mm:{}})
 assert.equal(isClothing({category:'  одежда  '}),true)
 assert.equal(isClothing({category:'Обувь'}),false)
 assert.equal(isClothing({}),false)
 const legacy={traits:[['Марка','Пример'],['Размер','XL']]}
 assert.deepEqual(profileOf(legacy),{...plain,brand:'Пример',size:'XL'})
 assert.deepEqual(profileOf({...legacy,wardrobe:sample}),sample)
 assert.deepEqual(readProfile(k=>({'fit-waist':'42,5','fit-star':'on','fit-inseam':'84'}[k]||'')),{...plain,reference:true,mm:{waist:425,inseam:840}})
})
test('malformed measurements roll back the batch and card API',t=>{
 const l=setup(t)
 for(const wardrobe of [null,[],{...sample,reference:1},{...sample,size:'x'.repeat(49)},{...sample,brand:[]},{...sample,unknown:true},...[{sleeve:'60'},{waist:0},{chest:-1},{thigh:4001},{inseam:2.3},{x:2},null,[]].map(mm=>({...sample,mm}))]){
   assert.throws(()=>append(l,add({wardrobe}),memo()))
   assert.throws(()=>l.write({action:'save',data:{label:'Худи',wardrobe},revision:0}))
   assert.equal(l.read().revision,0)
 }
})
test('one paid card in both views, with packing axes and fit unaffected by notes or partial edits',t=>{
 const l=setup(t)
 append(l,add({wardrobe:sample,purchaseKop:389000,sizeMm:[400,240,110]}),memo())
 append(l,event('item.edit',{note:'Оставить'}))
 l.write({action:'save',id:'a',revision:3,data:{model:'A1'}})
 const {rows}=l.read()
 assert.equal(rows.length,1)
 assert.equal(stats(rows,'purchaseKop','place').total,389000)
 assert.deepEqual(rows[0].sizeMm,[400,110,240])
 assert.deepEqual(rows[0].wardrobe,sample)
 const item=project(l.log()).items.get('a')
 assert.deepEqual(item.sizeMm,[400,240,110])
 assert.equal(item.model,'A1')
 assert.deepEqual(item.wardrobe,sample)
 assert.equal(wearLog(l.log()).size,1)
})
test('one correction retains original date, removal and undo stay local to that note',t=>{
 const l=setup(t), n=memo(), next=memo('После стирки тесно')
 append(l,add(),n,next)
 const edit=memo('После стирки чуть тесно',{entry:next.id,previous:next.id})
 append(l,edit)
 const list=()=>notesByItem(l.log()).get('a')
 assert.equal(list()[0].when,next.received)
 assert.equal(list()[0].text,edit.text)
 const remove=event('wardrobe.remove',{entry:next.id,previous:edit.id})
 append(l,remove)
 assert.deepEqual(list().map(x=>x.text),[n.text])
 append(l,event('void',{of:remove.id}))
 assert.equal(list()[0].text,edit.text)
 append(l,event('void',{of:edit.id}))
 assert.equal(list()[0].text,next.text)
 append(l,event('void',{of:next.id}))
 assert.deepEqual(list().map(x=>x.text),[n.text])
})
test('reject stale, cross-item, repeated and conflicting changes without partial writes',t=>{
 const l=setup(t), n=memo()
 append(l,add(),n,add({label:'Рубашка'},'b'))
 const rev={entry:n.id,previous:n.id}
 assert.throws(()=>append(l,memo('Чужая запись',rev,'b')),e=>e.status===409)
 assert.throws(()=>append(l,memo('раз',rev),memo('два',rev)),e=>e.status===409)
 append(l,memo('новая версия',rev))
 assert.throws(()=>append(l,event('item.edit',{wardrobe:sample}),memo('из другого окна',rev)),e=>e.status===409)
 assert.equal(l.read().revision,4)
 assert.equal(project(l.log()).items.get('a').wardrobe,undefined)
 assert.equal(wearLog(l.log()).get(n.id).text,'новая версия')
})
test('retirement hides clothing without losing history, restore does not create a second card',t=>{
 const l=setup(t), n=memo()
 // An offline note may arrive last despite an older timestamp.
 const ahead=Date.now()+10000
 n.received=new Date(ahead-1).toISOString()
 append(l,add({wardrobe:sample,received:new Date(ahead).toISOString()}),n)
 l.write({action:'archive',revision:2,id:'a'})
 assert.ok(l.read().rows[0].retired)
 assert.throws(()=>append(l,memo()))
 l.write({action:'restore',revision:3,id:'a'})
 assert.equal(l.read().rows.length,1)
 assert.equal(wearLog(l.log()).get(n.id).text,n.text)
 assert.deepEqual(l.read().rows[0].wardrobe,sample)
})
test('reject notes on non-clothing, missing items, blank or oversized observations',t=>{
 const l=setup(t)
 assert.throws(()=>append(l,memo()))
 assert.throws(()=>append(l,add({category:'Съёмка'}),memo()))
 for(const s of ['   ','x'.repeat(601),{},null])assert.throws(()=>append(l,add(),memo(s)))
 assert.equal(l.read().revision,0)
 append(l,add(),memo('я'.repeat(600)))
 assert.equal(l.read().revision,2)
})
test('matching name needs a decision even when sizes differ',t=>{
 const l=setup(t)
 append(l,add({wardrobe:sample}))
 assert.throws(()=>append(l,add({wardrobe:{...sample,size:'M'}},'b'),memo('Тесно',{},'b')),e=>e.status===422)
 assert.equal(l.read().revision,1)
 assert.equal(wearLog(l.log()).size,0)
})
test('SQLite backup and reopening preserve the same garment and observations',async t=>{
 const dir=mkdtempSync(join(process.cwd(),'qa-fit-')),path=join(dir,'test.sqlite')
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 const l=setup(t)
 append(l,add({wardrobe:sample}),memo('Сидит отлично'))
 await backup(l.db,path)
 const db=new DatabaseSync(path,{readOnly:true})
 try{assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')}finally{db.close()}
 const copy=openLedger(path)
 try{
 assert.deepEqual(copy.read(),l.read())
 assert.deepEqual(wearLog(copy.log()),wearLog(l.log()))
 }finally{copy.close()}
})
