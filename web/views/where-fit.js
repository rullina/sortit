import {html, useApp, useState, useMemo, useEffect, Modal, Btn, Icon} from '../ui.js'
import {locate} from '../../inventory/index.js'
import {tripBags} from '../unpack.js'
import {newId} from '../store.js'
import {fold} from '../valuation.js'
import {fitRect} from '../where-fit.js'
import {canRecord, fitPlaces, fitAddresses, refreshFit, shelfChoices, destination, measurable, recordPlacement, fields, cardAxes, parseMm, placeSizes} from '../fit-places.js'

const draft=a=>[0,1,2].map(k=>String(a?.[k]??'').replace('.',','))
const millimetres=n=>Number(n.toFixed(4)).toLocaleString('ru-RU',{maximumFractionDigits:4})
const format=a=>cardAxes.map(k=>a?.[k]==null?'—':millimetres(a[k])).join(' × ')+' мм'
const valid=a=>Array.isArray(a)&&a.length===3&&cardAxes.every(k=>Number.isFinite(a[k])&&a[k]>0)
const axisName=['ширине','глубине','высоте']
const subject=['ширину','глубину','высоту']
const statuses={fits:'Влезет',tight:'Впритык',blocked:'Не влезет',unknown:'Нужен замер'}
const stale='Записи изменились. Открой примерку заново и сверь данные.'
const presets=[0,5,10,20]
const fail='Сохранение не подтверждено. Вернись назад и сверь данные. Если связи нет, обнови страницу.'
function transact(app,batch,note){
  if(batch.some(e=>e.fitStamp!==app.store.log.length))throw Error(stale)
  if(!app.send(batch,note,{guardUndo:true}))throw Error(app.store.log.length!==batch[0].fitStamp?stale:fail)
}
function labelGap(r){
  if(r.state==='unknown')return r.missing.length===1?'Уточни '+subject[r.missing[0]]:'Не хватает замеров'
  const n=r.gaps[r.axis]
  return n===0?'Без зазора по '+axisName[r.axis]:
    (n<0?'Не хватает ':'Запас ')+millimetres(Math.abs(n))+' мм по '+axisName[r.axis]
}
function missingSize(row,p,parent,item){
  if(row.state!=='unknown')return ''
  const q=row.outerLimits?row.outer:row.inner
  const need=row.outerLimits?p.outerMm:item.sizeMm
  const have=row.outerLimits?parent?.innerMm:p.innerMm
  const at=k=>q.rotated&&k<2?1-k:k
  const unresolved=[]
  for(const k of q.missing){
    if(need?.[at(k)]==null)unresolved.push({key:at(k),which:row.outerLimits?'коробки снаружи':'вещи'})
    if(have?.[k]==null)unresolved.push({key:k,which:row.outerLimits?'полки внутри':'места внутри',limit:need?.[at(k)]})
  }
  if(unresolved.length!==1)return ''
  const {key,which,limit}=unresolved[0]
  return 'Измерь '+subject[key]+' '+which+'.'+(limit?' Для этой ориентации нужно от '+millimetres(limit)+' мм.':'')
}
function SizeFields({values,onChange,legend,only}){
  const keys=only===undefined?cardAxes:[only]
  return html`<fieldset class="wf-measure"><legend>${legend}, мм</legend>
    <div class=${keys.length===3?'wf-triple':'wf-single'}>${keys.map(k=>html`<label key=${k}>${fields[k]}
      <input inputmode="decimal" autocomplete="off" maxlength="15" aria-label=${legend+' · '+fields[k]+', мм'}
        value=${values[k]} placeholder="—" onInput=${e=>onChange(values.map((n,i)=>k===i?e.target.value:n))}/>
    </label>`)}</div>
  </fieldset>`
}

