// W02 · Inventory. The only authority for accepted observations and current locations.
// Everything is an append-only log of events. State is always rebuilt from the log.
// Pure functions, no DOM, no storage. See README.md.

export const KINDS = ['place.add', 'place.edit', 'place.move', 'place.retire', 'item.add', 'item.edit', 'item.retire', 'seen', 'packed', 'absent', 'attached', 'detached', 'void']

const PLACE_FIELDS = ['label', 'type', 'code', 'aliases', 'note', 'look', 'color', 'sizeMm', 'massG', 'limitG']
const ITEM_FIELDS = ['label', 'home', 'fits', 'critical', 'group', 'count', 'aliases', 'look', 'color', 'sizeMm', 'massG', 'soft', 'fragile', 'measured', 'note', 'category', 'pack', 'power', 'perNight', 'last', 'soon', 'owner', 'due', 'ends', 'lengthM', 'carries', 'supply']
const pick = (from, fields) => Object.fromEntries(fields.filter(k => from[k] !== undefined).map(k => [k, from[k]]))

// Compare whole UTC seconds and decimal digits separately so sub-millisecond reports keep their order.
// Legacy ISO wall times keep their fields on the UTC scale. Never parse opaque text as local time.
const iso = /^(\d{4}-\d\d-\d\d)(?:T(\d\d:\d\d)(?::(\d\d)(?:\.(\d+))?)?(Z|[+-]\d\d:?\d\d)?)?$/i
function timeKey(t) {
  const match = typeof t === 'string' && iso.exec(t)
  if (match) {
    const [, date, hm = '00:00', sec = '00', digits = '', zone = 'Z'] = match
    const offset = zone.length === 5 ? zone.slice(0, 3) + ':' + zone.slice(3) : zone.toUpperCase()
    const ms = Date.parse(date + 'T' + hm + ':' + sec + offset)
    if (Number.isFinite(ms)) {
      let end = digits.length
      while (end && digits[end - 1] === '0') end--
      return [ms, digits.slice(0, end)]
    }
  }
  // Keep a single ordering even when an old log mixes undated, opaque and ISO values.
  return [-Infinity, typeof t === 'string' ? t : '']
}
const compareKeys = ([a, x], [b, y]) => a < b ? -1 : a > b ? 1 : x < y ? -1 : x > y ? 1 : 0
export const compareEventTime = (a, b) => a === b ? 0 : compareKeys(timeKey(a), timeKey(b))
const reported = e => e?.at || e?.received
const tailTime = events => reported(events.findLast(reported)) || ''

// Untimed v1 events follow the preceding report in receipt order, even after a late arrival.
export function ordered(events) {
  let last = '', key = timeKey(last)
  const keys = []
  return events.map((e, seq) => {
    const t = reported(e) || last
    if (t !== last) key = timeKey(t)
    keys.push(key)
    last = t
    return { e, seq, t }
  }).sort((a, b) => compareKeys(keys[a.seq], keys[b.seq]) || a.seq - b.seq)
}

const same = (a, b) => {
  const clean = o => JSON.stringify(Object.keys(o).filter(k => k !== 'received').sort().map(k => [k, o[k]]))
  return clean(a) === clean(b)
}

export const empty = () => ({ places: new Map(), items: new Map(), sightings: new Map(), hosts: new Map(), detached: new Set(), doubts: new Map(), voided: new Set() })

// The same walk validates a proposed link and resolves an existing one. The nearest failed check wins.
function traceHost(state, part, to) {
  const visited = new Set([part])
  let doubt = state.doubts.get(part)
  while (!visited.has(to)) {
    visited.add(to)
    doubt ??= state.doubts.get(to)
    const next = state.hosts.get(to)
    if (!next) return { id: to, doubt: doubt ?? null }
    to = next.to
  }
  return null
}

