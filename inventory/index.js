// W02 · Inventory. The only authority for accepted observations and current locations.
// Everything is an append-only log of events. State is always rebuilt from the log.
// Pure functions, no DOM, no storage. See README.md.

export const KINDS = ['place.add', 'place.edit', 'place.move', 'place.retire', 'item.add', 'item.edit', 'item.retire', 'seen', 'packed', 'absent', 'attached', 'detached', 'void']

const PLACE_FIELDS = ['label', 'type', 'code', 'aliases', 'note', 'look', 'color', 'sizeMm', 'innerMm', 'outerMm', 'massG', 'limitG']
const ITEM_FIELDS = ['label', 'home', 'fits', 'critical', 'group', 'count', 'aliases', 'look', 'color', 'sizeMm', 'massG', 'soft', 'fragile', 'measured', 'note', 'category', 'pack', 'power', 'perNight', 'last', 'soon', 'owner', 'due', 'ends', 'lengthM', 'carries', 'supply', 'purchaseKop', 'valueKop', 'purchased', 'valuedAt', 'model', 'productUrl', 'modelUrl', 'sizeSource', 'traits', 'wardrobe', 'mystery', 'partOf', 'notFor', 'transfer']
const pick = (from, fields) => Object.fromEntries(fields.filter(k => from[k] !== undefined).map(k => [k, from[k]]))

// ---- order of events: by the time something happened, then by the order it reached us
// An event without a time is taken to have happened when it was received.
export function ordered(events) {
  let last = ''
  return events.map((e, seq) => {
    last = e.at ? e.at : e.received || last
    return { e, seq, t: e.at || e.received || last }
  }).sort((a, b) => a.t < b.t ? -1 : a.t > b.t ? 1 : a.seq - b.seq)
}

const same = (a, b) => {
  const clean = o => JSON.stringify(Object.keys(o).filter(k => k !== 'received').sort().map(k => [k, o[k]]))
  return clean(a) === clean(b)
}

export const empty = () => ({ places: new Map(), items: new Map(), sightings: new Map(), hosts: new Map(), doubts: new Map(), voided: new Set() })

// Dimensions use W,D,H. A null axis is unknown, a null field clears that measurement.
const axes = [0, 1, 2]
const validDimensions = v => v === null || (Array.isArray(v) && v.length === 3 &&
  axes.every(i => v[i] === null || (Number.isFinite(v[i]) && v[i] > 0 && v[i] < 1e6)))

function placeSizeError(e, previous) {
  const type = e.type === undefined ? previous?.type : e.type
  const inner = Object.hasOwn(e, 'innerMm') ? e.innerMm : previous?.innerMm ?? null
  const outer = Object.hasOwn(e, 'outerMm') ? e.outerMm : previous?.outerMm ?? null
  if (!validDimensions(inner) || !validDimensions(outer)) return 'invalid-place-size'
  if ((inner && !['shelf', 'box', 'cabinet', 'surface'].includes(type)) ||
      (outer && type !== 'box')) return 'invalid-place-size-type'
  if (inner && outer && axes.some(i => inner[i] !== null && outer[i] !== null && inner[i] > outer[i]))
    return 'inner-exceeds-outer'
  return null
}

// A form belongs to the revision at which it was opened. Check once per write, never on replay.
export const staleFit = (events, batch) => batch.some(e => e &&
  ['place.add', 'place.edit', 'item.edit', 'seen'].includes(e.kind) && Object.hasOwn(e, 'fitStamp') && e.fitStamp !== events.length)

// Compatibility is independent of physical placement. A device can share a part.
const partFields = ['mystery','partOf','notFor','transfer']
export function partReferences(e) {
  return [...(e.partOf || []), ...(e.notFor || []), ...(e.transfer || []).map(x => x.item)]
}
export function partCycle(state, id, parent) {
  const seen = new Set(), stack = [parent]
  while (stack.length) {
    const next = stack.pop()
    if (id === next) return true
    const item = state.items.get(next)
    if (!item || item.retired || seen.has(next)) continue
    seen.add(next)
    if (item.fits) stack.push(item.fits)
    stack.push(...(item.partOf || []))
  }
  return false
}

