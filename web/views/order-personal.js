import { html, useApp, useState, Btn, Section, More } from '../ui.js'
import { wearable } from '../../care/clothes.js'
import { short } from '../labels.js'
import { askLabels } from './labels.js'
import { placeOptions } from './dialogs.js'
import { pendingHomes, cableList, washState, nextBatch } from './order-actions.js'

const IDEAS = {
  move: [
    ['FlyLady · распаковка по комнатам','https://flylady.ru/fly/viewtopic.php?p=1934429'],
    ['Reddit · короткие подходы после переезда','https://www.reddit.com/r/AutisticAdults/comments/1j1a8o7/']
  ],
  wire: [
    ['Reddit · номера на обоих концах','https://www.reddit.com/r/homelab/comments/hbf3m9/'],
    ['Reddit · доступ к проводам под столом','https://www.reddit.com/r/DeskCableManagement/comments/1w1pezg/'],
    ['YouTube · пример рабочего стола','https://www.youtube.com/watch?v=oJBKE_LMTfk']
  ],
  wash: [
    ['FlyLady · сортировка до стирки','https://flylady.ru/fly/viewtopic.php?p=1930539'],
    ['Reddit · одежда для повторной носки','https://www.reddit.com/r/declutter/comments/14qh9fe/'],
    ['YouTube · как сократить складывание','https://www.youtube.com/watch?v=cOe7Cigxv4M'],
    ['Home Assistant · повторные напоминания','https://community.home-assistant.io/t/wash-done-notification-with-nag/642142']
  ]
}

function Why({topic,children}) {
  return html`<details class="more"><summary>Почему так</summary><p>${children}</p>
    <small>Идеи из личного опыта. Подойдут ли они вам, покажет практика.</small>
    ${IDEAS[topic].map(([name,url])=>html`<p><a class="link" href=${url} target="_blank" rel="noreferrer">${name} ↗</a></p>`)}
  </details>`
}

export function AfterMove({minutes}) {
  const app=useApp(), [at,choose]=useState(''), [where,setWhere]=useState('')
  const queue=pendingHomes(app.inv,app.trip?.bag)
  const selected=queue.find(x=>x.item.id===at) || queue[0]
  const options=placeOptions(app,p=>!['bag','pocket','person'].includes(p.type))
  const pick=id=>{choose(id); setWhere('')}
  function save() {
    const dest=app.inv.places.get(where)
    if (!selected || !options.some(o=>o.id===where) || !dest) return
    if (app.send({kind:'item.edit',item:selected.item.id,home:where}, 'Постоянное место · '+app.path(where))) pick('')
  }
  return html`<${Section} title="После переезда">
    <div class="note">${minutes===2?'Выберите одну вещь с пола и решите, где будете её искать.':minutes===10?'Разберите одну коробку. Сначала выберите постоянное место для вещей ежедневного пользования.':'Освободите проход в одной комнате. Разложите нужное, остальное оставьте в одной подписанной коробке.'}</div>
    ${selected ? html`<div class="form">
      <label>Без постоянного места · ${queue.length}<select value=${selected.item.id} onChange=${e=>pick(e.target.value)}>
        ${queue.map(({item,place})=>html`<option value=${item.id}>${item.label}${place?' · '+app.path(place):''}</option>`)}
      </select></label>
      <small>Сейчас · ${app.path(selected.place)||'место не записано'}</small>
      <label>Где хранить<select value=${where} onChange=${e=>setWhere(e.target.value)}>
        <option value="">Выберите место</option>
        ${options.map(o=>html`<option value=${o.id}>${app.path(o.id)}</option>`)}
      </select></label>
      <${Btn} kind="main" disabled=${!options.some(o=>o.id===where)} onClick=${save}>Назначить место</${Btn}>
      <small>Текущее место останется прежним. Когда переложите вещь, отметьте это во вкладке «Места».</small>
      <button class="link" onClick=${()=>app.askPlace(selected.item.id)}>Записать, где лежит сейчас</button>
    </div>` : html`<p class="muted">В очереди пока нет вещей. Можно начать с того, что лежит рядом.</p>`}
    <div class="bar"><${Btn} icon="plus" onClick=${()=>app.editItem(null)}>Добавить вещь</${Btn}><${Btn} onClick=${()=>app.setDialog({type:'list'})}>Списком</${Btn}></div>
    <${Why} topic="move">Назначайте место по одной вещи. Так можно остановиться в любой момент и продолжить с оставшихся. Для смешанной коробки удобнее сначала записать содержимое списком.</${Why}>
  </${Section}>`
}

