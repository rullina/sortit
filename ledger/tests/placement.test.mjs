import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {project} from '../../inventory/index.js'
import demo from '../../web/demo.js'
import {seedEvents} from '../../web/seed.js'
import {places,planMove} from '../../web/unpack.js'
import {placementFor} from '../../web/placement.js'

const place=(place,type,label,parent='room')=>({kind:'place.add',place,type,label,parent})
const card=(item,label,fields={})=>({kind:'item.add',item,label,...fields})
const seen=(item,place)=>({kind:'seen',item,place})
const setup=(...events)=>project([
  place('home','home','Квартира',null),place('room','room','Комната','home'),...events
].map((e,index)=>({...e,id:'event-'+index})))
const get=(inv,ids=['new'],bags=[],layout)=>placementFor(inv,bags,layout)(ids.map(id=>({id})))
const targets=rows=>rows.map(r=>r.id)
const desk=place('desk','surface','Рабочий стол')
const cable=fields=>card('new','Кабель',{category:'Кабели',look:'cable',...fields})

test('home wins over current peers and furniture, paths match Unpack, no mutations',()=>{
  const inv=setup(desk,place('a','shelf','Полка'),place('b','shelf','Полка'),place('c','shelf','Полка'),
    cable({home:'c'}),card('one','Провод'),seen('one','a'),seen('one','b'),
    card('two','Кабель USB'),seen('two','b'))
  const before=structuredClone(inv)
  const result=get(inv)
  assert.deepEqual(targets(result),['c','b'])
  assert.equal(result[0].label,places(inv).find(p=>p.id==='c').label)
  assert.match(result[0].label,/№3/)
  assert.match(result[0].reason,/Постоянное место/)
  assert.match(result[1].reason,/похож/)
  for(const {id} of result)assert.equal(planMove(inv,{ids:['new'],dest:id}).moved,1)
  assert.deepEqual(get(inv),result)
  assert.deepEqual(inv,before)
})

test('a matching kind beats a broad category, which beats an empty desk',()=>{
  const inv=setup(desk,place('a','shelf','А'),place('b','shelf','Б'),
    card('new','Фотоаппарат',{category:'Съёмка',look:'camera'}),
    card('lens','Объектив',{category:'съемка',look:'lens'}),seen('lens','a'),
    card('cam','Камера',{look:'camera'}),seen('cam','b'))
  assert.deepEqual(targets(get(inv)),['b','a'])
})

test('unrelated and unreliable cards never create a suggestion',()=>{
  const inv=setup(place('loc','surface','Секция'),card('new','Лента',{category:'Разное',look:'box'}),
    card('misc','Ваза',{category:'Разное',look:'box'}),seen('misc','loc'),
    card('past','Лента',{home:'loc'}),card('borrowed','Лента',{owner:'Друг'}),seen('borrowed','loc'),
    card('retired','Лента'),seen('retired','loc'),{kind:'item.retire',item:'retired'},
    card('empty','Лента',{count:0}),seen('empty','loc'),
    card('part','Лента'),{kind:'attached',item:'part',to:'misc'},
    card('doubt','Лента'),seen('doubt','loc'),{kind:'absent',item:'doubt',place:'loc'},
    card('future','Лента'),{...seen('future','loc'),at:'2999-01-01T00:00:00Z'})
  assert.deepEqual(get(inv),[])
})

test('do not move a group on the evidence of just one selected card',()=>{
  const inv=setup(place('partial','box','Секция 1'),place('both','box','Секция 2'),
    card('new','Катушка',{home:'partial'}),card('other','Шпуля'),
    card('first','Катушка'),seen('first','both'),card('second','Шпуля'),seen('second','both'))
  assert.deepEqual(targets(get(inv,['new','other'])),['both'])
  assert.deepEqual(get(inv,['new','other']),get(inv,['other','new']))
  assert.deepEqual(get(inv,[]),[])
  assert.deepEqual(get(inv,['new','missing']),[])
  assert.deepEqual(get(inv,['new','new']),[])
})

