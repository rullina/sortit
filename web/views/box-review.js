import {html, Btn, Icon, Modal, useState, useApp, useMemo, useRef} from '../ui.js'
import {bookmarks, boxReview, NOTE_LIMIT, planReview} from '../box-review.js'
import {tripBags, places} from '../unpack.js'
import {childrenOf} from '../../inventory/index.js'

function inspect(log,place) {
  try {return boxReview(log,place)}
  catch(e) {return {error:e.message}}
}
export function openReview(app,place) {
  app.setDialog({type:'custom',body:onClose=>html`<${Review} place=${place} onClose=${onClose}/>`})
}

// Review and move selections are independent.
export function BoxDock({place,resumeOnly=false,showCreate=false}) {
  const app=useApp(), {inv,store,trips}=app
  const log=store.log
  const boxes=useMemo(()=>places(inv,tripBags(trips)).filter(p=>p.type==='box'),[inv,trips])
  const pending=useMemo(()=>{
    const live=new Set(boxes.map(b=>b.id))
    return [...bookmarks(log)].reverse().filter(([id,m])=>live.has(id)&&!m.e.complete).map(([id])=>id)
  },[log,boxes])
  const [choice,pick]=useState('')
  const available=resumeOnly?boxes.filter(b=>pending.includes(b.id)):boxes
  const id=place || (available.some(b=>b.id===choice)?choice:pending[0]||available[0]?.id)
  const current=useMemo(()=>id?inspect(log,id):null,[log,id])
  if(!id)return showCreate?html`<button class="br-create" onClick=${()=>app.editPlace(null)}>
    <${Icon} n="box"/><span><b>Добавить коробку</b><small>Начни с подсказки, даже без списка вещей</small></span><${Icon} n="plus"/>
  </button>`:null
  if(current.error && (resumeOnly||place))return resumeOnly?null:html`<small>${current.error}</small>`
  const {active,done,total,checked,note,label,changed}=current
  if(resumeOnly&&!active)return null
  const action=active?'Продолжить разбор':done?'Проверить заново':'Разобрал часть'
  const status=changed?'Содержимое изменилось':done?'Проверка завершена':!total?'Содержимое не проверено':active?'Проверено частично':'Проверка коробки'
  return html`<section class=${'br-dock'+(active?' paused':'')} aria-label="Разбор коробки">
    ${!place && available.length>1 && html`<select aria-label="Коробка для проверки" value=${id} onChange=${e=>pick(e.target.value)}>
      ${available.map(b=>html`<option key=${b.id} value=${b.id}>${b.label}${pending.includes(b.id)?' · пауза':''}</option>`)}
    </select>`}
    ${current.error ? html`<small>${current.error}</small>` : html`<button class="br-resume" onClick=${()=>openReview(app,id)}>
      <span class="br-symbol"><${Icon} n=${done?'check':'box'} s=${21}/></span>
      <span class="br-caption">
        <strong>${place?action:label}</strong>
        <small>${status}${total?' · '+checked+' из '+total:''}</small>
        ${note && html`<span class="br-hint">${note}</span>`}
        ${!place && html`<b>${action} →</b>`}
      </span>
      <${Icon} n="right" s=${17}/>
    </button>`}
    ${showCreate && html`<button class="link br-another" onClick=${()=>app.editPlace(null)}>＋ Ещё коробка</button>`}
  </section>`
}

