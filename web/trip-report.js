import { within } from '../inventory/index.js'
import { currentLeg, due } from '../trips/index.js'

// A generic location report is not an explicit choice between trips.
// Keep ambiguous reports in inventory. A checklist tap confirms one trip directly.
export function tripReports(inv, trips, trip, events) {
  const active = [...trips.values()].filter(t => !t.closed && !t.home && currentLeg(t))
  const leg = active.includes(trip) && currentLeg(trip)
  const previous = leg && trip.legs[trip.legs.findIndex(l => l.id === leg) - 1]
  const start = leg && (previous ? trip.departed.get(previous.id)?.at : trip.planned)
  const extra = [], out = events.map(({ status, ...x }) => {
    if (!leg || (x.at && !(Date.parse(x.at) >= Date.parse(start)))) return x
    if (x.kind === 'attached') return active.length === 1 ? { ...x, leg, trip: trip.id } : x
    if (x.kind !== 'seen' || !trip.bag || !within(inv, x.place, trip.bag)) return x
    if (active.some(t => t !== trip && t.bag && within(inv, x.place, t.bag))) return x
    if (!due(trip, leg).includes(x.item)) extra.push(previous
      ? { kind: 'trip.gain', trip: trip.id, item: x.item, leg }
      : { kind: 'trip.need', trip: trip.id, item: x.item })
    return { ...x, kind: 'packed', leg, trip: trip.id }
  })
  return { extra, out }
}
