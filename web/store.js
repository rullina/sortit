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

const projections = log => ({ inv: project(log), trips: foldTrips(log), kits: foldKits(log), gear: foldGear(log), care: foldCare(log), clothes: foldClothes(log), outfits: foldOutfits(log), supplies: foldSupplies(log) })

// storage: { read(): string | null, write(string) } and may throw
export function createStore(storage, { now = () => new Date().toISOString() } = {}) {
  let log = [], gen = newId('g'), view = null, trouble = null, undoStack = []; const listeners = new Set()
  // An unreadable log is not an empty home. Keep the fallback usable in memory.
  const load = (initial = false) => {
    try {
      const raw = storage.read(), data = raw == null ? null : JSON.parse(raw)
      if (raw != null) {
        if (!Array.isArray(data?.events) || data.events.some(e => !e?.id || !e.kind)) throw new Error('invalid log')
        if (initial) view = projections(data.events)
        else if (trouble === 'read') projections(data.events)
      }
      if (trouble === 'read') trouble = null
      return data
    } catch { trouble = 'read'; return undefined }
  }
  const save = (events = log, generation = gen) => {
    if (trouble === 'read') return false
    try { storage.write(JSON.stringify({ format: 'sortit-log', version: 1, gen: generation, events })); trouble = null; return true } catch { trouble = 'write'; return false }
  }
  const changed = () => { view = null; for (const f of listeners) f() }
  const first = load(true); if (first) { log = first.events; gen = first.gen || gen }
  const store = {
    fresh: !first,
    // gen names one life of the log: starting over or restoring a copy begins a new one
    get log() { return log }, get gen() { return gen }, get trouble() { return trouble },
    get view() { return view ||= projections(log) },
    subscribe(f) { listeners.add(f); return () => listeners.delete(f) },
    // All or nothing: a group of events that belong to one action is accepted together
    send(list, note) {
      const events = (Array.isArray(list) ? list : [list]).map(e => ({ id: newId('e'), received: now(), ...e }))
      this.sync(false); const { events: next, receipts } = appendAll(log, events), bad = receipts.find(r => r.reason); if (bad) return { ok: false, reason: bad.reason, receipts, saved: false }
      log = next; const saved = save(), ids = receipts.filter(r => r.status === 'accepted').map(r => r.event)
      if (ids.length && !events.every(e => e.kind === 'void')) undoStack.push({ ids, note }); changed()
      return { ok: true, receipts, saved, ids }
    },
    get undoable() { return undoStack.at(-1) || null },
    undo() { const last = undoStack.pop(); if (!last) return null; const r = this.send(last.ids.map(of => ({ kind: 'void', of }))); return r.ok ? last : null },
    // another tab may have written meanwhile: keep the union, by id
    sync(tell = true) { const saved = load(); if (!saved) return; if (saved.gen && saved.gen !== gen) { gen = saved.gen; log = saved.events; undoStack = []; view = null; if (tell) changed(); return } const other = saved.events, have = new Set(log.map(e => e.id)), extra = other.filter(e => !have.has(e.id)); if (extra.length) { const theirs = new Set(other.map(e => e.id)); log = [...other, ...log.filter(e => !theirs.has(e.id))]; view = null; if (tell) changed() } },
    replace(events, as = newId('g')) { log = events; gen = as; undoStack = []; save(); changed() },
    // Menu replacements need both the promised recovery copy and a durable new log.
    replaceSafely(events, aside, next = newId('g')) {
      try { projections(events) } catch { return false }
      const saved = load()
      if (saved === undefined || (saved?.gen && saved.gen !== gen)) return false
      if (saved && JSON.stringify(saved.events) !== JSON.stringify(log)) return false
      const keep = log.some(e => !String(e.id).startsWith('seed-')), previous = keep && aside.read()
      if (keep && !aside.keep()) { trouble = 'write'; return false }
      if (!save(events, next)) { if (keep) aside.put(previous); return false }
      log = events; gen = next; undoStack = []; changed(); return true
    },
    // events that reached another copy of the same log. Nothing is lost and nothing is written twice
    merge(events) { const have = new Set(log.map(e => e.id)), extra = events.filter(e => e && e.id && !have.has(e.id)); if (!extra.length) return 0; const t = e => e.at || e.received || ''; log = [...log, ...extra].map((e, i) => [e, i]).sort((a, b) => t(a[0]) < t(b[0]) ? -1 : t(a[0]) > t(b[0]) ? 1 : a[1] - b[1]).map(x => x[0]); save(); changed(); return extra.length },
    export: more => JSON.stringify({ format: 'sortit-log', version: 1, exported: now(), events: log, ...more }, null, 1)
  }
  return store
}
// a file somebody gives us is checked event by event before it replaces anything
export function readBackup(text) {
  let data; try { data = JSON.parse(text) } catch { return { error: 'Это не файл sortit: внутри не JSON.' } }
  const list = Array.isArray(data) ? data : data && data.events; if (!Array.isArray(list)) return { error: 'В файле нет списка событий.' }
  try {
    const { events: log, receipts } = appendAll([], list, { strict: false }), bad = receipts.filter(r => r.reason).map(r => ({ id: r.event, reason: r.reason }))
    if (log.length) {
      projections(log)
      return { events: log, bad, ...(data.photos && typeof data.photos === 'object' ? { photos: data.photos } : {}) }
    }
  } catch { /* A stream could not replay this backup. Keep the current home. */ }
  return { error: 'Ни одно событие из файла не подошло.' }
}
