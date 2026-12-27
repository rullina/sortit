// Only outstanding outbound checks with an undisputed room can light the plan.
import { locate, within } from '../inventory/index.js'
import { check, currentLeg, stage } from '../trips/index.js'

export function orbitWork({ inv, trip, roomOf }) {
  const pending = trip && !trip.home && currentLeg(trip) ? check(inv, trip) : null
  const rooms = new Map()
  let unmapped = 0
  if (pending && stage(trip) === 'pack') {
    for (const { item, last: seen } of pending.missing) {
      const room = seen?.place && !seen.doubt && !(trip.bag && within(inv, seen.place, trip.bag)) && roomOf(seen.place)
      if (!room) { unmapped++; continue }
      if (!rooms.has(room)) rooms.set(room, [])
      rooms.get(room).push(item)
    }
  }
  return { pending, rooms, unmapped }
}

export function showItemPin(inv, id) {
  const seen = id && locate(inv, id)
  return !!(seen?.exact && seen.place && !seen.doubt)
}
