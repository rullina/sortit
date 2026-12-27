// One log for the whole site. Every module reads its own projection of it, nothing else is stored about belongings.
import { append, project } from '../inventory/index.js'
import { fold as foldTrips, foldKits } from '../trips/index.js'
import { fold as foldGear } from '../equipment/index.js'
import { fold as foldCare } from '../care/index.js'
import { foldClothes } from '../care/clothes.js'
import { foldSupplies } from '../care/supplies.js'
import { foldOutfits } from '../care/outfits.js'

export const KEY = 'sortit.log.v1'
let counter = 0
export const newId = p => `${p}-${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`

// storage: { read(): string | null, write(string) } and may throw
export function createStore(storage, { now = () => new Date().toISOString() } = {}) {
  let log = [], gen = newId('g'), view = null, trouble = null, undoStack = []; const listeners = new Set()
  const load = () => { try { const raw = storage.read(); const data = raw ? JSON.parse(raw) : null; return data && Array.isArray(data.events) ? data : null } catch (e) { trouble = 'read'; return null } }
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
      this.sync(false); let next = log; const receipts = []
      for (const e of events) { const r = append(next, e); receipts.push(r); if (r.status !== 'accepted' && r.status !== 'duplicate') return { ok: false, reason: r.reason, receipts, saved: false }; next = r.events }
      log = next; const saved = save(), ids = receipts.filter(r => r.status === 'accepted').map(r => r.event)
      if (ids.length && !events.every(e => e.kind === 'void')) undoStack.push({ ids, note }); changed()
      return { ok: true, receipts, saved, ids }
    },
    get undoable() { return undoStack.at(-1) || null },
    undo() { const last = undoStack.pop(); if (!last) return null; const r = this.send(last.ids.map(of => ({ kind: 'void', of }))); return r.ok ? last : null },
    // another tab may have written meanwhile: keep the union, by id
    sync(tell = true) { const saved = load(); if (!saved) return; if (saved.gen && saved.gen !== gen) { gen = saved.gen; log = saved.events; undoStack = []; view = null; if (tell) changed(); return } const other = saved.events, have = new Set(log.map(e => e.id)), extra = other.filter(e => !have.has(e.id)); if (extra.length) { log = [...other, ...log.filter(e => !other.some(o => o.id === e.id))]; view = null; if (tell) changed() } },
    replace(events, as = newId('g')) { log = events; gen = as; undoStack = []; save(); changed() },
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
  let log = []; const bad = []
  for (const e of list) { const r = append(log, e); if (r.status === 'accepted') log = r.events; else if (r.status !== 'duplicate') bad.push({ id: e && e.id, reason: r.reason }) }
  return log.length ? { events: log, bad, ...(data.photos && typeof data.photos === 'object' ? { photos: data.photos } : {}) } : { error: 'Ни одно событие из файла не подошло.' }
}
