// Node 24. All fixtures are synthetic and the ledger uses only SQLite :memory:.
// Run: node --test move.test.mjs.
import test from 'node:test'
import assert from 'node:assert/strict'
import { openLedger } from '../store.mjs'
import { createStore } from '../../web/store.js'
import { seedEvents } from '../../web/seed.js'
import { pendingHomes } from '../../web/views/order-actions.js'
import { locate, history, atHome, project } from '../../inventory/index.js'
import { parseList } from '../../capture/index.js'
import { twins } from '../../web/twins.js'

const places = [
  {id:'box',label:'Коробка',type:'box',parent:'home'},
  {id:'desk',label:'Стол',type:'surface',parent:'home'},
  {id:'shelf',label:'Полка',type:'shelf',parent:'home'},
  {id:'bag',label:'Рюкзак',type:'bag',parent:'home'},
  {id:'loan',label:'У соседа',type:'person',parent:'home'}
]
const items = [
  {id:'cup',label:'Кружка',count:4,aliases:['Чашка'],valueKop:9750,seen:[['box',3]]},
  {id:'lamp',label:'Лампа',home:'desk',seen:[['box',2]]},
  {id:'cord',label:'Провод'},
  {id:'key',label:'Ключ',seen:[['bag',1]]},
  {id:'coat',label:'Пальто',seen:[['loan',1]]},
  {id:'mat',label:'Коврик',owner:'Иван'},
  {id:'comb',label:'Расчёска',seen:[['box',1]]},
  {id:'hat',label:'Шапка'},
  {id:'book',label:'Книга'}
]
const base=seedEvents({
  places:[{id:'home',label:'Дом',type:'home',in:places}],items,
  attached:[{item:'cord',to:'lamp',ago:1}]
}, Date.UTC(2026,0,1))
const seen=(item,place)=>({kind:'seen',item,place,source:'tap'})
const home=(item,place)=>({kind:'item.edit',item,home:place})
function fixture(t) {
  const l=openLedger(':memory:',base)
  t.after(()=>l.close())
  const read=()=>JSON.stringify({gen:'personal',events:l.log()})
  const commit=(events,revision,options)=>l.write({action:'append',events,revision,...options})
  const open=()=>createStore({read,commit},{now:()=>new Date(Date.UTC(2026,0,2)).toISOString()})
  const s=open()
  assert.ok(s.send([{kind:'absent',item:'comb',place:'box'},{kind:'item.retire',item:'hat'}]).saved)
  return {l,s:open(),open}
}

test('One commit sets chosen homes and moves the group. One undo restores both plus counts, value and attachment', t=>{
  const {l,s}=fixture(t)
  const a=s.send([home('cup','shelf'),seen('cup','shelf'),home('lamp','shelf'),seen('lamp','shelf')],'Разложить')
  assert.ok(a.saved)
  assert.equal(a.ids.length,4)
  assert.equal(l.read().rows.find(i=>i.id==='cup').place,'Полка')
  for (const id of ['lamp','cup']) assert.equal(atHome(s.view.inv,id),true)
  assert.equal(locate(s.view.inv,'cord').via,'lamp')
  assert.equal(locate(s.view.inv,'cord').place,'shelf')
  assert.equal(s.view.inv.items.get('cup').count,4)
  assert.equal(s.view.inv.items.get('cup').valueKop,9750)
  assert.equal(s.undo().ids.length,4)
  assert.equal(s.undo(),null)
  const saved=project(l.log())
  assert.equal(locate(saved,'cord').place,'box')
  assert.equal(saved.items.get('cup').home,undefined)
  assert.equal(saved.items.get('lamp').home,'desk')
  assert.equal(history(saved,'cup').length,1)
})

test('Home assignment alone leaves the object in its box. A later move alone preserves the assigned home', t=>{
  const {s}=fixture(t)
  assert.ok(s.send(home('cup','shelf')).saved)
  assert.equal(locate(s.view.inv,'cup').place,'box')
  assert.equal(atHome(s.view.inv,'cup'),false)
  assert.ok(s.send(seen('cup','desk')).saved)
  assert.equal(s.view.inv.items.get('cup').home,'shelf')
  assert.equal(locate(s.view.inv,'cup').place,'desk')
  assert.equal(pendingHomes(s.view.inv,'bag').some(x=>x.item.id==='cup'),false)
})

test('Pending homes excludes already assigned, attached, archived, doubtful, borrowed, loaned and trip items', t=>{
  const {s}=fixture(t)
  assert.deepEqual(pendingHomes(s.view.inv,'bag').map(x=>x.item.id).sort(),['book','cup'])
})

test('A malformed row rejects the whole action without losing the previous undo', t=>{
  const {l,s}=fixture(t)
  const first=s.send(seen('cup','desk'))
  const before=l.log()
  const res=s.send([seen('cup','shelf'),seen('book','unknown')])
  assert.equal(res.ok,false)
  assert.deepEqual(l.log(),before)
  assert.deepEqual(s.undo().ids,first.ids)
  assert.equal(locate(s.view.inv,'cup').place,'box')
})

test('Duplicate by alias is missed by the parser but rejected atomically by the ledger', t=>{
  const {l,s}=fixture(t)
  const [row]=parseList('Чашка, стол',{items,places})
  assert.equal(row.known,null)
  assert.equal(twins(row,items)[0].id,'cup')
  const before=l.log()
  const res=s.send([seen('book','shelf'),{kind:'item.add',item:'copy',label:row.label},seen('copy','desk')])
  assert.equal(res.saved,false)
  assert.match(res.message,/Похожая вещь/)
  assert.deepEqual(l.log(),before)
})

