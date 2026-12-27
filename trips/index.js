// W06 · Trips and returns. Reads the shared event log plus W02 projections, never writes item records.
// A trip has legs. Every leg starts with nothing proven: each thing has to be checked again before leaving.
import { chain, locate, within, partsOf, ordered, history, project, KINDS } from '../inventory/index.js'

export const LEGS = [{ id: 'out', label: 'Туда' }, { id: 'back', label: 'Обратно' }]
// how a due thing may legitimately not come back. open = still an obligation
export const SETTLE = {
  used: { label: 'Израсходовано', open: false }, gave: { label: 'Отдано насовсем', open: false },
  lent: { label: 'Одолжено', open: true }, left: { label: 'Оставлено на месте', open: true }, lost: { label: 'Не нашлось', open: true }
}

export function fold(events) {
  const trips = new Map(), withdrawn = new Map(), voided = new Set(events.filter(e => e.kind === 'void').map(e => e.of)), done = new Set()
  // Shared event order also works for untimed v1 records and equal timestamps.
  const evidence = { inventory: events.some(e => e.kind === 'absent') ? [] : null, order: new Map(), detached: new Map(), absences: new Map(), origins: new Map(), tripCount: 0 }
  for (const { e, t, seq } of ordered(events)) {
    if (done.has(e.id)) continue
    done.add(e.id)
    if (voided.has(e.id)) {
      // A later, independent finding may still cite the withdrawn exception.
      if (e.kind === 'trip.settle' && known(e)) {
        const trip = trips.get(e.trip)
        if (trip && (e.origin ? outstanding(trip).get(e.item)?.origin === e.origin
          : currentLeg(trip) === e.leg && legIndex(trip, e.leg) > 0 && due(trip, e.leg).includes(e.item))) {
          withdrawn.set(e.id, e)
        }
      }
      continue
    }
    // Keep raw receipt fields for v1. Rank already includes inherited times, precise instants and ties.
    evidence.order.set(e.id, { seq, at: e.at || e.received, rank: evidence.order.size })
    if (e.kind === 'detached') evidence.detached.set(e.item, e.id)
    if (e.kind === 'place.move') evidence.lastMove = e.id
    if (e.kind === 'absent') {
      const list = evidence.absences.get(e.item) || []
      list.push({ id: e.id, place: e.place, end: evidence.inventory.length })
      evidence.absences.set(e.item, list)
    } else if (evidence.inventory && e.kind !== 'void' && KINDS.includes(e.kind)) evidence.inventory.push(e)
    if (e.kind === 'seen' && e.origin) {
      const mark = withdrawn.get(e.origin), trip = trips.get(e.trip)
      // Custody at the finding matters even if the loan is later withdrawn or the pocket moves.
      const loan = mark || trip?.settled.get(e.item)
      if (loan?.id === e.origin && loan.as === 'lent') {
        const then = project(events.filter(row => evidence.order.has(row.id)))
        if (chain(then, e.place).some(p => p.type === 'person' && p.id !== 'me')) continue
      }
      const pending = trip && mark && mark.trip === e.trip && mark.item === e.item && outstanding(trip).get(e.item)
      // An unscoped exception is ambiguous if the original departure was replaced.
      const same = pending && (mark.origin ? mark.origin === pending.origin : mark.leg === pending.leg &&
        !events.some(d => d.kind === 'trip.depart' && d.trip === e.trip && d.leg === mark.leg && d.id !== pending.origin))
      evidence.origins.set(e.id, same ? pending.origin : e.origin)
    }
    if (!String(e.kind).startsWith('trip.')) continue
    if (e.kind === 'trip.plan') {
      if (!trips.has(e.trip)) trips.set(e.trip, { id: e.trip, evidence, planId: e.id, unchecked: new Map(), title: e.title, leaveAt: e.leaveAt ?? null, bag: e.bag ?? null, legs: e.legs && e.legs.length > 1 ? e.legs : LEGS, need: [...new Set(e.need || [])], nights: e.nights || 0, qty: { ...e.qty }, wear: new Set(e.wear || []), departed: new Map(), gained: new Map(), settled: new Map(), looked: new Map(), home: null, closed: null, planned: t, example: e.source === 'example' })
      continue
    }
    const trip = trips.get(e.trip); if (!trip) continue
    switch (e.kind) {
      case 'trip.edit':
        if (e.bag !== undefined && e.bag !== trip.bag) trip.bagChanged = e.id
        for (const k of ['title', 'leaveAt', 'bag', 'nights']) if (e[k] !== undefined) trip[k] = e[k]
        if (e.legs && e.legs.length > 1 && !trip.departed.size) trip.legs = e.legs
        break
      case 'trip.qty': if (e.n > 1) trip.qty[e.item] = Math.round(e.n); else delete trip.qty[e.item]; break
      case 'trip.wear':
        if (e.on === false) {
          trip.wear.delete(e.item)
          trip.wearOff ??= new Map()
          trip.wearOff.set(e.item, evidence.order.get(e.id).rank)
        } else trip.wear.add(e.item)
        break
      case 'trip.need': trip.need = e.on === false ? trip.need.filter(i => i !== e.item) : [...new Set([...trip.need, e.item])]; break
      case 'trip.depart': {
        if (trip.departed.has(e.leg)) break
        const took = [...(e.took || [])], without = [...(e.without || [])]
        trip.departed.set(e.leg, { took, without, at: t, id: e.id, pendingVersion: e.pendingVersion })
        const k = legIndex(trip, e.leg)
        if (k <= 0) break // outbound omissions did not leave home
        // A withdrawn exception leaves a gap even when the departure recorded no skips.
        // Reconcile only actual prior departures and gains. Never fill a gap from the plan.
        const unresolved = new Set(without)
        if (trip.departed.has(trip.legs[k - 1].id)) {
          const carried = new Set(took)
          for (const item of due(trip, e.leg)) {
            const s = trip.settled.get(item)
            if (!carried.has(item) && !settles(trip, s, e.leg)) unresolved.add(item)
          }
        }
        // A legacy snapshot may list a previously unchecked unit. Require a scoped
        // check at departure, before later moves. One projection serves all such units.
        let atDeparture
        for (const item of took) {
          if (!trip.unchecked.has(item) && !trip.settled.has(item)) continue
          if (e.pendingVersion === undefined) {
            if (unresolved.has(item)) continue
            atDeparture ??= project(events.filter(row => evidence.order.has(row.id)))
            const s = trip.settled.get(item)
            if (!proven(atDeparture, trip, e.leg, item, true) || (s && !after(trip, locate(atDeparture, item).event, s.id))) continue
          } else if (e.pendingVersion !== 1) continue
          trip.unchecked.delete(item)
          trip.settled.delete(item)
        }
        for (const item of unresolved) {
          if (!trip.unchecked.has(item)) trip.unchecked.set(item, { item, origin: e.id, leg: e.leg, at: t, pending: true })
          const s = trip.settled.get(item)
          if (e.pendingVersion === undefined && s?.as === 'lost' && s.leg === e.leg) s.legacy = true
        }
        break
      }
      case 'trip.gain': {
        trip.gained.set(e.item, { leg: e.leg, at: t, how: e.how || 'bought', id: e.id })
        trip.settled.delete(e.item) // a previous disposition does not excuse a new acquisition
        break
      }
      case 'trip.settle': {
        if (e.origin && e.origin !== (trip.unchecked.get(e.item)?.origin ?? trip.home?.id ?? trip.closed?.id)) break
        if (e.as) trip.settled.set(e.item, { as: e.as, at: t, leg: e.leg, note: e.note, id: e.id })
        else {
          const previous = trip.settled.get(e.item), d = previous && trip.departed.get(previous.leg)
          // Withdrawing an exception after departure puts that unit back on the checklist.
          if (d && legIndex(trip, previous.leg) > 0 && !d.took.includes(e.item) && !trip.unchecked.has(e.item)) {
            trip.unchecked.set(e.item, { item: e.item, origin: d.id, leg: previous.leg, at: d.at, pending: true })
          }
          trip.settled.delete(e.item)
        }
        break
      }
      case 'trip.look': { const s = trip.looked.get(e.leg) || new Set(); e.on === false ? s.delete(e.spot) : s.add(e.spot); trip.looked.set(e.leg, s); break }
      case 'trip.home': trip.home = { at: t, id: e.id }; break
      case 'trip.close': trip.closed = { at: t, id: e.id }; break
    }
  }
  evidence.tripCount = trips.size
  return trips
}

