// Node 24, synthetic events and the bundled Preact only. No browser or storage.
import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {appendAll,atHome,project} from '../../inventory/index.js'
import {fold as trips} from '../../trips/index.js'
import {planBox,planMove,tripBags} from '../../web/unpack.js'
import {moveProgress,remainingIds} from '../../web/move-progress.js'

const place=(place,parent,type,label=place)=>({kind:'place.add',place,parent,type,label})
const seen=(item,place)=>({kind:'seen',item,place})
const card=(item,home,at,fields={})=>[
  {kind:'item.add',item,label:item,home,...fields},...(at?[seen(item,at)]:[])
]
const places=[
  place('home',null,'home'),place('a','home','room','Комната 2'),place('b','home','room','Комната 10'),
  place('cab','a','cabinet'),place('shelf','cab','shelf','Полка'),place('floor','a','surface','На полу'),
  place('box','cab','box'),place('inner','box','box'),place('bag','a','bag'),place('pocket','bag','pocket'),
  place('friend',null,'person'),place('me',null,'person')
]
function inventory(...changes){
  const events=[...places,...changes.flat()].map((e,i)=>({id:'e'+i,...e}))
  const result=appendAll([],events)
  assert.deepEqual(result.receipts.filter(r=>r.status!=='accepted'),[])
  return project(result.events)
}

test('count cards once, require a sighting inside the assigned place, group by current room',()=>{
  const inv=inventory(card('set','shelf','shelf',{count:24}),card('inside','cab','shelf'),card('room','a','a'),
    card('new'),card('planned','shelf'),card('loose',null,'shelf'),card('away','shelf','b'),
    card('coarse','shelf','a'),card('root','home','shelf'))
  const original=structuredClone(inv)
  const p=moveProgress(inv)
  assert.deepEqual([p.placed,p.total],[3,9])
  assert.deepEqual(p.remaining,new Set(['new','planned','loose','away','coarse','root']))
  assert.deepEqual(remainingIds(inv),p.remaining)
  assert.deepEqual(p.rooms.map(r=>[r.id,r.placed,r.total]),[['a',3,6],['b',0,1],[null,0,2]])
  assert.deepEqual(inv,original)
})

test('a temporary place at any depth overrides even a matching home',()=>{
  const inv=inventory(place('tray','floor','surface'),place('side','a','pocket'),
    card('onFloor','floor','floor'),card('above','a','tray'),card('boxed','box','inner'),
    card('nested','cab','inner'),card('packed','a','bag'),card('pocketed','side','side'))
  const ids=[...inv.items.keys()]
  assert.ok(ids.every(id=>atHome(inv,id)))
  assert.deepEqual(remainingIds(inv),new Set(ids))
  assert.equal(moveProgress(inv).placed,0)
})

test('confirmed storage without a room stays distinct from unknown locations',()=>{
  const inv=inventory(place('standalone','home','shelf'),card('lost'),card('book','standalone','standalone'))
  const p=moveProgress(inv)
  assert.deepEqual(p.remaining,new Set(['lost']))
  assert.deepEqual(p.rooms.map(r=>[r.label,r.placed,r.total]),[['Без комнаты',1,1],['Уточнить место',0,1]])
})

test('omit both directions of loans, worn items, attached parts, retired and depleted cards',()=>{
  const inv=inventory(place('loanBox','friend','box'),card('borrowed','cab','cab',{owner:'Друг'}),
    card('lent',null,'friend'),card('inLoanBox',null,'loanBox'),card('worn',null,'me'),
    card('old'),{kind:'item.retire',item:'old'},card('used',null,'shelf',{count:0}),
    card('host','shelf','shelf'),card('part'),{kind:'attached',item:'part',to:'host'},
    card('otherPart',null,null,{fits:'host'}))
  const p=moveProgress(inv)
  assert.deepEqual([p.placed,p.total,p.remaining],[1,2,new Set(['otherPart'])])
})

const plan={kind:'trip.plan',id:'plan',trip:'t',bag:'bag'}
test('active trips exclude the whole bag, return or closure puts temporary contents back',()=>{
  const inv=inventory(card('camera'),{kind:'packed',item:'camera',place:'bag',trip:'t'},
    card('cord',null,'pocket'),card('new'))
  const bags=tripBags(trips([plan]))
  assert.deepEqual(remainingIds(inv,bags),new Set(['new']))
  assert.equal(moveProgress(inv,bags).total,1)
  for(const kind of ['trip.home','trip.close']){
    const returned=tripBags(trips([plan,{kind,id:'back',trip:'t'}]))
    assert.deepEqual(remainingIds(inv,returned),new Set(['camera','cord','new']))
  }
})

