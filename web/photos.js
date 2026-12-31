// Personal photos live in the same SQLite file as the inventory.
import {request,as64,warning} from './passport/db.js'
const personal=typeof document!=='undefined'&&document.documentElement.hasAttribute('data-personal')
const imagePath=id=>'/photo/'+encodeURIComponent(id)
async function loadPersonal(){
 const ids=await request('/photo-list')
 for(const id of ids)urls.set(id,imagePath(id))
 try {
  // Only read this profile. Remove the old copy after a byte-for-byte round trip.
  const opening=indexedDB.open('sortit-photos',1)
  opening.onupgradeneeded=()=>opening.result.createObjectStore('photos')
  base=await ask(opening)
  const keys=await ask(box('readonly').getAllKeys())
  for(const k of keys){
   if(typeof k!=='string'||!k.startsWith(prefix))continue
   const id=k.slice(prefix.length)
   try{
    const blob=await ask(box('readonly').get(k)),body=await as64(blob)
    await request('/passport',{op:'photo',import:true,id,body})
    const back=await fetch(imagePath(id),{cache:'no-store'})
    if(!back.ok||body!==await as64(await back.blob()))throw Error('Не удалось проверить фото.')
    urls.set(id,imagePath(id))
    const current=await ask(box('readonly').get(k))
    if(current&&await as64(current)===body)await ask(box('readwrite').delete(k))
   }catch{warning('Не все фото удалось перенести. Непроверенные оригиналы оставлены в браузере.')}
  }
  base.close()
 }catch{warning('Не удалось проверить старые фото в браузере. Новые фотографии сохраняются в базе.')}
 tell()
}
import { useEffect, useState } from './ui.js'

const SIDE = 720; let base = null, prefix = ''; const urls = new Map(), heard = new Set(), tell = () => heard.forEach(f => f())
const ask = r => new Promise((yes, no) => { r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error) }), box = mode => base.transaction('photos', mode).objectStore('photos')
export async function openPhotos(home) { // no storage: the site works on, only without pictures
  prefix = home + '/'
  if(personal)return loadPersonal().catch(()=>warning('Не удалось получить список фото. Обновите страницу.'))
  try { const r = indexedDB.open('sortit-photos', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); base = await ask(r); const keys = await ask(box('readonly').getAllKeys()); for (const k of keys) if (String(k).startsWith(prefix)) urls.set(k.slice(prefix.length), URL.createObjectURL(await ask(box('readonly').get(k)))) } catch { base = null }
  tell()
}
export const canKeep = () => personal||!!base, photoOf = id => urls.get(id) || null
export function usePhotos() { const [, bump] = useState(0); useEffect(() => { const f = () => bump(n => n + 1); heard.add(f); return () => heard.delete(f) }, []) }
export async function shrink(file) { // drawing it again also drops the place and time that a phone writes into a picture
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, SIDE / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); img.close()
  return new Promise((yes, no) => c.toBlob(b => b ? yes(b) : no(new Error('empty')), 'image/jpeg', 0.82))
}
export async function keepPhoto(id, file) { // null = kept, otherwise what went wrong
  if (!personal&&!base) return 'Браузер не даёт хранить фото.'; let blob; try { blob = await shrink(file) } catch { return 'Это не картинка, или браузер не умеет её открыть.' }
  if(personal){
    try{await request('/passport',{op:'photo',id,body:await as64(blob)})}
    catch(e){return e.message||'Фото не записано.'}
  } else try { await ask(box('readwrite').put(blob, prefix + id)) } catch { return 'Не хватило места в браузере.' }
  if (urls.has(id)) URL.revokeObjectURL(urls.get(id))
  urls.set(id,personal?imagePath(id)+'#'+Date.now():URL.createObjectURL(blob)); tell(); return null
}
export async function dropPhoto(id) { if(personal)await request('/passport',{op:'photo',id,remove:true});else if (base) await ask(box('readwrite').delete(prefix + id)).catch(() => {}); if (urls.has(id)) URL.revokeObjectURL(urls.get(id)); urls.delete(id); tell() }
export async function refreshPhotos(){
 if(!personal)return
 const keys=new Set(await request('/photo-list'))
 for(const key of urls.keys())if(!keys.has(key))urls.delete(key)
 for(const key of keys)urls.set(key,imagePath(key))
 tell()
}
export function registerPhoto(key) { urls.set(key,imagePath(key));tell() }
// Build a cover lookup once per list update, even for cards with extra photos only.
export function photoCovers() {
 const covers=new Map()
 for(const [key,url] of urls){
   if(key.startsWith('extra:')){
     const id=key.slice(6,-65)
     if(!covers.has(id)) covers.set(id,url)
   } else covers.set(key,url)
 }
 return covers
}
export function photoKeys(id){return [...urls.keys()].filter(key=>key===id||(key.startsWith('extra:')&&key.slice(6,-65)===id))}
export async function attachPhoto(id,body){
  const {key}=await request('/passport',{op:'photo',id,body,attach:true})
  registerPhoto(key)
}
export const photoCount = () => urls.size
export async function packPhotos() { // for a backup file
  const out = {}; for (const id of urls.keys()) { const b = personal ? await fetch(imagePath(id)).then(r=>{if(!r.ok)throw Error('Фото не найдено');return r.blob()}) : await ask(box('readonly').get(prefix + id)); if (b) out[id] = await new Promise((yes, no) => { const r = new FileReader(); r.onload = () => yes(r.result); r.onerror = () => no(r.error); r.readAsDataURL(b) }) }
  return out
}
export const isPhoto = s => typeof s === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)
export async function unpackPhotos(all) { // every picture is drawn again before it is kept, so a file can bring nothing but pictures
  let n = 0; for (const [id, s] of Object.entries(all || {})) if (isPhoto(s)) { const [head, body] = s.split(','), raw = atob(body), bytes = Uint8Array.from(raw, c => c.charCodeAt(0)); if (!await keepPhoto(id, new Blob([bytes], { type: head.slice(5, head.indexOf(';')) }))) n++ }
  return n
}
