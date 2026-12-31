import { html, useApp, useMemo, useState, useRef, useEffect, Modal, Btn } from '../ui.js'
import { asCm, measurements, notesByItem, profileOf } from '../wardrobe.js'
import { count } from '../format.js'

const when = t=>new Date(t).toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'})
const placeholder='Например, после стирки рукава стали короткими'
const upper=['chest','back','shoulders','sleeve','fromNeck'], lower=['waist','inseam','rise','thigh']
const guide={
 chest:'Разложи вещь без натяжения. Измерь ширину между подмышками и длину от основания воротника по центру спины до низа.',
 waist:'Застегни брюки и расправь пояс без растяжения. Измерь его ширину от края до края. Шаговый шов идёт от соединения швов между ног до низа штанины.'
}
export function FitFields({item,creating,open,hidden,look,focus}){
 const p=profileOf(item), n=Object.keys(p.mm).length
 const bottom=look==='pants'
 const groups=bottom?[lower,upper]:[upper,lower]
 return html`<details class="wd-fields" hidden=${hidden} open=${open}>
   <summary>Размер и посадка</summary>
   <div class="two">
     <label>Бренд<input name="fit-brand" defaultValue=${p.brand} maxlength="120" placeholder="С бирки" /></label>
     <label>Размер на бирке<input name="fit-size" defaultValue=${p.size} maxlength="48" placeholder="L или W32 L34" /></label>
   </div>
   <label class="wd-check"><input type="checkbox" name="fit-star" defaultChecked=${p.reference} />Эталон посадки</label>
   ${creating&&html`<label>Как сидит<input name="fit-first" maxlength="600" placeholder=${placeholder} /></label>`}
   <details class="wd-measure" open=${focus}>
     <summary>Замеры вещи · см${n?' · '+n:''}</summary>
     ${groups.map(keys=>html`<fieldset key=${keys[0]} class="wd-group">
       <legend>${keys===upper?'Верх':'Брюки и шорты'}</legend>
       <small>${guide[keys[0]]}</small>
       <div class="two">${keys.map(k=>html`<label key=${k}>${measurements[k]}
         <input name=${'fit-'+k} inputmode="decimal" defaultValue=${asCm(p.mm[k])} maxlength="12" placeholder="см" />
       </label>`)}</div>
       ${keys===upper?html`<small>Укажи один или оба замера до края манжеты. От центра спинки веди ленту от воротника через плечо.</small>`:html`<small>Посадка — от соединения швов до верха пояса спереди. Бедро — поперёк одной штанины на уровне соединения швов.</small>`}
     </fieldset>`)}
   </details>
 </details>`
}

function NoteDialog({item,note,onClose}){
 const app=useApp(),[value,set]=useState(note?.text||''),[error,fail]=useState('')
 const ref=useRef()
 useEffect(()=>ref.current?.focus(),[])
 function save(remove=false){
   const text=value.trim()
   if(!remove&&!text)return fail('Напиши, как вещь сидит или носится.')
   if(remove&&!confirm('Убрать эту заметку из истории носки?'))return
   const e={kind:remove?'wardrobe.remove':'wardrobe.note',item:item.id,
      ...(note&&{entry:note.id,previous:note.revision}),...(!remove&&{text})}
   if(app.send(e,remove?'Заметка убрана':'Заметка сохранена'))onClose()
   else fail('Запись не подтверждена. Сверь данные в других окнах.')
 }
 return html`<${Modal} title="Опыт носки" onClose=${onClose}>
  <form class="form" onSubmit=${e=>{e.preventDefault();save()}}>
    <label>${item.label}<textarea ref=${ref} aria-label="Заметка о носке" rows="4" maxlength="600" value=${value} onInput=${e=>set(e.target.value)} placeholder=${placeholder}></textarea></label>
    ${error&&html`<p role="alert" class="note hot">${error}</p>`}
    <div class="bar">${note&&html`<${Btn} kind="ghost" onClick=${()=>save(true)}>Убрать</${Btn}>`}
      <${Btn} class="grow" kind="main" type="submit">Сохранить заметку</${Btn}></div>
  </form>
 </${Modal}>`
}

export function FitCard({item}){
 const app=useApp(),p=profileOf(item)
 const notes=useMemo(()=>notesByItem(app.store.log).get(item.id)||[],[app.store.log,item.id])
 const edit=note=>app.setDialog({type:'custom',body:onClose=>html`<${NoteDialog} item=${item} note=${note} onClose=${onClose}/>`})
 const toggle=()=>app.send({kind:'item.edit',item:item.id,wardrobe:{...p,reference:!p.reference}},p.reference?'Убрано из эталонов':'Посадка отмечена как эталон')
 const row=n=>html`<div class="wd-observation" key=${n.id}>
    <p>${n.text}</p>
    <div class="personal-heading"><small>${when(n.when)}</small>
      <button class="link" aria-label="Изменить заметку" onClick=${()=>edit(n)}>Изменить</button></div></div>`
 return html`<section class="wd-fit">
   <div class="personal-heading">
     <h3>Посадка</h3>
     <button class="wd-star" onClick=${toggle} aria-pressed=${p.reference} aria-label="Эталон посадки">
       <span aria-hidden="true">${p.reference?'★':'☆'}</span> ${p.reference?'Эталон':'В эталоны'}</button>
   </div>
   ${(p.brand||p.size)&&html`<div class="wd-tags">${p.brand&&html`<b>${p.brand}</b>`}${p.size&&html`<b>${p.size}</b>`}</div>`}
   ${Object.keys(p.mm).length>0&&html`<dl class="wd-sizes">
     ${Object.keys(measurements).filter(k=>p.mm[k]).map(k=>html`<div><dt>${measurements[k]}</dt><dd>${asCm(p.mm[k])} см</dd></div>`)}
   </dl>`}
   <button class="link" onClick=${()=>app.editItem(item.id,{fitOpen:true,fitFocus:!!Object.keys(p.mm).length})}>${Object.keys(p.mm).length?'Изменить замеры':'Размер и замеры'}</button>
   <div class="personal-heading wd-notes"><h3>Опыт носки</h3><button class="link" onClick=${()=>edit(null)}>＋ Заметка</button></div>
   ${notes.length>0&&row(notes[0])}
   ${notes.length>1&&html`<details><summary>Ещё ${count(notes.length-1,'заметка','заметки','заметок')}</summary>${notes.slice(1).map(row)}</details>`}
 </section>`
}
