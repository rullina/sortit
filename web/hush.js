// Read-only lighting for the outbound checklist. A room is a search area, never a confirmation.
import { within } from '../inventory/index.js'
import { stage } from '../trips/index.js'

export function roomWork(inv, trip, list, roomOf) {
  const rooms = new Map()
  if (!list || stage(trip) !== 'pack') return rooms
  for (const { item, last } of list.missing) {
    if (!last?.place || last.doubt || inv.items.get(item)?.retired || (trip.bag && within(inv, last.place, trip.bag))) continue
    const room = roomOf(last.place)
    if (!room) continue
    if (!rooms.has(room)) rooms.set(room, [])
    rooms.get(room).push(item)
  }
  return rooms
}

export const light = (rooms, id) => rooms.has(id) ? 1.06 : 0.25

// A shelf in the log still needs a matching spot in the drawing.
export const canPin = record => !!(record?.exact && !record.doubt)

// Only widen the view when the same selection loses precision.
export function followSelection(viewer, lastExact, item, record) {
  if (!viewer || !item || !record?.place) return null
  if (record.exact) return item
  if (lastExact === item) {
    viewer.highlight({ item })
    viewer.focus({ item })
  }
  return null
}
