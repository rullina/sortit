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

// storage: { read(): string | null, write(string) } and may throw
export function createStore(storage, { now = () => new Date().toISOString() } = {}) {
  let pending = null
  const persist = writable => {
    const saved = writable && save()
    pending = saved ? null : gen
    return saved
  }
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
      const writable = this.sync(false)
      if (writable === null) return { ok: false, reason: 'generation-changed', receipts: [], saved: false }
      const { events: next, receipts } = appendAll(log, events), bad = receipts.find(r => r.reason); if (bad) return { ok: false, reason: bad.reason, receipts, saved: false }
      log = next; const saved = persist(writable), ids = receipts.filter(r => r.status === 'accepted').map(r => r.event)
      if (ids.length && !events.every(e => e.kind === 'void')) undoStack.push({ ids, note }); changed()
      return { ok: true, receipts, saved, ids }
    },
    get undoable() { return undoStack.at(-1) || null },
    undo() {
      const before = gen, last = undoStack.pop()
      if (!last) return null
      const r = this.send(last.ids.map(of => ({ kind: 'void', of })))
      if (!r.ok && before === gen) undoStack.push(last)
      return r.ok ? last : null
    },
    // Storage notifications may arrive after the next write. Read the current generation
    // first, then use the notice to rescue a write whose tab has already closed.
    // null rejects a stale action, false permits only an in-memory edit.
    sync(tell = true, value) {
      const previous = trouble, saved = load()
      if (!saved) return trouble !== 'read'
      if (saved.gen && saved.gen !== gen) {
        // Keep failed edits exportable in this tab, isolated from the new home.
        if (pending === gen) { trouble = 'write'; return null }
        gen = saved.gen; log = saved.events; undoStack = []; changed(); return null
      }
      let notice
      if (value) { try { notice = JSON.parse(value) } catch { /* rely on the current log */ } }
      const disk = saved.events
      let byId = new Map(disk.map(e => [e.id, e]))
      const add = (target, events) => {
        for (const e of events) {
          const old = target.get(e.id)
          if (!old) target.set(e.id, e)
          else if (JSON.stringify(old) !== JSON.stringify(e) && appendAll([old], [e]).receipts[0].reason) return false
        }
        return true
      }
      // A conflicting ID cannot represent both reports. Preserve each copy separately.
      if (!add(byId, log)) {
        pending = gen; trouble = 'write'
        if (tell && previous !== trouble) changed()
        return false
      }
      if (notice?.gen === gen && saved.gen === gen && Array.isArray(notice.events) &&
          notice.events.every(e => e?.id && e.kind)) {
        const union = new Map(byId)
        if (add(union, notice.events)) byId = union
      }
      // Disk order breaks ties, including when every ID is already present locally.
      // Only a missing ID warrants a write. send() writes its own union once.
      const next = [...byId.values()], different = log.length !== next.length || log.some((e, i) => e.id !== next[i].id || e.received !== next[i].received)
      if (different) { log = next; view = null }
      if (next.length > disk.length) {
        if (tell) persist(true)
      } else if (pending === gen) { pending = null; trouble = null }
      if (tell && (different || previous !== trouble)) changed()
      return true
    },
    replace(events, as = newId('g')) { log = events; gen = as; undoStack = []; save(); changed() },
    // events that reached another copy of the same log. Nothing is lost and nothing is written twice
    merge(events) {
      if (!this.sync()) return 0
      const have = new Set(log.map(e => e.id)), extra = events.filter(e => e && e.id && !have.has(e.id))
      if (!extra.length) return 0
      const t = e => e.at || e.received || ''
      log = [...log, ...extra].map((e, i) => [e, i]).sort((a, b) => t(a[0]) < t(b[0]) ? -1 : t(a[0]) > t(b[0]) ? 1 : a[1] - b[1]).map(x => x[0])
      persist(true); changed(); return extra.length
    },
    export: more => JSON.stringify({ format: 'sortit-log', version: 1, exported: now(), events: log, ...more }, null, 1)
  }
  return store
}
// a file somebody gives us is checked event by event before it replaces anything
export function readBackup(text) {
  let data; try { data = JSON.parse(text) } catch { return { error: 'Это не файл sortit: внутри не JSON.' } }
  const list = Array.isArray(data) ? data : data && data.events; if (!Array.isArray(list)) return { error: 'В файле нет списка событий.' }
  const { events: log, receipts } = appendAll([], list, { strict: false }), bad = receipts.filter(r => r.reason).map(r => ({ id: r.event, reason: r.reason }))
  return log.length ? { events: log, bad, ...(data.photos && typeof data.photos === 'object' ? { photos: data.photos } : {}) } : { error: 'Ни одно событие из файла не подошло.' }
}