test('a single blocked selection suppresses the entire preview',()=>{
  const base=[desk,cable({home:'desk'}),place('bag','bag','Рюкзак'),place('inside','pocket','Карман','bag'),
    place('person','person','Друг',null),place('source','box','Коробка')]
  for(const changes of [
    [card('other','Кабель',{owner:'Друг'})],[card('other','Кабель',{count:0})],
    [card('other','Кабель'),{kind:'item.retire',item:'other'}],
    [card('other','Кабель'),seen('other','person')],[card('other','Кабель'),seen('other','inside')],
    [card('other','Кабель'),seen('other','source'),{kind:'absent',item:'other',place:'source'}],
    [card('other','Кабель'),{kind:'attached',item:'other',to:'new'}],
    [card('other','Кабель'),{...seen('other','source'),at:'2999-01-01T00:00:00Z'}]
  ])assert.deepEqual(get(setup(...base,...changes),['new','other'],['bag']),[])
})

test('reject unsuitable paths even for a recorded home with peers',()=>{
  for(const [type,label] of [
    ['surface','На полу'],['floor','Чисто'],['surface','Кровать'],['surface','Обувница'],
    ['room','Ванная'],['room','Кухня'],['room','Балкон'],['person','Друг'],['pocket','Карман'],
    ['surface','Подоконник'],['surface','Плита'],['surface','Раковина'],['bag','Сумка']
  ]) {
    const inv=setup(place('bad',type,label),place('target','shelf','Полка','bad'),
      cable({home:'target'}),card('other','Кабель'),seen('other','target'))
    assert.deepEqual(get(inv),[],label)
  }
  const inv=setup(place('active','box','Чемодан'),place('target','shelf','Полка','active'),cable({home:'target'}))
  assert.deepEqual(get(inv,['new'],['active']),[])
  assert.deepEqual(get(setup(cable({home:'home'}))),[])
})

test('only mapped furniture is used, a dedicated wardrobe beats a generic cabinet',()=>{
  const layout={furniture:[{id:'absent',type:'wardrobe'},{id:'ward',place:'main',type:'wardrobe',shelves:['s']},
    {id:'bad',place:'bed',type:'bed'}]}
  const inv=setup(place('generic','cabinet','А · Шкаф'),place('main','cabinet','Я'),place('s','shelf','Полка 1','main'),
    place('bed','surface','Комод'),card('new','Футболка',{home:'bed',category:'Одежда'}))
  const result=get(inv,['new'],[],layout)
  assert.equal(result[0].id,'main')
  assert.ok(result.every(r=>['main','generic'].includes(r.id)))
  assert.match(result[0].reason,/одежд/)
})

test('suggest a specific shelf with peers, never repeat its parent or assume dimensions',()=>{
  const inv=setup(place('closet','cabinet','Гардероб'),place('s','shelf','Полка 2','closet'),
    card('new','Футболка',{sizeMm:[1,2,3],massG:1}),card('peer','Рубашка'),seen('peer','s'))
  assert.deepEqual(targets(get(inv)),['s'])
  assert.doesNotMatch(JSON.stringify(get(inv)),/влез|помест|свобод|места хват|\d+\s*(мм|см|кг)/)
})

test('a selected card is never its own peer and unpacking from a box can return it to its shelf',()=>{
  const p=place('a','shelf','Секция'), box=place('box','box','Коробка','a')
  assert.deepEqual(get(setup(p,card('new','Клубок'),seen('new','a'))),[])
  assert.deepEqual(get(setup(p,card('new','Клубок',{home:'a'}),seen('new','a'))),[])
  assert.deepEqual(targets(get(setup(p,box,card('new','Клубок',{home:'a'}),seen('new','box')))),['a'])
})

