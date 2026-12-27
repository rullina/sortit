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

// storage: { read(): string | null, write(string) } and may throw
export function createStore(storage, { now = () => new Date().toISOString() } = {}) {
  let log = [], gen = newId('g'), view = null, trouble = null, undoStack = []; const listeners = new Set()
  const load = () => {
    try {
      const raw = storage.read()
      if (raw == null) return null
      const data = JSON.parse(raw)
      if (supported(data) && Array.isArray(data.events)) return data
    } catch { /* refuse an unreadable primary just like an unsupported one */ }
    trouble = 'read'
    storage.onUnreadable?.()
    return undefined
  }
  const save = () => { try { storage.write(JSON.stringify({ format: 'sortit-log', version: 1, gen, events: log })); trouble = null; return true } catch { trouble = 'write'; return false } }
  const changed = () => { view = null; for (const f of listeners) f() }
  const first = load(); if (first) { log = first.events; gen = first.gen || gen }
  const store = {
    fresh: !first,
    // gen names one life of the log: starting over or restoring a copy begins a new one
    get log() { return log }, get gen() { return gen }, get trouble() { return trouble },
    get view() { return view ||= { inv: project(log), trips: foldTrips(log), kits: foldKits(log), gear: foldGear(log), care: foldCare(log), clothes: foldClothes(log), outfits: foldOutfits(log), supplies: foldSupplies(log) } },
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
    undo() { const last = undoStack.pop(); if (!last) return null; const r = this.send(last.ids.map(of => ({ kind: 'void', of }))); if (r.reason === 'unreadable-log') undoStack.push(last); return r.ok ? last : null },
    // another tab may have written meanwhile: keep the union, by id
    sync(tell = true) { const saved = load(); if (saved === undefined) return false; if (!saved) return; if (saved.gen && saved.gen !== gen) { gen = saved.gen; log = saved.events; undoStack = []; view = null; if (tell) changed(); return } const other = saved.events, have = new Set(log.map(e => e.id)), extra = other.filter(e => !have.has(e.id)); if (extra.length) { const theirs = new Set(other.map(e => e.id)); log = [...other, ...log.filter(e => !theirs.has(e.id))]; view = null; if (tell) changed() } },
    replace(events, as = newId('g'), keep) {
      // Check before touching either the recovery slot or the primary.
      if (!Array.isArray(events) || load() === undefined) return false
      keep?.()
      log = events; gen = as; undoStack = []; save(); changed()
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
  const { send, undo, merge, replace, sync } = store
  store.send = (...args) => reason
    ? { ok: false, saved: false, reason, receipts: [], ids: [] }
    : send.apply(store, args)
  store.undo = () => reason ? null : undo.call(store)
  store.merge = events => reason ? 0 : merge.call(store, events)
  store.replace = (...args) => reason ? false : replace.apply(store, args)
  store.sync = (...args) => { if (!reason) return sync.apply(store, args) }
  return store
}

// a file somebody gives us is checked event by event before it replaces anything
export function readBackup(text) {
  let data; try { data = JSON.parse(text) } catch { return { error: 'Это не файл sortit: внутри не JSON.' } }
  if (!supported(data)) return { error: 'Не удалось прочитать записи.' }
  const list = Array.isArray(data) ? data : data && data.events; if (!Array.isArray(list)) return { error: 'В файле нет списка событий.' }
  const { events: log, receipts } = appendAll([], list, { strict: false }), bad = receipts.filter(r => r.reason).map(r => ({ id: r.event, reason: r.reason }))
  return log.length ? { events: log, bad, ...(data.photos && typeof data.photos === 'object' ? { photos: data.photos } : {}) } : { error: 'Ни одно событие из файла не подошло.' }
}
