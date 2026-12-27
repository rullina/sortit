// The log told in words: what was written down together is one entry. Nothing here changes the log.
import { compareEventTime, empty, locate, objection, ordered, pathLabel, project } from '../inventory/index.js'
import { SETTLE } from '../trips/index.js'
import { STATES } from '../care/clothes.js'
import { count, things } from './format.js'
import { SPOTS } from '../trips/after.js'

// records that can be taken back at any time: they say something about a moment. Adding and editing is changed in its own form
const LOOSE = new Set(['seen', 'packed', 'absent', 'attached', 'detached', 'item.retire', 'place.move', 'cloth.set', 'outfit.worn', 'charge.reading', 'charge.start', 'charge.stop', 'link.add', 'link.cut', 'link.edit', 'care.done', 'zone.checked', 'furn.edit', 'finish.set', 'trip.settle', 'trip.need', 'trip.gain', 'trip.look', 'trip.depart', 'trip.home', 'trip.close', 'buy.add', 'buy.done', 'buy.drop'])
const ICON = { seen: 'pin', packed: 'bag', absent: 'warn', attached: 'link', detached: 'link', cloth: 'shirt', outfit: 'shirt', charge: 'bolt', charger: 'bolt', link: 'wire', setup: 'wire', care: 'broom', zone: 'check', furn: 'sofa', finish: 'sofa', variant: 'sofa', trip: 'bag', kit: 'list', shoot: 'camera', buy: 'box', item: 'box', place: 'pin', device: 'edit' }

export function names(log) { // every name that was ever given, also of what is gone
  const m = new Map(); for (const e of log) { const id = { item: e.item, place: e.place, trip: e.trip, outfit: e.outfit, furn: e.furn, care: e.task, kit: e.kit, setup: e.setup, shoot: e.shoot, variant: e.variant, charger: e.charger, buy: e.buy, device: e.device }[String(e.kind).split('.')[0]]; if (id && (e.label || e.title)) m.set(id, e.label || e.title) } return m
}
const some = (list, n = 3) => list.length <= n + 1 ? list.join(', ') : `${list.slice(0, n).join(', ')} и ещё ${list.length - n}`
export function describe(events, name, path) {
  const by = k => events.filter(e => e.kind === k), one = k => by(k)[0], say = id => name.get(id) || 'вещь', items = l => some([...new Set(l.map(e => say(e.item)))]), at = e => path(e.place, e) || say(e.place); let e
  if (e = one('trip.plan')) return `Новая поездка «${e.title}», ${things((e.need || []).length)}`
  if (e = one('trip.depart')) {
    const n = e.without?.length, leg = e.leg === 'out' ? 'выезд' : e.leg === 'back' ? 'домой' : 'дальше'
    const omitted = !n ? '' : e.leg === 'out' ? `, без ${count(n, 'вещи', 'вещей', 'вещей')}` : `, не проверено: ${things(n)}`
    return `${say(e.trip)}: ${leg}, с собой ${things((e.took || []).length)}${omitted}`
  }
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
  if (e = one('place.add')) return by('place.add').every(x => x.type === 'person') && one('seen') ? `${say(one('seen').item)}: ${e.label || say(e.place)}` : `Новое место: ${some(by('place.add').map(x => x.label || say(x.place)))}`
  if (e = one('cloth.set')) return `${items(by('cloth.set'))}: ${e.state === 'clean' ? 'чистое' : STATES[e.state]}`
  if (one('link.add')) return `Подключено: ${some(by('link.add').map(x => say(x.link)))}`
  if (one('link.cut')) return `Отключено: ${some(by('link.cut').map(x => say(x.link)))}`
  if (e = one('zone.checked')) return `Проверено место: ${path(e.zone, e) || say(e.zone)}`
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
  const rest = { 'item.edit': 'карточка изменена', 'place.edit': 'место изменено', 'place.move': 'место переставлено', 'place.retire': 'места больше нет', 'link.edit': 'подключение изменено', 'kit.save': 'набор сохранён', 'outfit.save': 'образ сохранён', 'outfit.drop': 'образ убран', 'setup.drop': 'схема забыта', 'care.task': 'новое дело', 'care.edit': 'дело изменено', 'care.drop': 'дело убрано', 'shoot.save': 'план съёмки', 'shoot.drop': 'план съёмки убран', 'variant.save': 'вариант квартиры сохранён', 'variant.name': 'вариант квартиры назван', 'variant.drop': 'вариант квартиры удалён', 'charger.set': 'зарядные места', 'device.set': 'модель записана' }
  e = events[0]; const id = e.item || e.link || e.place || e.trip || e.outfit || e.kit || e.setup || e.task || e.shoot || e.variant || e.charger || e.device; return `${name.get(id) || ''}: ${rest[e.kind] || (String(e.kind).startsWith('trip.') ? 'поездка изменена' : 'запись')}`.replace(/^: ./, m => m[2].toUpperCase())
}
const placeName = (state, id) => state.places.get(id)?.type === 'person' ? state.places.get(id).label : pathLabel(state, id)
export function spot(state, id) {
  const l = locate(state, id)
  return l?.place ? placeName(state, l.place) || 'место, которого больше нет' : 'неизвестно'
}

