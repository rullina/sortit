import { locate, within } from '../inventory/index.js'
import { check, currentLeg, stage } from '../trips/index.js'

// Only the active outbound list can assign collection work to this apartment.
// A count is a list entry, never a physical quantity or a guarantee of presence.
export function collection({ inv, trip, roomOf }) {
  const rooms = new Map()
  let elsewhere = 0
  const gate = trip && stage(trip) === 'pack' && currentLeg(trip) ? check(inv, trip) : null
  for (const { item } of gate?.missing || []) {
    const place = known(inv, item)?.place
    const room = place && roomOf(place)
    if (!room || (trip.bag && within(inv, place, trip.bag))) {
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

// locate follows hosts recursively but an attached item can hide the host's dispute.
// Validate the chain before projecting any individual record.
export function known(inv, item) {
  const hosts = new Set()
  for (let id = item; id; id = inv.hosts.get(id)?.to) {
    const thing = inv.items.get(id)
    if (hosts.has(id) || !thing || thing.retired) return null
    hosts.add(id)
  }
  let record = null
  for (const id of hosts) {
    const at = locate(inv, id)
    if (!at?.place || at.doubt) return null
    record ||= at
  }
  const places = new Set()
  for (let id = record?.place; id; id = inv.places.get(id).parent) {
    const place = inv.places.get(id)
    if (places.has(id) || !place || place.type === 'person') return null
    places.add(id)
  }
  return record
}

export function followSelection(viewer, lastExact, item, at) {
  if (!viewer || !item || !at?.place || at.doubt) return null
  if (at.exact) return item
  if (lastExact === item) {
    viewer.highlight({ item })
    viewer.focus({ item })
  }
  return null
}