function partError(state, e) {
  if (!partFields.some(k => Object.hasOwn(e,k))) return null
  if (!['item.add','item.edit'].includes(e.kind) || state.items.get(e.item)?.retired ||
      (Object.hasOwn(e,'mystery') && typeof e.mystery !== 'boolean')) return 'invalid-parts'
  const prior = state.items.get(e.item)
  for (const key of ['partOf','notFor','transfer']) {
    if (!Object.hasOwn(e,key)) continue
    const rows = e[key]
    if (!Array.isArray(rows) || rows.length > 1000) return 'invalid-parts'
    const seen = new Set()
    for (const row of rows) {
      const id = key === 'transfer' ? row?.item : row
      const target = state.items.get(id)
      if (typeof id !== 'string' || !id || id === e.item || seen.has(id) || !target || target.retired)
        return 'invalid-parts'
      if (key === 'transfer' && (Object.keys(row).length !== 2 ||
          !['give','keep','check'].includes(row.decision))) return 'invalid-parts'
      if (key === 'partOf' && partCycle(state,e.item,id)) return 'parts-cycle'
      seen.add(id)
    }
  }
  const parents = e.partOf ?? prior?.partOf ?? []
  const rejected = e.notFor ?? prior?.notFor ?? []
  if (parents.some(id => rejected.includes(id)) ||
      (e.mystery ?? prior?.mystery) && parents.some(id => !state.items.get(id)?.retired)) return 'invalid-parts'
  return null
}

export function fitMessage(reason) {
  switch (reason) {
    case 'invalid-parts': return 'Состав вещей изменился. Сверь детали и открой карточку заново.'
    case 'parts-cycle': return 'Эти вещи уже связаны в обратном порядке. Проверь, что к чему относится.'
    case 'stale-fit': return 'Пока форма была открыта, записи изменились. Открой форму заново и сверь размеры.'
    case 'invalid-place-size': return 'Укажи ширину, глубину и высоту в миллиметрах. Каждый размер должен быть больше нуля и меньше 1 000 000. Неизвестные размеры оставь пустыми.'
    case 'invalid-place-size-type': return 'Для этого типа места такие размеры не подходят. Удали их перед сохранением.'
    case 'inner-exceeds-outer': return 'Внутренний размер коробки не может быть больше внешнего по той же стороне.'
  }
}

// ---- can this event be accepted on top of the current state? null = yes, otherwise a reason
export function objection(state, e, replay = false) {
  if (!e || typeof e !== 'object' || !e.id) return 'no-id'
  if (e.at !== undefined && Number.isNaN(Date.parse(e.at))) return 'bad-time'
  if (('innerMm' in e || 'outerMm' in e) && KINDS.includes(e.kind) &&
      e.kind !== 'place.add' && e.kind !== 'place.edit') return 'invalid-place-size-type'
  // A later void of a target cannot erase the unrelated part of a historic card.
  if (!replay) {
    const reason = partError(state,e)
    if (reason) return reason
  }
  const place = id => state.places.has(id), item = id => state.items.has(id)
  switch (e.kind) {
    case 'place.add':
      if (!e.place) return 'no-place'
      if (place(e.place)) return 'place-exists'
      if (e.parent != null && !place(e.parent)) return 'unknown-parent'
      return e.label ? placeSizeError(e) : 'no-label'
    case 'place.edit': return place(e.place) ? placeSizeError(e, state.places.get(e.place)) : 'unknown-place'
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
      for (let h = e.to, n = 0; h && n < 99; h = state.hosts.get(h)?.to, n++) if (h === e.item) return 'cycle'
      return null
    case 'detached': return !item(e.item) ? 'unknown-item' : state.hosts.has(e.item) ? null : 'not-attached'
    case 'void': return e.of ? null : 'no-event'
    default: return String(e.kind || '').includes('.') ? null : 'unknown-kind' // other streams keep their own kinds in the same log
  }
}

