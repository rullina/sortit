// Read-only lighting for the outbound checklist. A room is a search area, never a confirmation.
import { chain, locate, within } from '../inventory/index.js'
import { stage } from '../trips/index.js'

// An attachment inherits a place but not its host's doubt. Check every source.
function usable(inv, item, record) {
  if (!record?.place || record.doubt) return false
  const path = chain(inv, record.place)
  if (!path.length || path.at(-1).parent != null || path.some(p => p.type === 'person')) return false
  // Check the links for cycles before asking locate to resolve a host recursively.
  const sources = new Set([item])
  for (let via = record.via; via; via = inv.hosts.get(via)?.to) {
    if (sources.has(via)) return false
    sources.add(via)
  }
  for (const id of sources) {
    const source = inv.items.get(id)
    if (!source || source.retired) return false
    if (id === item) continue
    const host = locate(inv, id)
    if (host?.place !== record.place || host.doubt) return false
  }
  return true
}

// Screen camera transitions against the same evidence as the room lamps.
export function focusLocation(inv, item) {
  const record = locate(inv, item)
  return usable(inv, item, record) ? record : null
}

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

export const light = (rooms, id) => rooms.has(id) ? 1.06 : 0.25

// A shelf in the log still needs a matching spot in the drawing.
export const canPin = (inv, item, record) => !!record?.exact && usable(inv, item, record)

// Reusing Home clears the stage tags without remounting the view.
export function syncRoomTags(app, tags) {
  if (app.tags !== tags) app.setTags(tags)
}

// Only widen the view when the same selection loses precision.
export function followSelection(viewer, lastExact, item, record) {
  if (!viewer || !item || !record?.place || record.doubt) return null
  if (record.exact) return item
  if (lastExact === item) {
    viewer.highlight({ item })
    viewer.focus({ item })
  }
  return null
}
