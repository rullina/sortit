// Home projects the active leg. This projection never records a check.
import { locate, within } from '../inventory/index.js'
import { check, currentLeg, stage } from '../trips/index.js'

export function departure(inv, trip, roomOf) {
  const rooms = new Map(), phase = trip && stage(trip)
  const leg = trip && !trip.home && !trip.closed && currentLeg(trip)
  if (!leg) return { rooms, phase }
  const result = check(inv, trip, leg)
  const { packed, missing, settled } = result
  if (phase === 'pack') for (const { item, last } of missing) {
    if (!known(inv, item) || (trip.bag && within(inv, last.place, trip.bag))) continue
    const room = roomOf(last.place)
    if (room) rooms.set(room, (rooms.get(room) || 0) + 1)
  }
  return { rooms, phase, result, total: packed.length + missing.length + settled.length,
    index: trip.legs.findIndex(l => l.id === leg), open: settled.filter(s => s.open).length }
}


// Attachment can hide a dispute on the host in the projected item record.
export function known(inv, item) {
  const seen = new Set()
  for (let id = item; id; id = inv.hosts.get(id)?.to) {
    if (seen.has(id) || !inv.items.has(id) || inv.items.get(id).retired) return null
    seen.add(id)
  }
  let record
  for (const id of seen) {
    const at = locate(inv, id)
    if (!at?.place || at.doubt) return null
    record ||= at
  }
  seen.clear()
  for (let id = record?.place; id; id = inv.places.get(id).parent) {
    if (seen.has(id) || !inv.places.has(id) || inv.places.get(id).type === 'person') return null
    seen.add(id)
  }
  return record || null
}

export function reframe(viewer, prev, item, at) {
  if (!viewer || !item || !at?.place) return null
  if (at.exact) return item
  if (item === prev) {
    viewer.highlight({ item })
    viewer.focus({ item })
  }
  return null
}
