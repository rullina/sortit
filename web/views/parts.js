import { html, useApp, useEffect, useRef, useState, Modal, Btn, Icon } from '../ui.js'
import { active, candidates, decide, relatedIds, setMystery } from '../parts.js'
import { photoKeys, photoOf, photoCovers, usePhotos } from '../photos.js'
import { comparePartBlobs, loadPartPhoto } from '../part-vision.js'
import { locate } from '../../inventory/index.js'
import { fold } from '../valuation.js'

const firstPhoto = id => photoOf(id) || photoOf(photoKeys(id)[0])
const place = (app,id) => {
  const loc=locate(app.inv,id)
  return loc?.doubt ? 'Место нужно проверить' : app.path(loc?.place) || 'Место не записано'
}
const title = item => [item.label,item.model].filter(Boolean).join(' · ')
function Thumb({item}) {
  const url=firstPhoto(item.id)
  return html`<span class="pt-thumb">${url ? html`<img src=${url} alt="" loading="lazy"/>` : html`<${Icon} n="box" s=${20}/>`}</span>`
}

export function PartCard({item}) {
  const app=useApp(), {inv}=app
  usePhotos()
  const related=relatedIds(inv,item.id)
  const unknown=item.mystery
  const covers=photoCovers()
  const hint=(unknown || [...inv.items.values()].some(i=>i.mystery&&!i.retired)) &&
    candidates(inv,item.id,!!unknown,id=>covers.has(id)).find(r=>!r.dismissed && (unknown ? !r.other.mystery : r.other.mystery) && (r.weight>0||r.photos))
  const open=selected=>app.setDialog({type:'parts',id:item.id,selected})
  return html`<div class="pt-card">
    ${unknown&&html`<b class="pt-unknown">Неопознанная деталь</b>`}
    ${hint && html`<button type="button" class="pt-option" onClick=${()=>open(hint.other.id)}>
      <${Thumb} item=${hint.other}/><span><small>${hint.reason || 'Два фото для сравнения'}</small>
      <b>Сверить · ${hint.other.label}</b></span><${Icon} n="right" s=${15}/></button>`}
    <button class="pt-action" onClick=${()=>open()}><${Icon} n="link" s=${17}/>
      ${unknown ? 'От чего эта хрень?' : related.length ? 'Связи вещей · '+related.length : 'Связать с вещью'}<${Icon} n="right" s=${15}/></button>
    <button class="pt-action" onClick=${()=>app.setDialog({type:'transfer',id:item.id})}><${Icon} n="bag" s=${17}/>Что останется без пары?<${Icon} n="right" s=${15}/></button>
  </div>`
}

function Gallery({item,role,chosen,choose,preview,busy,onClose}) {
  const app=useApp(),keys=photoKeys(item.id)
  return html`<div class="pt-side">
    <small>${role}</small>
    ${preview ? html`<img class="pt-photo" src=${preview} alt=${role+' · '+item.label}/>` :
      html`<div class="pt-photo">${keys.length ? 'Загружаю фото…' : 'Нет фото'}</div>`}
    <b>${title(item)}</b><small>${place(app,item.id)}</small>
    ${keys.length>1&&html`<select aria-label=${role+' · снимок'} disabled=${busy} value=${chosen} onChange=${e=>choose(e.target.value)}>
      ${keys.map((k,i)=>html`<option value=${k}>Фото ${i+1} из ${keys.length}</option>`)}
    </select>`}
    ${!keys.length&&html`<button class="link" onClick=${()=>{onClose();app.select({item:item.id},true)}}>К карточке для фото</button>`}
  </div>`
}

function PairCheck({row,back,onClose,revision}) {
  const {part,device}=row
  const [left,chooseLeft]=useState(()=>photoKeys(part.id)[0]), [right,chooseRight]=useState(()=>photoKeys(device.id)[0])
  const a=photoOf(left),b=photoOf(right)
  return html`<${Compare} key=${JSON.stringify([a,b])} ...${{row,a,b,left,right,chooseLeft,chooseRight,back,onClose,revision}}/>`
}