// Resolve place labels in event order. Never use today's hierarchy for an earlier report.
function recordedPlaces(log, list, gone) {
  const state = empty(), paths = new Map(), seen = new Set()
  // A correction can restore contents and invalidate retirement. Ask W02 once if needed.
  const lastAdd = new Map()
  for (const { e } of list) if (e.kind === 'place.add' && !gone.has(e.id)) lastAdd.set(e.place, e)
  let current
  for (const { e } of list) {
    if (seen.has(e.id)) continue
    seen.add(e.id)
    if (e.kind === 'seen' || e.kind === 'packed' || e.kind === 'zone.checked') {
      paths.set(e.id, placeName(state, e.zone || e.place))
      continue
    }
    if (!e.kind.startsWith('place.') || gone.has(e.id) || objection(state, e)) continue
    const place = state.places.get(e.place)
    if (e.kind === 'place.add') {
      if (lastAdd.get(e.place) === e) lastAdd.delete(e.place)
      state.places.set(e.place, { id: e.place, parent: e.parent, label: e.label, type: e.type })
    }
    if (e.kind === 'place.move') place.parent = e.to
    if (e.kind === 'place.edit') {
      if (e.label !== undefined) place.label = e.label
      if (e.type !== undefined) place.type = e.type
    }
    if (e.kind === 'place.retire') {
      const reused = lastAdd.has(e.place)
      if (reused || !(current ||= project(log)).places.has(e.place)) state.places.delete(e.place)
    }
  }
  return paths
}

// Require reciprocal membership. A partial sync or stray pointer cannot authorize a correction.
const marked = e => Object.hasOwn(e, 'journalAction')
const example = e => !marked(e) && e.source === 'example' && String(e.id).startsWith('seed-')
function actionGroups(list) {
  const byId = new Map(), groups = new Map()
  for (const { e } of list) {
    if (marked(e) || byId.has(e.id)) groups.set(e.id, null) // ambiguous IDs cannot be corrected
    byId.set(e.id, byId.has(e.id) ? null : e)
  }
  for (const [id, e] of byId) {
    const peers = e?.journalAction
    if (!Array.isArray(peers) || !id || typeof id !== 'string' || peers.length >= byId.size) continue
    if (new Set(peers).size !== peers.length || peers.some(p => !p || typeof p !== 'string' || byId.get(p)?.journalAction !== id)) continue
    groups.set(id, e)
    for (const peer of peers) groups.set(peer, e)
  }
  return groups
}

// newest first. t is when it happened, wrote is when it was written down
export function entries(log) {
  const gone = new Set(log.filter(e => e.kind === 'void').map(e => e.of)), name = names(log), out = [], list = ordered(log).filter(x => x.e.kind !== 'void'), first = list.find(x => example(x.e))?.t
  const paths = recordedPlaces(log, list, gone), groups = actionGroups(list)
  const last = new Map() // action members can report different moments
  for (const { e, t } of list) {
    const w = e.received ? Date.parse(e.received) : null, seeded = example(e) && first != null && compareEventTime(t, first) === 0
    const leader = groups.get(e.id)
    // Only the read-only starting example may share a row without action metadata.
    // Receipt times never confer permission to correct another event.
    const key = seeded ? 'start' : gone.has(e.id) ? leader?.journalAction : leader
    let g = last.get(key)
    if (!g) { g = { id: e.id, t, wrote: w, events: [], gone: gone.has(e.id), start: seeded }; out.push(g) }
    if (leader?.journalAction.length) {
      g.members ||= []
      g.members.push({ id: e.id, t, text: describe([e], name, (_, event) => paths.get(event.id)) })
    }
    if (key != null) last.set(key, g); g.events.push(e); if (!seeded && compareEventTime(t, g.t) > 0) g.t = t
  }
  for (const g of out) { const k = g.events[0].kind; g.text = g.start ? `Пример: ${things(g.events.filter(e => e.kind === 'item.add').length)} и места для них` : describe(g.events, name, (_, e) => paths.get(e.id)); g.icon = ICON[g.events.some(e => e.kind.startsWith('trip.')) ? 'trip' : k] || ICON[k.split('.')[0]] || 'edit'; g.said = g.events.find(e => e.utterance)?.utterance || null; g.items = [...new Set(g.events.map(e => e.item).filter(Boolean))]; g.late = g.wrote != null && g.wrote - Date.parse(g.t) > 6e5; g.loose = !g.gone && !g.start && g.events.every(e => LOOSE.has(e.kind) && groups.get(e.id) !== null) }
  return out.sort((a, b) => compareEventTime(b.t, a.t))
}

// Any change to the log can alter what withdrawing a record will reveal.
// Bind the review to its original home, ordered members and complete replay input.
export function reviewCorrection(store, entry) {
  if (!entry?.loose) return null
  const { log, gen } = store, snapshot = JSON.stringify(log), members = JSON.stringify(entry.events)
  const selected = entries(log).find(row => row.id === entry.id)
  if (!selected?.loose || JSON.stringify(selected.events) !== members) return null
  const targets = entry.events.map(e => e.id)
  let active = true
  const matches = (current, row) => active && store === current && gen === store.gen && log === store.log &&
    row?.loose && row.id === entry.id && JSON.stringify(row.events) === members && JSON.stringify(log) === snapshot
  return {
    matches,
    cancel() { active = false },
    take(current, row) {
      const valid = matches(current, row)
      active = false
      return valid ? targets.map(of => ({ kind: 'void', of })) : null
    }
  }
}
export const until = (log, t) => { const ok = new Set(ordered(log).filter(x => compareEventTime(x.t, t) <= 0).map(x => x.e.id)); return log.filter(e => e.kind === 'void' || ok.has(e.id)) } // a later correction holds for the past too
