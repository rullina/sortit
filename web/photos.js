// Pictures of things. They stay in this browser: not in the log and never sent anywhere. Only a backup file that the person saves holds them too.
import { useEffect, useState } from './ui.js'

const SIDE = 720, heard = new Set(), tell = () => heard.forEach(f => f())
const unavailable = 'Браузер не даёт хранить фото.', full = 'Не хватило места в браузере.'
const ask = r => new Promise((yes, no) => { r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error) })
let scope, unsubscribe, revision = 0
const current = s => s && s === scope && s.store.gen === s.gen
const read = db => db.transaction('photos', 'readonly').objectStore('photos')

// An item ID can be reused even within a generation after undoing its creation.
function owner(s, id) {
  if (!current(s)) return
  if (s.log !== s.store.log) {
    const { items, voided } = s.store.view.inv, owners = new Map()
    for (const e of s.store.log) if (e.kind === 'item.add' && !voided.has(e.id) && items.has(e.item) && !items.get(e.item).retired) {
      owners.set(e.item, owners.has(e.item) ? null : e.id)
    }
    s.owners = owners; s.log = s.store.log
  }
  return s.owners.get(id)
}
function forget(s, id) {
  const old = s.urls.get(id)
  if (old) { URL.revokeObjectURL(old.url); s.urls.delete(id) }
}
function show(s, id, event, blob) {
  if (!event || owner(s, id) !== event) return
  forget(s, id)
  if (blob) s.urls.set(id, { event, url: URL.createObjectURL(blob) })
}
async function keys(s, db) {
  // Old home/item strings have no generation. Leave their bytes for explicit recovery.
  return (await ask(read(db).getAllKeys())).filter(k => Array.isArray(k) && k.length === 4 &&
    k[0] === s.home && k[1] === s.gen && k[3] && owner(s, k[2]) === k[3])
}
async function load(s) {
  let db
  try {
    const r = indexedDB.open('sortit-photos', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('photos')
    db = await ask(r)
    const list = await keys(s, db)
    const blobs = await Promise.all(list.map(k => ask(read(db).get(k))))
    if (!current(s)) return db.close()
    list.forEach((k, i) => show(s, k[2], k[3], blobs[i]))
    s.db = db
  } catch {
    db?.close()
    for (const id of s.urls.keys()) forget(s, id)
    s.failedRead = !!db
  }
  if (current(s)) tell()
}
export function openPhotos(home, store = window.sortit) {
  unsubscribe?.()
  function reset() {
    if (scope) {
      scope.db?.close()
      for (const id of scope.urls.keys()) forget(scope, id)
    }
    scope = { home, store, gen: store.gen, revision: ++revision, urls: new Map(), edits: new Map(), writes: new Map(), imports: new Set(), version: 0, incomplete: 0 }
    scope.ready = load(scope)
    tell()
  }
  unsubscribe = store.subscribe(() => {
    if (!current(scope)) return reset()
    for (const [id, entry] of scope.urls) if (owner(scope, id) !== entry.event) forget(scope, id)
  })
  reset()
  return scope.ready
}
export const canKeep = () => !!(current(scope) && scope.db)
// Bind each rendered picker to one open home, generation and item creation.
export function photoTarget(id) {
  const event = owner(scope, id)
  return event && !scope.store.readOnly ? JSON.stringify([scope.revision, id, event]) : null
}
export function photoOf(id) {
  const entry = scope?.urls.get(id)
  return entry && owner(scope, id) === entry.event ? entry.url : null
}
export const photoCount = () => current(scope) ? scope.urls.size : 0
export function usePhotos() { const [, bump] = useState(0); useEffect(() => { const f = () => bump(n => n + 1); heard.add(f); return () => heard.delete(f) }, []) }
async function shrink(file) { // drawing it again also drops the place and time that a phone writes into a picture
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, SIDE / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); img.close()
  return new Promise((yes, no) => c.toBlob(b => b ? yes(b) : no(new Error('empty')), 'image/jpeg', 0.82))
}
// Reserve before decoding. A newer choice or removal cancels an older decode
// even if the newer attempt fails. Neither failure may erase the last saved image.
function reserve(s, id) {
  const event = owner(s, id)
  if (!event || s.store.readOnly) return
  const edit = { id, event }
  s.edits.set(id, edit)
  return edit
}
const latest = (s, edit) => edit && s.edits.get(edit.id) === edit && owner(s, edit.id) === edit.event