test('private items and storage are excluded from selection, explanations and peer evidence',()=>{
  const p=place('a','surface','Секция')
  for(const label of ['Нижнее бельё','Трусы','Паспорт','Личные вещи','Мой дневник','Лекарства']) {
    const inv=setup(p,card('new',label,{home:'a',category:'Одежда'}),card('other','Носки',{category:'Одежда'}),seen('new','a'))
    assert.deepEqual(get(inv,['other']),[])
    assert.deepEqual(get(setup(p,card('new',label,{home:'a'}))),[])
    assert.deepEqual(get(inv,['new','other']),[])
  }
  const inv=setup(desk,cable())
  assert.deepEqual(placementFor(inv)([{id:'new',private:true}]),[])
  assert.deepEqual(get(setup(place('a','shelf','Личная полка'),cable({home:'a'}))),[])
})

test('a recorded home takes precedence over a plausible use of multi-purpose furniture',()=>{
  const inv=setup(desk,place('chest','surface','Комод'),card('new','Книга',{home:'chest'}),
    card('tablet','Планшет',{home:'chest'}),card('marker','Маркер',{home:'desk'}))
  assert.equal(get(inv)[0].id,'chest')
  assert.equal(get(inv,['new','tablet'])[0].id,'chest')
  assert.equal(get(inv,['marker'])[0].id,'desk')
})

test('storage must actually exist, nearby objects and room names are not furniture',()=>{
  const inv=setup(place('corner','surface','Угол у стеллажа'),place('rail','surface','Под штангой'),
    place('kitchen','room','Кухня','home'),place('table','surface','Кухонный стол','kitchen'),
    place('cupboard','cabinet','Кухонный шкаф','kitchen'),place('rack','cabinet','Стеллаж 02'),
    card('new','Молоток'),card('shirt','Рубашка'),card('cup','Кружка'))
  assert.deepEqual(targets(get(inv)),['rack'])
  assert.deepEqual(get(inv,['shirt']),[])
  assert.deepEqual(targets(get(inv,['cup'])),['cupboard'])
})

test('specific-purpose furniture and keys are not interchangeable',()=>{
  const inv=setup(place('rail','shelf','Штанга'),place('shoes','surface','Обувница'),
    place('keys','surface','Полка для ключей'),place('charge','surface','Зарядная станция'),
    place('book','cabinet','Книжный шкаф'),card('jacket','Куртка'),card('shoe','Туфли'),
    card('key','Ключи'),card('charger','Зарядка'),card('novel','Книга'))
  for(const [item,id] of [['jacket','rail'],['shoe','shoes'],['key','keys'],['charger','charge'],['novel','book']]) {
    assert.deepEqual(targets(get(inv,[item])),[id])
  }
  assert.deepEqual(get(inv,['key','charger']),[])
})

test('a reused index excludes each new selection and reflects observed moves after a new projection',()=>{
  const base=[place('a','box','А'),place('b','box','Б'),card('new','Лента'),card('peer','Лента'),seen('peer','a')]
  const suggest=placementFor(setup(...base))
  assert.deepEqual(targets(suggest([{id:'new'}])),['a'])
  assert.deepEqual(suggest([{id:'new'},{id:'peer'}]),[])
  assert.deepEqual(targets(suggest([{id:'new'}])),['a'])
  assert.deepEqual(targets(get(setup(...base,seen('peer','b')))),['b'])
})

test('preview respects the Unpack event limit',()=>{
  const cards=Array.from({length:1001},(_,n)=>card('id'+n,'Пособие',{home:'a'}))
  const inv=setup(place('a','shelf','Секция'),...cards)
  const ids=cards.map(c=>c.item)
  assert.deepEqual(targets(get(inv,ids.slice(0,1000))),['a'])
  assert.deepEqual(get(inv,ids),[])
  const partial=setup(place('a','shelf','Секция'),...cards,seen('id0','a'))
  assert.deepEqual(targets(get(partial,ids)),['a'])
})