function Compare({row,a,b,left,right,chooseLeft,chooseRight,back,onClose,revision}) {
  const app=useApp(), {part,device}=row
  const [shots,setShots]=useState([]), [error,fail]=useState(''), [busy,setBusy]=useState(false),[answer,show]=useState(null)
  const ctl=useRef(), head=useRef()
  // Bind the visible previews and the outgoing request to the same two immutable snapshots.
  useEffect(()=>{
    const loader=new AbortController(), urls=[]
    head.current?.focus()
    Promise.all([a,b].map(url=>url?loadPartPhoto(url,loader.signal):null)).then(files=>{
      if (loader.signal.aborted) return
      setShots(files.map(file=>{
        if (!file) return null
        const url=URL.createObjectURL(file)
        urls.push(url)
        return {file,url}
      }))
    }).catch(()=>{if(!loader.signal.aborted)fail('Фото не загрузилось. Проверь карточки или сравни вещи вручную.')})
    return ()=>{loader.abort();ctl.current?.abort();urls.forEach(url=>URL.revokeObjectURL(url))}
  },[])
  async function compare() {
    if (ctl.current || !shots[0] || !shots[1]) return
    const request=ctl.current=new AbortController()
    setBusy(true);fail('')
    try {
      const result=await comparePartBlobs(shots[0].file,shots[1].file,request.signal)
      if (!request.signal.aborted) show(result)
    } catch(e) { if(!request.signal.aborted)fail(e.message || 'Не удалось сравнить фото.') }
    finally { if(ctl.current===request){ctl.current=null;setBusy(false)} }
  }
  const resolve=choice=>{
    if (decide(app,part.id,device.id,choice,revision)) onClose()
    else fail('Решение не сохранено. Сверь записи и открой сравнение заново.')
  }
  return html`<div class="pt-check">
    <button class="link" ref=${head} onClick=${back}>← К выбору вещей</button>
    <div class="pt-duo">
      <${Gallery} ...${{busy,onClose}} item=${part} role="Деталь" chosen=${left} choose=${chooseLeft} preview=${shots[0]?.url}/>
      <${Gallery} ...${{busy,onClose}} item=${device} role="К чему подходит" chosen=${right} choose=${chooseRight} preview=${shots[1]?.url}/>
    </div>
    ${row.reason&&html`<small>${row.reason}. Сверь маркировку и форму крепления.</small>`}
    ${answer ? html`<div class="pt-verdict" role="status">
      <b>${({possible:'Возможно, подходит',unlikely:'Вряд ли подходит',unclear:'По фото неясно'})[answer.verdict]}</b>
      <span>${answer.evidence}</span><span>${answer.check}</span>
      <small>Подсказка ИИ. Решение за тобой.</small></div>` :
      shots[0]&&shots[1] ? html`<div class="pt-consent">
      ${busy ? html`<span role="status">Сравниваю два фото…</span>
        <${Btn} onClick=${()=>{ctl.current?.abort();ctl.current=null;setBusy(false);fail('Сравнение остановлено.')}}>Остановить</${Btn}>` :
        html`<small>В Codex уйдут эти два снимка в уменьшенном виде. Проверь, что в кадре нет личных данных.</small>
        <${Btn} icon="eye" onClick=${compare}>Сравнить с ИИ</${Btn}>`}
      </div>` : (!a||!b)&&html`<small>Для подсказки ИИ нужны фото обеих вещей. Можно проверить вручную.</small>`}
    ${error&&html`<div class="note hot" role="alert">${error}</div>`}
    <small>Связь не меняет место, цену или количество. Отказ касается только этой пары.</small>
    <div class="bar"><${Btn} kind="main" icon="link" disabled=${busy} onClick=${()=>resolve('link')}>Подходит</${Btn}>
    <${Btn} disabled=${busy} onClick=${()=>resolve('reject')}>Не подходит</${Btn}>
    <${Btn} kind="ghost" onClick=${onClose}>Позже</${Btn}></div>
  </div>`
}

