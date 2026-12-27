// Home projects the active leg. This projection never records a check.
import { locate, within } from '../inventory/index.js'
import { check, currentLeg, stage, openEnds } from '../trips/index.js'

export function departure(inv, trip, roomOf) {
  const rooms = new Map(), stations = new Map(), phase = trip && stage(trip)
  const leg = trip && !trip.home && !trip.closed && currentLeg(trip)
  if (!leg) return { rooms, stations, phase }
  const result = check(inv, trip, leg)
  const { packed, missing, settled } = result
  if (phase === 'pack') for (const { item, last } of missing) {
    if (!known(inv, item) || (trip.bag && within(inv, last.place, trip.bag))) continue
    const room = roomOf(last.place)
    if (room) {
      stations.set(item, room)
      rooms.set(room, (rooms.get(room) || 0) + 1)
    }
  }
  return { rooms, stations, phase, result, total: packed.length + missing.length + settled.length,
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

// Current-leg exceptions and trip-wide open obligations are different sets.
export function obligations(inv, trip, result) {
  const entries = [...openEnds(inv, trip), ...(result?.settled.filter(s => s.open) || [])]
  return new Map(entries.map(e => [e.item, e.as]))
}

export function tally(inv, trip) {
  if (!trip || trip.closed) return null
  const leg = !trip.home && currentLeg(trip)
  const result = leg && check(inv, trip, leg)
  const open = obligations(inv, trip, result || null).size
  if (!result) return open ? { open } : null
  const confirmed = result.packed.length, exceptions = result.settled.length
  const total = confirmed + result.missing.length + exceptions
  return { leg, number: trip.legs.findIndex(l => l.id === leg) + 1, confirmed, total, exceptions, open }
}

export function itemPass(inv, trip, board, id) {
  if (!trip || trip.closed || !inv.items.has(id) || inv.items.get(id).retired) return null
  const { result, stations } = board
  const open = obligations(inv, trip, result).get(id)
  const settled = result?.settled.find(e => e.item === id)
  if (settled) return { state: 'exception', as: settled.as, open: !!open }
  if (!result) return open ? { state: 'prior', as: open } : null
  if (result.packed.includes(id)) return { state: 'confirmed', prior: open }
  const missing = result.missing.find(m => m.item === id)
  if (!missing) return open ? { state: 'prior', as: open } : { state: 'outside' }
  return { state: 'pending', prior: open, separate: missing.hostPacked, station: stations.get(id) || null }
}

// Keep the check's stable order within each priority. An open obligation
// from an earlier leg can remain after it drops out of the current list.
export function priorityGroups(inv, trip, result) {
  if (!trip || trip.closed) return []
  const groups = { separate: [], critical: [], other: [], exception: [], prior: [] }
  const current = new Set(result?.packed)
  const add = (key, id, as) => {
    const item = inv.items.get(id)
    if (!item || item.retired || current.has(id)) return
    groups[key].push({ id, label: item.label, as })
    current.add(id)
  }
  for (const m of result?.missing || []) add(m.hostPacked ? 'separate' : m.critical ? 'critical' : 'other', m.item)
  for (const s of result?.settled || []) add('exception', s.item, s.as)
  for (const { item, as } of openEnds(inv, trip)) add('prior', item, as)
  return Object.entries(groups).filter(([, rows]) => rows.length)
}

// A compatible pair is not evidence of attachment or of either check.
export function relatedChecks(inv, id) {
  const selected = inv.items.get(id)
  if (!selected || selected.retired) return []
  const host = inv.items.get(selected.fits)
  const parts = [...inv.items.values()].filter(i => i.fits === id && !i.retired && i.id !== id)
  return host && !host.retired && host.id !== id ? [host, ...parts.filter(i => i !== host)] : parts
}
