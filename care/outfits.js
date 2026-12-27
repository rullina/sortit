// Outfits: clothes that are worn together. Which of them can be put on now follows from the place and from clothes.js.
//   outfit.save { outfit, label, items }   outfit.drop { outfit }   outfit.worn { outfit, items }
import { locate, ordered } from '../inventory/index.js'
import { cleanCount } from './clothes.js'

export const ME = 'me' // the place of things that are on the person
const ORDER = ['hat', 'jacket', 'shirt', 'clothes', 'pants', 'socks', 'shoes']
export const dressable = i => !!i && !i.retired && i.look !== 'towel' && (ORDER.includes(i.look) || ['Одежда', 'Обувь'].includes(i.category))
export const fromHead = (a, b) => (ORDER.indexOf(a.look) + 1 || 5) - (ORDER.indexOf(b.look) + 1 || 5) || a.label.localeCompare(b.label, 'ru')
export function foldOutfits(events) {
  const out = new Map(), worn = new Map(), voided = new Set(events.filter(e => e.kind === 'void').map(e => e.of))
  for (const { e, t } of ordered(events)) { if (voided.has(e.id)) continue
    if (e.kind === 'outfit.save') out.set(e.outfit, { id: e.outfit, label: e.label, items: [...new Set(e.items || [])] })
    if (e.kind === 'outfit.drop') out.delete(e.outfit)
    if (e.kind === 'outfit.worn') { const w = worn.get(e.outfit) || { n: 0 }; worn.set(e.outfit, { at: t, n: w.n + 1 }) } }
  for (const o of out.values()) Object.assign(o, { at: worn.get(o.id)?.at ?? null, n: worn.get(o.id)?.n || 0 })
  return out
}
export const onMe = inv => [...inv.items.values()].filter(i => {
  const l = locate(inv, i.id)
  return !i.retired && l?.place === ME && !l.doubt
})
const usable = state => state === 'ok' || state === 'on'
export function wearState(inv, clothes, id, away = () => false) {
  const item = inv.items.get(id)
  if (!dressable(item) || item.count === 0) return 'unavailable'
  const l = locate(inv, id)
  if (l?.doubt) return 'lost'
  if (l?.place === ME) return 'on'
  if (away(id) || inv.places.get(l?.place)?.type === 'person') return 'away'
  if (!l?.place) return 'unknown'
  return cleanCount(clothes, item) > 0 ? 'ok' : clothes.get(id).state
}
export function dress(inv, clothes, outfit, away) {
  // Keep every saved ID. A correction can restore a missing record on replay.
  const items = new Set(outfit.items), stateOf = id => wearState(inv, clothes, id, away)
  const rows = [...items].map(id => {
    const item = inv.items.get(id), state = stateOf(id)
    const instead = usable(state) || !item?.look ? [] : [...inv.items.values()]
      .filter(i => i.look === item.look && !items.has(i.id) && usable(stateOf(i.id))).map(i => i.id)
    return { id, state, instead }
  }).sort((a, b) => {
    const first = inv.items.get(a.id), second = inv.items.get(b.id)
    return first && second ? fromHead(first, second) : Number(!!second) - Number(!!first)
  })
  return { rows, ready: rows.length > 0 && rows.every(r => usable(r.state)) }
}
// Recheck temporary choices against live alternatives before recording a wear.
export function selectedRows(rows, swaps) {
  const used = new Set()
  return rows.map(r => {
    const replacement = swaps.get(r.id)
    const chosen = r.instead.includes(replacement) && !used.has(replacement) ? replacement : r.id
    used.add(chosen)
    return { ...r, chosen, available: chosen !== r.id || usable(r.state) }
  })
}
// Explicit wear is a sighting. The trip still needs its own departure check.
export function wearEvents(inv, clothes, outfit, rows, trip, due = []) {
  if (!rows.length || rows.some(r => !r.available)) return []
  const items = rows.map(r => r.chosen), events = []
  if (!inv.places.has(ME)) events.push({ kind: 'place.add', place: ME, parent: null, label: 'На себе', type: 'person' })
  for (const item of items) {
    if (locate(inv, item)?.place === ME) continue
    const i = inv.items.get(item)
    if (i.count > 1) {
      events.push({ kind: 'cloth.set', item, state: 'worn', n: i.count - cleanCount(clothes, i) + 1 })
      continue
    }
    events.push({ kind: 'seen', item, place: ME, source: 'tap' })
    if (trip && due.includes(item) && !trip.wear.has(item)) events.push({ kind: 'trip.wear', trip: trip.id, item, on: true })
  }
  return [...events, { kind: 'outfit.worn', outfit, items }]
}
// ready first, then the one that waited longest
export const choice = (list, inv, clothes, away) => list.map(o => ({ ...o, ...dress(inv, clothes, o, away) })).sort((a, b) => b.ready - a.ready || String(a.at || '').localeCompare(String(b.at || '')) || a.label.localeCompare(b.label, 'ru'))
// what is next to the skin goes to the wash, the rest back to its place. The person can change both
export const afterwards = item => ['shirt', 'socks'].includes(item.look) ? 'wash' : 'home'
