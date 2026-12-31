// Pictures of things. They stay in this browser: not in the log and never sent anywhere. Only a backup file that the person saves holds them too.
import { useEffect, useState } from './ui.js'

const SIDE = 720; let base = null, prefix = ''; const urls = new Map(), heard = new Set(), tell = () => heard.forEach(f => f())
const ask = r => new Promise((yes, no) => { r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error) }), box = mode => base.transaction('photos', mode).objectStore('photos')
export async function openPhotos(home) { // no storage: the site works on, only without pictures
  prefix = home + '/'
  try { const r = indexedDB.open('sortit-photos', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); base = await ask(r); const keys = await ask(box('readonly').getAllKeys()); for (const k of keys) if (String(k).startsWith(prefix)) urls.set(k.slice(prefix.length), URL.createObjectURL(await ask(box('readonly').get(k)))) } catch { base = null }
  tell()
}
export const canKeep = () => !!base, photoOf = id => urls.get(id) || null
export function usePhotos() { const [, bump] = useState(0); useEffect(() => { const f = () => bump(n => n + 1); heard.add(f); return () => heard.delete(f) }, []) }
async function shrink(file) { // drawing it again also drops the place and time that a phone writes into a picture
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, SIDE / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); img.close()
  return new Promise((yes, no) => c.toBlob(b => b ? yes(b) : no(new Error('empty')), 'image/jpeg', 0.82))
}
export async function keepPhoto(id, file) { // null = kept, otherwise what went wrong
  if (!base) return 'Браузер не даёт хранить фото.'; let blob; try { blob = await shrink(file) } catch { return 'Это не картинка, или браузер не умеет её открыть.' }
  try { await ask(box('readwrite').put(blob, prefix + id)) } catch { return 'Не хватило места в браузере.' }
  if (urls.has(id)) URL.revokeObjectURL(urls.get(id)); urls.set(id, URL.createObjectURL(blob)); tell(); return null
}
export async function dropPhoto(id) { if (base) await ask(box('readwrite').delete(prefix + id)).catch(() => {}); if (urls.has(id)) URL.revokeObjectURL(urls.get(id)); urls.delete(id); tell() }
export const photoCount = () => urls.size
export async function packPhotos() { // for a backup file
  const out = {}; for (const id of urls.keys()) { const b = await ask(box('readonly').get(prefix + id)); if (b) out[id] = await new Promise((yes, no) => { const r = new FileReader(); r.onload = () => yes(r.result); r.onerror = () => no(r.error); r.readAsDataURL(b) }) }
  return out
}
export const isPhoto = s => typeof s === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)
export async function unpackPhotos(all) { // every picture is drawn again before it is kept, so a file can bring nothing but pictures
  let n = 0; for (const [id, s] of Object.entries(all || {})) if (isPhoto(s)) { const [head, body] = s.split(','), raw = atob(body), bytes = Uint8Array.from(raw, c => c.charCodeAt(0)); if (!await keepPhoto(id, new Blob([bytes], { type: head.slice(5, head.indexOf(';')) }))) n++ }
  return n
}