// stops between leaving home and coming back. Each one gets its own check before leaving it
export const legsFor = stops => { const s = stops.map(x => x.trim()).filter(Boolean); return s.length < 2 ? (s.length ? [LEGS[0], { ...LEGS[1], from: s[0] }] : LEGS) : [LEGS[0], ...s.slice(0, -1).map((from, i) => ({ id: 's' + (i + 1), label: s[i + 1], from })), { ...LEGS[1], from: s.at(-1) }] }
export const stopsOf = trip => trip.legs.slice(1).map(l => l.from).filter(Boolean)
// how many of a counted thing the nights ask for, never more than there are
export function quantity(item, nights) {
  if (!item || !item.perNight || !(nights > 0)) return { n: 1, short: 0 }
  const want = Math.max(1, Math.ceil(item.perNight * nights)), have = item.count || 1; return { n: Math.min(want, have), short: Math.max(0, want - have) }
}
// named sets of things that usually travel together
export function foldKits(events) {
  const kits = new Map(), voided = new Set(events.filter(e => e.kind === 'void').map(e => e.of))
  for (const { e } of ordered(events)) if (!voided.has(e.id)) { if (e.kind === 'kit.save') kits.set(e.kit, { id: e.kit, label: e.label, items: [...(e.items || [])], words: [...(e.words || [])] }); if (e.kind === 'kit.drop') kits.delete(e.kit) }
  return kits
}

