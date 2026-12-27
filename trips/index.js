// W06 · Trips and returns. Reads the shared event log plus W02 projections, never writes item records.
// A trip has legs. Every leg starts with nothing proven: each thing has to be checked again before leaving.
import { locate, within, partsOf, ordered } from '../inventory/index.js'

export const LEGS = [{ id: 'out', label: 'Туда' }, { id: 'back', label: 'Обратно' }]
// how a due thing may legitimately not come back. open = still an obligation
export const SETTLE = {
  used: { label: 'Израсходовано', open: false }, gave: { label: 'Отдано насовсем', open: false },
  lent: { label: 'Одолжено', open: true }, left: { label: 'Оставлено на месте', open: true }, lost: { label: 'Не нашлось', open: true }
}

export function fold(events) {
  const trips = new Map(), voided = new Set(events.filter(e => e.kind === 'void').map(e => e.of)), done = new Set()
  for (const { e, t } of ordered(events)) {
    if (voided.has(e.id) || done.has(e.id) || !String(e.kind).startsWith('trip.')) continue
    done.add(e.id)
    if (e.kind === 'trip.plan') {
      if (!trips.has(e.trip)) trips.set(e.trip, { id: e.trip, title: e.title, leaveAt: e.leaveAt ?? null, bag: e.bag ?? null, legs: e.legs && e.legs.length > 1 ? e.legs : LEGS, need: [...new Set(e.need || [])], nights: e.nights || 0, qty: { ...e.qty }, wear: new Set(e.wear || []), departed: new Map(), gained: new Map(), settled: new Map(), looked: new Map(), home: null, closed: null, planned: t, example: e.source === 'example' })
      continue
    }
    const trip = trips.get(e.trip); if (!trip) continue
    switch (e.kind) {
      case 'trip.edit': for (const k of ['title', 'leaveAt', 'bag', 'nights']) if (e[k] !== undefined) trip[k] = e[k]; if (e.legs && e.legs.length > 1 && !trip.departed.size) trip.legs = e.legs; break
      case 'trip.qty': if (e.n > 1) trip.qty[e.item] = Math.round(e.n); else delete trip.qty[e.item]; break
      case 'trip.wear': e.on === false ? trip.wear.delete(e.item) : trip.wear.add(e.item); break
      case 'trip.need': trip.need = e.on === false ? trip.need.filter(i => i !== e.item) : [...new Set([...trip.need, e.item])]; break
      case 'trip.depart': trip.departed.set(e.leg, { took: [...(e.took || [])], without: [...(e.without || [])], at: t, id: e.id }); break
      case 'trip.gain': trip.gained.set(e.item, { leg: e.leg, at: t, how: e.how || 'bought' }); break
      case 'trip.settle': if (e.as) trip.settled.set(e.item, { as: e.as, at: t, leg: e.leg, note: e.note, id: e.id }); else trip.settled.delete(e.item); break
      case 'trip.look': { const s = trip.looked.get(e.leg) || new Set(); e.on === false ? s.delete(e.spot) : s.add(e.spot); trip.looked.set(e.leg, s); break }
      case 'trip.home': trip.home = { at: t, id: e.id }; break
      case 'trip.close': trip.closed = { at: t, id: e.id }; break
    }
  }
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
  for (const [item, g] of trip.gained) if (legIndex(trip, g.leg) <= k && !list.includes(item)) list.push(item)
  return list
}

// was this very thing seen going into the bag on this leg?
function proven(inv, trip, leg, id, depth = 0) {
  const l = locate(inv, id)
  if (!l || depth > 9) return false
  const mine = x => x.leg === leg && (x.trip === undefined || x.trip === trip.id)
  if (l.attached) { // riding on another thing counts only if somebody saw it attached during this leg
    const host = inv.hosts.get(id)
    return mine(host) && proven(inv, trip, leg, host.to, depth + 1)
  }
  return l.kind === 'packed' && mine(l)
}

// One check for one leg. ready is true only when every due thing is proven or knowingly settled.
export function check(inv, trip, leg = currentLeg(trip)) {
  const packed = [], missing = [], settled = []
  for (const id of due(trip, leg)) {
    const s = trip.settled.get(id)
    if (proven(inv, trip, leg, id)) packed.push(id)
    else if (s && legIndex(trip, s.leg) <= legIndex(trip, leg)) settled.push({ item: id, ...s, open: SETTLE[s.as]?.open ?? true })
    else {
      const thing = inv.items.get(id), host = thing && thing.fits
      missing.push({ item: id, critical: !!(thing && thing.critical), hostPacked: !!(host && proven(inv, trip, leg, host)), last: locate(inv, id) })
    }
  }
  missing.sort((a, b) => b.hostPacked - a.hostPacked || b.critical - a.critical)
  return { leg, packed, missing, settled, ready: !missing.length && packed.length + settled.length > 0 }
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
// After coming home: what is still in the bag and where each thing lives.
export function unpacking(inv, trip) {
  const took = lastTaken(trip)
  return took.map(id => {
    const l = locate(inv, id), inBag = !!(l && l.place && trip.bag && (l.kind === 'packed' || within(inv, l.place, trip.bag)))
    return { item: id, home: inv.items.get(id)?.home ?? null, put: !inBag, at: l && l.place }
  })
}

// obligations that outlive the trip: lent, left behind, never found, or left without a word
export function openEnds(inv, trip) {
  const out = []
  for (const [item, s] of trip.settled) if (SETTLE[s.as]?.open) {
    const l = locate(inv, item)
    if (!l || !l.at || l.at <= s.at) out.push({ item, as: s.as, at: s.at })
  }
  return out
}

// events the interface sends. took is frozen at the moment of leaving
export const depart = (inv, trip, leg) => { const c = check(inv, trip, leg); return { kind: 'trip.depart', trip: trip.id, leg, took: c.packed, without: c.missing.map(m => m.item) } }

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
