// One log for the whole site. Every module reads its own projection of it, nothing else is stored about belongings.
import { appendAll, ordered, project } from '../inventory/index.js'
import { fold as foldTrips, foldKits } from '../trips/index.js'
import { fold as foldGear } from '../equipment/index.js'
import { fold as foldCare } from '../care/index.js'
import { foldClothes } from '../care/clothes.js'
import { foldSupplies } from '../care/supplies.js'
import { foldOutfits } from '../care/outfits.js'

export const KEY = 'sortit.log.v1'
let counter = 0
export const newId = p => `${p}-${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`

const projections = log => ({ inv: project(log), trips: foldTrips(log), kits: foldKits(log), gear: foldGear(log), care: foldCare(log), clothes: foldClothes(log), outfits: foldOutfits(log), supplies: foldSupplies(log) })

// Older backups omitted the header. Never interpret an explicit foreign version as v1.
const supported = data => data && (data.format === undefined || data.format === 'sortit-log') && (data.version === undefined || data.version === 1)
const strings = values => values == null || (Array.isArray(values) && values.every(v => typeof v === 'string'))
function validEvent(e) {
  if (!e?.id || !e.kind || typeof e.kind !== 'string') return false
  switch (e.kind) {
    case 'trip.plan': case 'trip.edit':
      return strings(e.need) && strings(e.wear) && (e.legs == null || (Array.isArray(e.legs) && e.legs.every(l => typeof l?.id === 'string' && l.id)))
    case 'trip.depart': return strings(e.took) && strings(e.without)
    case 'kit.save': return strings(e.items) && strings(e.words)
    default: return true
  }
}
const validBatch = events => Array.isArray(events) && events.every(validEvent)

// Follow inventory's duplicate rule, including retries with another receipt time.
function additions(log, incoming) {
  const known = new Map(log.map(e => [e.id, e])), extra = []
  for (const e of incoming) {
    const old = known.get(e.id)
    if (!old) { known.set(e.id, e); extra.push(e) }
    else if (JSON.stringify(old) !== JSON.stringify(e) && appendAll([old], [e]).receipts[0].reason) return null
  }
  return extra
}

// Undo a creation and its initial sightings together, never orphan a later report.
function hasDependents(log, events) {
  const targets = new Set(events.filter(e => e.kind === 'void').map(e => e.of))
  if (!targets.size) return false
  const items = new Set(), places = new Set(), removed = new Set(targets)
  for (const e of log) {
    if (e.kind === 'void') removed.add(e.of)
    if (!targets.has(e.id)) continue
    if (e.kind === 'item.add') items.add(e.item)
    if (e.kind === 'place.add') places.add(e.place)
  }
  if (!items.size && !places.size) return false
  return log.some(e => !removed.has(e.id) && (
    items.has(e.item) || items.has(e.fits) || (e.kind === 'attached' && items.has(e.to)) ||
    places.has(e.place) || places.has(e.home) || places.has(e.parent) || places.has(e.bag) ||
    (e.kind === 'place.move' && places.has(e.to)) ||
    [e.need, e.items, e.wear, e.took, e.without].some(list => Array.isArray(list) && list.some(id => items.has(id)))
  ))
}

