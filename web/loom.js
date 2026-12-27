// The paper index and room lamps share a read-only projection of the current check.
import { locate, within } from '../inventory/index.js'
import { currentLeg, stage, check } from '../trips/index.js'

export function ledger(inv, trip, roomOf) {
  const review = trip && !trip.home && !trip.closed && currentLeg(trip) ? check(inv, trip) : null
  const counts = new Map()
  const outbound = !!review && stage(trip) === 'pack'
  for (const { last } of outbound ? review.missing : []) {
    if (!last?.place || last.doubt || (trip.bag && within(inv, last.place, trip.bag))) continue
    const room = roomOf(last.place)
    if (room) counts.set(room, (counts.get(room) || 0) + 1)
  }
  return { review, counts, outbound, light: id => counts.has(id) ? 1.06 : 0.16 }
}

const alphabet = new Intl.Collator('ru', { numeric: true })
export function byInitial(inv) {
  const pages = new Map()
  for (const item of [...inv.items.values()].filter(i => !i.retired).sort((a, b) => alphabet.compare(a.label, b.label))) {
    const first = Array.from(item.label.trim())[0]
    const letter = first && /\p{L}/u.test(first) ? first.toLocaleUpperCase('ru') : '#'
    if (!pages.has(letter)) pages.set(letter, [])
    pages.get(letter).push(item)
  }
  return pages
}

export function indexHint(inv, id, path) {
  const seen = locate(inv, id)
  if (!seen?.place) return 'Место не записано'
  if (seen.doubt) return 'Там не нашли · ' + path(seen.place)
  return path(seen.place) + (seen.exact ? '' : ' · без уточнения')
}
