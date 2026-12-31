import {chain, locate, pathLabel} from '../inventory/index.js'
import {floor, reason, planMove} from './unpack.js'
import {fitRect} from './where-fit.js'
import {fold} from './valuation.js'

const order = {fits:0,tight:1,unknown:2,blocked:3}
const names = new Set(['shelf','cabinet','surface','box'])
export const refreshFit=app=>app.store.refresh()

// Use the same address and duplicate suffix in search, editing and move confirmation.
export function fitAddresses(inv){
  const seen=new Map(),labels=new Map()
  for(const p of inv.places.values()){
    const name=pathLabel(inv,p.id,' · '),key=fold(name)
    const n=(seen.get(key)||0)+1
    seen.set(key,n)
    labels.set(p.id,name+(n>1?' · №'+n:''))
  }
  return labels
}
export const measurable = p=>!!p && names.has(p.type) && !floor(p.label)
export function destination(inv,id,bags=[]){
  const path=chain(inv,id)
  return !!path.length && id!=='home' && !path.some(p=>
    ['bag','person','pocket'].includes(p.type)||bags.includes(p.id))
}

// Only the directly supporting shelf is compared with the exterior. Other
// contents are evidence to check available space, not a volume to subtract.
export function fitPlaces(inv,itemId,{bags=[],rotate=false,margin=0}={}){
  const item=inv.items.get(itemId)
  if(!item || item.retired || (item.count??1)<=0)return []
  const here=locate(inv,itemId)
  const used=new Set(),labels=fitAddresses(inv),rows=[]
  for(const i of inv.items.values()){
    if(i.id===itemId||i.retired||(i.count??1)<=0)continue
    const id=locate(inv,i.id)?.place
    if(id)used.add(id)
  }
  for(const p of inv.places.values())if(p.parent)used.add(p.parent)
  for(const p of inv.places.values()){
    if(!measurable(p)||!destination(inv,p.id,bags))continue
    const inner=fitRect(item.sizeMm,p.innerMm,{rotate,margin})
    const parent=inv.places.get(p.parent)
    const outer=p.type==='box'&&parent?.type==='shelf'?
      fitRect(p.outerMm,parent.innerMm,{margin}):null
    const outerLimits=!!outer && order[outer.state]>order[inner.state]
    const result=outerLimits?outer:inner
    rows.push({...result,rotated:inner.rotated,inner,outer,outerLimits,
      id:p.id,label:labels.get(p.id),occupied:used.has(p.id),
      current:!!here&&here.place===p.id&&!here.doubt&&!here.attached})
  }
  return rows.sort((a,b)=>order[a.state]-order[b.state]||
    Number(a.occupied)-Number(b.occupied)||a.missing.length-b.missing.length||
    a.label.localeCompare(b.label,'ru',{numeric:true})||a.id.localeCompare(b.id))
}

export function canRecord(inv,item,bags=[]){
  if(!item)return 'Вещь больше недоступна.'
  if((item.count??1)>1)return 'Проверен один экземпляр. Для переноса части открой карточку вещи.'
  return reason(inv,item,bags)
}

export function recordPlacement(inv,id,to,settings,stamp){
  const item=inv.items.get(id)
  const why=canRecord(inv,item,settings.bags)
  if(why)throw Error(why)
  const row=fitPlaces(inv,id,settings).find(r=>r.id===to)
  if(!row||!['fits','tight'].includes(row.state)||row.current)throw Error('Проверь место и размеры заново.')
  const {events}=planMove(inv,{ids:[id],dest:to,bags:settings.bags})
  return events.map(e=>({...e,fitStamp:stamp}))
}

// Card fields are labelled width, height, depth. Data and geometry always use W,D,H.
export const fields=['Ширина','Глубина','Высота']
export const cardAxes=[0,2,1]
export function parseMm(values,{complete=false}={}){
  const parsed=values.map(raw=>{
    const text=String(raw??'').trim().replace(',','.')
    if(!text)return null
    const value=Number(text)
    if(!/^\d+(\.\d+)?$/.test(text)||!Number.isFinite(value)||value<=0||value>=1e6)throw Error('Введи положительные размеры меньше 1 000 000 мм.')
    return value
  })
  if(complete&&parsed.some(v=>v===null))throw Error('Для вещи нужны все три размера.')
  return parsed.some(v=>v!==null)?parsed:null
}
export function placeSizes(type,inside,outside){
  const innerMm=parseMm(inside),outerMm=type==='box'?parseMm(outside):null
  if(innerMm&&outerMm)for(const k of cardAxes)
    if(innerMm[k]!=null && outerMm[k]!=null && innerMm[k]>outerMm[k])
      throw Error(fields[k]+' внутри больше, чем снаружи. Проверь размеры коробки.')
  return {innerMm,outerMm}
}


// Compare the box itself to other shelves without moving any contents.
// A shelf contained by this box cannot become its destination.
export function shelfChoices(inv,id,rows,{margin=0,bags=[]}={}){
  const box=inv.places.get(id)
  if(box?.type!=='box'||!destination(inv,id,bags))return []
  const result=[]
  for(const row of rows){
    const shelf=inv.places.get(row.id)
    if(!shelf||shelf.type!=='shelf'||row.id===box.parent||!destination(inv,row.id,bags)||
      chain(inv,row.id).some(p=>p.id===id))continue
    const test=fitRect(box.outerMm,shelf.innerMm,{margin})
    result.push({...test,id:row.id,label:row.label,occupied:row.occupied||row.current})
  }
  return result.sort((a,b)=>order[a.state]-order[b.state]||
    Number(a.occupied)-Number(b.occupied)||a.missing.length-b.missing.length||
    a.label.localeCompare(b.label,'ru',{numeric:true}))
}
