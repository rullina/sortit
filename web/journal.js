// The log told in words: what was written down together is one entry. Nothing here changes the log.
import { ordered } from '../inventory/index.js'
import { SETTLE } from '../trips/index.js'
import { STATES } from '../care/clothes.js'
import { count, things } from './format.js'
import { SPOTS } from '../trips/after.js'

// records that can be taken back at any time: they say something about a moment. Adding and editing is changed in its own form
const LOOSE = new Set(['seen', 'packed', 'absent', 'attached', 'detached', 'item.retire', 'place.move', 'cloth.set', 'outfit.worn', 'charge.reading', 'charge.start', 'charge.stop', 'link.add', 'link.cut', 'link.edit', 'care.done', 'zone.checked', 'furn.edit', 'finish.set', 'trip.settle', 'trip.need', 'trip.gain', 'trip.look', 'trip.depart', 'trip.home', 'trip.close', 'buy.add', 'buy.done', 'buy.drop'])
const ICON = { wardrobe:'shirt', seen: 'pin', packed: 'bag', absent: 'warn', attached: 'link', detached: 'link', cloth: 'shirt', outfit: 'shirt', charge: 'bolt', charger: 'bolt', link: 'wire', setup: 'wire', care: 'broom', zone: 'check', furn: 'sofa', finish: 'sofa', variant: 'sofa', trip: 'bag', kit: 'list', shoot: 'camera', buy: 'box', item: 'box', place: 'pin', device: 'edit' }