// ---- can this event be accepted on top of the current state? null = yes, otherwise a reason
export function objection(state, e) {
  if (!e || typeof e !== 'object' || !e.id) return 'no-id'
  if (e.at !== undefined && Number.isNaN(Date.parse(e.at))) return 'bad-time'
  const place = id => state.places.has(id), item = id => state.items.has(id)
  switch (e.kind) {
    case 'place.add':
      if (!e.place) return 'no-place'
      if (place(e.place)) return 'place-exists'
      if (e.parent != null && !place(e.parent)) return 'unknown-parent'
      return e.label ? null : 'no-label'
    case 'place.edit': return place(e.place) ? null : 'unknown-place'
    case 'place.move':
      if (!place(e.place) || !place(e.to)) return 'unknown-place'
      return within(state, e.to, e.place) ? 'cycle' : null
    case 'place.retire':
      if (!place(e.place)) return 'unknown-place'
      if (childrenOf(state, e.place).length) return 'has-places'
      return contents(state, e.place).length ? 'not-empty' : null
    case 'item.add':
      if (!e.item) return 'no-item'
      if (item(e.item)) return 'item-exists'
      if (e.home != null && !place(e.home)) return 'unknown-place'
      return e.label ? null : 'no-label'
    case 'item.edit': return !item(e.item) ? 'unknown-item' : e.home != null && !place(e.home) ? 'unknown-place' : null
    case 'item.retire': return item(e.item) ? null : 'unknown-item'
    case 'seen': case 'packed': {
      if (!item(e.item)) return 'unknown-item'
      if (!place(e.place)) return 'unknown-place'
      if (e.refines) {
        const base = (state.sightings.get(e.item) || []).find(s => s.id === e.refines)
        if (!base) return 'unknown-event'
        if (!within(state, e.place, base.place)) return 'not-a-refinement'
      }
      return null
    }
    case 'absent': return !item(e.item) ? 'unknown-item' : !place(e.place) ? 'unknown-place' : null
    case 'attached':
      if (!item(e.item) || !item(e.to)) return 'unknown-item'
      return traceHost(state, e.item, e.to) ? null : 'cycle'
    case 'detached': return !item(e.item) ? 'unknown-item' : state.hosts.has(e.item) ? null : 'not-attached'
    case 'void': return e.of ? null : 'no-event'
    default: return String(e.kind || '').includes('.') ? null : 'unknown-kind' // other streams keep their own kinds in the same log
  }
}

// ---- one step of the replay. Late events that no longer apply are skipped, never thrown
function apply(state, e, t) {
  const reason = objection(state, e)
  if (reason) return reason
  switch (e.kind) {
    case 'place.add': state.places.set(e.place, { id: e.place, parent: e.parent ?? null, ...pick(e, PLACE_FIELDS) }); break
    case 'place.edit': Object.assign(state.places.get(e.place), pick(e, PLACE_FIELDS)); break
    case 'place.move': state.places.get(e.place).parent = e.to; state.places.get(e.place).moved = { id: e.id, at: t }; break
    case 'place.retire': state.places.delete(e.place); break
    case 'item.add': state.items.set(e.item, { id: e.item, ...pick(e, ITEM_FIELDS) }); break
    case 'item.edit': Object.assign(state.items.get(e.item), pick(e, ITEM_FIELDS)); break
    case 'item.retire': state.items.get(e.item).retired = e.id; state.hosts.delete(e.item); break
    case 'seen': case 'packed': {
      const list = state.sightings.get(e.item) || []
      if (!list.length) state.sightings.set(e.item, list)
      list.push({ id: e.id, kind: e.kind, place: e.place, at: t, timed: !!(e.at || e.received), ...pick(e, ['leg', 'trip', 'utterance', 'source', 'refines', 'evidence']) })
      state.doubts.delete(e.item); state.hosts.delete(e.item); state.detached.delete(e.item)
      break
    }
    case 'absent': {
      // Compare at search time. A later move or a search elsewhere cannot undo a failed check.
      const focus = locate(state, e.item)?.place
      if (focus && within(state, focus, e.place)) state.doubts.set(e.item, { place: e.place, id: e.id, at: t })
      break
    }
    case 'attached': state.doubts.delete(e.item); state.detached.delete(e.item); state.hosts.set(e.item, { to: e.to, id: e.id, at: t, ...pick(e, ['leg', 'trip', 'utterance']) }); break
    case 'detached':
      // Removing a part says nothing about its destination. Keep prior observations only in history.
      state.hosts.delete(e.item); state.detached.add(e.item); state.doubts.delete(e.item); break
  }
}

export function project(events) { return replay(events) }

function replay(events, skipped) {
  const state = empty()
  const list = ordered(events)
  for (const { e } of list) if (e.kind === 'void') state.voided.add(e.of)
  const seen = new Set()
  for (const { e, t } of list) {
    if (seen.has(e.id) || state.voided.has(e.id)) continue
    seen.add(e.id)
    const reason = apply(state, e, t)
    if (reason && skipped) skipped.set(e.id, reason)
  }
  return state
}

const relationship = e => e?.kind === 'attached' || e?.kind === 'detached'

// A later sighting may already have broken the link. Check late reports against the corrected past.
function checkEvent(events, state, e, last, t) {
  if (!relationship(e)) return objection(state, e)
  t ??= reported(e) || tailTime(events)
  if (!t || compareEventTime(t, last ?? ordered(events).at(-1)?.t ?? '') >= 0) return objection(state, e)
  const skipped = new Map()
  replay([...events, e], skipped)
  if (skipped.has(e.id)) return skipped.get(e.id)
  // A late link must not turn an already accepted later link into a cycle.
  if (e.kind === 'attached' && skipped.size) {
    const prior = new Map()
    replay(events, prior)
    for (const [id, reason] of skipped) if (reason === 'cycle' && !prior.has(id)) return reason
  }
  return null
}

