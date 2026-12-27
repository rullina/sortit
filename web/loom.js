// The paper index and room lamps share a read-only projection of the current check.
import { chain, locate, within } from '../inventory/index.js'
import { currentLeg, stage, check } from '../trips/index.js'

// A child can inherit a place without inheriting its host's dispute.
export function evidence(inv, id) {
  const visited = new Set()
  for (let item = id; item; item = inv.hosts.get(item)?.to) {
    const entry = inv.items.get(item)
    if (visited.has(item) || !entry || entry.retired) return null
    visited.add(item)
  }
  const seen = locate(inv, id)
  if (!seen?.place || !inv.places.has(seen.place) || seen.doubt) return null
  if (chain(inv, seen.place).some(p => p.type === 'person')) return null
  for (const item of visited) if (item !== id && locate(inv, item)?.doubt) return null
  return seen
}

export function followSelection(viewer, previous, item, seen) {
  if (!viewer || !item || !seen?.place) return null
  if (seen.exact) return item
  if (previous === item) {
    viewer.highlight({ item })
    viewer.focus({ item })
  }
  return null
}

export function ledger(inv, trip, roomOf) {
  const review = trip && !trip.home && !trip.closed && currentLeg(trip) ? check(inv, trip) : null
  const counts = new Map()
  const outbound = !!review && stage(trip) === 'pack'
  for (const { item } of outbound ? review.missing : []) {
    const last = evidence(inv, item)
    if (!last || (trip.bag && within(inv, last.place, trip.bag))) continue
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
  if (!evidence(inv, id)) return 'Уточните место'
  return path(seen.place) + (seen.exact ? '' : ' · без уточнения')
}