const legIndex = (trip, leg) => trip.legs.findIndex(l => l.id === leg)

// the leg being prepared now, or null when the last one has left
export const currentLeg = trip => (trip.legs.find(l => !trip.departed.has(l.id)) || {}).id ?? null
export const stage = trip => trip.closed ? 'closed' : trip.home ? 'unpack' : !trip.departed.size ? 'pack' : currentLeg(trip) ? 'return' : 'road'

// what has to be accounted for on a leg
export function due(trip, leg) {
  const k = legIndex(trip, leg)
  if (k <= 0) return [...trip.need]
  const before = trip.departed.get(trip.legs[k - 1].id), list = before ? [...before.took] : [...trip.need]
  for (const [item, p] of trip.unchecked) if (legIndex(trip, p.leg) < k && !list.includes(item)) list.push(item)
  for (const [item, s] of trip.settled) if (SETTLE[s.as]?.open && legIndex(trip, s.leg) < k && !list.includes(item)) list.push(item)
  for (const [item, g] of trip.gained) if ((g.leg == null || legIndex(trip, g.leg) >= 0 && legIndex(trip, g.leg) <= k) && !list.includes(item)) list.push(item)
  return list
}

function after(trip, id, since) {
  const mark = trip.evidence.order.get(id), boundary = trip.evidence.order.get(since)
  return !!mark && !!boundary && mark.rank > boundary.rank
}
const known = s => s && Object.hasOwn(SETTLE, s.as)
const settles = (trip, s, leg) => known(s) && legIndex(trip, s.leg) >= 0 && legIndex(trip, s.leg) <= legIndex(trip, leg)
// A search applies to the location at that instant. Repacking a host cannot undo it
// or make a previously unrelated search relevant. Replay only ambiguous histories.
const coverage = new WeakMap()
function doubtful(inv, trip, id, event, currentPlace) {
  const { absences, inventory, lastMove } = trip.evidence
  return (absences.get(id) || []).some((search, index, searches) => {
    if (!after(trip, search.id, event)) return false
    if (currentPlace && !after(trip, lastMove, search.id)) return within(inv, currentPlace, search.place)
    if (!coverage.has(search)) {
      const before = project(inventory.slice(0, search.end))
      const focus = locate(before, id)?.place
      // This item's consecutive searches share one inventory prefix. Keep only their answers.
      for (let i = index; i < searches.length && searches[i].end === search.end; i++) {
        coverage.set(searches[i], within(before, focus, searches[i].place))
      }
    }
    return coverage.get(search)
  })
}

