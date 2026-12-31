import {chain,locate,within} from '../inventory/index.js'
import {lookOf} from './guess.js'
import {floor,places,planMove} from './unpack.js'
import {fold} from './valuation.js'

// Only use descriptive fields locally. No item names or free text in explanations.
const personal = /(?:^|[^а-яa-z])(?:личн|приват|персональн|интим|секрет|паспорт|документ|снилс|полис|удостоверен|дневник|парол|кошелек|банковск|белье|трус[ыик]|бюстгальтер|лифчик|гигиен|лекарств|таблетк|аптеч|медикамент|private|personal|underwear)/
const restricted = /бытовая химия|растворител|бензин|газовый баллон|огнеопас|вздут|протекает/
const generic = new Set(['','дом','важное','прочее','разное','другое','без категории'])
const kinds = [
  ['clothes', ['shirt','pants','jacket','hat','socks','towel'], /одежд|текстиль/],
  ['shoes', ['shoes'], /обув/],
  ['books', ['book'], /книг|литератур|учебник/],
  ['office', [], /канцеляр|канцтовар/],
  ['tools', ['tool'], /инструмент/],
  ['power', ['charger','battery','bank','cable'], /кабел|провод/],
  ['tech', ['camera','lens','laptop','tablet','hub','phones','light'], /техник|электроник|компьютер|съемк|звук/],
  ['keys', ['keys'], /ключи/],
  ['dishes', ['bottle'], /посуда/]
]

function profile(item) {
  if(!item || item.private || item.personal || item.retired || item.owner || (item.count??1)<=0)return null
  const name=fold(item.label||''), category=fold(item.category||'')
  const look=item.look && item.look!=='box' ? item.look : lookOf(name)
  const text=name+' '+category
  if(look==='passport' || personal.test(text) || restricted.test(text))return null
  const kind=kinds.find(([,looks])=>looks.includes(look))?.[0] ||
    kinds.find(([,,re])=>re.test(category))?.[0]
  const keys=[]
  if(name)keys.push('name:'+name)
  if(look && !['box','case','pouch'].includes(look))keys.push('look:'+look)
  if(!generic.has(category))keys.push('category:'+category)
  return {home:item.home,look,kind,keys}
}

// Build once per inventory snapshot. Selection and time are checked on each lookup.
function storedItems(inv) {
  const index=new Map()
  for(const item of inv.items.values()) {
    if(inv.hosts.has(item.id) || !inv.sightings.has(item.id))continue
    const keys=profile(item)?.keys
    if(!keys?.length)continue
    const at=locate(inv,item.id)
    if(!at?.place || at.doubt)continue
    const entry={id:item.id,place:at.place,time:Date.parse(at.at)}
    for(const key of keys) {
      if(!index.has(key))index.set(key,[])
      index.get(key).push(entry)
    }
  }
  return index
}

function neighbors(index,selected,profiles) {
  const wanted=new Set(profiles.flatMap(p=>p.keys)), result=new Map(), now=Date.now()
  for(const key of wanted) {
    for(const {id,place,time} of index.get(key)||[]) {
      if(selected.has(id) || time>now)continue
      if(!result.has(place))result.set(place,new Map())
      const counts=result.get(place)
      counts.set(key,(counts.get(key)||0)+1)
    }
  }
  return result
}

const avoid = /подокон|радиатор|батаре[яеи]|обогрев|плит[аыеу]|духов|раковин|мойк|стиральн|посудомо|ванн|душев|сануз|туалет|балкон|лоджи|мусор|проход|выход|диван|кроват|кресл|табурет|скамь|стул|журнальный стол|холодильник/
const unsuitable = new Set(['sofa','armchair','chair','office','bed','bench','coffee','washer','oven','fridge','counter','basin','toilet','bath','shower','radiator','treadmill'])
const purposes = [
  [/штанга|вешалк|крючк|\brail\b|hooks/, ['clothes'], 'Можно повесить одежду', ['jacket','shirt']],
  [/обув|shoes/, ['shoes'], 'Для обуви'],
  [/платян|гардероб|одежд|wardrobe/, ['clothes'], 'Можно убрать одежду'],
  [/книжн|для книг/, ['books'], 'Для книг'],
  [/ключниц|для ключей|keyrail/, ['keys'], 'Для ключей'],
  [/инструмент/, ['tools'], 'Для инструментов'],
  [/зарядн|кабел|провод|dock/, ['power'], 'Для кабелей и зарядок'],
  [/посуд/, ['dishes'], 'Для посуды']
]

function furnitureTypes(layout) {
  const types=new Map()
  for(const f of layout?.furniture||[]) {
    types.set(f.place||f.id,f.type)
    for(const id of f.shelves||[])types.set(id,f.type)
    if(f.rail)types.set(f.rail,'rail')
  }
  return types
}