// ---- append with a receipt. The caller may say "saved" only when status is accepted or duplicate
export function append(events, e, state = project(events)) {
  const known = events.find(x => x.id === e.id)
  if (known) return same(known, e) ? { status: 'duplicate', events, event: known.id } : { status: 'conflict', events, event: known.id, reason: 'same-id-other-content' }
  const reason = e.kind === 'void' ? (events.some(x => x.id === e.of) ? null : 'unknown-event') : checkEvent(events, state, e)
  if (reason) return { status: 'rejected', events, event: e.id, reason }
  return { status: 'accepted', events: [...events, e], event: e.id }
}

// Many events at once: one running state instead of a replay for each. A late or taken back event makes the state stale.
// strict replays before the next question, otherwise only before a refusal, which is enough for a log that was accepted once.
export function appendAll(events, list, { strict = true } = {}) {
  const out = [...events], known = new Map(out.map(e => [e.id, e])), receipts = []; let state = project(out), last = ordered(out).at(-1)?.t || '', stale = false
  let previous = tailTime(out)
  const fresh = () => { if (stale) { state = project(out); stale = false } return state }
  for (const e of list) {
    const old = e && known.get(e.id); if (old) { receipts.push(same(old, e) ? { status: 'duplicate', event: e.id } : { status: 'conflict', event: e.id, reason: 'same-id-other-content' }); continue }
    const t = reported(e) || previous
    let reason = e && e.kind === 'void' && e.id ? (known.has(e.of) ? null : 'unknown-event') : checkEvent(out, strict || relationship(e) ? fresh() : state, e, last, t)
    if (reason && stale && e && e.kind !== 'void') reason = objection(fresh(), e)
    if (reason) { receipts.push({ status: 'rejected', event: e && e.id, reason }); continue }
    out.push(e); known.set(e.id, e); receipts.push({ status: 'accepted', event: e.id }); previous = t
    const late = compareEventTime(t, last) < 0
    if (!late) last = t
    if (e.kind === 'void' || late) stale = true
    else if (!stale || !strict) apply(state, e, t)
  }
  return { events: out, receipts }
}

// ---- reading
export const childrenOf = (state, id) => [...state.places.values()].filter(p => p.parent === id)

export function chain(state, id) { // from the place up to the root
  const out = []
  for (let p = state.places.get(id); p && !out.includes(p); p = state.places.get(p.parent)) out.push(p)
  return out
}
export const within = (state, id, ancestor) => chain(state, id).some(p => p.id === ancestor)

// Last known location. It is a focus for a search, never a proof that the thing is there.
// exact = the place has no numbered parts that the report left open. A box or a bag standing there is not such a part.
export function locate(state, id) {
  const host = state.hosts.get(id)
  if (host) {
    if (state.items.get(id)?.retired) return null
    const root = traceHost(state, id, host.to)
    if (!root) return null
    const at = directLocation(state, root.id)
    return { ...(at || { place: null, exact: false, before: null }), via: host.to, event: host.id, at: host.at, attached: true, doubt: root.doubt }
  }
  return directLocation(state, id)
}

function directLocation(state, id) {
  if (state.detached?.has(id) || state.items.get(id)?.retired) return null
  const doubt = state.doubts.get(id) || null
  const list = state.sightings.get(id)
  if (!list || !list.length) return null
  const last = list[list.length - 1]
  let before = null
  for (let k = list.length - 2; k >= 0 && !before; k--) if (list[k].place !== last.place) before = list[k]
  return { place: last.place, exact: !childrenOf(state, last.place).some(p => p.type !== 'box' && p.type !== 'bag'), event: last.id, kind: last.kind, at: last.timed ? last.at : null, leg: last.leg, trip: last.trip, utterance: last.utterance, before, doubt }
}

export const history = (state, id) => [...(state.sightings.get(id) || [])].reverse()

export function contents(state, place, deep = false) {
  return [...state.items.values()].filter(i => {
    if (i.retired) return false
    const l = locate(state, i.id)
    return l && l.place && (deep ? within(state, l.place, place) : l.place === place)
  })
}

export const partsOf = (state, id) => [...state.items.values()].filter(i => i.fits === id && !i.retired)
export const attachedTo = (state, id) => [...state.hosts].filter(([, h]) => h.to === id).map(([k]) => state.items.get(k))
export const atHome = (state, id) => { const i = state.items.get(id), l = locate(state, id); return !!(i && i.home && l && l.place && within(state, l.place, i.home)) }

export function pathLabel(state, place, sep = ' · ', from = 1) { // "Шкаф 01 · Полка 03", without the root
  const c = chain(state, place).reverse()
  return c.slice(Math.min(from, c.length - 1)).map(p => p.label).join(sep)
}