// storage: { read(): string | null, write(string) } and may throw
export function createStore(storage, { now = () => new Date().toISOString() } = {}) {
  let log = [], gen = newId('g'), view = null, trouble = null, undoStack = []; const listeners = new Set()
  let primary = null, undoReason = null, undoInvalidations = 0
  // A memory-only undo is provisional. Recheck whole groups when other records
  // arrive. Restoring one group can reveal a dependency on another.
  const pendingVoids = []
  function reconcile(events) {
    for (let i = 0; i < pendingVoids.length;) {
      const { voids, action, index } = pendingVoids[i]
      if (!hasDependents(events, voids)) { i++; continue }
      const ids = new Set(voids.map(e => e.id))
      events = events.filter(e => !ids.has(e.id))
      pendingVoids.splice(i, 1)
      if (action) undoStack.splice(index, 0, action)
      undoReason = 'dependent-events'; undoInvalidations++
      i = 0
    }
    return events
  }
  // An unreadable log is not an empty home. Keep the fallback usable in memory.
  const load = (initial = false) => {
    try {
      const raw = storage.read(), data = raw == null ? null : JSON.parse(raw)
      if (raw != null) {
        if (!supported(data) || !validBatch(data.events)) throw new Error('invalid log')
        if (initial) view = projections(data.events)
        else if (raw !== primary) projections(data.events)
      } else if (primary != null) throw new Error('missing log')
      primary = raw
      if (trouble === 'read') trouble = null
      return data
    } catch { trouble = 'read'; return undefined }
  }
  // null means another writer changed the bytes. Only an I/O failure may leave
  // this action pending for the next save.
  const preflight = () => {
    if (trouble === 'read' && primary === null) return false
    let current
    try { current = storage.read() } catch {
      // A transient denial may hide a newer log. Recheck for conflict only.
      trouble = 'read'
      try { current = storage.read() } catch { return false }
    }
    if (current !== primary) { trouble = 'read'; return null }
    return trouble !== 'read'
  }
  const save = (events, generation = gen, ready = preflight()) => {
    if (!ready) return ready
    try {
      const text = JSON.stringify({ format: 'sortit-log', version: 1, gen: generation, events })
      storage.write(text); primary = text; trouble = null; pendingVoids.length = 0; return true
    } catch { trouble = 'write'; return false }
  }
  const changed = source => { view = null; for (const f of listeners) f(source) }
  const first = load(true); if (first) { log = first.events; gen = first.gen || gen }
  const store = {
    fresh: !first,
    // gen names one life of the log: starting over or restoring a copy begins a new one
    get log() { return log }, get gen() { return gen }, get trouble() { return trouble },
    get view() { return view ||= projections(log) },
    subscribe(f) { listeners.add(f); return () => listeners.delete(f) },
    // All or nothing: a group of events that belong to one action is accepted together
    send(list, note, undoing) {
      const input = Array.isArray(list) ? list : [list]
      const events = input.map(e => ({ id: newId('e'), received: now(), ...e }))
      if (!validBatch(events)) return { ok: false, reason: 'invalid-event', receipts: [], saved: false }
      const before = log, conflict = this.sync(false)
      const reject = (reason, receipts = []) => {
        if (before !== log || conflict) changed('sync')
        return { ok: false, reason, receipts, saved: false }
      }
      if (conflict) return reject(conflict)
      if (hasDependents(log, events)) return reject('dependent-events')
      // New app actions own their grouping. Caller-assigned IDs are replay data.
      if (input.some(e => e && Object.hasOwn(e, 'id'))) {
        const known = new Map(log.map(e => [e.id, e]))
        for (const e of events) {
          const old = known.get(e.id)
          if (!old) delete e.journalAction
          else if (Object.hasOwn(old, 'journalAction') && !Object.hasOwn(e, 'journalAction')) e.journalAction = old.journalAction
        }
      } else {
        const visible = events.filter(e => e.kind !== 'void')
        for (const e of events) delete e.journalAction
        // The first event lists its peers. Each peer points back to the first event.
        for (const [i, e] of visible.entries()) {
          const value = i ? visible[0].id : Object.freeze(visible.slice(1).map(x => x.id))
          Object.defineProperty(e, 'journalAction', { value, enumerable: true })
        }
      }
      const { events: next, receipts } = appendAll(log, events), bad = receipts.find(r => r.reason); if (bad) return reject(bad.reason, receipts)
      const saved = save(next)
      if (saved === null) return reject('generation-changed')
      log = next
      const ids = receipts.filter(r => r.status === 'accepted').map(r => r.event)
      if (!saved) {
        const voids = events.filter((e, i) => e.kind === 'void' && receipts[i].status === 'accepted')
        if (voids.length) pendingVoids.push({ voids, action: undoing, index: undoStack.length })
      }
      if (ids.length && !events.every(e => e.kind === 'void')) undoStack.push({ ids, note }); changed()
      return { ok: true, receipts, saved, ids }
    },
    get undoable() { return undoStack.at(-1) || null },
    get undoReason() { return undoReason },
    get undoInvalidations() { return undoInvalidations },
    undo() {
      undoReason = null
      const before = gen, last = undoStack.pop()
      if (!last) return null
      const result = this.send(last.ids.map(of => ({ kind: 'void', of })), undefined, last)
      if (result.ok) return last
      if (gen === before) undoStack.push(last)
      undoReason = result.reason
      return null
    },
    // another tab may have written meanwhile: keep the union, by id
    sync(tell = true) {
      const saved = load()
      if (!saved) return
      if (saved.gen && saved.gen !== gen) {
        gen = saved.gen; log = saved.events; undoStack = []; pendingVoids.length = 0; view = null
        if (tell) changed('sync')
        return 'generation-changed'
      }
      const extra = additions(log, saved.events)
      if (!extra) { trouble = 'read'; return 'same-id-other-content' }
      if (extra.length) {
        const theirs = new Set(saved.events.map(e => e.id))
        log = reconcile([...saved.events, ...log.filter(e => !theirs.has(e.id))]); view = null
        if (log.length === saved.events.length) trouble = null
        if (tell) changed('sync')
      }
    },
    replace(events, as = newId('g')) {
      if (!validBatch(events)) { trouble = 'read'; return false }
      try { projections(events) } catch { trouble = 'read'; return false }
      if (save(events, as) === null) return false
      log = events; gen = as; undoStack = []; pendingVoids.length = 0; changed()
    },
    // One recovery slot. Never rotate an occupied copy to make room for a replacement.
    replaceSafely(events, aside, generation) {
      if (!validBatch(events)) return false
      try {
        if (appendAll([], events, { strict: false }).events.length !== events.length) return false
        projections(events)
      } catch { return false }
      const saved = load()
      if (saved === undefined || (saved?.gen && saved.gen !== gen)) return false
      const current = JSON.stringify(log)
      if (saved && JSON.stringify(saved.events) !== current) return false
      if (log.some(e => e.source !== 'example' || !String(e.id).startsWith('seed-'))) {
        let copy
        try {
          copy = aside.read()
        } catch { trouble = 'read'; return false }
        const empty = copy === null
        if (empty) {
          try {
            if (!aside.keep()) { trouble = 'write'; return false }
            copy = aside.read()
          } catch { trouble = 'write'; return false }
        }
        if (typeof copy !== 'string') { trouble = 'read'; return false }
        // An identical file replay still supersedes pending photo transfers.
        // A foreign generation also promises the previous log in the recovery menu.
        if (empty || generation !== undefined || JSON.stringify(events) !== current) {
          const recovery = readBackup(copy)
          if (recovery.error || recovery.incomplete || JSON.stringify(recovery.events) !== current) return false
        }
      }
      // Leave a newly verified copy in place if the primary write fails.
      const next = generation ?? newId('g')
      if (!save(events, next)) return false
      log = events; gen = next; undoStack = []; changed(); return true
    },
    // events that reached another copy of the same log. Nothing is lost and nothing is written twice
    merge(events) {
      const saved = load()
      if (saved === undefined || (saved?.gen && saved.gen !== gen) || !validBatch(events)) { trouble = 'read'; return 0 }
      const extra = additions(log, [...saved?.events || [], ...events])
      if (!extra) { trouble = 'read'; return 0 }
      if (!extra.length) return 0
      // Untimed reports follow the preceding event, including the item's creation.
      const next = ordered([...log, ...extra]).map(({ e }) => e)
      try { projections(next) } catch { trouble = 'read'; return 0 }
      const ready = preflight()
      if (ready === null) return 0
      log = reconcile(next); save(log, gen, ready); changed(); return extra.length
    },
    export: more => JSON.stringify({ format: 'sortit-log', version: 1, exported: now(), events: log, ...more }, null, 1)
  }
  // Reader starter data is only a preview. Preserve the original read status.
  if (storage?.[readerPreview]) store.replace = events => {
    if (first || log.length || !Array.isArray(events) || !events.length ||
        !events.every(e => String(e?.id).startsWith('seed-'))) return
    log = events; changed()
  }
  return store
}

