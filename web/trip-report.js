import { within } from '../inventory/index.js'
import { currentLeg, due } from '../trips/index.js'

// send() saves dated reports at millisecond precision. Equal instants append
// after the boundary, but a later fraction requires the next whole millisecond.
const firstReport = at => Date.parse(at) + (/\.\d{3}\d*[1-9]/.test(at) ? 1 : 0)

// A generic location report is not an explicit choice between trips.
// Keep ambiguous reports in inventory. A checklist tap confirms one trip directly.
export function tripReports(inv, trips, trip, events) {
  const active = [...trips.values()].filter(t => !t.closed && !t.home && currentLeg(t))
  const leg = active.includes(trip) && currentLeg(trip)
  const previous = leg && trip.legs[trip.legs.findIndex(l => l.id === leg) - 1]
  const start = leg && (previous ? trip.departed.get(previous.id)?.at : trip.planned)
  const cutoff = leg && Math.max(firstReport(start),
    trip.bagChanged ? firstReport(trip.evidence.order.get(trip.bagChanged)?.at) : -Infinity)
  const extra = [], out = events.map(({ status, ...x }) => {
    if (!leg || (x.at && !(Date.parse(x.at) >= cutoff))) return x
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
