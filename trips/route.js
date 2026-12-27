// Collection is a projection. Only explicit checks can change what travels.
import { forgottenParts, trouble } from './index.js'
import { chain } from '../inventory/index.js'

const DAILY = /^(?:на )?каждый день$|^ежедневн/iu
export function quickOptions({ inv, kits, trips }) {
  const choices = [...kits.values()].filter(k => k.id === 'daily' || DAILY.test(String(k.label).trim()))
  const kit = choices.length === 1 ? choices[0] : null
  const busy = new Set([...trips.values()].filter(t => !t.closed && t.departed.size).map(t => t.bag))
  const bags = [...inv.places.values()].filter(p => p.type === 'bag')
  const preferred = bags.find(b => b.look === 'backpack') || bags[0]
  const free = bags.filter(b => !busy.has(b.id))
  const selection = reviewKit(inv, kit?.items || [])
  const direct = kit && preferred && !busy.has(preferred.id) && selection.valid && !selection.parts.length
  return { choices, kit, free, preferred, direct: !!direct, ...selection }
}

export function reviewKit(inv, items) {
  const ids = [...new Set(items)]
  const need = ids.filter(id => inv.items.has(id) && !inv.items.get(id).retired)
  const stale = ids.filter(id => !need.includes(id))
  const parts = forgottenParts(inv, { need }).filter(id => inv.items.get(id)?.critical)
  return { need, stale, parts, valid: !!need.length && !stale.length }
}

// Resume only the exact exit created in this session. A matching title proves nothing.
export function recentExit(trips, id, bag, need, now) {
  const t = trips.get(id)
  if (!t || t.closed || t.home || t.departed.size || t.bag !== bag) return
  const until = Date.parse(t.leaveAt) - now
  if (until >= 0 && until <= 600000 && t.need.length === need.length && need.every(i => t.need.includes(i))) return t
}

// Group the existing leg's missing list once. Never substitute the usual home.
export function collection(inv, trip, missing, roomOf, trips) {
  const groups = new Map(), others = [...trips.values()]
  const awayItems = new Set(), awayBags = new Set()
  for (const t of others) if (t.id !== trip.id && !t.closed && !t.home && t.departed.size) {
    awayBags.add(t.bag)
    for (const id of [...t.departed.values()].at(-1).took) awayItems.add(id)
  }
  for (const m of missing) {
    const item = inv.items.get(m.item), place = m.last?.place, problem = trouble(inv, trip, m.item, others)
    const absent = awayItems.has(m.item) || (place && chain(inv, place).some(p => awayBags.has(p.id)))
    const room = place && roomOf(place)
    const reason = !item || item.retired ? 'Нет в инвентаре'
      : absent || problem?.what === 'lent' ? 'Не дома'
      : m.last?.doubt ? 'Нужно найти'
      : !place ? 'Место неизвестно'
      : !room ? 'Вне плана квартиры' : null
    const key = JSON.stringify([reason, reason ? null : room])
    if (!groups.has(key)) groups.set(key, { key, room: reason ? null : room, reason, list: [] })
    groups.get(key).list.push(m)
  }
  return [...groups.values()]
}

export function waypoints(stops, spotOf) {
  return stops.filter(s => s.room).map(s => {
    const first = s.list[0]
    return { id: s.room, at: spotOf(first.last?.place || first.home) }
  }).filter(p => p.at)
}
