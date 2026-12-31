import {useBook,commit,refreshBook} from '../passport/db.js'
import {html, useApp, useState, useEffect, useRef, useLayoutEffect} from '../ui.js'
import {describeSignal, isSensor} from './signal.js'
import {SignalCard, SignalLegend} from './signal-view.js'
import {points} from './points.js'
import {checks, departure} from './checks.js'
import {field} from './field.js'

const modes = {map:'Карта', checks:'Осмотры', away:'Отъезд', tips:'Опыт'}
const kinds = {
  water: ['Вода','#81d8ff','M12 3C10 7 5 11 5 15a7 7 0 0014 0c0-4-5-8-7-12ZM9 15q0 2 2 3'],
  smoke: ['Дым','#ffce76','M5 19h14M3 14h14a3 3 0 10-3-3M4 9h4a3 3 0 10-3-3M18 4h2'],
  extinguisher: ['Огнетушитель','#9abfff','M12 8V4l6-1M11 4H6l-2 5M12 4l6 3M8 20V11q0-3 4-3t4 3v9zM9 13h6']
}
const localDay = (t=new Date()) => [t.getFullYear(),String(t.getMonth()+1).padStart(2,'0'),String(t.getDate()).padStart(2,'0')].join('-')
const dateName = v=>v?.split('-').reverse().join('.')
const labels={idea:'Рекомендация',installed:'Установлено',issue:'Нужна проверка',done:'Осмотрено'}
const icon=kind=>html`<svg class="icon" width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><path d=${kinds[kind][2]}/></svg>`
function Sources({links}) {
  return html`<div class="sf-sources">${links?.map(s=>html`<a href=${s.url} target="_blank" rel="noreferrer noopener">${s.label} ↗</a>`)}</div>`
}
function note(r) {
  if (r?.state==='issue') return 'Нужна проверка'
  if (r?.due && r.due<=localDay()) return 'Срок осмотра · '+dateName(r.due)
  return r && r.state!=='idea' ? labels[r.state] : ''
}
function Edit({record={},onSave,device,close}) {
  const [state,status]=useState(record.state||'idea'), [due,date]=useState(record.due||''), [text,write]=useState(record.text||'')
  return html`<form class="sf-edit" onSubmit=${e=>{e.preventDefault(); onSave({state,due,text:text.trim(),day:localDay()})}}>
    <label>Статус<select value=${state} onChange=${e=>status(e.target.value)}>
      <option value="idea">${device?'Рекомендация':'Без отметки'}</option><option value=${device?'installed':'done'}>${device?'Установлено':'Осмотрено'}</option><option value="issue">Нужна проверка</option>
    </select></label>
    <label>${device?'Модель и заметка':'Результат осмотра'}<textarea rows="2" maxLength="380" placeholder="Что важно помнить" value=${text} onInput=${e=>write(e.target.value)}/></label>
    <label>Следующий осмотр<input type="date" value=${due} onInput=${e=>date(e.target.value)}/></label>
    <small>Срок укажите по паспорту. Дата появится в «Осмотрах». Записи хранятся в базе Sortit.</small>
    <div class="bar"><button type="submit" class="btn small main">Сохранить</button><button type="button" class="btn small soft" onClick=${close}>Отмена</button></div>
  </form>`
}
function Record({item,device,record,save}) {
  const [edit,editing]=useState(false)
  if (edit) return html`<${Edit} device=${device} record=${record} close=${()=>editing(false)} onSave=${async r=>{if(await save(item.id,r))editing(false)}}/>`
  return html`${record && html`<div class="sf-history"><b>${record.state==='idea'&&!device?'Без отметки':labels[record.state]}</b><small>Запись от ${dateName(record.day)}</small>
     ${record.text && html`<p>${record.text}</p>`}${record.due && html`<p>Осмотр · ${dateName(record.due)}</p>`}
     ${record.log?.length>0 && html`<details><summary>Предыдущие записи · ${record.log.length}</summary>${record.log.map(r=>html`<p>${dateName(r.day)} · ${r.state==='idea'&&!device?'Без отметки':labels[r.state]} ${r.text}${r.due?' · Осмотр '+dateName(r.due):''}</p>`)}</details>`}</div>`}
     <button class="btn soft small" onClick=${()=>editing(true)}>${record?'Изменить запись':device?'Записать оборудование':'Записать осмотр'}</button>`
}
function Incidents({records,save}){
 const [text,T]=useState('')
 const [day,D]=useState(localDay())
 const entries=records.incidents
 return html`<details><summary>Журнал происшествий<small>${entries?'Записей · '+(1+(entries.log?.length||0)):'Пока записей нет'}</small></summary>
   <form class="sf-edit" onSubmit=${async e=>{e.preventDefault();if(text.trim()&&await save('incidents',{day,text:text.trim()})){T('');D(localDay())}}}>
     <label>Дата<input type="date" required max=${localDay()} value=${day} onInput=${e=>D(e.target.value)}/></label>
     <label>Что произошло и что сделали<textarea required rows="3" value=${text} maxLength="600" onInput=${e=>T(e.target.value)}/></label>
     <small>Запись останется в базе Sortit. При угрозе людям звоните 112.</small>
     <button type="submit" disabled=${!text.trim()} class="btn small soft">Добавить запись</button>
   </form>
   ${entries && [entries,...(entries.log||[])].map(e=>html`<p><b>${dateName(e.day)}</b>${e.text}</p>`)}
 </details>`
}
function Away({previous,save}){
 const fallback={days:'short',gas:'unknown',done:{},started:Date.now()}
 const {days,gas,done,started}=previous||fallback
 const update=(data)=>save('away',{days,gas,done,started,...data})
 const [resume,resumed]=useState(!Object.values(done).some(Boolean))
 if(!resume)return html`<div class="sf-away"><b>Прошлый обход</b>
   <p>Начат ${new Date(started).toLocaleString('ru-RU')}. Отмечено ${Object.values(done).filter(Boolean).length}.</p>
   <button class="btn main" onClick=${async()=>{if(await update({started:Date.now(),done:{}}))resumed(true)}}>Начать новый обход</button>
   <button class="btn soft" onClick=${()=>resumed(true)}>Продолжить этот обход</button></div>`
 const rows=departure(days,gas)
 return html`<div class="sf-away">
   <label>Все уезжают<select onChange=${e=>{update({days:e.target.value,done:{},started:Date.now()})}} value=${days}><option value="short">До 24 часов</option><option value="day">Более 24, до 48 часов</option><option value="long">Более 48 часов, до недели</option><option value="week">На неделю и дольше</option></select></label>
   <label>Газ в квартире<select onChange=${e=>{update({gas:e.target.value,done:{},started:Date.now()})}} value=${gas}><option value="unknown">Не выяснено</option><option value="yes">Есть</option><option value="no">Нет</option></select></label>
   <div class="sf-line"><b>Отмечено ${rows.filter(r=>done[r.id]).length} из ${rows.length}</b><button class="link" onClick=${()=>update({done:{},started:Date.now()})}>Сбросить</button></div>
   ${gas==='yes' && (days==='long'||days==='week') && html`<p class="sf-attn">Если от котла зависит отопление зимой, заранее согласуйте безопасный отъезд со специалистом.</p>`}
   ${gas==='unknown' && html`<p class="sf-attn">Уточните наличие газа до отъезда.</p>`}
   <small>Отметки сохраняются в базе. Для новой поездки сбросьте их. Проверяйте каждый пункт на месте.</small>
   ${rows.map(c=>html`<div class="sf-task" key=${c.id}><label><input type="checkbox" disabled=${c.id==='gas-unknown'} checked=${!!done[c.id]} onChange=${e=>update({done:{...done,[c.id]:e.target.checked}})}/><b>${c.title}</b></label><p>${c.detail} <a href=${c.url} target="_blank" rel="noreferrer noopener" aria-label="Источник">↗</a></p></div>`)}
 </div>`
}