// null rules out the entire path. An empty reason requires a home or a peer.
function suitability(path,types,profiles) {
  const [place]=path, root=path.at(-1)
  if(root.id!=='home' && root.type!=='home')return null
  if(!['cabinet','shelf','surface','box','room'].includes(place.type))return null
  const parts=path.slice(0,-1)
  if(parts.some(p=>p.private || p.personal || p.retired || floor(p.label) || ['bag','pocket','floor'].includes(p.type) ||
    unsuitable.has(types.get(p.id))))return null
  const full=fold(parts.map(p=>p.label).join(' '))
  if(!place.label?.trim() || avoid.test(full) || personal.test(full) || restricted.test(full))return null
  const kitchen=/кухн|кухон/.test(full)
  if(kitchen && !profiles.every(p=>p.kind==='dishes'))return null
  const text=fold(parts.filter(p=>p.type!=='room').map(p=>[p.label,types.get(p.id)].join(' ')).join(' '))
  const desk=/рабочий стол|письменный стол|компьютерный стол|desk/.test(text)
  const chest=/комод|chest/.test(text)
  if((desk || chest) && profiles.some(p=>p.kind==='shoes'||p.kind==='dishes'))return null
  const rules=purposes.filter(([re])=>re.test(text))
  for(const [,kinds,,looks] of rules) {
    if(!profiles.every(p=>kinds.includes(p.kind) && (!looks || looks.includes(p.look))))return null
  }
  if(parts.some(p=>p.type==='box') || place.type==='room')return {}
  if(rules.length)return {reason:rules[0][2],dedicated:true}
  // Multi-purpose furniture can also have a different, explicitly recorded use.
  if(chest && profiles.every(p=>p.kind==='clothes'))return {reason:'Можно сложить одежду',dedicated:true}
  if(desk && profiles.every(p=>['tech','power','books','office'].includes(p.kind))) {
    return {reason:'Под рукой за рабочим столом',dedicated:true}
  }
  if(place.type==='cabinet' || place.type==='shelf' || /(?:^| )(?:стеллаж|шкаф|полка|rack|cabinet)(?:$|[ ·№-])/.test(text)) {
    if(kitchen)return {reason:'Для посуды'}
    if(profiles.every(p=>p.kind==='books'))return {reason:'Можно поставить книги'}
    if(profiles.every(p=>p.kind==='tech'||p.kind==='power'))return {reason:'Можно убрать технику'}
    if(profiles.every(p=>p.kind==='tools'))return {reason:'Можно убрать инструменты'}
    if(profiles.every(p=>p.kind==='clothes') && /шкаф|cabinet/.test(text))return {reason:'Можно сложить одежду'}
  }
  return {}
}

// A move to a less precise ancestor loses detail, except when unpacking a container.
function currentPath(inv,id) {
  const path=chain(inv,locate(inv,id)?.place)
  const container=path.findIndex(p=>['box','bag','pocket'].includes(p.type))
  return (container<0 ? path : path.slice(0,container+1)).map(p=>p.id)
}

export function placementFor(inv,bags=[],layout) {
  const index=storedItems(inv), types=furnitureTypes(layout), targets=places(inv,bags)
  return items=>suggestPlaces({inv,bags,index,types,targets},items)
}

function suggestPlaces({inv,bags,index,types,targets},items) {
  if(!items?.length)return []
  const ids=items.map(i=>i.id), selected=new Set(ids)
  const profiles=items.map(i=>!i.private && !i.personal && profile(inv.items.get(i.id)))
  if(selected.size!==ids.length || profiles.some(p=>!p))return []

  const current=ids.map(id=>currentPath(inv,id))
  const here=new Map()
  for(const [at] of current)here.set(at,(here.get(at)||0)+1)
  const nearby=neighbors(index,selected,profiles)
  const ranked=[]
  for(const {id,label,type} of targets) {
    // planMove allows 1000 events. Cards already there require no event.
    if(ids.length-(here.get(id)||0)>1000)continue
    const path=chain(inv,id), purpose=suitability(path,types,profiles)
    if(!purpose || current.every(path=>path.includes(id)))continue
    const counts=type==='room' ? null : nearby.get(id)
    let homes=0, peers=0, close=0, strength=0, supported=true
    for(const p of profiles) {
      const key=counts && p.keys.find(k=>counts.has(k))
      if(!key && p.home!==id && !purpose.reason){supported=false;break}
      if(p.home===id)homes++
      if(key) {
        peers++
        if(!key.startsWith('category:'))close++
        strength+=counts.get(key)
      }
    }
    if(!supported)continue
    // Prefer a named piece over an arbitrary numbered shelf with no evidence.
    if(!homes && !peers && type==='shelf' && path[1]?.type==='cabinet' && /^полка\s*\d*$/i.test(path[0].label))continue
    const reason=homes===ids.length ? 'Постоянное место' : homes ? 'Постоянное место части вещей' :
      close ? 'Здесь отмечена похожая вещь' : peers ? 'Есть вещь той же категории' : purpose.reason
    ranked.push({id,label,reason,homes,peers,close,strength,dedicated:purpose.dedicated?1:0})
  }
  ranked.sort((a,b)=>b.homes-a.homes || b.peers-a.peers || b.close-a.close ||
    b.strength-a.strength || b.dedicated-a.dedicated)
  const result=[]
  for(const {id,label,reason} of ranked) {
    if(result.some(r=>within(inv,id,r.id)||within(inv,r.id,id)))continue
    // Run the same read-only preview as Unpack, including trip and batch limits.
    try { planMove(inv,{ids,dest:id,bags}) } catch { continue }
    result.push({id,label,reason})
    if(result.length===2)break
  }
  return result
}