test('an applicable doubt stays in remaining until a new sighting, without claiming a room',()=>{
  const events=[card('book','cab','shelf'),{kind:'absent',item:'book',place:'a'}]
  const doubtful=moveProgress(inventory(...events))
  assert.deepEqual(doubtful.remaining,new Set(['book']))
  assert.equal(doubtful.rooms[0].id,null)
  assert.equal(moveProgress(inventory(...events,seen('book','shelf'))).placed,1)
  assert.equal(moveProgress(inventory(card('book','cab','shelf'),{kind:'absent',item:'book',place:'b'})).placed,1)
})

test('moving a box changes the room only, assigning a permanent place counts, undo restores work',()=>{
  const start=card('lamp',null,'inner')
  const box=planBox(inventory(start),'box','b').events
  const moved=inventory(start,box)
  assert.deepEqual(moveProgress(moved).rooms.map(r=>[r.id,r.placed]),[['b',0]])
  const loose=planMove(moved,{ids:['lamp'],dest:'shelf'}).events
  const onShelf=inventory(start,box,loose)
  assert.deepEqual(remainingIds(onShelf),new Set(['lamp']))
  const fixed=planMove(onShelf,{ids:['lamp'],dest:'shelf',permanent:true}).events
  assert.equal(fixed.length,1)
  const save={...fixed[0],id:'save'}
  assert.equal(moveProgress(inventory(start,box,loose,save)).placed,1)
  assert.deepEqual(remainingIds(inventory(start,box,loose,save,{kind:'void',of:'save'})),new Set(['lamp']))
})

// Resolve the local import map and capture the component's VNodes before DOM work.
const vendor=new Map([['preact','preact.js'],['preact/hooks','preact-hooks.js'],['htm','htm.js']])
const hooks=registerHooks({
  resolve(specifier,context,next){
    if(!vendor.has(specifier))return next(specifier,context)
    const url=new URL('../../web/vendor/'+vendor.get(specifier),import.meta.url).href
    return {url,shortCircuit:true}
  }
})
const {MoveProgress}=await import('../../web/views/move-progress.js')
const {App,h,render}=await import('../../web/ui.js')
hooks.deregister()
function panel(t){
  let tree
  const root={},actions=[]
  function Probe({mode}){
    tree=MoveProgress({mode,onFilter:value=>actions.push(value)})
    return null
  }
  const nodes=v=>v?.props?[v,...[v.props.children].flat(Infinity).flatMap(nodes)]:[]
  const find=type=>nodes(tree).filter(v=>v.type===type).map(v=>v.props)
  const show=(inv,mode='all',log=[])=>render(h(App.Provider,{value:{inv,trips:trips(log)}},h(Probe,{mode})),root)
  t.after(()=>render(null,root))
  return {show,find,actions}
}

test('panel uses trip state, toggles the controlled filter and expands rooms independently',async t=>{
  const {show,find,actions}=panel(t)
  const inv=inventory(card('done','cab','shelf'),card('missing'),card('travel',null,'pocket'))
  show(inv,'all',[plan])
  const [bar]=find('progress')
  assert.deepEqual([bar.value,bar.max,bar['aria-valuetext']],[1,2,'1 из 2 карточек'])
  assert.equal(find('li').length,0)
  const [toggle,filter]=find('button')
  assert.equal(toggle['aria-expanded'],false)
  assert.equal(filter['aria-pressed'],false)
  assert.equal(filter.children[0],'Осталось 1')
  toggle.onClick()
  await Promise.resolve()
  assert.equal(find('button')[0]['aria-expanded'],true)
  assert.equal(find('li').length,2)
  assert.deepEqual(actions,[])
  filter.onClick()
  show(inv,'remaining',[plan])
  assert.equal(find('button')[1]['aria-pressed'],true)
  find('button')[1].onClick()
  assert.deepEqual(actions,['remaining','all'])
  show(inv,'all',[plan,{id:'back',kind:'trip.home',trip:'t'}])
  assert.equal(find('progress')[0].max,3)
  assert.equal(find('button')[1].children[0],'Осталось 2')
  find('button')[0].onClick()
  await Promise.resolve()
  assert.equal(find('li').length,0)
})

test('no false completion on empty data, active filter can always be cleared',t=>{
  const {show,find,actions}=panel(t)
  const done=inventory(card('set','a','shelf',{count:17}))
  const empty=inventory(card('loan',null,'friend'))
  show(empty)
  assert.equal(find('progress').length,0)
  assert.equal(find('button').length,0)
  show(done)
  assert.equal(find('progress')[0]['aria-valuetext'],'1 из 1 карточки')
  assert.equal(find('button').length,1)
  show(done,'remaining')
  find('button')[1].onClick()
  show(empty,'remaining')
  assert.equal(find('progress').length,0)
  find('button')[0].onClick()
  assert.deepEqual(actions,['all','all'])
})