// ---- one step of the replay. Late events that no longer apply are skipped, never thrown
function apply(state, e, t) {
  if (objection(state, e, true)) return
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
      state.doubts.delete(e.item); state.hosts.delete(e.item) // seen on its own: whatever it was attached to no longer speaks for it
      break
    }
    case 'absent': state.doubts.set(e.item, { place: e.place, id: e.id, at: t }); break // looked there and did not find it. Not a proof of loss
    case 'attached': state.doubts.delete(e.item); state.hosts.set(e.item, { to: e.to, id: e.id, at: t, ...pick(e, ['leg', 'trip', 'utterance']) }); break
    case 'detached': state.hosts.delete(e.item); break
  }
}

export function project(events) {
  const state = empty()
  const list = ordered(events)
  for (const { e } of list) if (e.kind === 'void') state.voided.add(e.of)
  const seen = new Set()
  for (const { e, t } of list) {
    if (seen.has(e.id) || state.voided.has(e.id)) continue
    seen.add(e.id); apply(state, e, t)
  }
  return state
}

// ---- append with a receipt. The caller may say "saved" only when status is accepted or duplicate
export function append(events, e, state = project(events)) {
  const known = events.find(x => x.id === e.id)
  if (known) return same(known, e) ? { status: 'duplicate', events, event: known.id } : { status: 'conflict', events, event: known.id, reason: 'same-id-other-content' }
  const reason = e.kind === 'void' ? (events.some(x => x.id === e.of) ? null : 'unknown-event') : objection(state, e)
  if (reason) return { status: 'rejected', events, event: e.id, reason }
  return { status: 'accepted', events: [...events, e], event: e.id }
}

// Many events at once: one running state instead of a replay for each. A late or taken back event makes the state stale.
// strict replays before the next question, otherwise only before a refusal, which is enough for a log that was accepted once.
export function appendAll(events, list, { strict = true } = {}) {
  const out = [...events], known = new Map(out.map(e => [e.id, e])), receipts = []; let state = project(out), last = ordered(out).at(-1)?.t || '', stale = false
  const fresh = () => { if (stale) { state = project(out); stale = false } return state }
  for (const e of list) {
    const old = e && known.get(e.id); if (old) { receipts.push(same(old, e) ? { status: 'duplicate', event: e.id } : { status: 'conflict', event: e.id, reason: 'same-id-other-content' }); continue }
    let reason = e && e.kind === 'void' && e.id ? (known.has(e.of) ? null : 'unknown-event') : objection(strict ? fresh() : state, e)
    if (reason && stale && e && e.kind !== 'void') reason = objection(fresh(), e)
    if (reason) { receipts.push({ status: 'rejected', event: e && e.id, reason }); continue }
    out.push(e); known.set(e.id, e); receipts.push({ status: 'accepted', event: e.id }); const t = e.at || e.received || last
    if (e.kind === 'void' || t < last) stale = true; else { last = t; if (!stale || !strict) apply(state, e, t) }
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
  const host = state.hosts.get(id), doubt = state.doubts.get(id) || null
  if (host) {
    const at = locate(state, host.to)
    return { ...(at || { place: null, exact: false, before: null }), via: host.to, event: host.id, at: host.at, attached: true, doubt }
  }
  const list = state.sightings.get(id)
  if (!list || !list.length) return null
  const last = list[list.length - 1]
  let before = null
  for (let k = list.length - 2; k >= 0 && !before; k--) if (list[k].place !== last.place) before = list[k]
  return { place: last.place, exact: !childrenOf(state, last.place).some(p => p.type !== 'box' && p.type !== 'bag'), event: last.id, kind: last.kind, at: last.timed ? last.at : null, leg: last.leg, trip: last.trip, utterance: last.utterance, before, doubt: doubt && within(state, last.place, doubt.place) ? doubt : null }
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
