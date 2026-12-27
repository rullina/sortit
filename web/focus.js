// Read-only lighting for the outbound checklist. A room is a search area, never a confirmation.
import { within } from '../inventory/index.js'
import { itemLocation } from './evidence.js'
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

// The room list, task clues and spatial markers require the same current evidence.
export function usable(inv, item, last) {
  const at = itemLocation(inv, item)
  return !!at && (last === undefined || (!last?.doubt && last?.place === at.location))
}
