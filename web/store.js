// One log for the whole site. Every module reads its own projection of it, nothing else is stored about belongings.
import { appendAll, fitMessage, partReferences, project, staleFit } from '../inventory/index.js'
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
    send(list, note, options, undoing=false) {
      const events = (Array.isArray(list) ? list : [list]).map(e => ({ id: newId('e'), received: now(), ...e }))
      if (!undoing) this.sync(false) // undo already synced and checked dependencies at this revision
      if (staleFit(log, events)) { changed(); return { ok:false, reason:'stale-fit', message:fitMessage('stale-fit'), saved:false } }
      const { events: next, receipts } = appendAll(log, events), bad = receipts.find(r => r.reason)
      if (bad) {
        const message = fitMessage(bad.reason)
        return { ok: false, reason: bad.reason, ...(message && {message}), receipts, saved: false }
      }
      if (storage.commit) {
        try { storage.commit(next.slice(log.length), log.length, options) }
        catch (e) { return {ok:false, reason:'commit', message:e.message, saved:false} }
      }
      log = next; const saved = storage.commit ? true : save(), ids = receipts.filter(r => r.status === 'accepted').map(r => r.event)
      if(ids.length && !undoing && !events.every(e=>e.kind==='void')){
        const createsPlace=events.some(e=>e.kind==='place.add'||e.kind==='item.add'||e.partOf||e.notFor||e.transfer||e.mystery!==undefined)
        undoStack.push({ids,note,guard:!!((storage.commit&&createsPlace)||options?.guardUndo),end:log.length})
      }else if(ids.length && !undoing && storage.commit){
        const retired=events.length===1&&log.find(e=>e.id===events[0].of&&e.kind==='item.retire')
        if(retired)undoStack.push({ids,note,restore:retired.item,guard:true,end:log.length})
        else undoStack=[]
      }
      changed()
      return { ok: true, receipts, saved, ids }
    },
    get undoable() { return undoStack.at(-1) || null },
    undoError:'',
    undo(){
      this.undoError=''
      this.sync()
      const last=undoStack.at(-1)
      if(!last)return null
      // A second window may have reused a box, moved its contents or changed its address.
      if(last.guard){
        const bound=log.slice(last.end),voided=new Set(bound.filter(e=>e.kind==='void').map(e=>e.of))
        const ids=new Set(last.ids),places=new Set(),items=new Set(last.restore?[last.restore]:[])
        for(const e of log)if(ids.has(e.id)){
          if(e.item)items.add(e.item)
          if(e.kind==='place.add'||e.kind==='place.edit'||e.kind==='place.move'||e.kind==='box.review')places.add(e.place)
          if(e.kind==='box.review')for(const item of e.checked)items.add(item)
        }
        if(bound.some(e=>!voided.has(e.id)&&(ids.has(e.of)||items.has(e.item)||items.has(e.to)||
          (e.kind==='item.add'||e.kind==='item.edit')&&partReferences(e).some(id=>items.has(id))||
          [e.place,e.parent,e.to,e.home,e.bag,e.zone].some(id=>places.has(id))))){
          this.undoError='Записи изменились. Сверь вещи перед новой правкой.'
          return null
        }
      }
      const r=this.send(last.restore?[{kind:'item.retire',item:last.restore}]:last.ids.map(of=>({kind:'void',of})),undefined,undefined,true)
      if(r.ok)undoStack.pop()
      else this.undoError=r.message||'Не удалось отменить изменение. Сверь записи.'
      return r.ok?last:null
    },
    async refresh() {
      if (storage.refresh) await storage.refresh()
      this.sync()
    },
    // another tab may have written meanwhile: keep the union, by id
    sync(tell = true) { const saved = load(); if (!saved) return; if (saved.gen && saved.gen !== gen) { gen = saved.gen; log = saved.events; undoStack = []; view = null; if (tell) changed(); return } const other = saved.events, have = new Set(log.map(e => e.id)), extra = other.filter(e => !have.has(e.id)); if (extra.length) { const theirs = new Set(other.map(e => e.id)); log = [...other, ...log.filter(e => !theirs.has(e.id))]; view = null; if (tell) changed() } },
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
  const { events: log, receipts } = appendAll([], list, { strict: false }), bad = receipts.filter(r => r.reason).map(r => ({ id: r.event, reason: r.reason }))
  return log.length ? { events: log, bad, ...(data.photos && typeof data.photos === 'object' ? { photos: data.photos } : {}) } : { error: 'Ни одно событие из файла не подошло.' }
}