test('every single and pair from the synthetic demo produces only valid, order-independent choices',t=>{
  const inv=project(seedEvents(demo,Date.UTC(2025,0,1))), bags=['bag','suitcase']
  const before=structuredClone(inv), suggest=placementFor(inv,bags), cards=[...inv.items.values()]
  const labels=new Map(places(inv,bags).map(p=>[p.id,p.label]))
  let selections=0, choices=0
  for(let i=0;i<cards.length;i++)for(let j=i;j<cards.length;j++) {
    const items=i===j ? [cards[i]] : [cards[i],cards[j]]
    const rows=suggest(items), ids=items.map(x=>x.id)
    selections++
    assert.ok(rows.length<=2)
    assert.deepEqual(suggest([...items].reverse()),rows)
    assert.equal(new Set(targets(rows)).size,rows.length)
    for(const {id,label,reason} of rows) {
      assert.equal(label,labels.get(id))
      assert.ok(reason && reason.length<=36)
      assert.ok(planMove(inv,{ids,dest:id,bags}).moved>0)
      choices++
    }
  }
  assert.ok(choices>0)
  assert.deepEqual(inv,before)
  t.diagnostic(selections+' selections, '+choices+' suggestions')
})

// The site's import map and a minimal in-memory render target, no browser or storage.
async function components() {
  const modules=new Map([['preact','preact.js'],['preact/hooks','preact-hooks.js'],['htm','htm.js']])
  const hooks=registerHooks({resolve(name,context,next){
    if(!modules.has(name))return next(name,context)
    return {shortCircuit:true,url:new URL('../../web/vendor/'+modules.get(name),import.meta.url).href}
  }})
  try {
    const {render,h,App}=await import('../../web/ui.js')
    const {Placement}=await import('../../web/views/placement.js')
    return {render,h,App,Placement}
  } finally {hooks.deregister()}
}

function element(name) {
  return {
    localName:name,nodeType:1,childNodes:[],attrs:{},events:{},
    ownerDocument:{createElementNS:(_,tag)=>element(tag),createTextNode:data=>({nodeType:3,data})},
    insertBefore(node,ref){
      this.childNodes.splice(ref ? this.childNodes.indexOf(ref) : this.childNodes.length,0,node)
      node.parentNode=this
    },
    setAttribute(key,value){this.attrs[key]=value},
    addEventListener(name,handler){this.events[name]=handler}
  }
}

test('real Preact view only calls onChoose(id) on click, hides empty state',async()=>{
  const {render,h,App,Placement}=await components()
  const inv=setup(desk,place('a','shelf','Полка'),place('b','shelf','Секция'),cable({home:'a',note:'Секретная заметка'}),
    card('peer','Кабель HDMI 4K'),seen('peer','b'))
  const calls=[], before=structuredClone(inv)
  function mount(items,bags=[]) {
    const root=element('div')
    const app={inv,layout:{furniture:[]},send:()=>assert.fail('Unexpected write')}
    render(h(App.Provider,{value:app},h(Placement,{items,bags,onChoose:(...args)=>calls.push(args)})),root)
    return root.childNodes
  }
  assert.deepEqual(mount([]),[])
  assert.deepEqual(mount([{id:'new'}],['room']),[])
  const [group]=mount([{id:'new'}])
  assert.deepEqual(calls,[])
  assert.equal(group.attrs.role,'group')
  assert.equal(group.childNodes.length,2)
  const text=node=>node.nodeType===3 ? node.data : node.childNodes.map(text).join(' ')
  assert.doesNotMatch(text(group),/Секретная заметка|Кабель HDMI 4K/)
  for(const button of group.childNodes) {
    assert.equal(button.localName,'button')
    assert.equal(button.attrs.type,'button')
    assert.ok(text(button).includes(button.attrs.title))
    assert.deepEqual(Object.keys(button.events),['click'])
    button.events.click.call(button,{type:'click'})
  }
  assert.deepEqual(calls,[['a'],['b']])
  assert.deepEqual(inv,before)
})
