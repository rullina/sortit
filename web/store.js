// One log for the whole site. Every module reads its own projection of it, nothing else is stored about belongings.
import { appendAll, project } from '../inventory/index.js'
import { fold as foldTrips, foldKits } from '../trips/index.js'
import { fold as foldGear } from '../equipment/index.js'
import { fold as foldCare } from '../care/index.js'
import { foldClothes } from '../care/clothes.js'
import { foldSupplies } from '../care/supplies.js'
import { foldOutfits } from '../care/outfits.js'

export const KEY = 'sortit.log.v1'
let counter = 0
export const newId = p => `${p}-${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`

// Legacy v1 copies can omit either header. An explicit foreign value is never v1.
const supported = data => data && (data.format === undefined || data.format === 'sortit-log') &&
  (data.version === undefined || data.version === 1)

const projections = log => ({ inv: project(log), trips: foldTrips(log), kits: foldKits(log), gear: foldGear(log), care: foldCare(log), clothes: foldClothes(log), outfits: foldOutfits(log), supplies: foldSupplies(log) })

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

// A Previous exchange carries exactly one records-only export beside the active log.
// Nested recovery data, media and unknown fields are never silently reinterpreted.
function validPrior(text) {
  if (typeof text !== 'string') return false
  try {
    const data = JSON.parse(text)
    if (data.format !== 'sortit-log' || data.version !== 1 || typeof data.exported !== 'string' || !Number.isFinite(Date.parse(data.exported))) return false
    if (Object.keys(data).some(k => !['format', 'version', 'exported', 'events'].includes(k))) return false
    const checked = readBackup(text)
    return !checked.error && !checked.incomplete && !checked.bad.length
  } catch { return false }
}

