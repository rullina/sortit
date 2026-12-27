// The parts of a trip that happen when nobody is writing things down: a look around before leaving, and coming back to old records.
import { stage, due, unpacking } from './index.js'
const H = 36e5

// Where things stay behind. mine: which of the taken things usually end up there. A hint where to look, not a place record
export const SPOTS = [
  { id: 'power', label: 'Розетки и удлинители', mine: i => ['charger', 'cable', 'battery', 'bank'].includes(i.look) },
  { id: 'bath', label: 'Ванная', night: true, mine: i => i.category === 'Уход' || i.look === 'towel' },
  { id: 'bed', label: 'Кровать, под ней и рядом', night: true, mine: i => ['phones', 'book', 'tablet', 'socks'].includes(i.look) },
  { id: 'hooks', label: 'Вешалки, шкаф и стулья', mine: i => ['jacket', 'shirt', 'pants', 'hat', 'umbrella', 'shoes'].includes(i.look) },
  { id: 'set', label: 'Пол и углы, где стоял свет', gear: true, mine: i => ['stand', 'head', 'light', 'small', 'hub', 'camera', 'lens'].includes(i.look) || !!i.fits },
  { id: 'tables', label: 'Столы, подоконники, холодильник', mine: i => ['keys', 'laptop', 'bottle', 'passport'].includes(i.look) }
]
export function sweep(inv, trip, leg) {
  const things = due(trip, leg).map(id => inv.items.get(id)).filter(Boolean), seen = trip.looked.get(leg) || new Set(), taken = new Set()
  return SPOTS.map(s => ({ s, items: things.filter(i => !taken.has(i.id) && s.mine(i) && taken.add(i.id)) }))
    .filter(({ s, items }) => items.length || !(s.night && !trip.nights) && !s.gear)
    .map(({ s, items }) => ({ id: s.id, label: s.label, items: items.map(i => i.id), done: seen.has(s.id) }))
}

// Called only by an explicit placement action naming the item and its home.
export function homePlacement(inv, trip, item) {
  if (!trip.home || trip.closed || trip.settled.has(item)) return null
  const row = unpacking(inv, trip).find(u => u.item === item)
  if (!row?.home || row.put) return null
  return { kind: 'seen', item, place: row.home, source: 'tap', ...(row.pending ? { trip: trip.id, origin: row.origin } : {}) }
}

// A plan whose time has passed without a word. Silence says neither that it happened nor that it did not
export function overdue(trip, now) {
  const at = trip.leaveAt && Date.parse(trip.leaveAt), st = stage(trip); if (!at) return null
  if (st === 'pack') return now - at > 3 * H && !trip.example ? 'left' : null // an invented trip asks nothing
  if (st !== 'return' && st !== 'road') return null
  return now - Math.max(at + (trip.nights || 0) * 24 * H, ...[...trip.departed.values()].map(d => Date.parse(d.at) || 0)) > 30 * H ? 'home' : null
}

// whole days since the person last wrote anything down, null while there is nothing of their own
export function silence(log, now) {
  let last = 0; for (const e of log) if (e.source !== 'example') last = Math.max(last, Date.parse(e.received || e.at || 0) || 0)
  return last ? Math.floor((now - last) / (24 * H)) : null
}
