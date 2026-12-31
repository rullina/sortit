import {html,Icon,Btn,Modal,useState,useEffect,useApp,useRef} from '../ui.js'
import {sections,units,dates,maxSize,note,categories} from './schema.js'
import {request,as64,useBook,commit,refreshBook} from './db.js'
import {points} from '../safety/points.js'
import {checks} from '../safety/checks.js'
import {contents} from '../../inventory/index.js'
import {rub,money} from '../valuation.js'

const names={home:'home',room:'pin',system:'wire',meter:'clock',device:'box',work:'broom',contact:'list',doc:'book'}
const date=v=>v?.split('-').reverse().join('.')
const today=()=>new Date().toLocaleDateString('sv-SE')
const named=id=>[...points,...checks].find(s=>s.id===id)?.title||'Журнал происшествий'
const options=(choices)=>choices.map(([v,t])=>html`<option value=${v}>${t}</option>`)
const fields=k=>({...sections[k][2],note})
const empty={meter:'Добавьте прибор, чтобы записывать показания и сроки поверки.',device:'Добавьте технику, укажите гарантию и свяжите её с вещью.',doc:'Здесь можно хранить договоры, акты и фотографии документов.',work:'Сохраняйте здесь стоимость, исполнителя и дату работ.',contact:'Начните с аварийной службы дома. Сверьте телефон по квитанции.'}
function Editor({card,close,finish}){
 const {layout,inv}=useApp(), {kind,data}=card, [busy,B]=useState(false),[error,E]=useState('')
 const submit=async e=>{
  e.preventDefault()
  if(busy)return
  const form=new FormData(e.currentTarget), file=form.get('attachment')
  const row=Object.fromEntries(Object.keys(fields(kind)).map(k=>[k,String(form.get(k)??'').trim()]))
  B(true);E('')
  try{
   if(file?.size>maxSize)throw Error('Файл больше 12 МБ.')
   const id=await commit({op:'card',kind,id:card.id,rev:card.rev||0,data:row,file:file?.size?{name:file.name,body:await as64(file)}:undefined})
   finish(id)
  }catch(e){E(e.message);B(false)}
 }
 const input=k=>{
   const v=data[k]||''
   let list
   if(k==='room')list=[['','Вся квартира'],...layout.rooms.map(r=>[r.id,r.label])]
   if(k==='item')list=[['','Не выбрано'],...[...inv.items.values()].filter(i=>!i.retired||i.id===v).map(i=>[i.id,i.label])]
   if(k==='unit')list=units.map(t=>[t,t])
   return list?html`<select name=${k} value=${v||list[0][0]}>${options(list)}</select>`:k==='note'?html`<textarea name="note" rows="3" maxLength="4000" value=${v}/>`:html`<input name=${k} required=${k==='title'} maxLength="300" type=${dates.includes(k)?'date':k==='phone'?'tel':'text'} value=${v}/>`
 }
 return html`<${Modal} wide title=${sections[kind][0]+' · '+(card.id?'Изменить':'Добавить')} onClose=${()=>!busy&&close()}>
  <form class="form pp-edit" onSubmit=${submit}>
   <div class="pp-grid">${Object.entries(fields(kind)).map(([k,t])=>html`<label key=${k} class=${['title','source','note'].includes(k)?'full':''}>${t}${k==='title'?' *':''}${input(k)}</label>`)}</div>
   <label>Прикрепить файл · PDF, JPEG или PNG до 12 МБ<input type="file" name="attachment" accept=".pdf,.jpg,.jpeg,.png"/></label>
   <small>Файл добавится к прежним вложениям. Не записывайте коды дверей и пароли.</small>
   <div class="bar">${error&&html`<p role="alert">${error}</p>`}<button type="submit" disabled=${busy} class="btn main">${busy?'Сохраняю…':'Сохранить'}</button><${Btn} disabled=${busy} onClick=${close}>Отмена</${Btn}></div>
  </form></${Modal}>`
}
function Meter({card,readings}){
 const [edit,correct]=useState(null)
 const [error,E]=useState(''),[busy,B]=useState(false)
 const rows=readings.filter(v=>v.card===card.id), unit=card.data.unit
 const enter=async e=>{
  e.preventDefault();if(busy)return
  const form=e.currentTarget, body=new FormData(form)
  B(true);E('')
  try{await commit({op:'reading',id:card.id,rev:card.rev,replace:edit?.seq,...Object.fromEntries(body)});correct(null);form.elements.reading.value=''}
  catch(e){E(e.message)}finally{B(false)}
 }
 return html`<section><h3>Показания · ${unit}</h3>
   ${edit&&html`<p>Исправление записи · ${date(edit.day)} <button class="link" onClick=${()=>correct(null)}>Отмена</button></p>`}
   <form key=${edit?.seq||0} class="pp-enter" onSubmit=${enter}><input name="day" type="date" required value=${edit?.day||today()} max=${today()} aria-label="Дата показания"/><input name="reading" value=${edit?.reading||""} inputmode="decimal" required placeholder="Значение" aria-label="Показание"/><button class="btn main" disabled=${busy} aria-label="Записать показание"><${Icon} n="plus"/></button></form>
   ${error&&html`<p role="alert">${error}</p>`}
   ${rows.map((v,i)=>html`<div class="pp-line"><small>${date(v.day)}</small><button class="link" title="Исправить показание" onClick=${()=>correct(v)}>${v.reading}</button>${rows[i+1]&&html`<small>+${Number((v.reading-rows[i+1].reading).toFixed(4))} ${unit}</small>`}</div>`)}
  </section>`
}
function Values({kind,data,resolve}){
 return html`<dl class="pp-values">${Object.entries(fields(kind)).filter(([k])=>k!=='title'&&data[k]).map(([k,t])=>html`<div><dt>${t}</dt><dd>${resolve(k,data[k])}</dd></div>`)}</dl>`
}
function Detail({card,book,resolve,open,edit}){
 const {layout,inv,go}=useApp(), {id,data,kind}=card,[history,H]=useState(null),[error,E]=useState('')
 const room=kind==='room'?layout.rooms.find(r=>id==='room-'+r.id):null
 const docs=book.docs.filter(f=>f.card===id)
 const attached=room?book.cards.filter(c=>!c.archived&&c.data.room===room.id):[]
 const area=room?.rects.reduce((a,[x,z,x1,z1])=>a+(x1-x)*(z1-z),0)
 const archive=async()=>{try{await commit({op:'archive',id,rev:card.rev});open()}catch(e){E(e.message)}}
 const total=book.cards.filter(c=>!c.archived&&c.kind==='work').reduce((a,c)=>a+(money(c.data.cost)||0),0)
 const safety=book.cards.filter(c=>c.kind==='safety')
 return html`<div class="pp-card">
   <div class="pp-line"><button class="link" onClick=${()=>open()}>← ${kind==='home'?'Обзор':sections[kind][0]}</button>${!card.archived&&html`<${Btn} class="small" onClick=${()=>edit(card)}>Изменить</${Btn}>`}</div>
   <h2>${data.title}</h2>
   ${room&&html`<p class="pp-tip">≈ ${area.toFixed(2).replace('.',',')} м² по 3D-плану · вещей в зоне ${contents(inv,room.id,true).length}</p>`}
   ${kind==='home'&&html`<p class="pp-tip">${layout.rooms.length} зон в модели · ${[...inv.items.values()].filter(i=>!i.retired).length} вещей · ${book.docs.length} вложений</p>`}
   ${kind==='meter'&&!card.archived&&html`<${Meter} card=${card} readings=${book.readings}/>`}
   <${Values} kind=${kind} data=${data} resolve=${resolve}/>
   ${!card.archived&&Object.keys(data).length===1&&html`<p class="muted">Пока есть только название. Дополните карточку после осмотра.</p>`}
   ${docs.length>0&&html`<section><h3>Вложения</h3>${docs.map(f=>html`<a class="pp-file" download=${f.name} href=${'/document/'+f.id}>↓ ${f.name} · ${Math.ceil(f.size/1024)} КБ</a>`)}</section>`}
   ${kind==='home'&&html`<section><h3>По квартире</h3><p>Работы и ремонт · ${rub(total)}</p><button class="link" onClick=${()=>go('safety')}>Безопасность · ${safety.length} карточек ↗</button></section>`}
   ${attached.length>0&&html`<section><h3>В помещении</h3>${attached.map(c=>html`<button class="row" onClick=${()=>open(c)}>${c.data.title}</button>`)}</section>`}
   ${error&&html`<p role="alert">${error}</p>`}
   <div class="pp-line"><button class="link" onClick=${async()=>{try{H(history?null:await request('/history/'+id))}catch(e){E(e.message)}}}>${history?'Скрыть историю':'История изменений'}</button>
    ${!['home','room'].includes(kind)&&html`<button class="link" onClick=${archive}>${card.archived?'Вернуть из архива':'В архив'}</button>`}</div>
   ${history&&(!history.length?html`<small>Предыдущих версий нет.</small>`:history.map(v=>html`<details><summary>${new Date(v.updated).toLocaleString('ru-RU')} · ${v.data.title}</summary>${v.data.previousReading&&html`<p>Исправлено показание · ${v.data.previousReading}</p>`}<${Values} kind=${kind} data=${v.data} resolve=${resolve}/></details>`))}
 </div>`
}