export function SavedPlaceFields({type,inner,outer,setInner,setOuter}){
  return html`<details class="wf-more"><summary>Размеры для примерки${inner.some(Boolean)?' · '+cardAxes.map(k=>inner[k]||'—').join(' × '):''}</summary>
    <${SizeFields} legend="Свободно внутри" values=${inner} onChange=${setInner}/>
    <small>Измерь один свободный участок. Неизвестные размеры оставь пустыми.</small>
    ${type==='box'&&html`<${SizeFields} legend="Коробка снаружи" values=${outer} onChange=${setOuter}/>`}
  </details>`
}
export const sizeDraft=draft

export function FitEntry({item}){
  const app=useApp()
  const open=()=>app.setDialog({type:'custom',body:close=>html`<${WhereFit} id=${item.id} close=${close}/>`})
  return html`<button class="wf-entry" onClick=${open}><${Icon} n="box" s=${19}/><b>Куда влезет?</b><${Icon} n="right" s=${15}/></button>`
}
export function PlaceDimensions({place}){
  const app=useApp()
  if(!measurable(place)||!destination(app.inv,place.id,tripBags(app.trips)))return null
  const open=()=>app.setDialog({type:'custom',body:close=>html`<${MeasurePlace} id=${place.id} back=${close} done=${close}/>`})
  return html`<button class="wf-entry" onClick=${open}><${Icon} n="box"/><span><b>${place.innerMm?'Свободно внутри':'Указать размеры'}</b>
    ${place.innerMm&&html`<small>${format(place.innerMm)}</small>`}
    ${place.outerMm&&html`<small>Снаружи · ${format(place.outerMm)}</small>`}
    </span><${Icon} n="edit" s=${15}/></button>`
}

function MeasureItem({item,done,back}){
  const app=useApp(), [stamp]=useState(app.store.log.length)
  const [values,change]=useState(()=>draft(item.sizeMm)),[error,warn]=useState('')
  const submit=e=>{
    e.preventDefault()
    try{
      const sizeMm=parseMm(values,{complete:true})
      if(valid(item.sizeMm)&&sizeMm.every((x,k)=>x===item.sizeMm[k]))return back()
      transact(app,[{kind:'item.edit',item:item.id,sizeMm,sizeSource:'Ручной замер',fitStamp:stamp}],'Размеры вещи сохранены')
      done()
    }catch(e){warn(e.message)}
  }
  return html`<${Modal} title="Размеры вещи" onClose=${back}><form class="form wf" onSubmit=${submit}>
    <b>${item.label}</b><${SizeFields} legend="Снаружи" values=${values} onChange=${change}/>
    <p class="muted">Для одного предмета. Учти выступы и чехол. Чтобы вставить строку с сайта, открой «Модель, размеры и 3D» в карточке.</p>
    ${item.sizeSource&&html`<small>Сейчас · ${item.sizeSource}. После изменения сохраним как ручной замер.</small>`}
    ${error&&html`<p role="alert" class="note hot">${error}</p>`}
    <div class="bar"><button type="submit" class="btn main">Сохранить размеры</button><${Btn} onClick=${back}>Назад</${Btn}></div>
  </form></${Modal}>`
}

