// Only outstanding outbound checks with an undisputed room can light the plan.
import { locate, within } from '../inventory/index.js'
import { check, currentLeg, stage } from '../trips/index.js'

export function orbitWork({ inv, trip, roomOf }) {
  const pending = trip && !trip.home && currentLeg(trip) ? check(inv, trip) : null
  const rooms = new Map()
  let unmapped = 0
  if (pending && stage(trip) === 'pack') {
    for (const { item } of pending.missing) {
      const seen = known(inv, item)
      const room = seen && !(trip.bag && within(inv, seen.place, trip.bag)) && roomOf(seen.place)
      if (!room) { unmapped++; continue }
      if (!rooms.has(room)) rooms.set(room, [])
      rooms.get(room).push(item)
    }
  }
  return { pending, rooms, unmapped }
}

// Check the host chain before locate recurses. An attachment can hide its host's dispute.
export function known(inv, item) {
  const chain = new Set()
  for (let id = item; id; id = inv.hosts.get(id)?.to) {
    const entry = inv.items.get(id)
    if (chain.has(id) || !entry || entry.retired) return null
    chain.add(id)
  }
  let record = null
  for (const id of chain) {
    const seen = locate(inv, id)
    if (!seen?.place || seen.doubt) return null
    record ||= seen
  }
  chain.clear()
  for (let id = record?.place; id; id = inv.places.get(id).parent) {
    const place = inv.places.get(id)
    if (chain.has(id) || !place || place.type === 'person') return null
    chain.add(id)
  }
  return record
}

export const showItemPin = (inv, item) => !!known(inv, item)?.exact

// A changed relation or a fresh click must not replay an old camera request.
export function followSelection(viewer, previous, item, record) {
  if (!viewer || !item || !record?.place) return null
  if (record.exact) return item
  if (previous === item) {
    viewer.highlight({ item })
    viewer.focus({ item })
  }
  return null
}
