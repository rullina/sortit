import {contents, locate, project, within} from '../inventory/index.js'
import {fold as tripsOf} from '../trips/index.js'
import {tripBags, usable, reason} from './unpack.js'

export const NOTE_LIMIT = 180
const ensure = (ok, message) => { if(!ok) throw Error(message) }
const stale = 'Записи изменились. Открой коробку заново и сверь содержимое.'

// A bookmark is attached to the box ID, never to its path or label.
export function bookmarks(log) {
  const removed = new Set(log.filter(e=>e.kind==='void').map(e=>e.of))
  const marks = new Map()
  log.forEach((e,at)=>{
    if (removed.has(e.id)) return
    if (e.kind==='box.review') {
      marks.delete(e.place)
      marks.set(e.place,{e,at})
    }
    if (e.kind==='place.retire'||e.kind==='place.add'||(e.kind==='place.edit' && e.type && e.type!=='box')) marks.delete(e.place)
    if (e.kind==='zone.checked' && e.source!=='box-review') marks.delete(e.zone)
  })
  return marks
}

function itemsIn(inv, place, bags) {
  // Inner boxes have their own review. An attachment follows its host.
  return contents(inv,place).filter(i=>!inv.hosts.has(i.id) && (i.count??1)>0).map(i=>{
    const at=locate(inv,i.id)
    return {id:i.id,label:i.label,count:i.count??1,blocked:reason(inv,i,bags),
      event:at?.event, doubt:at?.doubt?.id}
  })
}
export function boxReview(log,place) {
  const inv=project(log), box=inv.places.get(place), bags=tripBags(tripsOf(log))
  ensure(box?.type==='box','Выбери существующую коробку.')
  ensure(usable(inv,place,bags),'Сейчас коробка в сборах или у другого человека.')
  ensure(!bags.some(b=>within(inv,b,place)),'Внутри коробки сумка из активных сборов.')
  const rows=itemsIn(inv,place,bags), prior=bookmarks(log).get(place)
  const marker=prior?.e
  const known=new Set(marker?.checked??[])
  const old=prior ? new Map(itemsIn(project(log.slice(0,prior.at)),place,bags).map(i=>[i.id,i])) : new Map()
  let changed=!!marker && rows.length!==old.size
  for(const r of rows) {
    const saved=old.get(r.id)
    const stable=saved && ['count','label','event','doubt','blocked'].every(k=>saved[k]===r[k])
    if(marker && !stable)changed=true
    r.checked=!!(stable && known.has(r.id) && !r.blocked)
  }
  const checked=rows.filter(r=>r.checked).length
  const done=!!marker?.complete&&!changed&&checked===rows.length
  return {place,label:box.label,rows,checked,total:rows.length,stamp:log.length,
    active:!!marker&&!done,note:marker?.note||'',done,changed}
}

export function planReview(log,place,{stamp,selected=[],note='',finish=false}) {
  ensure(stamp===log.length,stale)
  const current=boxReview(log,place)
  ensure(typeof note==='string' && note.trim().length<=NOTE_LIMIT && !/[\x00-\x1f\x7f]/.test(note),
    'Подсказка должна быть одной строкой до 180 знаков.')
  ensure(typeof finish==='boolean'&&Array.isArray(selected)&&new Set(selected).size===selected.length,
    'Проверь отмеченные вещи.')
  const lookup=new Map(current.rows.map(r=>[r.id,r]))
  // A new pass after explicit completion starts with no prior observations.
  const checked=new Set(current.done?[]:current.rows.filter(r=>r.checked).map(r=>r.id))
  const events=[]
  for(const id of selected) {
    const row=lookup.get(id)
    ensure(row&&!row.blocked&&!checked.has(id),stale)
    checked.add(id)
    events.push({kind:'seen',item:id,place,source:'check'})
  }
  if(finish) {
    ensure(checked.size===current.total,'Сначала проверь все карточки или сохрани часть.')
    events.push({kind:'zone.checked',zone:place,source:'box-review'})
  } else {
    ensure(selected.length||note.trim()||current.active,'Отметь вещи или напиши, где остановился.')
  }
  events.push({kind:'box.review',place,version:stamp,span:events.length+1,checked:[...checked],note:finish?'':note.trim(),complete:finish})
  ensure(events.length<=1000,'За один раз отметь до 998 карточек.')
  return events
}

// Rebuild the proposed transaction against the authoritative revision before
// SQLite accepts it. A client cannot accidentally confirm an unselected row.
export function validateBoxBatch(log,batch) {
  if (batch.some(e=>e.kind==='void')) {
    // Taking back one observation must not leave the marker or completion behind.
    const taken = new Set(batch.filter(e=>e.kind==='void').map(e=>e.of))
    log.forEach((e,i)=>{
      if(e.kind!=='box.review'||!Number.isInteger(e.span)||e.span<1||e.span>1000||e.span>i+1) return
      const group=log.slice(i+1-e.span,i+1)
      if(group.some(x=>taken.has(x.id))) ensure(group.every(x=>taken.has(x.id)), 'Отмени проверку коробки целиком.')
    })
  }
  if (!batch.some(e=>e.kind==='box.review'||e.source==='box-review')) return
  const last=batch.at(-1)
  ensure(last.kind==='box.review',stale)
  const selected=batch.filter(e=>e.kind==='seen').map(e=>e.item)
  const plan=planReview(log,last.place,{stamp:last.version,selected,note:last.note,finish:last.complete})
  ensure(plan.length===batch.length,stale)
  const ids=new Set()
  batch.forEach((e,i)=>{
    const {id,received,...payload}=e
    ensure(!ids.has(id),stale)
    ids.add(id)
    const wanted=plan[i]
    ensure(Object.keys(payload).length===Object.keys(wanted).length &&
      Object.keys(wanted).every(key=>JSON.stringify(payload[key])===JSON.stringify(wanted[key])),stale)
  })
}