function MeasurePlace({id,back,done,item,settings,prefer}){
  const app=useApp(),{inv}=app,[stamp]=useState(app.store.log.length)
  const place=inv.places.get(id),create=!id,labels=useMemo(()=>fitAddresses(inv),[inv])
  const bags=tripBags(app.trips)
  const parents=[...inv.places.values()].filter(p=>p.id!=='home'&&
    ['room','shelf','cabinet','box'].includes(p.type)&&destination(inv,p.id,bags))
  const [parent,choose]=useState(place?.parent||parents.find(p=>p.type==='room')?.id||'')
  const [label,name]=useState(place?.label||''),[type,kind]=useState(place?.type||'box')
  const [inside,inSize]=useState(()=>draft(place?.innerMm)),[outside,outSize]=useState(()=>draft(place?.outerMm))
  const [error,warn]=useState('')
  const [single,showOne]=useState(()=>{
    if(!prefer)return null
    const a=prefer==='inner'?inside:outside
    return a.filter(Boolean).length===2?{which:prefer,axis:a.indexOf('')}:null
  })
  const onShelf=type==='box'&&inv.places.get(parent)?.type==='shelf'
  function submit(e){
    e.preventDefault()
    try{
      if(!create&&!place)throw Error(stale)
      if(!measurable({type,label:label.trim()}))throw Error('Выбери место хранения, кроме пола.')
      if(create){
        if(!label.trim()||label.trim().length>80)throw Error('Введи название до 80 знаков.')
        if(!parents.some(p=>p.id===parent))throw Error('Выбери, где стоит новое место.')
        if([...inv.places.values()].some(p=>p.parent===parent&&fold(p.label)===fold(label)))throw Error('Такое место уже есть. Выбери его в списке.')
      }
      const sizes=placeSizes(type,inside,outside)
      if(create&&!sizes.innerMm&&!sizes.outerMm)throw Error('Укажи хотя бы один размер.')
      const dest=create?newId('p'):id
      const change=create?{kind:'place.add',place:dest,parent,type,label:label.trim(),...(type==='box'?{look:'crate'}:{})}:{kind:'place.edit',place:dest}
      if(!create&&['innerMm','outerMm'].every(k=>JSON.stringify(place[k]??null)===JSON.stringify(sizes[k])))return back()
      transact(app,[{...change,...sizes,fitStamp:stamp}],label.trim()+' · размеры сохранены')
      done(dest)
    }catch(e){warn(e.message)}
  }
  let preview=null
  if(valid(item?.sizeMm)&&inside.some(Boolean)){
    try{preview=fitRect(item.sizeMm,parseMm(inside),settings)}catch{}
  }
  return html`<${Modal} title=${create?'Новое место':'Размеры места'} onClose=${back}>
    <form class="wf form" onSubmit=${submit}>
      ${create?html`<label>Название<input maxlength="80" value=${label} onInput=${e=>name(e.target.value)} placeholder="Например, Коробка для камеры"/></label>
        <div class="two"><label>Что это<select value=${type} onChange=${e=>kind(e.target.value)}>
          <option value="box">Коробка</option><option value="shelf">Полка</option><option value="cabinet">Шкаф</option></select></label>
        <label>Где стоит<select value=${parent} onChange=${e=>choose(e.target.value)}>
          ${parents.map(p=>html`<option key=${p.id} value=${p.id}>${labels.get(p.id)}</option>`)}</select></label></div>`:
        html`<b>${place?labels.get(id):stale}</b>`}
      <p class="muted">Измерь свободный участок в самом узком месте. Неизвестные размеры можно пропустить.</p>
      ${single?.which!=='outer'&&html`<${SizeFields} legend="Свободно внутри" values=${inside} onChange=${inSize} only=${single?.axis}/>`}
      ${type==='box'&&single?.which!=='inner'&&html`<details class="wf-more" open=${onShelf||outside.some(Boolean)||prefer==='outer'}>
        <summary>Коробка снаружи${onShelf?' · для полки':''}</summary>
        <${SizeFields} legend="С крышкой" values=${outside} onChange=${outSize} only=${single?.axis}/>
      </details>`}
      ${single&&html`<button type="button" class="link" onClick=${()=>showOne(null)}>Все размеры</button>`}
      ${preview&&html`<small aria-live="polite">Вещь внутри · ${labelGap(preview)}${preview.rotated?' · при повороте':''}</small>`}
      ${error&&html`<p class="note hot" role="alert">${error}</p>`}
      <div class="bar"><button class="btn main" type="submit">${create?'Добавить место':'Сохранить замер'}</button>
        <${Btn} onClick=${back}>Назад</${Btn}></div>
    </form>
  </${Modal}>`
}

function GapList({r}){
  return html`<div class="wf-gaps">${cardAxes.map(k=>{
    const x=r.gaps[k]
    return html`<div key=${k} class=${x==null?'':x<0?'wf-red':'wf-known'}><small>${fields[k]}</small><b>${x==null?'—':(x>0?'+':'')+millimetres(x)+' мм'}</b></div>`
  })}</div>`
}

