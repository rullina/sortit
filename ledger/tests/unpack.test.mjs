import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createStore} from '../../web/store.js'
import {planMove,planBox,tripBags,atFloor,floorPlan,reason,places} from '../../web/unpack.js'
import {openLedger} from '../store.mjs'
import {locate,pathLabel} from '../../inventory/index.js'
import {roomValues} from '../../web/room-values.js'
const place=(place,parent,type='room',label=place)=>({kind:'place.add',place,label,parent,type})
const item=(item,fields={})=>({kind:'item.add',item,label:item,count:1,...fields})
const seen=(item,place)=>({kind:'seen',item,place})
const roomList=[{id:'a',label:'A'},{id:'b',label:'B'}]
const setup=t=>{
 const ledger=openLedger(':memory:');t.after(()=>ledger.close())
 const open=()=>createStore({read:()=>JSON.stringify({gen:'one',events:ledger.log()}),commit:(events,revision)=>ledger.write({action:'append',revision,events})})
 const store=open()
 const save=(events,s=store)=>assert.equal(s.send(events,'',{guardUndo:true}).saved,true)
 save([place('home',null,'home'),place('a','home'),place('b','home'),place('desk','a','surface'),place('bag','a','bag'),place('other',null,'person'),place('box','b','box'),place('small','box','box'),item('camera',{home:'desk',purchaseKop:12000}),item('cord',{count:3,purchaseKop:6400}),item('h'),seen('camera','desk'),seen('h','small')])
 return {store,open,save,view:()=>store.view.inv}
}
test('one action moves multiple cards, preserves values, counts and previous homes',t=>{
 const {view,store,save,open}=setup(t)
 const plan=planMove(view(),{ids:['camera','cord'],dest:'b'})
 assert.deepEqual([plan.units,plan.moved,plan.assigned],[4,2,0])
 save(plan.events)
 assert.equal(roomValues(open().view.inv,roomList,'purchaseKop').groups.find(g=>g.id==='b').total,18400)
 assert.equal(view().items.get('camera').home,'desk')
 store.undo()
 assert.equal(locate(view(),'cord'),null)
 assert.equal(locate(view(),'camera').place,'desk')
})
test('explicit permanent storage can change without writing a redundant sighting',t=>{
 const {view,store,save}=setup(t)
 save([seen('camera','b')])
 const p=planMove(view(),{ids:['camera'],dest:'b',permanent:true})
 assert.deepEqual([p.assigned,p.moved],[1,0])
 save(p.events);assert.equal(view().items.get('camera').home,'b')
 store.undo();assert.equal(view().items.get('camera').home,'desk')
 assert.throws(()=>planMove(view(),{ids:['camera'],dest:'b'}))
})
test('create box and undo, reject duplicate name inside parent',t=>{
 const {view,store,save}=setup(t)
 const opts={ids:['camera','cord'],dest:'a',create:true,box:' Новая ',newId:'c'}
 save(planMove(view(),opts).events)
 assert.equal(locate(view(),'cord').place,'c')
 assert.equal(view().items.get('camera').home,'desk')
 assert.throws(()=>planMove(view(),{...opts,box:'новая',newId:'d'}))
 store.undo();assert.ok(!view().places.has('c'));assert.equal(locate(view(),'cord'),null)
})
test('whole box changes a single parent, including nested items, no cycles',t=>{
 const {view,store,save}=setup(t)
 const p=planBox(view(),'box','a')
 assert.equal(p.events.length,1);save(p.events)
 assert.equal(pathLabel(view(),locate(view(),'h').place),'a · box · small')
 assert.throws(()=>planBox(view(),'box','small'))
 assert.throws(()=>planBox(view(),'box','b',['small']))
 store.undo();assert.equal(view().places.get('box').parent,'b')
})
test('shared floor per room, no silent assignment as home',t=>{
 const {view,save}=setup(t)
 save(floorPlan(view(),'a','floor').events)
 assert.deepEqual(floorPlan(view(),'a','unused'),{id:'floor',events:[]})
 assert.equal(atFloor(view(),'floor'),true)
 assert.throws(()=>planMove(view(),{dest:'floor',ids:['camera'],permanent:true}))
 assert.throws(()=>planMove(view(),{dest:'small',ids:['camera'],permanent:true}))
})
test('loan, trip, attachment, disputed item and repeated selections are excluded',t=>{
 const {view,save}=setup(t)
 const bags=tripBags(new Map([['t',{bag:'bag'}]]))
 save([seen('cord','other'),{kind:'attached',item:'h',to:'camera'}])
 for(const ids of [['cord'],['h'],['camera','camera'],['missing'],[]])assert.throws(()=>planMove(view(),{ids,dest:'b'}))
 for(const dest of ['bag','other','home'])assert.throws(()=>planMove(view(),{ids:['camera'],dest,bags}))
 assert.ok(!places(view(),bags).some(p=>p.id==='other'||p.id==='bag'))
 save([{kind:'absent',item:'camera',place:'desk'}])
 assert.ok(reason(view(),view().items.get('camera')))
})
test('a second window changing the same item stops undo of the move',t=>{
 const {store,view,save,open}=setup(t)
 save(planMove(view(),{ids:['camera','cord'],dest:'b'}).events)
 save([seen('camera','a')],open());assert.equal(store.undo(),null)
 assert.equal(locate(view(),'camera').place,'a');assert.equal(locate(view(),'cord').place,'b')
 assert.ok(store.undoError)
})
test('undo restore archives exactly the restored item, preserving previous move',t=>{
 const {view,save,store}=setup(t)
 save([{kind:'item.retire',item:'h'}]);const retired=view().items.get('h').retired
 save([seen('camera','b')]);save([{kind:'void',of:retired}])
 assert.equal(view().items.get('h').retired,undefined)
 store.undo();assert.ok(view().items.get('h').retired)
 assert.equal(locate(view(),'camera').place,'b')
 store.undo();assert.equal(locate(view(),'camera').place,'desk')
})
