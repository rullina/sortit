import {chain,locate,pathLabel,within,contents} from '../inventory/index.js'
import {check,fold} from './valuation.js'

export const floor = name => /^(?:на )?пол(?:у)?(?:$|[ ,·—-])/i.test(name||'')
export function usable(inv,id,bags=[]){
  const c=chain(inv,id)
  return !!c.length && id!=='home' && !c.some(p=>p.type==='person'||bags.includes(p.id))
}
export function reason(inv,item,bags=[]){
  if(!item||item.retired)return 'В архиве'
  if(item.owner)return 'Чужая вещь'
  const l=locate(inv,item.id)
  if(l?.attached)return 'Прикреплено к другой вещи'
  if(l?.doubt)return 'Сначала уточни место'
  if(l?.place&&chain(inv,l.place).some(p=>p.type==='person'))return 'У другого человека'
  if(l?.place&&chain(inv,l.place).some(p=>bags.includes(p.id)))return 'В сборах'
  if((item.count??1)<=0)return 'Закончилось'
  return ''
}
export function atFloor(inv,id){
  return floor(inv.places.get(id)?.label)
}
export function places(inv,bags=[]){
  const group=new Map()
  return [...inv.places.values()].filter(p=>usable(inv,p.id,bags)).map(p=>{
    const name=pathLabel(inv,p.id),k=fold(name),n=(group.get(k)||0)+1
    group.set(k,n)
    return {id:p.id,name,label:name+(n>1?' · №'+n:''),type:p.type}
  }).sort((a,b)=>a.label.localeCompare(b.label,'ru',{numeric:true}))
}
export function planMove(inv,{ids,dest,bags=[],permanent=false,box='',create=false,newId}){
  check(ids?.length,'Выбери вещи.')
  check(new Set(ids).size===ids.length,'Одна карточка выбрана дважды.')
  check(usable(inv,dest,bags),'Выбери место в квартире.')
  const events=[],target=create?newId:dest, name=box.trim()
  if(create){
    check(name&&name.length<=80,'Подпиши коробку.')
    check(newId&&!inv.places.has(newId),'Обнови список мест.')
    check(![...inv.places.values()].some(p=>p.parent===dest&&fold(p.label)===fold(name)),'Такое место уже есть. Выбери его из списка.')
    events.push({kind:'place.add',place:target,type:'box',parent:dest,label:name,look:'crate'})
  }
  const fixed=permanent&&!create
  if(fixed)check(fixedPlace(inv,dest),'Выбери постоянное место хранения.')
  let moved=0,assigned=0,units=0
  for(const id of ids){
    const i=inv.items.get(id),why=reason(inv,i,bags)
    check(!why,why)
    const at=locate(inv,id)
    if(at?.place!==target){
      check(!at?.at||Date.parse(at.at)<=Date.now(),'У вещи есть более поздняя запись. Проверь время.')
      events.push({kind:'seen',item:id,place:target,source:'tap'});moved++
    }
    if(fixed&&i.home!==target){events.push({kind:'item.edit',item:id,home:target});assigned++}
    units+=i.count??1
  }
  check(events.length,'Все выбранные вещи уже здесь.')
  check(events.length<=1000,'Слишком много изменений. Раздели выбор на две части.')
  return {events,units,moved,assigned,target}
}
export const tripBags=trips=>[...trips.values()].filter(t=>!t.closed&&!t.home&&t.bag).map(t=>t.bag)
export const fixedPlace=(inv,id)=>!!id&&!chain(inv,id).some(p=>['box','bag','pocket'].includes(p.type)||floor(p.label))

export function planBox(inv,id,dest,bags=[]){
  const box=inv.places.get(id)
  check(box?.type==='box'&&usable(inv,id,bags),'Уточни коробку.')
  check(usable(inv,dest,bags)&&!within(inv,dest,id),'Выбери другое место для коробки.')
  check(box.parent!==dest,'Коробка уже здесь.')
  check(![...inv.places.values()].some(p=>p.parent===dest&&fold(p.label)===fold(box.label)),'Здесь есть место с тем же названием.')
  check(!bags.some(b=>within(inv,b,id)),'Внутри есть сумка из активных сборов.')
  const items=contents(inv,id,true)
  for(const item of items){
    const l=locate(inv,item.id)
    check(!l?.doubt&&!item.owner,'Сначала проверь спорные или чужие вещи внутри коробки.')
  }
  return {events:[{kind:'place.move',place:id,to:dest}],moved:items.length,units:items.reduce((n,i)=>n+(i.count??1),0)}
}
export function floorPlan(inv,room,id){
  check(inv.places.get(room)?.type==='room','Выбери комнату.')
  const prior=[...inv.places.values()].filter(p=>p.parent===room&&p.type==='surface'&&fold(p.label)==='на полу')
  check(prior.length<=1,'Есть несколько мест с названием «На полу». Выбери нужное в списке.')
  if(prior.length)return {id:prior[0].id,events:[]}
  return {id,events:[{kind:'place.add',place:id,type:'surface',label:'На полу',parent:room}]}
}
