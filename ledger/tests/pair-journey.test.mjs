import test from 'node:test'
import assert from 'node:assert/strict'
import {createStore} from '../../web/store.js'
import {candidates, decide, relatedIds, saveTransfer, setMystery} from '../../web/parts.js'
import {openLedger} from '../store.mjs'
import {locate} from '../../inventory/index.js'
import {preparePortion} from '../../web/portion.js'
import {transferReview, transferPlan, listingDraft} from '../../web/transfer.js'

const setup=t=>{
  const db=openLedger(':memory:')
  t.after(()=>db.close())
  const mk=()=>{
    const store=createStore({read:()=>JSON.stringify({events:db.log()}),
      commit:(events,revision)=>db.write({action:'append',events,revision})})
    return {store,get inv(){return store.view.inv},home:{personal:true},
      say(){},send(...a){return store.send(...a).ok}}
  }
  const a=mk()
  assert.ok(a.send([{kind:'place.add',place:'bag',label:'Пакет',type:'bag'},
    {kind:'item.add',item:'x',label:'Зажим mx-710',mystery:true,purchaseKop:3040},
    {kind:'seen',item:'x',place:'bag'},{kind:'item.add',item:'y',label:'Штатив',model:'MX-710'},
    {kind:'item.add',item:'z',label:'Камера',model:'BZ-78'}]))
  return {a,b:mk(),mk}
}
test('a new device sees a prior find, ignores one rejection, restores it and links without a move',t=>{
  const {a,mk}=setup(t)
  const {inv}=a, before=locate(inv,'x'), rev=()=>a.store.log.length
  assert.equal(candidates(inv,'x',true)[0].device.id,'y')
  assert.equal(candidates(inv,'y',false)[0].weight,5)
  assert.deepEqual(relatedIds(inv,'y'),[])
  assert.ok(decide(a,'x','y','reject',rev()))
  assert.equal(candidates(mk().inv,'y',false).find(r=>r.part.id==='x').dismissed,true)
  assert.equal(candidates(mk().inv,'z',false).find(r=>r.part.id==='x').dismissed,false)
  assert.ok(decide(a,'x','y','restore',rev()))
  assert.ok(decide(a,'x','y','link',rev()))
  assert.equal(mk().inv.items.get('x').mystery,false)
  assert.deepEqual(relatedIds(mk().inv,'y'),['x'])
  assert.equal(mk().inv.items.size,3)
  assert.deepEqual(locate(mk().inv,'x'),before)
  assert.equal(mk().inv.items.get('x').purchaseKop,3040)
  assert.ok(decide(a,'x','y','unlink',rev()))
  assert.equal(mk().inv.items.get('x').mystery,true)
  assert.ok(a.store.undo())
  assert.deepEqual(relatedIds(a.inv,'x'),['y'])
})
test('two devices share one part and sale choice leaves other gear behind', t=>{
  const {a,mk}=setup(t)
  assert.ok(decide(a,'x','y','link',a.store.log.length))
  assert.ok(decide(a,'x','z','link',a.store.log.length))
  const inv=mk().inv, r=transferReview(inv,new Map(),'z',relatedIds(inv,'z'))
  const p=transferPlan(r,new Map([['x','give']]))
  assert.equal(r.rows.length,1)
  assert.match(r.rows[0].alerts.join(' '),/Штатив/)
  assert.match(p.warnings.join(' '),/Штатив/)
  assert.ok(saveTransfer(a,'z',p.choices,a.store.log.length))
  assert.deepEqual(mk().inv.items.get('z').transfer,p.choices)
  assert.doesNotMatch(listingDraft(p,true),/Пакет|Штатив/)
  assert.equal(mk().inv.items.size,3)
  assert.equal(locate(mk().inv,'x').place,'bag')
})
test('stale decisions, indirect cycles, archived candidates and identity splits', t=>{
  const {a,b}=setup(t), old=b.store.log.length
  assert.ok(decide(a,'x','y','link',a.store.log.length))
  assert.equal(decide(b,'x','z','reject',old),false)
  assert.equal(saveTransfer(b,'y',[],old),false)
  assert.ok(decide(a,'y','z','link',a.store.log.length))
  assert.equal(a.send({kind:'item.edit',item:'z',partOf:['x']}),false)
  assert.equal(candidates(a.inv,'z',true).some(r=>r.device.id==='x'),false)
  assert.ok(a.send({kind:'item.edit',item:'x',count:3}))
  assert.equal(preparePortion(a.store,a.inv.items.get('x')),null)
  assert.ok(a.send({kind:'item.retire',item:'y'}))
  assert.deepEqual(relatedIds(a.inv,'x'),[])
  assert.ok(setMystery(a,'x',true,a.store.log.length))
})
test('a link added by a second window protects the device against undoing its creation', t=>{
  const {a,b}=setup(t)
  assert.ok(a.send({kind:'item.add',item:'new',label:'Бленда'}))
  b.store.sync()
  assert.ok(decide(b,'x','new','link',b.store.log.length))
  assert.equal(a.store.undo(),null)
  assert.match(a.store.undoError,/изменились/)
})