test('Same display name on two cards stays ambiguous. An explicit ID selects only one', t=>{
  const {s}=fixture(t)
  assert.ok(s.send({kind:'item.add',item:'other',label:'Кружка'},'',{review:{item:'other',matches:['cup']}}).saved)
  const [row]=parseList('Кружка, стол',{items:[...s.view.inv.items.values()],places})
  assert.equal(row.ambiguous,true)
  assert.equal(row.known,null)
  assert.ok(s.send(seen('other','desk')).saved)
  assert.equal(locate(s.view.inv,'cup').place,'box')
  assert.equal(locate(s.view.inv,'other').place,'desk')
})

test('Undo of a move does not erase a later observation in another tab. Reopening clears local undo history',t=>{
  const {s,open}=fixture(t)
  assert.ok(s.send([seen('book','shelf'),seen('cup','desk')]).saved)
  assert.ok(open().send(seen('cup','shelf')).saved)
  assert.ok(s.undo())
  assert.equal(locate(s.view.inv,'cup').place,'shelf')
  assert.equal(locate(s.view.inv,'book'),null)
  assert.equal(open().undo(),null)
})

test('Ledger accepts exactly 1000 events and refuses 1001 atomically. Undo works at the cap',t=>{
  const {l,s}=fixture(t)
  const rows=Array.from({length:1000},()=>seen('cup','desk'))
  const before=l.read().revision
  assert.equal(s.send([...rows,seen('book','desk')]).saved,false)
  assert.equal(l.read().revision,before)
  assert.ok(s.send(rows).saved)
  assert.equal(l.read().revision,before+1000)
  assert.equal(s.undo().ids.length,1000)
  assert.equal(locate(s.view.inv,'cup').place,'box')
})

test('Conflicting destinations must not silently pick the last one',()=>{
  const rows=parseList('Стол:\nКружка\nПолка:\nКружка',{items,places})
  assert.ok(rows.length>1 || rows[0].ambiguous || rows[0].place==null,JSON.stringify(rows))
})

test('Unknown destination under a heading must not invent a compound card at the wrong place',()=>{
  const rows=parseList('Стол:\nКружка, новый шкаф',{items,places})
  assert.ok(!rows.some(r=>!r.known && r.place==='desk'),JSON.stringify(rows))
})

test('Undo must not orphan a later observation when another tab reused the new location',t=>{
  const {s,open}=fixture(t)
  assert.ok(s.send([{kind:'place.add',place:'drawer',label:'Ящик',parent:'home'},seen('cup','drawer')]).saved)
  assert.ok(open().send(seen('book','drawer')).saved)
  s.undo()
  assert.equal(locate(s.view.inv,'book')?.place,'drawer')
})

test('Undo after a restore must not revert an unrelated move',t=>{
  const {s}=fixture(t)
  assert.ok(s.send(seen('cup','desk')).saved)
  assert.ok(s.send({kind:'void',of:s.view.inv.items.get('hat').retired}).saved)
  s.undo()
  assert.equal(locate(s.view.inv,'cup')?.place,'desk')
})

test('A stale personal revision rejects a whole move and preserves the undo entry for retry',t=>{
  const {l,s,open}=fixture(t)
  let snapshot=JSON.stringify({gen:'personal',events:l.log()})
  const stale=createStore({
    read:()=>snapshot,
    commit(events,revision){
      l.write({action:'append',events,revision})
      snapshot=JSON.stringify({gen:'personal',events:l.log()})
    }
  },{now:()=>new Date(Date.UTC(2026,0,2)).toISOString()})
  assert.ok(stale.send([seen('cup','desk'),seen('book','desk')]).saved)
  assert.ok(s.send(seen('lamp','shelf')).saved)
  const before=l.log()
  assert.equal(stale.undo(),null)
  assert.equal(stale.undoable.ids.length,2)
  assert.equal(stale.send([seen('cup','shelf'),seen('book','shelf')]).saved,false)
  assert.deepEqual(l.log(),before)
  snapshot=JSON.stringify({gen:'personal',events:l.log()})
  assert.equal(stale.undo().ids.length,2)
  assert.equal(locate(open().view.inv,'lamp').place,'shelf')
  assert.equal(locate(open().view.inv,'cup').place,'box')
})

test('A host move carries the attached accessory, but explicitly moving both detaches it until undo',t=>{
  const {s}=fixture(t)
  assert.ok(s.send([seen('lamp','desk'),seen('cord','desk')]).saved)
  assert.equal(locate(s.view.inv,'cord').via,undefined)
  assert.equal(s.undo().ids.length,2)
  assert.equal(locate(s.view.inv,'cord').via,'lamp')
})

test('A temporary box recorded as a home removes an unpacked item from pendingHomes',t=>{
  const {s}=fixture(t)
  const [row]=parseList('Коробка:\nЖурнал',{items,places})
  assert.equal(row.place,'box')
  const add={kind:'item.add',item:'journal',label:row.label,count:row.count}
  // Compare the event shape of ListDialog with a current location only.
  assert.ok(s.send([{...add,home:row.place},seen('journal',row.place)]).saved)
  assert.equal(pendingHomes(s.view.inv,'bag').some(x=>x.item.id==='journal'),false)
  assert.ok(s.undo())
  assert.ok(s.send([add,seen('journal',row.place)]).saved)
  assert.equal(pendingHomes(s.view.inv,'bag').some(x=>x.item.id==='journal'),true)
})
