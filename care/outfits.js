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
export const onMe = inv => [...inv.items.values()].filter(i => !i.retired && locate(inv, i.id)?.place === ME)
// state of one thing: on, ok, worn, wash, away (with somebody or on a trip), lost
export function wearState(inv, clothes, id, away = () => false) {
  const l = locate(inv, id); if (l?.place === ME) return 'on'
  if (away(id) || l && inv.places.get(l.place)?.type === 'person') return 'away'
  if (l?.doubt) return 'lost'
  return cleanCount(clothes, inv.items.get(id)) > 0 ? 'ok' : clothes.get(id).state
}
export function dress(inv, clothes, outfit, away) {
  const items = outfit.items.filter(id => dressable(inv.items.get(id))).sort((a, b) => fromHead(inv.items.get(a), inv.items.get(b))), free = i => ['ok', 'on'].includes(wearState(inv, clothes, i.id, away))
  const rows = items.map(id => { const state = wearState(inv, clothes, id, away), me = inv.items.get(id); return { id, state, instead: ['ok', 'on'].includes(state) ? [] : [...inv.items.values()].filter(i => i.id !== id && i.look === me.look && dressable(i) && !items.includes(i.id) && free(i)).map(i => i.id) } })
  return { rows, ready: rows.length > 0 && rows.every(r => r.state === 'ok' || r.state === 'on') }
}
// ready first, then the one that waited longest
export const choice = (list, inv, clothes, away) => list.map(o => ({ ...o, ...dress(inv, clothes, o, away) })).sort((a, b) => b.ready - a.ready || String(a.at || '').localeCompare(String(b.at || '')) || a.label.localeCompare(b.label, 'ru'))
// what is next to the skin goes to the wash, the rest back to its place. The person can change both
export const afterwards = item => ['shirt', 'socks'].includes(item.look) ? 'wash' : 'home'