// A successful request can still be rolled back. Change the thumbnail only on commit.
async function write(s, edit, blob, active) {
  if (!latest(s, edit)) return unavailable
  // Wait only for an already submitted transaction, never for an older decode.
  const prior = s.writes.get(edit.id)
  if (prior) await prior
  if (!latest(s, edit)) return unavailable
  const task = commit(s, edit, blob, active)
  s.writes.set(edit.id, task)
  try { return await task } finally {
    if (s.writes.get(edit.id) === task) s.writes.delete(edit.id)
  }
}
async function commit(s, edit, blob, active) {
  // A storage event can arrive after a delayed picker or image decode.
  if (active && (!active() || s.store.sync() || s.store.trouble === 'read' || !active())) return unavailable
  if (!latest(s, edit) || !s.db || s.store.readOnly) return unavailable
  const { id, event } = edit
  try {
    await new Promise((yes, no) => {
      const tx = s.db.transaction('photos', 'readwrite'), box = tx.objectStore('photos')
      tx.oncomplete = yes; tx.onabort = no
      const key = [s.home, s.gen, id, event]
      if (blob) box.put(blob, key)
      else box.delete(key)
    })
  } catch { return full }
  if (owner(s, id) !== event) return unavailable
  s.version++
  show(s, id, event, blob); tell()
  return latest(s, edit) ? null : unavailable
}
export async function keepPhoto(id, file, active) {
  return save(scope, reserve(scope, id), file, active)
}
async function save(s, edit, file, active) {
  if (!latest(s, edit)) return unavailable
  await s.ready
  if (!latest(s, edit) || !s.db || s.store.readOnly) return unavailable
  let blob
  try { blob = await shrink(file) } catch { return 'Это не картинка, или браузер не умеет её открыть.' }
  return write(s, edit, blob, active)
}
export async function dropPhoto(id, active) {
  const s = scope
  return write(s, reserve(s, id), null, active)
}
export async function packPhotos(onIncomplete) {
  const s = scope, incomplete = s.incomplete
  await s.ready
  // The restored log is visible while its pictures are still decoding.
  while (current(s) && s.imports.size) await Promise.all(s.imports)
  const version = s.version
  if (!current(s) || s.failedRead) throw new Error('Photo read interrupted')
  if (incomplete !== s.incomplete) onIncomplete?.()
  if (!s.db) return {}
  const out = new Map()
  // Recheck disk for changes made in other tabs.
  for (const key of await keys(s, s.db)) {
    const blob = await ask(read(s.db).get(key))
    const value = await new Promise((yes, no) => {
      const r = new FileReader()
      r.onload = () => yes(r.result); r.onerror = r.onabort = no; r.readAsDataURL(blob)
    })
    if (owner(s, key[2]) !== key[3]) throw new Error('Photo owner changed')
    out.set(key[2], value)
  }
  if (!current(s) || version !== s.version) throw new Error('Photos changed during backup')
  return Object.fromEntries(out)
}
export const isPhoto = s => typeof s === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)
export async function unpackPhotos(all) {
  const s = scope
  if (!current(s)) return 0
  const task = restore(s, all)
  s.version++
  s.imports.add(task)
  try {
    const n = await task
    if (n !== Object.keys(all || {}).length) s.incomplete++
    return n
  } finally { s.imports.delete(task) }
}
async function restore(s, all) {
  let n = 0
  if (Array.isArray(all)) return n
  // A user can change the last item while the first picture is still decoding.
  const pending = Object.entries(all || {}).map(([id, value]) => [reserve(s, id), value])
  for (const [edit, value] of pending) {
    if (!current(s) || s.store.readOnly) break
    if (!latest(s, edit) || !isPhoto(value)) continue
    const [head, body] = value.split(',')
    let raw
    try { raw = atob(body) } catch { continue }
    const bytes = Uint8Array.from(raw, c => c.charCodeAt(0))
    if (!await save(s, edit, new Blob([bytes], { type: head.slice(5, head.indexOf(';')) }))) n++
  }
  return n
}