function OtherShelf({box,rows,settings,edit}){
  const {inv}=useApp()
  const choices=useMemo(()=>shelfChoices(inv,box.id,rows,settings),[inv,box.id,rows,settings])
  const [chosen,pick]=useState('')
  const selected=choices.find(s=>s.id===chosen)||choices[0]
  if(!selected)return null
  const shelf=inv.places.get(selected.id)
  return html`<details class="wf-more wf-shelves">
    <summary>${inv.places.get(box.parent)?.type==='shelf'?'Примерить на другой полке':'Подобрать полку для коробки'}</summary>
    <small>Проверяем только коробку снаружи. Место в учёте не изменится.</small>
    ${!valid(box.outerMm)?html`<${Btn} class="small" onClick=${()=>edit(box.id,'outer')}>Измерить коробку снаружи</${Btn}>`:
    html`<label>Полка для коробки<select value=${selected.id} onChange=${e=>pick(e.target.value)}>
      ${choices.map(q=>html`<option key=${q.id} value=${q.id}>${statuses[q.state]} · ${q.label}</option>`)}
    </select></label>
    <small>Снаружи · ${format(box.outerMm)}</small><small>Полка · ${shelf.innerMm?format(shelf.innerMm):'нет замера'}</small>
    <p aria-live="polite"><b>${statuses[selected.state]}</b> · ${labelGap(selected)}</p>
    ${selected.occupied&&html`<p class="wf-tip">Полка занята. Сверь свободное место.</p>`}
    ${!valid(shelf.innerMm)&&html`<${Btn} class="small" onClick=${()=>edit(shelf.id,'inner')}>Измерить эту полку</${Btn}>`}`}
  </details>`
}

function Comparison({row,item,edit,record,settings,rows}){
  const {inv}=useApp(),p=inv.places.get(row.id),parent=inv.places.get(p.parent)
  const hint=missingSize(row,p,parent,item)
  const why=canRecord(inv,item,settings.bags)
  const ok=['fits','tight'].includes(row.state)
  const needOuter=row.outer&&(!valid(p.outerMm)||!valid(parent?.innerMm))
  return html`<div class="wf-comparison">
    <small>Свободно внутри · ${p.innerMm?format(p.innerMm):'нет замера'}</small>
    <${GapList} r=${row.inner}/>
    ${row.inner.rotated&&html`<small>Ширина и глубина поменялись местами. Высота прежняя.</small>`}
    ${row.outer&&html`<div class="wf-outer">
      <b>Коробка на полке · ${statuses[row.outer.state]}</b>
      <small>Снаружи · ${p.outerMm?format(p.outerMm):'нет замера'}</small>
      <small>Полка · ${parent.innerMm?format(parent.innerMm):'нет замера'}</small>
      <${GapList} r=${row.outer}/>
      <small>Наружные габариты сравниваем в указанном положении.</small>
    </div>`}
    ${hint&&html`<p class="wf-tip">${hint}</p>`}
    ${row.occupied&&html`<p class="wf-tip">Здесь уже что-то лежит. Убедись, что замер свободного участка ещё верен.</p>`}
    ${row.state==='tight'&&html`<small>Зазор не больше выбранного запаса. Проверь вручную.</small>`}
    <div class="bar">
      <${Btn} class="small" onClick=${()=>edit(p.id,needOuter&&!valid(p.outerMm)&&valid(p.innerMm)?'outer':'inner')}>
        ${!valid(p.innerMm)?'Измерить внутри':needOuter&&!valid(p.outerMm)?'Измерить коробку снаружи':'Изменить замер'}
      </${Btn}>
      ${row.outer&&html`<${Btn} class="small" onClick=${()=>edit(parent.id,'inner')}>${valid(parent.innerMm)?'Размеры полки':'Измерить полку'}</${Btn}>`}
      ${ok&&!row.current&&!why&&html`<${Btn} class="small" kind="main" onClick=${record}>Записать место…</${Btn}>`}
    </div>
    ${p.type==='box'&&row.inner.state!=='blocked'&&html`<${OtherShelf} box=${p} rows=${rows} settings=${settings} edit=${edit}/>`}
    ${ok&&!row.current&&why&&html`<small>${why}</small>`}
  </div>`
}

