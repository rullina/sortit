import {partCycle} from '../inventory/index.js'
import {fold} from './valuation.js'

export const active = (inv, id) => {
  const item = inv.items.get(id)
  return item && !item.retired ? item : null
}
const liveIds = (inv, ids) => (ids || []).filter(id => active(inv,id))
const parents = (inv,i) => [...(i.partOf || []), i.fits, inv.hosts.get(i.id)?.to].filter(Boolean)

// "Goes with" never means "located inside". Keep both the original fits and the physical host.
export function relatedIds(inv,id) {
  const item = active(inv,id)
  if (!item) return []
  const result = new Set(liveIds(inv,parents(inv,item)))
  for (const i of inv.items.values()) {
    if (!i.retired && parents(inv,i).includes(id)) result.add(i.id)
  }
  result.delete(id)
  return [...result]
}

const vocabulary = i => fold([i.label, i.model, i.note, ...(i.aliases || []),
  ...(i.traits || []).filter(([k]) => /модел|совместим|маркировк|артикул|подходит/i.test(k)).map(t => t[1])].filter(Boolean).join(' '))
const tokens = i => new Set(vocabulary(i).match(/[\p{L}\d]+(?:[-.][\p{L}\d]+)*/gu) || [])
const marking = word => word.length >= 3 && /\d/.test(word) && /\p{L}/u.test(word)
const hints = [
  [/площадк|башмак|видеоголов|клипс.*штатив/, /штатив|монопод|трипод/],
  [/бленд|байонет|наглазник|крышк.*объектив/, /камер|фотоаппарат|объектив/],
  [/шпульк|лапк.*швейн/, /швейн/],
  [/мешок.*пыл|насадк.*пыл/, /пылесос/],
  [/клавиш|кейкап/, /клавиатур/]
]
function clue(part,device) {
  const a = tokens(part), b = tokens(device)
  const match = [...a].find(t => marking(t) && b.has(t))
  if (match) return {weight:5, reason:'В обеих записях есть «'+match.toUpperCase()+'»'}
  const model = fold(device.model || '')
  if (model.length>=4 && vocabulary(part).includes(model)) return {weight:4,reason:'Модель упомянута в записи детали'}
  if (hints.some(([p,d])=>p.test(vocabulary(part)) && d.test(vocabulary(device))))
    return {weight:2, reason:'Подсказка по названию'}
  return {weight:0,reason:''}
}

// Dynamic shortlist: a newly added device immediately sees earlier finds, no background uploads.
export function candidates(inv, id, isPart, hasPhoto = () => false) {
  const own = active(inv,id)
  if (!own) return []
  const linked = new Set(relatedIds(inv,id)), rows = []
  for (const other of inv.items.values()) {
    if (other.retired || other.id===id || linked.has(other.id)) continue
    const [part,device] = isPart ? [own,other] : [other,own]
    if (partCycle(inv,part.id,device.id)) continue
    const dismissed = !!part.notFor?.includes(device.id)
    const hint = clue(part,device)
    const photos = !!(hasPhoto(part.id) && hasPhoto(device.id))
    rows.push({other,part,device,dismissed,photos,...hint})
  }
  return rows.sort((a,b) => Number(a.dismissed)-Number(b.dismissed) ||
    (!isPart ? Number(!!b.other.mystery)-Number(!!a.other.mystery) : Number(!!a.other.mystery)-Number(!!b.other.mystery)) ||
    b.weight-a.weight || Number(b.photos)-Number(a.photos) || a.other.label.localeCompare(b.other.label,'ru'))
}

function commit(app,id,fields,revision,message) {
  app.store.sync()
  if (!app.home.personal || app.store.log.length !== revision || !active(app.inv,id) ||
      app.store.view.inv !== app.inv) {
    app.say('Список изменился. Открой карточку заново.','bad')
    return false
  }
  const ok = app.send({kind:'item.edit',item:id,...fields},message,{guardUndo:true})
  if (!ok) app.store.refresh().catch(()=>app.say('Не удалось обновить список. Открой Sortit заново.','bad'))
  return ok
}

export function saveTransfer(app,id,choices,revision) {
  return commit(app,id,{transfer:choices},revision,'План сохранён. Все вещи остались на своих местах.')
}
export function setMystery(app,id,value,revision) {
  return commit(app,id,{mystery:value},revision,value?'В списке неопознанных деталей':'Отметка снята')
}
export function decide(app,partId,deviceId,choice,revision) {
  const part = active(app.inv,partId), device = active(app.inv,deviceId)
  if (!part || !device || partId===deviceId) return false
  const without = list => liveIds(app.inv,list).filter(id=>id!==deviceId)
  const partOf=without(part.partOf), notFor=without(part.notFor)
  const fields={partOf, notFor}
  let message
  if (choice==='link') {
    partOf.push(deviceId)
    fields.mystery=false
    message='Связь сохранена. Место детали не изменилось.'
  } else if (choice==='reject') {
    notFor.push(deviceId)
    message='Эту пару больше не предложу'
  } else if (choice==='restore') {
    message='Можно снова сравнить'
  } else if (choice==='unlink') {
    if (!partOf.length && !part.fits && !app.inv.hosts.has(partId)) {
      // Return to the inbox only when this was a find to begin with.
      const prior=app.store.log.filter(e=>e.item===partId && !app.inv.voided.has(e.id))
      if (prior.some(e=>e.mystery===true)) fields.mystery=true
    }
    message=fields.mystery?'Связь снята. Деталь вернулась в находки.':'Связь снята'
  } else return false
  return commit(app,partId,fields,revision,message)
}