export function names(log) { // every name that was ever given, also of what is gone
  const m = new Map(); for (const e of log) { const id = { item: e.item, place: e.place, trip: e.trip, outfit: e.outfit, furn: e.furn, care: e.task, kit: e.kit, setup: e.setup, shoot: e.shoot, variant: e.variant, charger: e.charger, buy: e.buy, device: e.device }[String(e.kind).split('.')[0]]; if (id && (e.label || e.title)) m.set(id, e.label || e.title) } return m
}
const some = (list, n = 3) => list.length <= n + 1 ? list.join(', ') : `${list.slice(0, n).join(', ')} и ещё ${list.length - n}`
export function describe(events, name, path) {
  const by = k => events.filter(e => e.kind === k), one = k => by(k)[0], say = id => name.get(id) || 'вещь', items = l => some([...new Set(l.map(e => say(e.item)))]), at = e => path(e.place) || say(e.place); let e
  if (e = one('box.review')) return (e.complete ? 'Коробка проверена · ' : 'Разобрал часть · ') + at(e) + (e.note?' · '+e.note:'')
  if (e = one('trip.plan')) return `Новая поездка «${e.title}», ${things((e.need || []).length)}`
  if (e = one('trip.depart')) return `${say(e.trip)}: ${e.leg === 'out' ? 'выезд' : e.leg === 'back' ? 'домой' : 'дальше'}, с собой ${things((e.took || []).length)}${e.without?.length ? `, без ${count(e.without.length, 'вещи', 'вещей', 'вещей')}` : ''}`
  if (e = one('trip.home')) return `${say(e.trip)}: дома`
  if (e = one('trip.close')) return `${say(e.trip)}: закрыта`
  if (e = one('trip.look')) return `${SPOTS.find(s => s.id === e.spot)?.label || 'Место'}: ${e.on === false ? 'посмотреть ещё раз' : 'осмотрено'}`
  if (e = one('trip.settle')) return `${say(e.item)}: ${e.as ? SETTLE[e.as]?.label.toLowerCase() || 'отмечено' : 'снова в списке'}`
  if (e = one('trip.gain')) return `Появилось в поездке: ${items(by('trip.gain'))}`
  if (e = one('setup.save')) return `Схема «${e.label}», ${count((e.links || []).length, 'провод', 'провода', 'проводов')}`
  if (e = one('outfit.worn')) return `Надет образ «${say(e.outfit)}»`
  if (e = one('furn.add') || one('furn.drop')) return `${e.kind === 'furn.add' ? 'Новая мебель' : 'Убрана мебель'}: ${say(e.furn)}`
  if (one('furn.edit')) return `Расстановка: ${some([...new Set(by('furn.edit').map(x => say(x.furn)))])}`
  if (one('finish.set')) return 'Новая отделка стен или пола'
  if (e = one('item.add')) return `Новые вещи: ${items(by('item.add'))}`
  if (e = one('place.add')) return by('place.add').every(x => x.type === 'person') && one('seen') ? `${say(one('seen').item)}: ${say(e.place)}` : `Новое место: ${some(by('place.add').map(x => say(x.place)))}`
  if (e = one('cloth.set')) return `${items(by('cloth.set'))}: ${e.state === 'clean' ? 'чистое' : STATES[e.state]}`
  if (one('link.add')) return `Подключено: ${some(by('link.add').map(x => say(x.link)))}`
  if (one('link.cut')) return `Отключено: ${some(by('link.cut').map(x => say(x.link)))}`
  if (e = one('zone.checked')) return `Проверено место: ${path(e.zone) || say(e.zone)}`
  if (one('care.done')) return `Сделано: ${some(by('care.done').map(x => say(x.task)))}`
  if (e = one('charge.start') || one('charge.stop')) return `${items(by(e.kind))}: ${e.kind === 'charge.start' ? 'на зарядке' : 'снято с зарядки'}`
  if (e = one('charge.reading')) return `${say(e.item)}: ${Math.round(e.level * 100)}%`
  const put = one('item.edit') ? [] : [...by('seen'), ...by('packed')]; if (put.length) { const where = new Set(put.map(x => x.place)); return where.size === 1 ? `${items(put)}: ${at(put[0])}` : `Записаны места: ${things(new Set(put.map(x => x.item)).size)}` }
  if (e = one('absent')) return `${items(by('absent'))}: не нашли там, где ждали`
  if (e = one('attached')) return `${say(e.item)}: на вещи «${say(e.to)}»`
  if (e = one('detached')) return `${say(e.item)}: отдельно`
  if (e = one('item.retire')) return `${items(by('item.retire'))}: больше нет`
  if (e = one('trip.need')) return `${say(e.trip)}: список поездки изменён`
  if (one('buy.add')) return `Купить: ${some(by('buy.add').map(x => x.label))}`
  if (e = one('buy.done') || one('buy.drop')) return `${say(e.buy)}: ${e.kind === 'buy.done' ? 'куплено' : 'не нужно'}`
  if ((e = one('item.edit')) && e.count != null && !e.label) return `${say(e.item)}: ${e.count ? `осталось ${e.count}` : 'кончилось'}`
  if (e = one('wardrobe.note')) return say(e.item)+(e.entry?' · заметка о носке изменена':' · заметка о носке')
  if (e = one('wardrobe.remove')) return say(e.item)+' · заметка о носке убрана'
  const rest = { 'item.edit': 'карточка изменена', 'place.edit': 'место изменено', 'place.move': 'место переставлено', 'place.retire': 'места больше нет', 'link.edit': 'подключение изменено', 'kit.save': 'набор сохранён', 'outfit.save': 'образ сохранён', 'outfit.drop': 'образ убран', 'setup.drop': 'схема забыта', 'care.task': 'новое дело', 'care.edit': 'дело изменено', 'care.drop': 'дело убрано', 'shoot.save': 'план съёмки', 'shoot.drop': 'план съёмки убран', 'variant.save': 'вариант квартиры сохранён', 'variant.name': 'вариант квартиры назван', 'variant.drop': 'вариант квартиры удалён', 'charger.set': 'зарядные места', 'device.set': 'модель записана' }
  e = events[0]; const id = e.item || e.link || e.place || e.trip || e.outfit || e.kit || e.setup || e.task || e.shoot || e.variant || e.charger || e.device; return `${name.get(id) || ''}: ${rest[e.kind] || (String(e.kind).startsWith('trip.') ? 'поездка изменена' : 'запись')}`.replace(/^: ./, m => m[2].toUpperCase())
}
// newest first. t is when it happened, wrote is when it was written down
export function entries(log, path) {
  const gone = new Set(log.filter(e => e.kind === 'void').map(e => e.of)), name = names(log), out = [], list = ordered(log).filter(x => x.e.kind !== 'void'), first = list.find(x => x.e.source === 'example')?.t
  const actions = new Map()
  log.forEach((e,i)=>{
    if(e.kind==='box.review' && Number.isInteger(e.span) && e.span>=1 && e.span<=1000 && e.span<=i+1)
      for(let j=i+1-e.span;j<=i;j++)actions.set(log[j].id,'box-review/'+e.id)
  })
  const last = new Map() // entry by the moment of writing: events of one action may lie apart when they speak about different times
  for (const { e, t } of list) {
    const w = e.received ? Date.parse(e.received) : null, seeded = e.source === 'example' && t === first, key = actions.get(e.id) || (seeded ? 'start' : e.source === 'example' ? `${t}|${e.kind}|${e.trip || e.task || e.outfit || e.kit || e.link || ''}` : w); let g = key == null ? null : last.get(key) || (typeof key === 'number' ? last.get(key - 1) || last.get(key - 2) : null)
    if (g && !seeded && !!g.gone !== gone.has(e.id)) g = null
    if (!g) { g = { id: e.id, t, wrote: w, events: [], gone: gone.has(e.id), start: seeded }; out.push(g) }
    if (key != null) last.set(key, g); g.events.push(e); if (t > g.t && !seeded) g.t = t
  }
  for (const g of out) { const k = g.events[0].kind; g.text = g.start ? `Пример: ${things(g.events.filter(e => e.kind === 'item.add').length)} и места для них` : describe(g.events, name, path); g.icon = ICON[g.events.some(e => e.kind.startsWith('trip.')) ? 'trip' : k] || ICON[k.split('.')[0]] || 'edit'; g.said = g.events.find(e => e.utterance)?.utterance || null; g.items = [...new Set(g.events.map(e => e.item).filter(Boolean))]; g.late = g.wrote != null && g.wrote - Date.parse(g.t) > 6e5; g.loose = !g.gone && !g.start && g.events.every(e => LOOSE.has(e.kind)) }
  return out.sort((a, b) => a.t < b.t ? 1 : a.t > b.t ? -1 : 0)
}
export const until = (log, t) => { const ok = new Set(ordered(log).filter(x => x.t <= t).map(x => x.e.id)); return log.filter(e => e.kind === 'void' || ok.has(e.id)) } // a later correction holds for the past too