export function PartDialog({id,selected,onClose}) {
  const app=useApp(), {inv}=app, own=active(inv,id)
  const [isPart,asPart]=useState(!!own?.mystery),[chosen,pick]=useState(selected),[q,search]=useState('')
  const [limit,more]=useState(24),[revision]=useState(app.store.log.length),[problem,fail]=useState('')
  usePhotos()
  const stale=!own || app.store.log.length!==revision
  if (stale) return html`<${Modal} title="Связи вещей" onClose=${onClose}><p role="alert">Записи изменились. Открой карточку заново.</p></${Modal}>`
  const known=relatedIds(inv,id).map(key=>active(inv,key))
  const parents=known.filter(i=>own.partOf?.includes(i.id))
  const covers=photoCovers()
  const rows=candidates(inv,id,isPart,key=>covers.has(key))
  const row=rows.find(r=>r.other.id===chosen)
  const matches=rows.filter(r=>fold(title(r.other)+' '+place(app,r.other.id)+' '+(r.other.note||'')).includes(fold(q)))
  const options=matches.filter(r=>!r.dismissed), skipped=matches.filter(r=>r.dismissed)
  const resolve=ok=>ok?onClose():fail('Не удалось сохранить. Сверь карточки и открой ещё раз.')
  const reset=part=>{asPart(part);search('');pick(null);more(24)}
  const entry=(r,rejected=false)=>html`<button type="button" key=${r.other.id} class="pt-option"
      onClick=${()=>rejected ? resolve(decide(app,r.part.id,r.device.id,'restore',revision)) : pick(r.other.id)}>
    <${Thumb} item=${r.other}/><span><b>${title(r.other)}</b>
      <small>${r.other.mystery?'Находка · ':''}${place(app,r.other.id)}</small>
      ${r.reason&&!rejected&&html`<small class="pt-accent">${r.reason}</small>`}
    </span>${rejected ? html`<small>Вернуть</small>` : html`<${Icon} n="right" s=${16}/>`}
  </button>`
  return html`<${Modal} title=${row?'Проверить пару':own.mystery?'От чего эта хрень?':'Связи вещей'} onClose=${onClose} wide=${!!row}>
    <div class="pt-dialog">
    ${row ? html`<${PairCheck} row=${row} revision=${revision} onClose=${onClose} back=${()=>pick(null)}/>` :
     html`<div class="pt-current"><${Thumb} item=${own}/><span><b>${title(own)}</b><small>${place(app,id)}</small></span></div>
      ${!parents.length&&!own.fits&&!inv.hosts.has(id)&&html`<button class="link pt-flag"
        onClick=${()=>resolve(setMystery(app,id,!own.mystery,revision))}>${own.mystery?'Снять отметку «Неопознанная деталь»':'Не знаю, от чего · в находки'}</button>`}
      ${known.length>0&&html`<div class="pt-known">
        ${known.map(i=>{
          const otherIsPart=i.partOf?.includes(id), ours=own.partOf?.includes(i.id)
          const label=ours?'Подходит к':otherIsPart?'Деталь':inv.hosts.get(i.id)?.to===id?'На этой вещи':inv.hosts.get(id)?.to===i.id?'Закреплено на':i.fits===id?'Съёмная часть':'Снимается с'
          return html`<div key=${i.id}><button class="link" onClick=${()=>{onClose();app.select({item:i.id},true)}}><small>${label}</small>${title(i)}</button>
            ${(ours||otherIsPart)&&html`<${Btn} class="small" onClick=${()=>resolve(decide(app,ours?id:i.id,ours?i.id:id,'unlink',revision))}>Отвязать</${Btn}>`}</div>`
        })}
      </div>`}
      <div class="pt-switch">
        <button aria-pressed=${isPart} onClick=${()=>reset(true)}>К чему подходит</button>
        <button aria-pressed=${!isPart} onClick=${()=>reset(false)}>Что к ней подходит</button>
      </div>
      <input type="search" value=${q} aria-label="Найти пару" placeholder=${isPart?'Название вещи, модель или место':'Название детали или место'} onInput=${e=>{search(e.target.value);more(24)}}/>
      <div class="pt-options">${options.slice(0,limit).map(r=>entry(r))}
        ${options.length>limit&&html`<${Btn} onClick=${()=>more(limit+24)}>Показать ещё</${Btn}>`}
        ${!options.length&&html`<small>${q?'Ничего не нашлось. Измени запрос.':'Других вещей для сравнения пока нет.'}</small>`}
      </div>
      ${skipped.length>0&&html`<details><summary>Отклонённые пары · ${skipped.length}</summary>${skipped.map(r=>entry(r,true))}</details>`}
      ${problem&&html`<div role="alert" class="note hot">${problem}</div>`}
      <div class="bar"><${Btn} icon="plus" onClick=${()=>isPart?app.editItem(null):app.setDialog({type:'unknown'})}>${isPart?'Добавить вещь':'Добавить находку'}</${Btn}><${Btn} kind="ghost" onClick=${onClose}>Готово</${Btn}></div>`}
    </div>
  </${Modal}>`
}
