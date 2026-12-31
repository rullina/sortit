import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openLedger} from '../store.mjs'
import {createStore} from '../../web/store.js'
import {planMove} from '../../web/unpack.js'
import {locate} from '../../inventory/index.js'
import {roomValues} from '../../web/room-values.js'
const rooms=['hall','kitchen','blue'].map(id=>({id,label:id}))
const labels=['Пальто','Худи','Свитер','Рубашка','Кружка','Вилка','Сковородка','Тарелка','Монитор','Клавиатура','Книга','Блокнот']
function experiment(width){
 const ledger=openLedger(':memory:')
 const store=createStore({read:()=>JSON.stringify({events:ledger.log(),gen:'test'}),commit:(events,revision)=>ledger.write({action:'append',events,revision})})
 try{
  assert.ok(store.send([{kind:'place.add',place:'home',type:'home',label:'Дом'},...rooms.map(r=>({kind:'place.add',type:'room',parent:'home',place:r.id,label:r.label})),...labels.map((label,i)=>({kind:'item.add',item:label,label,purchaseKop:(i+1)*30000}))]).ok)
  const before=ledger.read().revision
  let writes=0
  for(let i=0;i<labels.length;i+=width){
   const action=planMove(store.view.inv,{ids:labels.slice(i,i+width),dest:rooms[Math.floor(i/4)].id})
   assert.ok(store.send(action.events,'test',{guardUndo:true}).ok)
   writes++
  }
  const result={writes,events:ledger.read().revision-before,items:labels.map(id=>locate(store.view.inv,id).place),total:roomValues(store.view.inv,rooms,'purchaseKop').summary.total}
  for(let i=0;i<writes;i++)assert.ok(store.undo())
  for(const id of labels)assert.equal(locate(store.view.inv,id),null)
  return result
 }finally{ledger.close()}
}
test('12 objects and 3 destinations: same outcome in 3 commits instead of 12, reversible',()=>{
 const one=experiment(1),batch=experiment(4)
 assert.deepEqual({...one,writes:3},batch)
 assert.equal(one.writes,12)
 assert.equal(batch.events,12)
 assert.equal(batch.total,2340000)
 console.log('Scenario results',JSON.stringify({one,batch}))
})