function Review({place,onClose}) {
  const app=useApp()
  const [snapshot]=useState(()=>inspect(app.store.log,place))
  const [selected,pick]=useState([]), [note,write]=useState(snapshot.note||'')
  const [error,fail]=useState(''),[confirm,ask]=useState(''),lock=useRef(false)
  if(snapshot.error)return html`<${Modal} title="Разбор коробки" onClose=${onClose}><p role="alert">${snapshot.error}</p></${Modal}>`
  const {total,checked,done,active,rows,changed,label,stamp}=snapshot
  const count=selected.length+(done?0:checked), all=count===total
  const dirty=!!selected.length || note!==snapshot.note
  const ready=dirty && !!(selected.length || note.trim() || active)
  const close=()=>confirm?ask(''):dirty?ask('close'):onClose()
  const list=()=>app.setDialog({type:'list',initialPlace:place})
  const addToList=()=>dirty&&ready?ask('add'):list()
  function save(finish,then) {
    if(lock.current)return
    lock.current=true
    fail('')
    try{
      app.store.sync()
      const events=planReview(app.store.log,place,{stamp,selected,note,finish})
      const text=finish?'Проверка завершена · '+label:'Закладка сохранена · '+label+(total?' · '+count+' из '+total:'')
      if(!app.send(events,text,{guardUndo:true})) throw Error('Не удалось сохранить. Сверь другие окна. Правки остались здесь.')
      if(then)then()
      else onClose()
    }catch(e){lock.current=false;fail(e.message);ask('')}
  }
  const toggle=(id,enabled)=>{fail('');pick(old=>enabled?[...old,id]:old.filter(i=>i!==id))}
  const checkedBefore=i=>i.checked&&!done
  const sorted=[...rows].sort((a,b)=>Number(checkedBefore(a))-Number(checkedBefore(b)))
  const nested=childrenOf(app.inv,place).length
  const prompt=confirm==='finish'?(total?'Все карточки проверены. Завершить разбор этой коробки и убрать закладку?':'Подтверждаешь, что в самой коробке больше вещей для учёта нет?'):confirm==='add'?'Сохранить отметки перед добавлением вещей?':'Остались несохранённые отметки. Закрыть без сохранения?'
  return html`<${Modal} title=${active?'Продолжить разбор':'Разбор коробки'} onClose=${close}>
    <div class="br-sheet">
      <div class="br-summary">
        <span class="br-symbol"><${Icon} n="box" s=${23}/></span>
        <span><strong>${label}</strong><small>${app.path(app.inv.places.get(place)?.parent)||'Коробка'}</small></span>
        ${!!total && html`<b aria-live="polite">${count} из ${total}</b>`}
        ${!!total && html`<progress max=${total} value=${count} aria-label="Проверено карточек"/>`}
      </div>
      ${confirm ? html`<p role="alert">${prompt}</p>
        <div class="br-actions">
          <${Btn} onClick=${()=>ask('')}>Вернуться</${Btn}>
          ${confirm==='close'?html`<${Btn} kind="ghost" onClick=${onClose}>Закрыть без сохранения</${Btn}>`
            : confirm==='add'?html`<${Btn} kind="main" onClick=${()=>save(false,list)}>Сохранить и добавить</${Btn}>`
            : html`<${Btn} kind="main" onClick=${()=>save(true)}>Подтвердить проверку</${Btn}>`}
        </div>`:html`
        ${changed && html`<div class="br-warn" role="status">Содержимое изменилось. Проверь новые и изменённые карточки ещё раз.</div>`}
        ${total ? html`<div>
          <div class="br-label"><b>Отметь, что проверил</b><button class="link" onClick=${addToList}>＋ Дописать</button></div>
          <div class="br-items" role="group" aria-label="Проверенные вещи">
            ${sorted.map(row=>{
              const saved=checkedBefore(row), marked=saved || selected.includes(row.id)
              return html`<label key=${row.id} class=${(marked?'marked ':'')+(saved||row.blocked?'locked':'')}>
                <input type="checkbox" checked=${marked} disabled=${saved||!!row.blocked} onChange=${e=>toggle(row.id,e.target.checked)}/>
                <span>${row.label}${row.count>1?' × '+row.count:''}</span>
                ${(row.blocked||saved)&&html`<small>${row.blocked||'Уже проверено'}</small>`}
              </label>`
            })}
          </div></div>`:html`<div class="br-empty">
          <b>Содержимое не проверено</b><p>Пока нет карточек. Можно оставить подсказку или записать вещи.</p>
          <button class="link" onClick=${addToList}>＋ Добавить списком</button>
        </div>`}
        ${!!nested && html`<small>Вложенные коробки и отделения проверяются отдельно.</small>`}
        <label class="br-note"><span>Где остановился <small>необязательно</small></span>
          <input type="text" maxLength=${NOTE_LIMIT} value=${note} placeholder="Дальше под полотенцем" onInput=${e=>{fail('');write(e.target.value)}}/>
        </label>
        <small class="br-tip">${total ? !all?'Вещи без галочки останутся без изменений.':'Все карточки отмечены. Если в коробке ещё что-то есть, сохрани часть.':'Без подтверждения коробка не считается пустой.'}</small>
        <div class="br-actions">
          ${all && html`<${Btn} kind=${total?'soft':'ghost'} onClick=${()=>ask('finish')}>${total?'Завершить разбор':nested?'Проверить саму коробку':'Подтвердить, что пусто'}</${Btn}>`}
          <${Btn} kind="main" icon="save" disabled=${!ready} onClick=${()=>save(false)}>${active?'Сохранить прогресс':'Разобрал часть'}</${Btn}>
        </div>
      `}
      ${error && html`<p class="br-warn" role="alert">${error}</p>`}
    </div>
  </${Modal}>`
}
