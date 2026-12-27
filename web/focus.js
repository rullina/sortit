// Read-only lighting for the outbound checklist. A room is a search area, never a confirmation.
import { chain, within, locate } from '../inventory/index.js'
import { stage } from '../trips/index.js'

export function roomWork(inv, trip, list, roomOf) {
  const rooms = new Map()
  if (!list || stage(trip) !== 'pack') return rooms
  for (const { item, last } of list.missing) {
    if (!usable(inv, item, last) || (trip.bag && within(inv, last.place, trip.bag))) continue
    const room = roomOf(last.place)
    if (!room) continue
    if (!rooms.has(room)) rooms.set(room, [])
    rooms.get(room).push(item)
  }
  return rooms
}

export const light = (rooms, id) => rooms.has(id) ? 1.06 : rooms.size ? 0.22 : 0.4

// An attached part inherits its host's last place even if that sighting was later disputed.
export function usable(inv, item, last = locate(inv, item)) {
  if (!last?.place || last.doubt || !inv.items.has(item) || inv.items.get(item).retired) return false
  // A person may be filed under a room. Custody supplies no position in that room.
  if (chain(inv, last.place).some(p => p.type === 'person')) return false
  return !last.attached || usable(inv, last.via)
}

// A shelf in the log still needs a matching spot in the drawing.
export const canPin = record => !!(record?.exact && !record.doubt)
