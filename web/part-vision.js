import {check} from './valuation.js'
import {maxSize} from './passport/schema.js'

// Use the same boundary for the worker's reply and the browser response.
export const verdicts=Object.freeze(['possible','unlikely','unclear'])
const invalid='Не удалось прочитать результат сравнения. Сверь фото вручную.'
export function comparisonResult(value){
  const line=(s,max)=>typeof s==='string'&&s.length<=max&&/[а-яё]{2}/i.test(s)&&
    !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}<>@]|:\/\/|www\./iu.test(s)
  check(value&&Object.keys(value).length===3&&verdicts.includes(value.verdict)&&
    line(value.evidence,240)&&line(value.check,160),invalid,502)
  return {verdict:value.verdict,evidence:value.evidence.trim(),check:value.check.trim()}
}

// photoOf() uses an encoded key and may add a timestamp after replacement.
function photoPath(url){
  const match=typeof url==='string'&&/^\/photo\/([^/?#]+)(?:#\d+)?$/.exec(url)
  if(match){
    try{
      const id=decodeURIComponent(match[1])
      if(id.length<=240&&id!=='.'&&id!=='..'&&!/[/\\\p{Cc}]/u.test(id)&&encodeURIComponent(id)===match[1])
        return '/photo/'+match[1]
    }catch{}
  }
  throw Error('Выбери два снимка из карточек вещей.')
}

async function local(path,signal,options){
  try{return await fetch(path,{...options,mode:'same-origin',redirect:'error',cache:'no-store',signal})}
  catch{
    signal?.throwIfAborted()
    throw Error('Нет связи с Sortit. Проверь, открыто ли приложение.')
  }
}
async function validatePhoto(file){
  check(file instanceof Blob&&file.size>0&&file.size<=maxSize&&['image/jpeg','image/png'].includes(file.type),
    'Нужна фотография JPEG или PNG до 12 МБ.')
  const signature=file.type==='image/jpeg'?[255,216,255]:[137,80,78,71,13,10,26,10]
  const head=new Uint8Array(await file.slice(0,signature.length).arrayBuffer())
  check(signature.every((b,i)=>head[i]===b),'Не удалось прочитать фото. Выбери другой снимок.')
  return file
}

// Preview the immutable blob. Never fetch its URL again after consent.
export async function loadPartPhoto(url,signal){
  signal?.throwIfAborted()
  const response=await local(photoPath(url),signal)
  check(response.ok,'Фото не найдено. Открой карточку заново.')
  const file=await response.blob().catch(()=>null)
  signal?.throwIfAborted()
  const photo=await validatePhoto(file)
  signal?.throwIfAborted()
  return photo
}

export async function comparePhotos(leftUrl,rightUrl,signal){
  signal?.throwIfAborted()
  const paths=[photoPath(leftUrl),photoPath(rightUrl)]
  check(paths[0]!==paths[1],'Выбери разные фотографии.')
  const [left,right]=await Promise.all(paths.map(path=>loadPartPhoto(path,signal)))
  return comparePartBlobs(left,right,signal)
}

// Send only a re-encoded sheet of the two explicitly approved snapshots.
export async function comparePartBlobs(left,right,signal){
  signal?.throwIfAborted()
  check(left!==right,'Выбери разные фотографии.')
  const files=await Promise.all([left,right].map(validatePhoto))
  const {preparePhoto}=await import('./photo-intake.js')
  signal?.throwIfAborted()
  const {body}=await preparePhoto(files)
  signal?.throwIfAborted()
  const response=await local('/vision',signal,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({op:'compare',frames:2,confirmed:true,body})})
  const result=await response.json().catch(()=>null)
  signal?.throwIfAborted()
  check(response.ok,result?.error||'Не удалось сравнить фотографии.',response.status)
  return comparisonResult(result)
}
