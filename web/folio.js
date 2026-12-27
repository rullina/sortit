import { locate, within } from '../inventory/index.js'
import { check, currentLeg, stage } from '../trips/index.js'

// Only the active outbound list can assign collection work to this apartment.
// A count is a list entry, never a physical quantity or a guarantee of presence.
export function collection({ inv, trip, roomOf }) {
  const rooms = new Map()
  let elsewhere = 0
  const gate = trip && stage(trip) === 'pack' && currentLeg(trip) ? check(inv, trip) : null
  for (const { last, item } of gate?.missing || []) {
    const place = last?.place
    const room = place && roomOf(place)
    if (!room || last.doubt || inv.items.get(item)?.retired ||
        (last.attached && locate(inv, last.via)?.doubt) ||
        (trip.bag && within(inv, place, trip.bag))) {
      elsewhere++
      continue
    }
    rooms.set(room, (rooms.get(room) || 0) + 1)
  }
  return { rooms, elsewhere, total: gate?.missing.length || 0, level: id => rooms.has(id) ? 1.16 : 0.31 }
}

export function canPin(location) {
  return Boolean(location?.exact && location.place && !location.doubt)
}