export function SafetyView(){
 const app=useApp(),{viewer,layout}=app, {book,ready,error}=useBook()
 const [mode,M]=useState('map'),[active,A]=useState(''),[kind,K]=useState('all'), records=Object.fromEntries(book.cards.filter(c=>c.kind==="safety"||c.kind==="trip").map(c=>[c.id,c.data])), scroll=useRef(null)
 const places=(layout.id==='private-home'?points:[]).map((p,i)=>({...p,n:i+1,area:layout.rooms.find(r=>r.id===p.room)})).filter(p=>p.area?.rects.some(([a,b,c,d])=>a<=p.x&&p.x<=c&&b<=p.z&&p.z<=d))
 const pool=places.filter(p=>kind==='all'||p.kind===kind), current=places.find(p=>p.id===active)
 const signals=new Map((book.signals??[]).map(signal=>[signal.id,signal]))
 const time=Date.now(), [tick,setTick]=useState(0), panel=useRef(null)
 const currentStatus=p=>{
   const row=signals.get(p.id)
   if(book.disconnected&&row?.state==='normal')
     return {...describeSignal({state:'offline'}),label:'Нет связи с базой'}
   return describeSignal(row,time)
 }
 const statuses=new Map(places.filter(isSensor).map(p=>[p.id,currentStatus(p)]))
 const statusLabel=p=>{
   const status=statuses.get(p.id)
   return status ? status.label+(!book.disconnected&&signals.get(p.id)?.source==='manual'?' · вручную':'') : ''
 }
 const markerLabels=pool.map(statusLabel).join('|')
 const expires=Math.min(...[...statuses.values()].map(status=>status.expires??Infinity))
 useEffect(()=>{
   if (!Number.isFinite(expires)) return
   const delay=Math.min(2147483647,Math.max(0,expires-Date.now()))
   const timer=setTimeout(()=>setTick(n=>n+1),delay)
   return ()=>clearTimeout(timer)
 },[expires,tick])

 useEffect(()=>{
   if (!viewer) return
   const narrow=matchMedia('(max-width: 700px)')
   const element=panel.current
   let adjusted=false
   const fit=()=>{
     if (narrow.matches) {
       viewer.setInset([112,16,Math.ceil(innerHeight-element.getBoundingClientRect().top)+46,16])
       adjusted=true
     } else if (adjusted) {
       viewer.setInset([72,28,78,382])
       adjusted=false
     }
   }
   const resize=new ResizeObserver(fit)
   resize.observe(element)
   narrow.addEventListener('change',fit)
   return ()=>{resize.disconnect();narrow.removeEventListener('change',fit)}
 },[viewer])
 const find=p=>{A(p.id);M('map');viewer?.focus({room:p.room})}
 const overview=(k='all')=>{K(k);A('');viewer?.focus({all:true})}
 const go=m=>{M(m);overview()}
 const busy=useRef(false), [pending,P]=useState(false)
 const write=async cmd=>{
   if(busy.current||!ready){app.say('Дождитесь завершения записи.','bad');return false}
   busy.current=true;P(true)
   try{await commit(cmd);return true}
   catch(e){app.say(e.message,'bad');return false}
   finally{busy.current=false;P(false)}
 }
 const save=(id,data)=>write({op:id==='away'?'trip':'safety',id,rev:book.cards.find(c=>c.id===id)?.rev||0,data})
 const byDate=[...places,...checks].filter(c=>records[c.id]?.due||records[c.id]?.state==='issue').sort((a,b)=>(records[a.id].due||'').localeCompare(records[b.id].due||''))
 const due=byDate.filter(c=>records[c.id].state==='issue'||records[c.id].due<=localDay())
 useLayoutEffect(()=>{if(scroll.current)scroll.current.scrollTop=0},[mode,active,kind])
 useEffect(()=>{
   refreshBook().catch(()=>app.say('Нет связи с базой квартиры.','bad'))
 },[])
 useEffect(()=>{
   app.onPick(hit=>{
     if(!hit||mode!=='map')return true
     const matches=pool.filter(p=>p.room===hit.room)
     if(matches.length===1)find(matches[0])
     else if(matches.length){A('');viewer?.focus({room:hit.room})}
     else overview(kind)
     return true
   })
   const reset=e=>{if(e.key==='Escape'&&!document.querySelector('.modal')&&mode==='map'&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))overview(kind)}
   addEventListener('keydown',reset)
   return ()=>{app.onPick(null);removeEventListener('keydown',reset)}
 },[viewer,mode,kind,active,layout])
 useLayoutEffect(()=>{
   const markers=mode==='map'?pool.map(p=>{
     const selected=p.id===active, color=statuses.get(p.id)?.color??kinds[p.kind][1]
     const label=[p.n,p.title,p.area.label,statusLabel(p)].filter(Boolean).join(' · '), choose=()=>find(p)
     // Anchor to the visible cutaway surface. Heights are diagram offsets only.
     const surfaces={'water-kitchen-sink':1.15,'water-bath-tub':0.72,'water-wc-toilet':0.78,'extinguisher-entry':0.96}
     const pos=viewer?.at.room(p.room).set(p.x,surfaces[p.id]??0.42,p.z)
     return {key:'safe-'+p.id,at:()=>pos,safety:{...p,color,label,choose,active:selected},body:html`<button class="sf-marker" style=${`--t:${color}`} title=${label} aria-label=${label} aria-pressed=${selected} onClick=${choose}>${icon(p.kind)}<span>${p.n}</span></button>`}
   }):[]
   app.setTags(markers)
 },[viewer,mode,kind,active,layout,markerLabels])
 useLayoutEffect(()=>()=>app.setTags([]),[])
 const row=p=>html`<button class="sf-row" key=${p.id} onClick=${()=>find(p)} style=${`--t:${kinds[p.kind][1]}`}>
    <span class="sf-number">${p.n}</span><span class="grow"><b>${p.title}</b>
      <small>${p.area.label}${note(records[p.id])?' · '+note(records[p.id]):''}</small>
      ${isSensor(p) && html`<small class="sf-signal-status" style=${'--signal:'+statuses.get(p.id).color}><span class="sf-signal-dot"></span>${statusLabel(p)}</small>`}
    </span>${icon(p.kind)}
 </button>`
 return html`<aside ref=${panel} class="panel glass sf" aria-label="Безопасность">
   <div class="sf-head"><div class="sf-line"><h2>Безопасность</h2><button class="link" onClick=${()=>app.go("passport")}>Паспорт ↗</button></div>
   <div class="sf-tabs">${Object.entries(modes).map(([id,label])=>html`<button key=${id} aria-pressed=${mode===id} onClick=${()=>go(id)}>${label}${id==='checks'&&due.length>0?' · '+due.length:''}</button>`)}</div></div>
   <div ref=${scroll} class="sf-scroll" aria-busy=${pending} inert=${pending||undefined}>${error&&html`<p class="sf-attn">${error}</p>`}
   ${mode==='map' && book.disconnected && html`<p class="sf-attn">Нет связи с базой сигналов.</p>`}
   ${mode==='map' && (current?html`<div class="sf-card" key=${current.id} style=${`--t:${kinds[current.kind][1]}`}>
     <button class="sf-back" onClick=${()=>overview(kind)}>← К точкам на карте</button>
     <div class="sf-line"><span class="sf-number">${current.n}</span><div class="grow"><small>${current.area.label} · ${note(records[current.id])||'Рекомендация'}</small><h2>${current.title}</h2></div>${icon(current.kind)}</div>
     ${isSensor(current) && html`<${SignalCard} key=${current.id} signal=${signals.get(current.id)} status=${statuses.get(current.id)} ready=${ready&&!book.disconnected}
       save=${data=>!book.disconnected&&write({op:'signal',id:current.id,...data})} />`}
     <b class="sf-where">${current.where}</b>
     <p>${current.why}</p><div class="sf-hint"><b>Проверить на месте</b><p>${current.check}</p></div>
     <small>Метка показывает зону в плане. Высоту и отступы уточните по инструкции к прибору.</small>
     <${Record} device item=${current} record=${records[current.id]} save=${save}/>
     <${Sources} links=${current.sources}/>
   </div>`:html`<div class="sf-line"><b>Места установки</b><small>${kind==='all'?'Рекомендации':pool.length+' из '+places.length}</small></div>
     <p class="sf-caption">Данные вносятся вручную. Выберите точку для проверки.</p>
     ${app.variant && html`<small class="sf-attn">Открыт вариант расстановки. Зоны отмечены по исходному плану.</small>`}
     <div class="sf-filter">${['all',...Object.keys(kinds)].map(k=>html`<button aria-pressed=${k===kind} onClick=${()=>overview(k)}>${k==='all'?'Все':kinds[k][0]}</button>`)}</div>
     ${pool.some(isSensor) && html`<${SignalLegend} />`}
     ${pool.map(row)}
     ${!places.length&&html`<p>Для этой планировки нет проверенных координат.</p>`}
   `)}
   ${mode==='checks' && html`<div class="sf-list">
     ${byDate.length>0&&html`<b>На контроле</b>${byDate.map(c=>html`<button class="sf-due" onClick=${()=>{if(c.kind){K('all');find(c)}else{const el=document.getElementById('check-'+c.id);if(el){el.open=true;el.scrollIntoView({block:'nearest'})}}}}>${c.title}${c.area?' · '+c.area.label:''}<small>${records[c.id].state==='issue'?'Нужна проверка · ':''}${dateName(records[c.id].due)||'Без даты'}</small></button>`)}`}
     <small>Сроки показываются здесь. Внешние уведомления и приборы не подключены.</small>
     <${Incidents} records=${records} save=${save}/>
     ${checks.map(c=>html`<details key=${c.id} id=${'check-'+c.id}><summary>${c.title}<small>${note(records[c.id])||c.when}</small></summary><p>${c.detail}</p>
     <${Record} item=${c} record=${records[c.id]} save=${save}/><${Sources} links=${[{label:'Источник',url:c.url}]}/></details>`)}
   </div>`}
   ${mode==='away'&&html`<${Away} previous=${records.away} save=${save}/>`}
   ${mode==='tips'&&html`<div class="sf-list"><small>Случаи из жизни, исследования и инструкции. Опыт соседей стоит сверять с условиями дома.</small>
     ${field.map(c=>html`<details key=${c.id}><summary>${c.title}</summary><p>${c.insight}</p><div class="sf-hint">${c.action}</div><${Sources} links=${c.sources}/></details>`)}
   </div>`}
   </div>
 </aside>`
}