const readerPreview = Symbol('readerPreview')

// Acquire before the first read. One writer per home keeps send() synchronous
// without relying on a later storage event to recover an acknowledged write.
export async function createGuardedStore(storage, key, options = {}) {
  let reason = 'writer-unavailable', release, ready, done
  const granted = new Promise(resolve => { ready = resolve })
  const held = new Promise(resolve => { release = resolve })
  try {
    const locks = options.locks === undefined ? globalThis.navigator?.locks : options.locks
    done = locks.request(key, { mode: 'exclusive', ifAvailable: true }, lock => {
      reason = lock ? null : 'writer-busy'
      ready()
      if (lock) return held
    }).catch(() => { reason = 'writer-unavailable'; ready() })
    await granted
  } catch { reason = 'writer-unavailable' }

  const store = createStore({
    [readerPreview]: !!reason,
    read: () => storage.read(),
    write(text) {
      if (reason) throw new Error(reason)
      storage.write(text)
    }
  }, options)
  Object.defineProperties(store, {
    readOnly: { get: () => !!reason },
    lockReason: { get: () => reason }
  })
  store.releaseWriter = () => {
    reason ||= 'writer-unavailable'
    release()
    return done
  }
  const { send, undo, merge, replace, replaceSafely } = store
  store.send = (...args) => reason
    ? { ok: false, saved: false, reason, receipts: [], ids: [] }
    : send.apply(store, args)
  store.undo = () => reason ? null : undo.call(store)
  store.merge = events => reason ? 0 : merge.call(store, events)
  if (replaceSafely) store.replaceSafely = (...args) => !reason && replaceSafely.apply(store, args)
  // Releasing an existing writer must also disable delayed startup callbacks.
  if (!reason) store.replace = (...args) => { if (!reason) return replace.apply(store, args) }
  return store
}

// a file somebody gives us is checked event by event before it replaces anything
export function readBackup(text) {
  let data; try { data = JSON.parse(text) } catch { return { error: 'Это не файл sortit: внутри не JSON.' } }
  const list = Array.isArray(data) ? data : supported(data) && data.events; if (!Array.isArray(list)) return { error: 'В файле нет списка событий.' }
  try {
    const { events: log, receipts } = appendAll([], list, { strict: false }), bad = receipts.filter(r => r.reason).map(r => ({ id: r.event, reason: r.reason }))
    if (log.length && validBatch(log)) {
      projections(log)
      return { events: log, bad, ...(log.length !== list.length ? { incomplete: true } : {}), ...(data.photos && typeof data.photos === 'object' ? { photos: data.photos } : {}) }
    }
  } catch { /* A stream could not replay this backup. Keep the current home. */ }
  return { error: 'Ни одно событие из файла не подошло.' }
}