// storage: { read(): string | null, write(string) } and may throw
export function createStore(storage, { now = () => new Date().toISOString() } = {}) {
  let prior, unverified = false, log = [], gen = newId('g'), view = null, trouble = null, undoStack = []; const listeners = new Set()
  const load = snapshot => {
    if (unverified) return undefined
    try {
      const raw = storage.read()
      if (snapshot) snapshot.raw = raw
      if (raw == null) return null
      const data = JSON.parse(raw)
      if (supported(data) && Array.isArray(data.events) &&
          (data.sortitPriorV1 === undefined || data.sortitPriorV1 === prior || validPrior(data.sortitPriorV1))) return data
    } catch { /* refuse an unreadable primary just like an unsupported one */ }
    trouble = 'read'
    storage.onUnreadable?.()
    return undefined
  }
  const save = (events = log, generation = gen, verify = false, previous = prior) => {
    let text
    try {
      text = JSON.stringify({ format: 'sortit-log', version: 1, gen: generation, events, sortitPriorV1: previous })
      storage.write(text)
    } catch { trouble = 'write'; return false }
    if (verify) {
      let stored
      try { stored = storage.read() } catch { /* publication is uncertain */ }
      if (stored !== text) {
        if (stored !== undefined && stored === verify.raw) { trouble = 'write'; return false }
        // A write can commit even when its verification fails. Freeze before another edit.
        unverified = true
        trouble = 'read'
        storage.onUnreadable?.()
        return false
      }
    }
    prior = previous
    trouble = null
    return true
  }
  const changed = () => { view = null; for (const f of listeners) f() }
  const first = load(); if (first) { prior = first.sortitPriorV1; log = first.events; gen = first.gen || gen }
  const store = {
    fresh: !first,
    // gen names one life of the log: starting over or restoring a copy begins a new one
    get prior() { return prior }, get unverified() { return unverified },
    get log() { return log }, get gen() { return gen }, get trouble() { return trouble },
    get view() { return view ||= projections(log) },
    subscribe(f) { listeners.add(f); return () => listeners.delete(f) },
    // All or nothing: a group of events that belong to one action is accepted together
    send(list, note) {
      const events = (Array.isArray(list) ? list : [list]).map(e => ({ id: newId('e'), received: now(), ...e }))
      if (this.sync(false) === false) return { ok: false, saved: false, reason: 'unreadable-log', receipts: [], ids: [] }
      const { events: next, receipts } = appendAll(log, events), bad = receipts.find(r => r.reason); if (bad) return { ok: false, reason: bad.reason, receipts, saved: false }
      log = next; const saved = save(), ids = receipts.filter(r => r.status === 'accepted').map(r => r.event)
      if (ids.length && !events.every(e => e.kind === 'void')) undoStack.push({ ids, note }); changed()
      return { ok: true, receipts, saved, ids }
    },
    get undoable() { return undoStack.at(-1) || null },
    undo() {
      const last = undoStack.at(-1), before = {}
      if (!last || this.sync(true, before) === false || this.readOnly || last !== undoStack.at(-1)) return null
      const voids = last.ids.map(of => ({ id: newId('e'), received: now(), kind: 'void', of }))
      const { events: next, receipts } = appendAll(log, voids)
      if (receipts.some(r => r.status !== 'accepted')) return null
      // Verify the whole primary including Previous. Only a confirmed refusal is retryable.
      if (!save(next, gen, before, prior)) {
        if (unverified) undoStack = []
        return null
      }
      log = next; undoStack.pop(); changed(); return last
    },
    // another tab may have written meanwhile: keep the union, by id
    sync(tell = true, snapshot) { const saved = load(snapshot); if (saved === undefined) return false; if (!saved) return; prior = saved.sortitPriorV1; if (saved.gen && saved.gen !== gen) { gen = saved.gen; log = saved.events; undoStack = []; view = null; if (tell) changed(); return } const other = saved.events, have = new Set(log.map(e => e.id)), extra = other.filter(e => !have.has(e.id)); if (extra.length) { const theirs = new Set(other.map(e => e.id)); log = [...other, ...log.filter(e => !theirs.has(e.id))]; view = null; if (tell) changed() } },
    replace(events, as = newId('g'), keep) {
      // Check before touching either the recovery slot or the primary.
      if (!Array.isArray(events) || load() === undefined) return false
      keep?.()
      log = events; gen = as; undoStack = []; save(); changed()
    },
    // Only the explicit Previous action may exchange a different occupied recovery.
    replaceSafely(events, aside, generation, previous) {
      if (!validBatch(events)) return false
      try {
        if (appendAll([], events, { strict: false }).events.length !== events.length) return false
        projections(events)
      } catch { return false }
      const current = JSON.stringify(log)
      const unchanged = saved => saved === null ? !log.length && !prior : saved &&
        saved.sortitPriorV1 === prior && (!saved.gen || saved.gen === gen) && JSON.stringify(saved.events) === current
      if (!unchanged(load())) return false
      let exchange
      if (previous) {
        if (generation !== undefined || previous.log !== log || previous.gen !== gen || typeof previous.text !== 'string') return false
        try { if (aside.read() !== previous.text) return false } catch { return false }
        const target = readBackup(previous.text)
        if (target.error || target.incomplete || target.bad.length || target.photos || JSON.stringify(target.events) !== JSON.stringify(events)) return false
        if (log.length && JSON.stringify(events) !== current) {
          exchange = store.export()
          if (!validPrior(exchange)) return false
        }
      } else if (log.some(e => e.source !== 'example' || !String(e.id).startsWith('seed-'))) {
        let copy
        try {
          copy = aside.read()
        } catch { return false }
        const empty = copy === null
        if (empty) {
          try {
            if (!aside.keep()) { trouble = 'write'; return false }
            copy = aside.read()
          } catch { trouble = 'write'; return false }
        }
        if (typeof copy !== 'string') return false
        // An identical file replay still supersedes pending photo transfers.
        // A foreign generation also promises the previous log in the recovery menu.
        if (empty || generation !== undefined || JSON.stringify(events) !== current) {
          const recovery = readBackup(copy)
          if (recovery.error || recovery.incomplete || recovery.bad.length || JSON.stringify(recovery.events) !== current) return false
        }
      }
      // Leave a newly verified copy in place if the primary write fails.
      const next = generation ?? newId('g'), before = {}
      if (!unchanged(load(before)) || !save(events, next, before, exchange)) return false
      // The primary already holds both histories. Mirror only the selected legacy slot.
      if (exchange && validPrior(previous.text)) {
        try { aside.mirror?.(previous.text, exchange) } catch { /* the embedded copy remains authoritative */ }
      }
      log = events; gen = next; undoStack = []; changed(); return true
    },
    // events that reached another copy of the same log. Nothing is lost and nothing is written twice
    merge(events) { if (!Array.isArray(events) || load() === undefined) return 0; const have = new Set(log.map(e => e.id)), extra = events.filter(e => e && e.id && !have.has(e.id)); if (!extra.length) return 0; const t = e => e.at || e.received || ''; log = [...log, ...extra].map((e, i) => [e, i]).sort((a, b) => t(a[0]) < t(b[0]) ? -1 : t(a[0]) > t(b[0]) ? 1 : a[1] - b[1]).map(x => x[0]); save(); changed(); return extra.length },
    export: more => JSON.stringify({ format: 'sortit-log', version: 1, exported: now(), events: log, ...more }, null, 1)
  }
  return store
}