// A detachable part needs its own evidence on the same leg, even on a confirmed host.
function proven(inv, trip, leg, id, requireTrip = false) {
  const k = legIndex(trip, leg)
  if (k < 0) return false
  const { order, detached, tripCount } = trip.evidence
  const start = k ? trip.departed.get(trip.legs[k - 1].id)?.id : trip.planId
  if (!order.has(start)) return false
  const visited = new Set()
  let staleBag = false, oldestWearProof = Infinity
  while (!visited.has(id)) {
    visited.add(id)
    const link = inv.hosts.get(id), mark = link || locate(inv, id)
    const event = link ? link.id : mark?.event
    if (!mark || inv.items.get(id)?.retired || !order.has(event) || mark.leg !== leg) return false
    if (mark.trip === undefined ? (requireTrip || tripCount !== 1) : mark.trip !== trip.id) return false
    // Undated single-trip v1 observations may precede the plan or departure.
    const legacy = mark.trip === undefined && !order.get(event).at && !order.get(start).at
    if (!legacy && !after(trip, event, start)) return false
    if (doubtful(inv, trip, id, event, mark.place)) return false
    if (trip.bagChanged && !after(trip, event, trip.bagChanged)) staleBag = true
    // Cancelling wear invalidates older self and attachment checks below this host.
    // A direct bag check still stands. Checking the host alone cannot recheck its parts.
    if (link || mark.place === 'me') oldestWearProof = Math.min(oldestWearProof, order.get(event).rank)
    if (trip.wearOff?.has(id) && trip.wearOff.get(id) > oldestWearProof) return false
    if (link) { id = link.to; continue }
    if (mark.kind !== 'packed' || (detached.has(id) && !after(trip, event, detached.get(id)))) return false
    if (mark.place === 'me') return inv.places.get('me')?.type === 'person'
    if (!trip.bag || staleBag) return false
    for (const p of chain(inv, mark.place)) {
      if (p.id === trip.bag) return true // moving the whole bag preserves its contents
      if (p.moved && !after(trip, event, p.moved.id)) return false
    }
    return false
  }
  return false
}

// An exception can authorize leaving without claiming that every item is present.
export function check(inv, trip, leg = currentLeg(trip)) {
  const packed = [], missing = [], settled = []
  if (leg == null || trip.home || trip.closed) return { leg, packed, missing, settled, ready: false }
  for (const id of due(trip, leg)) {
    const s = trip.settled.get(id)
    if (proven(inv, trip, leg, id) && (!s || after(trip, locate(inv, id).event, s.id))) packed.push(id)
    else if (settles(trip, s, leg)) settled.push({ item: id, ...s, open: SETTLE[s.as].open })
    else {
      const thing = inv.items.get(id), host = thing && thing.fits
      missing.push({ item: id, critical: !!thing?.critical, hostPacked: !!(host && proven(inv, trip, leg, host)), last: locate(inv, id) })
    }
  }
  missing.sort((a, b) => b.hostPacked - a.hostPacked || b.critical - a.critical)
  return { leg, packed, missing, settled, ready: !missing.length && !settled.some(s => s.open) && packed.length + settled.length > 0 }
}

// Removable parts of listed things that nobody put on the list. A question for the person, not an addition.
export function forgottenParts(inv, trip) {
  return trip.need.flatMap(id => partsOf(inv, id)).filter(p => !trip.need.includes(p.id)).map(p => p.id)
}

// Collection route: things still to take, grouped by the place where they were last seen.
export function route(inv, trip, leg, roomOf) {
  const stops = new Map()
  for (const m of check(inv, trip, leg).missing) {
    const place = m.last ? m.last.place : null, room = place ? roomOf(place) : null
    if (!stops.has(room)) stops.set(room, [])
    stops.get(room).push(m)
  }
  return stops
}

// what the bag held when it was last checked. The way back may have gone unchecked, then it is the list of the way there
export const lastTaken = trip => [...trip.departed.values()].at(-1)?.took || []
// Arriving without a return check leaves the previous list and purchases to verify.
function outstanding(trip) {
  const items = new Map(trip.unchecked), leg = currentLeg(trip), stop = trip.home || trip.closed
  if (stop && leg && trip.departed.size) {
    for (const item of due(trip, leg)) if (!items.has(item)) items.set(item, { item, pending: true, origin: stop.id, leg, at: stop.at })
  }
  return items
}