export function CableCare() {
  const app=useApp(), {list,suggestion}=cableList(app.inv,app.gear.links)
  const issues=list.filter(row=>row.issue)
  const update=i=>{
    const next=i.label.trim()+' '+suggestion
    if (next.length>180 || short(next)!==suggestion) return app.editItem(i.id)
    app.send({kind:'item.edit',item:i.id,label:next}, 'Новый номер · '+suggestion)
  }
  const row=({i,code,link,issue})=>html`<div class="note" key=${i.id}><b>${i.label}</b>
    <p>${issue==='group'?'Для маркировки нужен отдельный предмет на каждый провод.':issue==='duplicate'?'Совпали обозначения на бирках.':issue?'Можно дать проводу короткий номер.':'Две бирки · '+code}</p>
    <div class="choice">
      ${issue && issue!=='group' && html`<${Btn} class="small" onClick=${()=>update(i)}>Добавить ${suggestion} к имени</${Btn}>`}
      <${Btn} class="small" onClick=${()=>app.editItem(i.id)}>Изменить</${Btn}>
      ${link && html`<${Btn} class="small" onClick=${()=>{app.go('wires'); app.select({item:i.id})}}>Схема</${Btn}>`}
    </div>
  </div>`
  return html`<${Section} title="Провода под столом">
    <p>Сфотографируйте исходную схему. Сверьте оба конца одного провода, подпишите их одинаково. Соберите по назначению на многоразовые липучки.</p>
    ${list.length ? html`<div class="bar">
      <${Btn} kind="main" onClick=${()=>askLabels(app,'cable')}>Бирки на оба конца</${Btn}>
      <${Btn} onClick=${()=>app.go('wires')}>Подключения</${Btn}>
    </div>
    ${issues.some(r=>['duplicate','group'].includes(r.issue)) && html`<small>Перед печатью исключите группы и совпадающие номера.</small>`}
    <${More} list=${[...issues,...list.filter(r=>!r.issue)]} n=${3} row=${row} />` : html`<small>Список проводов пока пуст.</small>`}
    <${Btn} icon="plus" onClick=${()=>app.editItem(null,{look:'cable',category:'Кабели',label:'Кабель '+suggestion})}>Новый кабель · ${suggestion}</${Btn}>
    <${Why} topic="wire">Назначение провода может измениться. Номер остаётся на бирке, а подключение можно исправить в схеме. Липучки удобно открывать, если часто меняете технику.</${Why}>
  </${Section}>`
}

function Load({rows,action,title,button}) {
  const app=useApp(), [selected,select]=useState([]), [minutes,setMinutes]=useState('90')
  const ids=rows.map(r=>r.e.id), checked=selected.filter(id=>ids.includes(id))
  const send=()=>{
    const changes=nextBatch(rows,checked,action,Date.now(),Number(minutes))
    if (changes.length && app.send(changes,title+' · '+changes.length)) select([])
  }
  if (!rows.length) return ''
  return html`<${Section} title=${title} aside=${html`<button class="link" onClick=${()=>select(checked.length===ids.length?[]:ids)}>${checked.length===ids.length?'Снять выбор':'Выбрать все'}</button>`}>
    ${rows.map(({item,e,due})=>html`<label class="tick row" key=${e.id}>
      <input type="checkbox" checked=${checked.includes(e.id)} onChange=${ev=>select(ev.target.checked?[...checked,e.id]:checked.filter(id=>id!==e.id))}/>
      <span>${item.label}${(e.n || item.count)>1?' × '+(e.n || item.count):''}
      ${action==='unload' && Number.isFinite(e.checkAt) && html`<small>${due?'Пора проверить машину':'Проверить '+new Date(e.checkAt).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</small>`}</span>
    </label>`)}
    <form class="form" onSubmit=${e=>{e.preventDefault(); send()}}>
      ${action==='start' && html`<label>Проверить через, мин<input required type="number" min="1" max="1440" value=${minutes} onInput=${e=>setMinutes(e.target.value)} /></label>`}
      <button type="submit" class="btn main" disabled=${!checked.length}>${button}</button>
    </form>
  </${Section}>`
}

export function WashCare() {
  const app=useApp(), {worn,wash,drying}=washState(app.inv,app.store.log,app.now)
  const [pick,choose]=useState('')
  const available=[...app.inv.items.values()].filter(i=>wearable(i) && (!app.clothes.has(i.id) || app.clothes.get(i.id)?.state==='clean'))
  return html`
    <${Load} rows=${wash} action="unload" title="В машине" button="Вынул, сушится" />
    <${Load} rows=${drying} action="clean" title="Сушится" button="Высохло" />
    <${Load} rows=${worn} action="start" title="Ждёт стирки" button="Запустил стирку" />
    ${!worn.length && !wash.length && !drying.length && html`<p class="muted">Ожидающих стирок нет. Укажите, что отправили в корзину.</p>`}
    ${available.length ? html`<div class="form"><label>В корзину<select value=${pick} onChange=${e=>choose(e.target.value)}><option value="">Выбрать одежду</option>
      ${available.map(i=>html`<option value=${i.id}>${i.label}${i.count>1?' · все '+i.count+' шт.':''}</option>`)}
    </select></label><${Btn} disabled=${!available.some(i=>i.id===pick)} onClick=${()=>{if (app.send({kind:'cloth.set',state:'worn',item:pick},'В корзине')) choose('')}}>Отложил в стирку</${Btn}></div>` :
      html`<${Btn} icon="plus" onClick=${()=>app.editItem(null,{category:'Одежда'})}>Добавить одежду</${Btn}>`}
    <small>Время проверки задаёте вы. Напоминание видно в «Порядке». Машина не подключена. Отметка «Высохло» не меняет место вещи.</small>
    <${Why} topic="wash">Выбирайте только вещи из текущей загрузки. Для одежды, которую ещё наденете, выделите отдельный крючок. Носки можно складывать сразу в секцию ящика. Проверка по времени остаётся до отметки о выгрузке.</${Why}>`
}
