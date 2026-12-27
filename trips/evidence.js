import { chain, locate } from '../inventory/index.js'

// Replay metadata only. A closed second plan still prevents reassignment of an old unscoped mark.
export function withEvidence(trips, rows, voided) {
  const order = new Map(), plans = new Map(), detached = new Map()
  for (const { e, seq } of rows) {
    if (voided.has(e.id) || order.has(e.id)) continue
    if (!['packed', 'attached', 'detached', 'place.move', 'trip.plan', 'trip.depart', 'trip.edit'].includes(e.kind)) continue
    order.set(e.id, { seq, at: e.at || e.received })
    if (e.kind === 'detached') detached.set(e.item, e.id)
    if (e.kind === 'trip.plan' && !plans.has(e.trip)) plans.set(e.trip, { start: e.id, bag: e.bag })
    const plan = plans.get(e.trip)
    if (plan && e.kind === 'trip.edit' && e.bag !== undefined && e.bag !== plan.bag) {
      plan.bag = e.bag
      plan.changed = e.id
    }
  }
  return new Map([...trips].map(([id, trip]) => [id, { ...trip, evidence: { ...plans.get(id), single: trips.size === 1, order, detached } }]))
}

// Compare actual report times when known. Receipt order breaks ties.
function after(mark, boundary) {
  if (!boundary) return false
  if (mark.at && boundary.at) {
    const dt = Date.parse(mark.at) - Date.parse(boundary.at)
    if (dt !== 0) return dt > 0
  }
  return mark.seq > boundary.seq
}

export function proven(inv, trip, leg, id) {
  const k = trip.legs.findIndex(l => l.id === leg)
  if (k < 0 || !trip.evidence) return false
  const { start, changed, single, order, detached } = trip.evidence
  const prior = k ? trip.departed.get(trip.legs[k - 1].id)?.id : start
  const seen = new Set()
  while (!seen.has(id)) {
    seen.add(id)
    const l = locate(inv, id)
    if (!l || l.doubt || inv.items.get(id)?.retired) return false
    const host = inv.hosts.get(id), report = host || l
    if (report.leg !== leg || (report.trip === undefined ? !single : report.trip !== trip.id)) return false
    const mark = order.get(l.event), boundary = order.get(prior)
    if (!mark || !boundary) return false
    // The undated v1 example lists observations before its sole plan and departure.
    const legacy = report.trip === undefined && !mark.at && !boundary.at
    if (!legacy && !after(mark, boundary)) return false
    if (host) { id = host.to; continue }
    if (l.kind !== 'packed' || (detached.has(id) && !after(mark, order.get(detached.get(id))))) return false
    if (l.place === 'me') return trip.wear.has(id) && inv.places.get('me')?.type === 'person'
    if (!trip.bag || (changed && !after(mark, order.get(changed)))) return false
    for (const p of chain(inv, l.place)) {
      if (p.id === trip.bag) return true
      if (p.moved && !after(mark, order.get(p.moved.id))) return false
    }
    return false
  }
  return false
}
