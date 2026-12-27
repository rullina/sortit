import { chain, within } from '../inventory/index.js'
import { known } from './orbit.js'

// The active bag can leave its room. Do not use its parent as a search target.
export function anchor({ inv, trip, roomOf }, id) {
  const record = known(inv, id)
  if (!record || (trip?.bag && within(inv, record.place, trip.bag))) return null
  const room = roomOf(record.place)
  return room ? { room, place: record.place } : null
}

export function inventoryRows(app, selected) {
  const origin = selected && anchor(app, selected)
  if (selected && !origin) return []
  const path = origin && chain(app.inv, origin.place)
  const rows = []
  for (const item of app.inv.items.values()) {
    if (item.retired || item.id === selected) continue
    const at = anchor(app, item.id)
    if (origin && origin.room !== at?.room) continue
    rows.push({ item, room: at?.room ?? null, place: at?.place ?? null })
  }
  // Rank by common storage ancestor without inferring a shelf for either record.
  if (origin) {
    const rank = new Map()
    for (const { place } of rows) {
      if (!rank.has(place)) rank.set(place, path.findIndex(p => within(app.inv, place, p.id)))
    }
    rows.sort((a, b) => rank.get(a.place) - rank.get(b.place))
  }
  return rows
}

// Use exactly the pending room assignments that light the apartment.
export function tripRows(app, work) {
  const assigned = new Map()
  for (const [room, ids] of work.rooms) for (const id of ids) assigned.set(id, room)
  return (work.pending?.missing || []).map(({ item: id }) => {
    const item = app.inv.items.get(id)
    const at = assigned.has(id) && anchor(app, id)
    const mapped = at && at.room === assigned.get(id)
    return {
      item: item && !item.retired ? item : { id, label: id },
      room: mapped ? at.room : null, place: mapped ? at.place : null
    }
  })
}

// Preserve complete numeric tokens in a substring filter (6 must not match 60).
const normalize = text => text.trim().toLowerCase().replaceAll('ё', 'е').replace(/\s+/g, ' ').replace(/\d+/g, '\u0000$&\u0000')

export function roomMatches(rows, query, room) {
  const q = normalize(query)
  return rows.filter(({ item, room: id }) => (room === undefined || room === id) &&
    (!q || [item.label, ...(item.aliases || [])].some(name => normalize(name).includes(q))))
}