function ConfirmPlacement({from,to,label,submit,back}){
  const [error,warn]=useState('')
  return html`<${Modal} title="Вещь уже переложили?" onClose=${back}><div class="form wf">
    <b>${label}</b><div class="wf-route"><small>Было</small><span>${from||'Место не указано'}</span>
      <small>Стало</small><b>${to}</b></div>
    <p class="muted">Подтверди, если вещь уже здесь. Постоянное место останется прежним.</p>
    ${error&&html`<p class="note hot" role="alert">${error}</p>`}
    <div class="bar"><${Btn} kind="main" onClick=${()=>{try{submit()}catch(e){warn(e.message)}}}>Да, вещь здесь</${Btn}>
      <${Btn} onClick=${back}>Отмена</${Btn}></div>
  </div></${Modal}>`
}

function WhereFit({id,close}){
  const app=useApp(),{inv}=app,item=inv.items.get(id)
  const [rotate,turn]=useState(false),[margin,reserve]=useState(5),[query,search]=useState('')
  const [page,show]=useState(null),[active,select]=useState(''),[limit,more]=useState(10)
  const settings=useMemo(()=>({bags:tripBags(app.trips),rotate,margin}),[app.trips,rotate,margin])
  const rows=useMemo(()=>fitPlaces(inv,id,settings),[inv,id,settings])
  const [offline,notice]=useState(false)
  useEffect(()=>{
    if(page)return
    let current=true
    refreshFit(app).then(()=>{if(current)notice(false)}).catch(()=>{if(current)notice(true)})
    return ()=>{current=false}
  },[page,app.store])
  if(!item||item.retired)return html`<${Modal} title="Куда влезет?" onClose=${close}>${stale}</${Modal}>`
  const current=locate(inv,id),from=current?.place?(rows.find(r=>r.id===current.place)?.label||app.path(current.place)):''
  const ready=valid(item.sizeMm),stamp=app.store.log.length
  const edit=(place,prefer)=>show({kind:'measure',place,prefer})
  const back=()=>show(null)
  function finish(place){
    select(place||'');search('');more(10);back()
  }
  if(page?.kind==='item')return html`<${MeasureItem} item=${item} back=${back} done=${finish}/>`
  if(page?.kind==='measure')return html`<${MeasurePlace} id=${page.place} prefer=${page.prefer} settings=${settings}
    item=${item} done=${finish} back=${back}/>`
  if(page?.kind==='confirm')return html`<${ConfirmPlacement} ...${page} back=${back} submit=${()=>{
    if(stamp!==page.stamp)throw Error(stale)
    const events=recordPlacement(inv,id,page.row.id,settings,stamp)
    transact(app,events,'Новое место · '+page.row.label)
    close()
  }}/>`
  const filtered=rows.filter(r=>fold(r.label).includes(fold(query)))
  const first=filtered.find(r=>r.id===active)
  const list=filtered.slice(0,limit)
  if(first&&!list.includes(first))list.unshift(first)
  const n=rows.filter(r=>r.state==='fits').length
  return html`<${Modal} wide title="Куда влезет?" onClose=${close}>
    <div class="wf wf-main">
      <div class="wf-info">
        ${offline&&html`<p role="alert" class="note warm">Не удалось обновить данные. Закрой примерку и обнови страницу.</p>`}
        <div class="wf-label"><b>${item.label}</b>${item.count>1&&html`<small>Проверяем одну штуку из ${item.count}</small>`}
        <small>${from?(current.doubt?'Под вопросом · ':'Сейчас · ')+from:'Место пока не указано'}</small></div>
        <div class="wf-object"><small>Ширина × высота × глубина</small>
          ${ready&&html`<strong>${format(item.sizeMm)}</strong>`}
          ${!ready&&html`<p>Начни с габаритов вещи. Если есть чехол, измерь вместе с ним.</p>`}
          <${Btn} kind=${ready?'soft':'main'} class="small" onClick=${()=>show({kind:'item'})}>${ready?'Изменить размеры':'Указать размеры вещи'}</${Btn}>
        </div>
        ${ready&&html`<div class="wf-pref">
          <label class="wf-turn"><input type="checkbox" checked=${rotate} onChange=${e=>turn(e.target.checked)}/>Повернуть на 90°</label>
          <small>Меняем ширину и глубину, оставляем вещь стоять.</small>
          <label class="wf-margin">Запас<select value=${String(margin)} onChange=${e=>reserve(Number(e.target.value))}>${presets.map(x=>html`<option value=${String(x)}>${x} мм</option>`)}</select></label>
          <small>На каждую ось целиком. При равном или меньшем зазоре покажем «Впритык».</small>
        </div>`}
        <small>Примерка сама ничего не переносит.</small>
      </div>
      <div class="wf-results">
        <header class="wf-head"><b aria-live="polite">${ready&&rows.length?'По размерам подходят · '+n:'Места хранения'}</b>
          <button class="link" onClick=${()=>edit(null)}>＋ Добавить место</button></header>
        ${!rows.length&&html`<div class="wf-blank"><${Icon} n="box" s=${32}/><b>Добавь коробку или полку</b>
          <p>Для начала хватит одного внутреннего размера. Остальные добавишь позже.</p>
          <${Btn} onClick=${()=>edit(null)}>Добавить первое место</${Btn}></div>`}
        ${!!rows.length&&!ready&&html`<p class="muted">Пока можно измерить места. Для сравнения понадобятся три габарита вещи.</p>`}
        ${rows.length>5&&html`<input type="search" aria-label="Найти место" placeholder="Найти полку или коробку" value=${query}
          onInput=${e=>{search(e.target.value);more(10)}}/>`}
        ${!!rows.length&&!list.length&&html`<p class="muted">Нет мест с таким названием.</p>`}
        <div class="wf-list">
          ${list.map(r=>{
            const p=inv.places.get(r.id),open=r.id===active
            const tone=ready?r.state:'unknown'
            const onShelf=r.outerLimits||(r.outer&&r.outer.state===r.inner.state&&r.inner.axis!=null&&r.outer.gaps[r.outer.axis]<r.inner.gaps[r.inner.axis])
            return html`<section class=${'wf-row wf-'+tone} key=${r.id}>
              <button type="button" class="wf-option" aria-expanded=${open} onClick=${()=>select(open?'':r.id)}>
                <span class="wf-top"><b>${r.label}</b><span class="wf-status">${ready?statuses[tone]:(p.innerMm?'Замер':'Измерить')}</span></span>
                <span class="wf-sub">${ready?(onShelf?'Коробка на полке · ':'')+labelGap(onShelf?r.outer:r.inner):p.innerMm?format(p.innerMm):'Нет размеров'}</span>
                ${(r.rotated||r.current||r.occupied)&&html`<span class="wf-flags">${[
                  ready&&r.rotated&&'С поворотом',r.current&&'Здесь сейчас',r.occupied&&'Внутри есть вещи или места'
                ].filter(Boolean).join(' · ')}</span>`}
              </button>
              ${open&&(ready?html`<${Comparison} rows=${rows} row=${r} item=${item} edit=${edit} settings=${settings}
                record=${()=>show({kind:'confirm',stamp,row:r,from,to:r.label,label:item.label})}/>`:
                html`<div class="wf-comparison"><${Btn} class="small" onClick=${()=>edit(r.id)}>Измерить внутри</${Btn}></div>`)}
            </section>`
          })}
        </div>
        ${filtered.length>list.length&&html`<button class="link" onClick=${()=>more(limit+10)}>Ещё места · ${filtered.length-list.length}</button>`}
        ${ready&&!!rows.length&&html`<small>Проверяем прямоугольные габариты. Сверь свободное место и проём перед переносом.</small>`}
      </div>
    </div>
  </${Modal}>`
}
