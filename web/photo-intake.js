import {twins} from './twins.js'
import {newId} from './store.js'
import {guess} from './guess.js'
import {check,fold} from './valuation.js'
import {things} from './format.js'
import {tripBags,usable} from './unpack.js'

async function request(data,signal){
 const r=await fetch('/vision',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal,cache:'no-store'})
 const out=await r.json()
 if(!r.ok)throw Error(out.error||'Проверь подключение к Sortit.')
 return out
}
export async function preparePhoto(input){
 const files=Array.isArray(input)?input:[input]
 check(files.length>0&&files.length<=4,'Можно выбрать до четырёх фотографий разных вещей.')
 const many=files.length>1
 const cells=[],used=new Set()
 for(const file of files){
   check(file?.size>0&&file.size<=24*1024*1024,'Нужна фотография до 24 МБ.')
   check(['image/jpeg','image/png','image/webp','image/avif'].includes(file.type),'Подойдёт снимок JPEG, PNG, WebP или AVIF.')
   const img=await createImageBitmap(file,{imageOrientation:'from-image'}).catch(()=>null)
   check(img,'Не удалось открыть фото. Попробуй JPEG или PNG.')
   try{
     const edge=many?508:1024
     const scale=Math.min(1,edge/Math.max(img.width,img.height))
     const c=document.createElement('canvas')
     c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale))
     const ctx=c.getContext('2d',{alpha:false})
     ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height)
     ctx.imageSmoothingQuality='high'
     ctx.drawImage(img,0,0,c.width,c.height)
     if(many){
       const pixels=c.toDataURL('image/jpeg',0.8)
       check(!used.has(pixels),'Дважды выбрано одинаковое фото. Убери повтор.')
       used.add(pixels)
     }
     cells.push(c)
   }finally{img.close()}
 }
 const c=many?document.createElement('canvas'):cells[0]
 if(many){
   const w=Math.max(...cells.map(cell=>cell.width)),h=Math.max(...cells.map(cell=>cell.height))
   c.width=w*2+8;c.height=files.length===2?h:h*2+8
   const ctx=c.getContext('2d',{alpha:false})
   ctx.fillStyle='#22304a';ctx.fillRect(0,0,c.width,c.height)
   cells.forEach((cell,i)=>ctx.drawImage(cell,(i%2)*(w+8)+Math.floor((w-cell.width)/2),Math.floor(i/2)*(h+8)+Math.floor((h-cell.height)/2)))
 }
 const url=c.toDataURL('image/jpeg',0.8),body=url.split(',')[1]
 check(body&&body.length<2097152,'Не удалось подготовить фото. Попробуй другой кадр.')
 return {url,previews:many?[...used]:[url],body,width:c.width,height:c.height,frames:files.length,bytes:Math.floor(body.replace(/=+$/,'').length*3/4)}
}
export const recognizePhoto=(photo,signal)=>request({op:'analyze',body:photo.body,frames:photo.frames,confirmed:true},signal)
// Only this payload crosses the browser boundary. Never serialize originals or review rows.
export const recognizeCrop=(crop,signal)=>request({op:'analyze',body:crop.body,frames:1,crop:true,confirmed:true},signal)
let revision=0
async function draft(op,rows){
 const d=await request({op,rows,revision})
 revision=d.revision
 return d.rows
}
export const loadDraft=()=>draft('read')
export const saveDraft=rows=>draft('save',rows.map(r=>({...r,count:Number(r.count)})))
export const forgetDraft=()=>draft('clear')
const key=s=>fold(s).replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(/\s+/).sort().join(' ')
export function reviewRows(app,rows){
 const catalog=[...app.inv.items.values()].filter(i=>!i.retired)
 const names=new Map(catalog.map(i=>[key(i.label),i]))
 const seen=[]
 return rows.map((r,j)=>{
   const label=String(r.label??'').trim(),count=Number(r.count)
   if(!key(label)||label.length>120||/[\x00-\x1f\x7f]/.test(label))return {issue:'Уточни название',blocked:true}
   if(!Number.isInteger(count)||count<1||count>999)return {issue:'Количество от 1 до 999',blocked:true}
   const item=names.get(key(label))||app.inv.items.get(twins({label},catalog)[0]?.id)
   if(item)return {issue:'Уже есть похожая вещь · '+item.label,blocked:true}
   if(seen.some(i=>key(i.label)===key(label))||twins({label},seen).length)return {issue:'Повтор в этом кадре. Сверь количество.',blocked:true}
   if(r.selected)seen.push({id:'review-'+j,label})
   return {issue:r.uncertain?'Проверь по снимку':'',blocked:false}
 })
}
export function saveRows(app,rows,placeId){
 check(Array.isArray(rows)&&rows.length>0&&rows.length<=30,'Сначала проверь список.')
 const issues=reviewRows(app,rows)
 const selected=rows.filter((r,j)=>{
    if(r.selected)check(!issues[j].blocked,issues[j].issue)
    return r.selected
 })
 check(selected.length,'Отметь вещи, которые нужно добавить.')
 check(!placeId||usable(app.inv,placeId,tripBags(app.trips)),'Уточни выбранное место.')
 const events=selected.flatMap(r=>{
   const label=r.label.trim(),item=newId('i')
   return [{kind:'item.add',item,label,count:Number(r.count),...guess(label)},...(placeId?[{kind:'seen',item,place:placeId,source:'tap'}]:[])]
 })
 const n=selected.reduce((sum,r)=>sum+Number(r.count),0)
 check(app.send(events,'С фото добавлено · '+things(n),{guardUndo:true}),'Запись не подтверждена. Проверь список перед повтором.')
 return true
}
