// One log for the whole site. Every module reads its own projection of it, nothing else is stored about belongings.
import { append, project } from '../inventory/index.js'
import { fold as foldTrips, foldKits } from '../trips/index.js'
import { fold as foldGear } from '../equipment/index.js'
import { fold as foldCare } from '../care/index.js'

export const KEY = 'sortit.log.v1'
let counter = 0
export const newId = p => `${p}-${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`

// storage: { read(): string | null, write(string) } and may throw
export function createStore(storage, { now = () => new Date().toISOString() } = {}) {
  let log = [], view = null, trouble = null, undoStack = []; const listeners = new Set()
  const load = () => { try { const raw = storage.read(); const data = raw ? JSON.parse(raw) : null; return data && Array.isArray(data.events) ? data.events : null } catch (e) { trouble = 'read'; return null } }
  const save = () => { try { storage.write(JSON.stringify({ format: 'sortit-log', version: 1, events: log })); trouble = null; return true } catch { trouble = 'write'; return false } }
  const changed = () => { view = null; for (const f of listeners) f() }
  const first = load(); if (first) log = first
  const store = {
    fresh: !first,
    get log() { return log }, get trouble() { return trouble },
    get view() { return view ||= { inv: project(log), trips: foldTrips(log), kits: foldKits(log), gear: foldGear(log), care: foldCare(log) } },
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
    sync(tell = true) { const other = load(); if (!other) return; const have = new Set(log.map(e => e.id)), extra = other.filter(e => !have.has(e.id)); if (extra.length) { log = [...other, ...log.filter(e => !other.some(o => o.id === e.id))]; view = null; if (tell) changed() } },
    replace(events) { log = events; undoStack = []; save(); changed() },
    export: () => JSON.stringify({ format: 'sortit-log', version: 1, exported: now(), events: log }, null, 1)
  }
  return store
}
// a file somebody gives us is checked event by event before it replaces anything
export function readBackup(text) {
  let data; try { data = JSON.parse(text) } catch { return { error: 'Это не файл sortit: внутри не JSON.' } }
  const list = Array.isArray(data) ? data : data && data.events; if (!Array.isArray(list)) return { error: 'В файле нет списка событий.' }
  let log = []; const bad = []
  for (const e of list) { const r = append(log, e); if (r.status === 'accepted') log = r.events; else if (r.status !== 'duplicate') bad.push({ id: e && e.id, reason: r.reason }) }
  return log.length ? { events: log, bad } : { error: 'Ни одно событие из файла не подошло.' }
}
