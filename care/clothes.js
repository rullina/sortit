// Clean, worn, in the wash. Said by a person, never guessed: no word about a thing means nothing is known.
//   cloth.set { item, state: 'clean' | 'worn' | 'wash', n? }    n = how many of a counted thing, all when absent
import { ordered } from '../inventory/index.js'

export const STATES = { clean: 'чистая', worn: 'ждёт стирки', wash: 'в стирке' }
export const DRY_HOURS = { wash: 2, dry: 10 } // a rough guess for the plan, the interface calls it so
export const wearable = i => !!i && !i.retired && (!!i.soft || i.category === 'Одежда')
export function foldClothes(events) {
  const out = new Map(), voided = new Set(events.filter(e => e.kind === 'void').map(e => e.of))
  for (const { e, t } of ordered(events)) if (e.kind === 'cloth.set' && e.item && STATES[e.state] && !voided.has(e.id)) {
    const prev = out.get(e.item), next = { state: e.state, n: e.n > 0 ? Math.round(e.n) : null, at: t }
    // A smaller remainder of the same load does not restart the drying estimate.
    if (next.state === 'wash' && prev?.state === 'wash' && next.n && next.n < (prev.n ?? Infinity)) next.washAt = prev.washAt || prev.at
    out.set(e.item, next)
  }
  return out
}
// how many can be put on now
export function cleanCount(clothes, item) { const s = clothes.get(item.id), all = item.count || 1; return !s || s.state === 'clean' ? all : Math.max(0, all - (s.n ?? all)) }
export const dryAt = s => Date.parse(s.washAt || s.at) + (DRY_HOURS.wash + DRY_HOURS.dry) * 36e5
// what waits for the machine and what is already there
export const laundry = (inv, clothes) => { const list = st => [...clothes].filter(([id, s]) => s.state === st && inv.items.has(id) && !inv.items.get(id).retired).map(([id]) => id); return { worn: list('worn'), wash: list('wash') } }

// ---- told in words: "футболка в стирке", "постирал носки". The thing itself is found by the caller
export function heard(text) {
  const t = text.toLowerCase().replaceAll('ё', 'е'); if (/\?|(^|\s)не\s/.test(t)) return null
  if (/(^|\s)(постирал|выстирал|высохл?|чист(ый|ая|ое|ые)(\s|$|[.!,]))/.test(t)) return 'clean'
  if (/(^|\s)(стирается|стираю|сушится|в стирк[еу])/.test(t)) return /в стирку/.test(t) ? 'worn' : 'wash'
  return /(^|\s)(грязн|ношен|надевал|постирать)/.test(t) ? 'worn' : null
}