function found(inv, trip, item, origin) {
  const l = locate(inv, item)
  if (!trip.home && !trip.closed && l && after(trip, l.event, origin) && proven(inv, trip, currentLeg(trip), item)) return true
  // Test the finding itself. Neutral moves and detachment neither undo it nor erase a contradiction.
  return history(inv, item).some(s => s.kind === 'seen' && s.trip === trip.id &&
    trip.evidence.origins.get(s.id) === origin && after(trip, s.id, origin) && !doubtful(inv, trip, item, s.id))
}

// Only a fresh, direct placement outside the bag proves a thing was put away.
export function unpacking(inv, trip) {
  const early = trip.home && currentLeg(trip), unresolved = outstanding(trip)
  const list = early ? due(trip, currentLeg(trip)) : lastTaken(trip)
  return list.map(item => {
    const l = locate(inv, item), p = unresolved.get(item)
    const put = !!(l?.place && l.kind === 'seen' && !l.attached && !within(inv, l.place, trip.bag) &&
      after(trip, l.event, trip.home?.id) && !doubtful(inv, trip, item, l.event, l.place) && (!p || found(inv, trip, item, p.origin)))
    const thing = inv.items.get(item), home = thing?.home
    const usable = home && !thing.retired && inv.places.has(home) && !within(inv, home, trip.bag)
    return { item, home: usable ? home : null, put, at: l?.place, pending: !!p && !put, origin: p?.origin }
  })
}

// Past lists unfinished unpacking separately from missed return checks.
// A later trip can pack the item again without reviving a completed task.
export function unpackingLeft(inv, trip) {
  if (!trip.closed || !trip.home || currentLeg(trip)) return []
  return unpacking(inv, trip).filter(({ item, put, pending }) => {
    if (put || pending || trip.settled.has(item) || trip.unchecked.has(item)) return false
    const current = locate(inv, item)
    if (!after(trip, current?.event, trip.closed.id)) return true
    for (const s of history(inv, item)) {
      if (!after(trip, s.id, trip.home.id)) break
      if (s.kind === 'seen' && s.place && !within(inv, s.place, trip.bag) && !doubtful(inv, trip, item, s.id)) return false
      if (!after(trip, s.id, trip.closed.id)) break
    }
    return true
  }).map(u => u.item)
}

// A skipped check is distinct from every disposition, including an explicit unsuccessful search.
export function openEnds(inv, trip) {
  const out = [], pending = outstanding(trip)
  for (const [item, p] of pending) {
    if (!known(trip.settled.get(item)) && !found(inv, trip, item, p.origin)) out.push(p)
  }
  for (const [item, s] of trip.settled) if (known(s) && SETTLE[s.as].open) {
    if (!found(inv, trip, item, s.id)) out.push({ item, as: s.as, at: s.at, legacy: s.legacy, origin: s.id })
  }
  return out
}

export function depart(inv, trip, leg) {
  const c = check(inv, trip, leg)
  return { kind: 'trip.depart', trip: trip.id, leg, took: c.packed, without: c.missing.map(m => m.item),
    ...(legIndex(trip, leg) > 0 ? { pendingVersion: 1 } : {}) }
}

// why a listed thing cannot be taken now: lent, away with another trip, or not found where it should be
export function trouble(inv, trip, id, others = []) {
  const l = locate(inv, id); if (!l || !l.place) return null
  if (inv.places.get(l.place)?.type === 'person' && l.trip !== trip.id && !others.some(o => o.id === l.trip)) return { what: 'lent', who: inv.places.get(l.place).label }
  const o = others.find(o => o.id !== trip.id && !o.closed && !o.home && o.departed.size && [...o.departed.values()].at(-1).took.includes(id)); if (o) return { what: 'away', trip: o.title }
  return l.doubt ? { what: 'lost' } : null
}
// things of the same kind that are free. An offer: whether they do the same job is for the person to say
export function substitutes(inv, trip, id, others = [], max = 2) {
  const i = inv.items.get(id); if (!i || !i.look || ['box', 'small'].includes(i.look)) return []
  return [...inv.items.values()].filter(x => x.id !== id && !x.retired && x.look === i.look && x.category === i.category && !x.fits && !trip.need.includes(x.id) && locate(inv, x.id)?.place && !trouble(inv, trip, x.id, others)).slice(0, max).map(x => x.id)
}
