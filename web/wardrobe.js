// Garment measurements are independent of packed W x D x H. Store integer mm.
import { check, fold } from './valuation.js'

export const measurements = {
  chest: 'Ширина груди',
  back: 'Длина по спинке',
  shoulders: 'Ширина плеч',
  sleeve: 'Рукав от плеча',
  fromNeck: 'Рукав от центра спинки',
  waist: 'Ширина пояса',
  rise: 'Посадка спереди',
  thigh: 'Ширина штанины в бедре',
  inseam: 'Шаговый шов'
}
export const isClothing = item => typeof item?.category === 'string' && fold(item.category) === 'одежда'
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v)
export const asCm = mm => mm == null ? '' : String(mm / 10).replace('.',',')
export function asMm(value,key) {
  const s=String(value??'').trim()
  if(!s)return null
  const number=Number(s.replace(',','.'))
  check(/^\d{1,3}([.,]\d)?$/.test(s)&&number>0&&number<=400,
    '«'+measurements[key]+'» — укажи от 0,1 до 400 см с точностью до миллиметра.')
  return Math.round(number*10)
}

export function validateProfile(p) {
  check(object(p)&&Object.keys(p).every(k=>['brand','size','reference','mm'].includes(k))
    &&typeof p.reference==='boolean'&&typeof p.size==='string'&&p.size.length<=48
    &&typeof p.brand==='string'&&p.brand.length<=120&&object(p.mm),'Проверь данные одежды.')
  check(Object.entries(p.mm).every(([k,v])=>Object.hasOwn(measurements,k)&&Number.isInteger(v)&&v>=1&&v<=4000),
    'Проверь замеры одежды.')
  return p
}
export function readProfile(get) {
  const mm={}
  for(const key of Object.keys(measurements)){
    const value=asMm(get('fit-'+key),key)
    if(value!==null)mm[key]=value
  }
  return validateProfile({brand:get('fit-brand'),size:get('fit-size'),reference:get('fit-star')==='on',mm})
}
export const profileOf = item => {
  if(item.wardrobe)return item.wardrobe
  const legacy = keys => (item.traits||[]).find(([key])=>keys.includes(fold(key)))?.[1]||''
  return {brand:legacy(['бренд','марка']),size:legacy(['размер на бирке','размер одежды','размер']),reference:false,mm:{}}
}
export const garmentNote = e => e.kind==='wardrobe.note'||e.kind==='wardrobe.remove'

// Notes are keyed by original event. Revisions preserve the first observation date.
// Process in ledger order, including voids, so undo also works for edits and removal.
export function wearLog(events) {
  const voided=new Set(events.filter(e=>e.kind==='void').map(e=>e.of)), notes=new Map()
  for(const e of events){
    if(!garmentNote(e)||voided.has(e.id))continue
    const prior=e.entry&&notes.get(e.entry)
    if(e.entry&&prior?.item!==e.item)continue
    if(e.kind==='wardrobe.remove')notes.delete(e.entry)
    else {
      const id=e.entry||e.id
      notes.set(id,{id,item:e.item,when:prior?.when||e.received,text:e.text,revision:e.id})
    }
  }
  return notes
}
export function checkWearBatch(events,batch,items){
  if(!batch.some(garmentNote))return
  const existing=wearLog(events)
  const touched=new Set()
  for(const e of batch.filter(garmentNote)){
    const item=items.get(e.item)
    check(isClothing(item)&&!item.retired,'Выбери одежду из текущего списка.')
    if(e.kind==='wardrobe.note')check(typeof e.text==='string'&&e.text.trim()&&e.text.length<=600,'Напиши до 600 знаков о носке вещи.')
    if(e.entry!==undefined||e.kind==='wardrobe.remove'){
      const prior=existing.get(e.entry)
      check(prior&&e.entry&&prior.item===e.item&&prior.revision===e.previous&&!touched.has(e.entry),'Заметка уже изменилась. Обнови список.',409)
      touched.add(e.entry)
    }
  }
}
export function notesByItem(events) {
  const byItem=new Map()
  for(const n of [...wearLog(events).values()].reverse()){
    if(!byItem.has(n.item))byItem.set(n.item,[])
    byItem.get(n.item).push(n)
  }
  return byItem
}