// The page holds one Web Lock per log. A reader stays on its opening snapshot
// until a fresh open acquires the lock. Do not release on visibility changes.
export async function createGuardedStore(storage, key, options = {}) {
  let reason = 'writer-unavailable', ready, release, done
  const granted = new Promise(resolve => { ready = resolve })
  const held = new Promise(resolve => { release = resolve })
  const revoke = () => {
    const owned = !reason
    reason ||= 'writer-unavailable'
    release()
    if (owned) options.onRelease?.()
  }
  try {
    const locks = options.locks === undefined ? globalThis.navigator?.locks : options.locks
    const settled = () => { revoke(); ready() }
    done = locks.request(key, { mode: 'exclusive', ifAvailable: true }, lock => {
      reason = lock ? null : 'writer-busy'
      ready()
      if (lock) return held
    }).then(settled, settled)
    await granted
  } catch { revoke() }

  const store = createStore({
    read: () => storage.read(),
    onUnreadable: revoke,
    write(text) {
      if (reason) throw new Error(reason)
      storage.write(text)
    }
  }, options)
  Object.defineProperties(store, {
    readOnly: { get: () => !!reason },
    lockReason: { get: () => reason }
  })
  store.releaseWriter = () => { revoke(); return done }
  // Check on every call, including handlers captured before release.
  const { send, undo, merge, replace, replaceSafely, sync } = store
  store.send = (...args) => reason
    ? { ok: false, saved: false, reason, receipts: [], ids: [] }
    : send.apply(store, args)
  store.undo = () => reason ? null : undo.call(store)
  store.merge = events => reason ? 0 : merge.call(store, events)
  store.replace = (...args) => reason ? false : replace.apply(store, args)
  store.replaceSafely = (...args) => !reason && replaceSafely.apply(store, args)
  store.sync = (...args) => { if (!reason) return sync.apply(store, args) }
  return store
}

// a file somebody gives us is checked event by event before it replaces anything
export function readBackup(text) {
  let data; try { data = JSON.parse(text) } catch { return { error: 'Это не файл sortit: внутри не JSON.' } }
  if (!supported(data) || data.sortitPriorV1 !== undefined) return { error: 'Не удалось прочитать записи.' }
  const list = Array.isArray(data) ? data : data && data.events; if (!Array.isArray(list)) return { error: 'В файле нет списка событий.' }
  try {
    const { events: log, receipts } = appendAll([], list, { strict: false }), bad = receipts.filter(r => r.reason).map(r => ({ id: r.event, reason: r.reason }))
    if (log.length && validBatch(log)) {
      projections(log)
      return { events: log, bad, ...(log.length !== list.length ? { incomplete: true } : {}), ...(data.photos && typeof data.photos === 'object' ? { photos: data.photos } : {}) }
    }
  } catch { /* A stream could not replay this backup. Keep the current home. */ }
  return { error: 'Ни одно событие из файла не подошло.' }
}
