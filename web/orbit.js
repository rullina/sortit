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

// Room navigation uses the selected record, never its usual home or a disputed host.
export function selectionPlace({ inv, sel }) {
  return sel.item ? known(inv, sel.item)?.place : sel.place
}

// Start the visible list one entry before the selected check. Keep the rest accessible.
export function neighborhood(ids, item) {
  const index = ids.indexOf(item)
  const start = Math.max(0, index - 1)
  return { index, list: ids.slice(start).concat(ids.slice(0, start)) }
}

// Room counts include all outstanding checks, including last-minute tasks.
export function tripBreakdown({ pending, rooms, unmapped }) {
  if (!pending?.missing.length) return null
  const total = pending.missing.length
  if (!rooms.size && !unmapped) return { total, repeat: true }
  const all = [...rooms].map(([id, ids]) => ({ id, count: ids.length }))
  const limit = unmapped ? 4 : 5
  const visible = all.length > limit ? limit - 1 : all.length
  return { total, groups: all.slice(0, visible), others: all.slice(visible), unmapped }
}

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