export function Passport(){
 const app=useApp(), {layout,viewer,inv}=app, {book,error,ready}=useBook()
 const [kind,K]=useState('home'),[id,I]=useState(null),[editor,edit]=useState(null),[query,Q]=useState(''),[warn,W]=useState('')
 const relevant=book.cards.filter(c=>Object.hasOwn(sections,c.kind)), active=relevant.filter(c=>!c.archived)
 const home=active.find(c=>c.kind==='home')
 const card=relevant.find(c=>c.id===id)
 const count=k=>active.filter(c=>c.kind===k).length
 const matches=query.trim().toLowerCase()
 const list=matches?active.filter(c=>Object.values(c.data).join(' ').toLowerCase().includes(matches)):kind==='archive'?relevant.filter(c=>c.archived):active.filter(c=>c.kind===kind)
 const resolve=(k,v)=>dates.includes(k)?date(v):k==='cost'?rub(money(v)):k==='room'?layout.rooms.find(r=>r.id===v)?.label||v:k==='item'?inv.items.get(v)?.label||'Вещь из архива':v
 const open=c=>{
   Q('');I(c?.id||null)
   if(c)K(c.archived?'archive':c.kind)
   const room=c?.kind==='room'?c.id.slice(5):c?.data.room
   viewer?.focus(room?{room}:{all:true})
 }
 const move=k=>{K(k);open()}
 const refresh=()=>refreshBook().then(()=>W('')).catch(()=>W('Не удалось обновить данные. Проверьте запуск Sortit.'))
 useEffect(()=>{refresh();app.onPick(hit=>{const r=active.find(c=>c.id==='room-'+hit?.room);if(r)open(r);return true})
   return ()=>app.onPick(null)
 },[viewer,ready])
 useEffect(()=>{
  if(kind==='room'&&!card&&!matches)app.setTags(layout.rooms.map(r=>({key:'pass-'+r.id,at:v=>v.at.room(r.id),body:html`<button onClick=${()=>open(active.find(c=>c.id==='room-'+r.id))}>${r.label}</button>`})))
  else app.setTags([])
 },[kind,id,!!matches,ready])
 const due=book.cards.filter(c=>!c.archived).flatMap(c=>['due','warranty'].filter(k=>c.data[k]).map(k=>({c,k,day:c.data[k]}))).sort((a,b)=>a.day.localeCompare(b.day))
 const row=c=>html`<button key=${c.id} class="pp-entry" onClick=${()=>open(c)}><span class="grow"><b>${c.data.title}</b>
   <small>${[matches?sections[c.kind][0]:null,c.data.room?resolve('room',c.data.room):'',c.data.number,c.data.phone,c.data.cost?resolve('cost',c.data.cost):'',c.data.due?date(c.data.due):''].filter(Boolean).join(' · ')}</small></span><${Icon} n="right" s=${15}/></button>`
 return html`<aside class="panel l glass pp-nav"><div class="scroll">
  <button class="link" onClick=${()=>app.go('home')}>← Квартира</button>
  <h2>Паспорт квартиры</h2>
  <input type="search" value=${query} aria-label="Поиск в паспорте" placeholder="Найти в паспорте" onInput=${e=>{I(null);Q(e.target.value)}}/>
  <div>${Object.entries(sections).map(([k,[name]])=>html`<button class="pp-category" aria-pressed=${kind===k&&!matches} onClick=${()=>move(k)}><${Icon} n=${names[k]}/><span class="grow">${name}</span><small>${k==='home'?'':count(k)||'—'}</small></button>`)}
  <button class="pp-category" onClick=${()=>app.go('safety')}><${Icon} n="shield"/><span class="grow">Безопасность</span>↗</button></div>
  <div class="pp-line"><button class="link" onClick=${()=>move('archive')}>Архив · ${relevant.length-active.length}</button><button class="link" onClick=${refresh}>Обновить</button></div>
  </div><div class="foot"><a class="btn soft" href="/backup" download>Скачать всю базу · SQLite</a></div></aside>
 <aside class="panel r glass pp" aria-label="Карточки паспорта"><div class="scroll" key=${id||kind}>
  ${(warn||error)&&html`<p class="note warm" role="alert">${warn||error}</p>`}
  ${!ready?'База недоступна':card?html`<${Detail} card=${card} book=${book} resolve=${resolve} open=${open} edit=${edit}/>`:matches?html`<h2>Результаты · ${list.length}</h2>${list.map(row)}`:kind==='home'&&home?html`
    <div class="pp-main"><small>МОЙ ДОМ</small><h2>${home.data.title}</h2><p>${[home.data.entrance?'Подъезд '+home.data.entrance:'',home.data.floor?'Этаж '+home.data.floor:'',home.data.flat?'Кв. '+home.data.flat:''].filter(Boolean).join(' · ')}</p>
    <button class="link" onClick=${()=>open(home)}>Сведения о квартире →</button></div>
    <div class="pp-stats">${[['room',count('room'),'зон'],['device',count('device'),'приборов'],['doc',count('doc'),'документов']].map(([k,n,label])=>html`<button onClick=${()=>move(k)}><b>${n}</b><small>${label}</small></button>`)}</div>
    <section><h3>Ближайшие сроки</h3>
     ${!due.length&&html`<p class="muted">Укажите дату поверки, обслуживания или окончания гарантии в карточке.</p>`}
     ${due.map(({c,k,day})=>html`<button class="pp-entry" onClick=${()=>c.kind==='safety'?app.go('safety'):open(c)}><span class="grow"><b>${c.data.title||named(c.id)}</b><small>${k==='warranty'?'Гарантия':c.kind==='meter'?'Поверка':'Проверка'}</small></span><small class=${day<=today()?'pp-hot':''}>${date(day)}</small></button>`)}
    </section>
    <section><h3>С чего начать</h3>${[['contact','Аварийный телефон дома'],['meter','Номер и поверка счётчика'],['system','Вводы холодной и горячей воды']].map(([k,label])=>html`<button class="pp-entry" onClick=${()=>move(k)}><span class="grow">${label}</span><${Icon} n="right" s=${15}/></button>`)}</section>
    <small>Личная база на этом компьютере. Резервная копия содержит и документы.</small>
  `:html`<h2>${sections[kind]?.[0]||'Архив'}</h2>
   ${kind!=='archive'&&kind!=='room'&&html`<${Btn} kind="main" icon="plus" onClick=${()=>edit({kind,data:{}})}>Добавить</${Btn}>`}
   ${kind==='work'&&html`<p>Всего · ${rub(list.reduce((sum,c)=>sum+(money(c.data.cost)||0),0))}</p>`}
   ${!list.length&&html`<p class="muted">${empty[kind]||'Здесь пока нет записей.'}</p>`}
   <div>${list.map(row)}</div>`}
 </div></aside>
 ${editor&&html`<${Editor} card=${editor} close=${()=>edit(null)} finish=${saved=>{edit(null);I(saved);K(editor.kind);Q('')}}/>`}`
}
