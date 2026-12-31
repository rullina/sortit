import {unknownLabel} from '../unknown-intake.js'
import {BoxDock} from './box-review.js'
import {PhotoIntake} from './photo-intake.js'
import {FitFields} from './fit.js'
import {isClothing, profileOf, readProfile} from '../wardrobe.js'
import {ValueMap} from './value-map.js'
import { html, useApp, useState, useEffect, useRef, Modal, Btn, Icon } from '../ui.js'
import {twins} from '../twins.js'
import {photoTwins} from '../photo-match.js'
import {as64} from '../passport/db.js'
import {refreshPhotos,shrink,photoKeys,photoOf,registerPhoto,attachPhoto} from '../photos.js'
import { newId } from '../store.js'
import { guess } from '../guess.js'
import { rub, decimal, datePart, money, fold, dimensions, stats, check } from '../valuation.js'
import { locate } from '../../inventory/index.js'
import { things } from '../format.js'

const prompts = ['Купил бы снова?', 'Как часто пользуюсь?', 'Гарантия до', 'Состояние', 'Для чего', 'Кому одолжил', 'Где купил', 'С чем совместимо', 'Что с этим сделать?']
const axes = ['Ширина','Высота','Глубина']
const reorder = v => v && [v[0], v[2], v[1]]
const placeOf = (app,i) => app.path(locate(app.inv,i.id)?.place)
const knownTraits = app => [...new Set([...app.inv.items.values()].flatMap(i => (i.traits || []).map(t=>t[0])))]
const field = (label, name, value, extra = {}) => html`<label>${label}<input name=${name} defaultValue=${value ?? ''} maxlength="180" ...${extra} /></label>`

export function PersonalEditor({id, draft = {}, onClose}) {
  const app = useApp(), inv = app.inv, item = id ? inv.items.get(id) : draft
  const [unknown, markUnknown] = useState(false)
  const [error, fail] = useState(''), [traits, change] = useState(item.traits || []), [ideas, toggle] = useState(false)
  const [advice, hint] = useState(''), form = useRef()
  useEffect(()=>{
    if(!id||!draft.priceFocus)return
    const frame=requestAnimationFrame(()=>{
      const input=form.current?.elements.namedItem(draft.priceFocus==='valueKop'?'value':'paid')
      if(!input)return
      const details=input.closest('details')
      if(details)details.open=true
      input.focus()
    })
    return ()=>cancelAnimationFrame(frame)
  },[id,draft.priceFocus])
  const [clothing,clothe]=useState(isClothing(item)||(!item.category&&guess(item.label).category==='Одежда'))
  const [look,setLook]=useState(item.look||guess(item.label).look)
  useEffect(()=>{
    if(!id||!draft.fitOpen)return
    const frame=requestAnimationFrame(()=>{
      const controls=Array.from(form.current?.querySelectorAll('.wd-group input')||[])
      const input=draft.fitFocus?(controls.find(i=>i.value)||controls[0]):form.current?.elements.namedItem('fit-size')
      input?.focus()
      input?.scrollIntoView({block:'center'})
    })
    return ()=>cancelAnimationFrame(frame)
  },[id,draft.fitOpen,draft.fitFocus])
  const inspect=()=>{
    const fields=form.current.elements
    const proposed=guess(fields.label.value)
    setLook(proposed.look)
    clothe(isClothing({category:fields.category.value.trim()||proposed.category}))
  }
  const original = id ? placeOf(app,item) : app.path(draft.place)
  const locations = [...inv.places.values()].filter(p=>p.id !== 'home').map(p=>[app.path(p.id),p.id])
  const sizes = reorder(item.sizeMm) || []
  function extract() {
    const fields = form.current.elements, result = dimensions(fields.snippet.value)
    if (!result) return hint('Нужна одна строка с тремя размерами предмета в мм или см.')
    if (axes.some(k => fields[k].value) && !confirm('Заменить размеры в форме?')) return
    axes.forEach((k,i)=>{ fields[k].value = result[i] })
    fields.sizeSource.value = fields.productUrl.value || 'Карточка товара'
    hint('Сверьте порядок ширины, высоты и глубины.')
  }
  const [review,show]=useState(null), [busy,working]=useState(false), [pic,picture]=useState(null)
  const locked=useRef(false),upload=useRef(),heading=useRef()
  function reviewItem(target){
    onClose();app.select({item:target},true);draft.done?.(target)
  }
  function create(plan){
    const {it,events,body,next,matches,photo}=plan
    const opts={review:matches.length?{item:it,matches:matches.map(m=>m.id)}:undefined,photo:photo?{id:it,body:photo}:undefined}
    if (!app.send(events,body.label+(id?' · изменения сохранены':' · добавлено'),opts)){
      fail('Запись не подтверждена. Обновите список перед повтором.');return
    }
    if(photo)registerPhoto(it)
    onClose()
    if(next)setTimeout(()=>app.editItem(null,{...(app.tab==='wardrobe'&&{category:'Одежда',fitOpen:true}),place:events.find(e=>e.kind==='seen')?.place}),0)
    else {app.select({item:it},true);draft.done?.(it)}
  }
  async function resolve(action,target){
    if(locked.current)return
    locked.current=true;working(true);fail('')
    try{
      if(action==='new'){create(review);return}
      if(action==='photo'){
        await attachPhoto(target,review.photo)
        app.say('Фото в карточке. Количество и стоимость прежние.','ok')
      }
      if(action==='move'){
        const steps=review.events.filter(e=>e.kind==='place.add'||e.kind==='seen').map(e=>e.kind==='seen'?{...e,item:target}:e)
        if(!steps.length||!app.send(steps,'Место обновлено'))return fail('Проверьте место и обновите список.')
      }
      reviewItem(target)
    }catch(err){fail(err.message)}
    finally{locked.current=false;working(false)}
  }
  async function save(e) {
    e.preventDefault()
    if(locked.current||review)return
    locked.current=true;working(true);fail('')
    const next=e.submitter?.name==='next'
    try {
      const data = new FormData(form.current), get = k => String(data.get(k) ?? '').trim()
      const label = unknown ? unknownLabel(inv,get('label')) : get('label'), place = get('place'), model = get('model'), valueKop = money(get('value'))
      check(label, 'Укажите название вещи.')
      const dims = axes.map(k => get(k).replace(',','.'))
      const sizeMm = dims.some(Boolean) ? reorder(dims.map(Number)) : null
      if (sizeMm) check(sizeMm.every(n => n > 0 && n < 1e6),'Проверьте все три размера в миллиметрах.')
      const pairs = traits.map(t => t.map(x=>x.trim())).filter(t=>t.some(Boolean))
      check(pairs.every(t=>t.every(Boolean)) && new Set(pairs.map(t=>fold(t[0]))).size === pairs.length, 'Укажите разные характеристики и заполните значения.')
      for (const name of ['modelUrl','productUrl']) check(!get(name) || /^https?:\/\//i.test(get(name)), 'Нужна ссылка с https:// или http://.')
      const it = id || newId('i'), events = [], kind = id ? 'item.edit' : 'item.add'
      const body = { label, count:Number(get('count')), category:get('category') || guess(label).category,
        model, note:get('note'), purchaseKop:money(get('paid')), purchased:datePart(get('purchased')), valueKop,
        valuedAt:valueKop == null ? null : valueKop === item.valueKop ? item.valuedAt : new Date().toISOString(),
        traits:pairs, productUrl:get('productUrl'), modelUrl:get('modelUrl'), sizeMm, sizeSource:sizeMm ? get('sizeSource') : '' }
      if (!id && unknown) body.mystery=true
      if (!id) Object.assign(body, {look:item.look || guess(label).look, ...(item.fits && {fits:item.fits})})
      if(isClothing(body)){
        body.category='Одежда'
        body.wardrobe=readProfile(get)
        const color=item.color||guess(label).color
        if(!id&&color)body.color=color
      }
      events.push({kind,item:it,...body})
      if(!id&&isClothing(body)&&get('fit-first'))events.push({kind:'wardrobe.note',item:it,text:get('fit-first')})
      if (!id || place !== original) {
        check(place || !original || !id,'Введите новое место или оставьте прежнее.')
        if (place) {
          const matches = locations.filter(([s])=>fold(s)===fold(place))
          check(matches.length <= 1, 'Есть несколько мест с таким названием. Уточните место в карточке.')
          const spot = matches[0]?.[1] || newId('p')
          if (!matches.length) events.push({kind:'place.add',place:spot,label:place,parent:'home',type:'surface'})
          events.push({kind:'seen',item:it,place:spot,source:'tap'})
        }
      }
      const items=[...inv.items.values()].filter(i=>!i.retired)
      const matches=id?[]:twins(body,items)
      if(id&&(fold(label)!==fold(item.label)||fold(model)!==fold(item.model||''))&&twins({...body,id},items).length&&!confirm('Есть похожая карточка. Сохранить изменения этой вещи?'))return
      let photo,skipped=0
      if(pic&&!id){
        const blob=await shrink(pic)
        photo=await as64(blob)
        await refreshPhotos()
        const entries=items.flatMap(i=>photoKeys(i.id).map(key=>({id:i.id,url:photoOf(key)})))
        const images=await photoTwins(blob,entries)
        if(!form.current)return
        skipped=images.skipped
        for(const match of images.matches){
          const same=matches.find(m=>m.id===match.id)
          if(same)same.reason+=' · '+match.reason.toLowerCase()
          else matches.push(match)
        }
      }
      const plan={matches,it,events,next,body,photo,place,skipped}
      if(matches.length||skipped){
        show(plan);requestAnimationFrame(()=>heading.current?.focus());return
      }
      create(plan)
    }catch(err){fail(err.name==='InvalidStateError'?'Не удалось прочитать фотографию. Выберите другой файл.':err.message)}
    finally{locked.current=false;working(false)}
  }
  const add = name => { change([...traits,[name,'']]); toggle(false) }
  return html`<${Modal} title=${id ? 'Изменить вещь' : draft.fitOpen?'Добавить одежду':'Добавить вещь'} onClose=${onClose}>
    ${review&&html`<div class="form twin-review">
      <div><h3 ref=${heading} tabindex="-1">${review.matches.length?'Уже есть в учёте?':'Проверка фото неполная'}</h3>
      <p class="muted">${review.body.label} · ${review.body.count} шт.${review.body.purchaseKop!=null?' · '+rub(review.body.purchaseKop):''}</p>
      <small>Сумма и количество пока не изменились.</small></div>
      ${review.skipped>0&&html`<div class="note warm">Не удалось сверить фото · ${review.skipped}. Проверьте список вручную.</div>`}
      ${review.matches.map(m=>{
        const i=inv.items.get(m.id)
        if(!i||i.retired)return null
        const path=placeOf(app,i),url=photoOf(i.id)
        return html`<section key=${i.id} class="twin-option">
          <div class="twin-id">${url&&html`<img src=${url} alt="" />`}<div><small>${m.reason}</small>
          <b>${[i.label,i.model,...(isClothing(i)?[profileOf(i).brand,profileOf(i).size]:[])].filter(Boolean).join(' · ')}</b>
          <span>${path||'Место неизвестно'} · ${i.count??1} шт.${i.purchaseKop!=null?' · '+rub(i.purchaseKop):''}</span></div></div>
          <div class="bar">
            <${Btn} disabled=${busy} onClick=${()=>resolve('open',i.id)}>Открыть карточку</${Btn}>
            ${review.photo&&!m.reason.toLowerCase().includes('то же фото')&&html`<${Btn} disabled=${busy} onClick=${()=>resolve('photo',i.id)}>Прикрепить фото</${Btn}>`}
            ${review.place&&fold(review.place)!==fold(path)&&html`<${Btn} disabled=${busy} onClick=${()=>resolve('move',i.id)}>Переместить · ${review.place}</${Btn}>`}
          </div>
        </section>`
      })}
      ${error&&html`<div class="note hot" role="alert">${error}</div>`}
      <div class="bar"><${Btn} disabled=${busy} onClick=${()=>{show(null);fail('')}}>Назад</${Btn}>
      <${Btn} kind="main" disabled=${busy} onClick=${()=>resolve('new')}>${review.matches.length?'Это другая вещь · добавить':'Всё равно добавить'}</${Btn}></div>
    </div>`}
    <form class="form intake" inert=${busy||undefined} aria-busy=${busy} style=${review?'display:none':''} ref=${form} onSubmit=${save} autocomplete="off">
      ${field('Что это','label',item.label,{required:!unknown,onInput:inspect,placeholder:unknown?'Можно без названия':draft.fitOpen?'Например, серое худи':'Название вещи или набора'})}
      ${!id&&!draft.fitOpen&&!draft.fits&&html`<label class="tick pt-mark"><input type="checkbox" checked=${unknown} onChange=${e=>markUnknown(e.target.checked)}/>Не знаю, от чего эта деталь</label>`}
      ${field('Где сейчас','place',original,{list:'locations',placeholder:'Например, на полу у окна'})}
      <datalist id="locations">${locations.map(([name])=>html`<option value=${name} />`)}</datalist>
      ${field('Цена покупки за всё, ₽','paid',decimal(item.purchaseKop),{inputmode:'decimal',placeholder:'Если помните'})}
      ${!id&&html`<div class="bar twin-upload">
        <input type="file" accept="image/*" aria-label="Фото новой вещи" hidden ref=${upload} onChange=${e=>{picture(e.target.files[0]||null);fail('')}}/>
        <${Btn} icon="camera" disabled=${busy} onClick=${()=>upload.current.click()}>${pic?'Другое фото':'Добавить фото'}</${Btn}>
        ${pic&&html`<small>${pic.name}</small><${Btn} icon="x" aria-label="Убрать выбранное фото" disabled=${busy} onClick=${()=>{upload.current.value='';picture(null)}} />`}
        ${busy&&html`<small role="status">Сверяю с картотекой…</small>`}
      </div>`}
      <${FitFields} hidden=${!clothing} look=${look} focus=${!!draft.fitFocus} open=${!!draft.fitOpen||!!id&&clothing} item=${item} creating=${!id} />
      <details class="more"><summary>Подробнее</summary>
        <div class="two">${field('Количество','count',item.count ?? 1,{type:'number',min:item.supply ? 0 : 1,max:1000000,required:true})}
        ${field('Оценка за всё, ₽','value',decimal(item.valueKop),{inputmode:'decimal'})}</div>
        <div class="two">${field('Когда куплено','purchased',item.purchased,{placeholder:'2025 или 2025-03-16'})}
        ${field('Категория','category',item.category,{list:'cats',onInput:inspect})}</div>
        <datalist id="cats">${[...new Set([...inv.items.values()].map(i=>i.category).filter(Boolean))].map(c=>html`<option value=${c} />`)}</datalist>
        ${field('Заметка','note',item.note,{maxlength:4000})}
        ${traits.map((pair,i)=>html`<div class="bar">${pair.map((v,j)=>html`<input class="grow" value=${v} maxlength="180" placeholder=${j?'Значение':'Характеристика'} aria-label=${j?'Значение':'Характеристика'} onInput=${e=>change(traits.map((p,k)=>k!==i?p:p.map((x,l)=>l===j?e.target.value:x)))} />`)}<${Btn} kind="ghost" icon="x" aria-label="Убрать характеристику" onClick=${()=>change(traits.filter((_,k)=>k!==i))} /></div>`)}
        <${Btn} icon="plus" onClick=${()=>toggle(!ideas)}>Характеристика</${Btn}>
        ${ideas && html`<div class="bar">${[...new Set([...prompts,...knownTraits(app),''])].map(n=>html`<${Btn} class="small" onClick=${()=>add(n)}>${n || 'Свой вариант'}</${Btn}>`)}</div>`}
        <details class="more"><summary>Модель, размеры и 3D</summary>
          ${field('Модель','model',item.model)}${field('Страница товара','productUrl',item.productUrl,{type:'url',maxlength:2048})}
          ${field('Строка размеров из карточки товара','snippet','',{placeholder:'Ш × В × Г, например 12 × 8 × 6 см'})}
          <${Btn} onClick=${extract}>Подставить размеры</${Btn}> <small>${advice}</small>
          <div class="three">${axes.map((name,i)=>field(name+', мм',name,sizes[i],{inputmode:'decimal'}))}</div>
          ${field('Источник размеров','sizeSource',item.sizeSource,{maxlength:2048})}
          ${field('Ссылка на 3D-модель','modelUrl',item.modelUrl,{type:'url',maxlength:2048})}
        </details>
      </details>
      <div class="bar">${error && html`<div class="note hot" role="alert">${error}</div>`}
        <button disabled=${busy} type="submit" class="btn main grow">Сохранить</button>
        ${!id && !draft.done && html`<button disabled=${busy} type="submit" name="next" class="btn soft">Сохранить и ещё</button>`}
        ${id && html`<${Btn} kind="ghost" onClick=${()=>{if (confirm('Убрать вещь в архив?') && app.send({kind:'item.retire',item:id},'Вещь в архиве')) {onClose();app.select({})}}}>В архив</${Btn}>`}
      </div>
    </form>
  </${Modal}>`
}

export function PriceCard({item:i}) {
  const app = useApp()
  return html`<div class="pricecard"><div class="bar"><b class="grow">${rub(i.purchaseKop)}</b><button class="link" onClick=${()=>app.editItem(i.id)}>Изменить</button></div>
    <small>Покупка${i.purchased ? ' · '+i.purchased : ''}${i.valueKop!=null?' · Сейчас '+rub(i.valueKop):''}</small>
    ${i.model && html`<p>${i.model}</p>`}
    ${(i.traits || []).map(([k,v])=>html`<p><small>${k}</small>  ${v}</p>`)}
  </div>`
}

export function PersonalList({q,setQ,cat,setCat}) {
  const app = useApp(), [key,metric] = useState('purchaseKop'), [by,group] = useState('place')
  const [mode,filter] = useState('all'), [order,sort] = useState('new'), [show,toggle] = useState(false)
  const [map,display]=useState(false)
  const photo=()=>app.setDialog({type:'custom',body:onClose=>html`<${PhotoIntake} onClose=${onClose}/>`})
  if(map)return html`<${ValueMap} metric=${key} setMetric=${metric} close=${()=>{app.select({});app.viewer?.focus({all:true});display(false)}}/>`
  const all = [...app.inv.items.values()].reverse().map(i=>({...i, count:i.count??1, place:placeOf(app,i), year:(i.purchased||'').slice(0,4)}))
  const live = all.filter(i=>!i.retired), total = stats(live,key,'place')
  const finds=live.filter(i=>i.mystery).length
  const eligible = by.startsWith('trait:') ? live.map(i=>({...i,trait:i.traits?.find(([n])=>n===by.slice(6))?.[1]})).filter(i=>i.trait) : live
  const groups = stats(eligible,key,by.startsWith('trait:')?'trait':by).groups
  const rows = all.filter(i=>(mode==='archive'?i.retired:!i.retired) && (mode!=='finds'||i.mystery) && (mode!=='missing'||!i.place) && (mode!=='unknown'||i[key]==null)
    && fold([i.label,i.category,i.model,i.wardrobe?.brand,i.wardrobe?.size,i.place,i.note,i.purchased,...(i.aliases||[]),...(i.traits||[]).flat()].join(' ')).includes(fold(q)))
  if (order==='price') rows.sort((a,b)=>(b[key]??-1)-(a[key]??-1))
  if (order==='name') rows.sort((a,b)=>a.label.localeCompare(b.label,'ru'))
  function pick(i) {
    if (!i.retired) return app.select({item:i.id},true)
    const matches=twins(i,[...app.inv.items.values()])
    const msg=matches.length?'Похожая вещь уже в списке. Вернуть «'+i.label+'» как отдельную вещь?':'Вернуть «'+i.label+'» в список?'
    if (confirm(msg) && app.send({kind:'void',of:i.retired},'Вещь снова в списке')) filter('all')
  }
  return html`<div class="personal-list">
    <div class="personal-heading"><h2>Мои вещи</h2><button class="wd-open" onClick=${()=>app.go('wardrobe')}><${Icon} n="shirt" s=${16}/>Гардероб</button><button class="vm-open"  onClick=${()=>{app.select({});app.viewer?.focus({all:true});display(true)}}>Карта стоимости</button><button class="link"  onClick=${()=>app.setDialog({type:'list'})}>Добавить списком</button></div>
    <${BoxDock} resumeOnly/>
    ${live.length > 0 && html`<div class="personal-intro">
      <div class="personal-heading"><div class="bar">${[['purchaseKop','Покупки'],['valueKop','Оценка сейчас']].map(([k,t])=>html`<${Btn} kind="ghost" class="small" aria-pressed=${key===k} onClick=${()=>metric(k)}>${t}</${Btn}>`)}</div>
      <button class="link" aria-expanded=${show} onClick=${()=>toggle(!show)}>${show?'Свернуть':'Статистика'}</button></div>
      <strong>${total.priced ? rub(total.total) : 'Нет данных'}</strong>
      <div class="up-start"><small>${things(total.units)} · Сумма указана у ${total.priced} из ${live.length} карточек</small>
      <button class="from-photo" onClick=${photo}><${Icon} n="camera" s=${16}/>С фото</button>
      <button class="link" onClick=${()=>app.go('unpack')}>Разобрать вещи →</button></div>
      ${show && html`<select aria-label="Разбивка стоимости" value=${by} onChange=${e=>group(e.target.value)}>
        <option value="place">По месту</option><option value="category">По категории</option><option value="year">По году покупки</option>
        ${knownTraits(app).map(n=>html`<option value=${'trait:'+n}>${n}</option>`)}
      </select>${groups.map(g=>html`<div><div class="personal-heading"><span>${g.label} · ${g.cards}</span><b>${rub(g.priced?g.amount:null)}</b></div><progress max=${groups[0].amount||1} value=${g.amount}></progress></div>`)}`}
    </div>`}
    <div class="pt-inbox">
      <button class="pt-add" onClick=${()=>app.setDialog({type:'unknown'})}><span>?</span>От чего эта хрень?<${Icon} n="plus" s=${15}/></button>
      ${(finds>0||mode==='finds')&&html`<button class="pt-queue" aria-pressed=${mode==='finds'} onClick=${()=>{filter(mode==='finds'?'all':'finds');setQ('')}}>${mode==='finds'?'Все вещи':'Находки · '+finds}</button>`}
    </div>
    ${all.length > 0 && html`<div class="bar"><input type="search" class="grow" value=${q} placeholder="Название или место" aria-label="Отобрать вещи" onInput=${e=>setQ(e.target.value)} />
      <select aria-label="Сортировка" value=${order} onChange=${e=>sort(e.target.value)}><option value="new">Новые</option><option value="price">Дорогие</option><option value="name">По имени</option></select>
      <select aria-label="Показать" value=${mode} onChange=${e=>filter(e.target.value)}><option value="all">Все вещи</option><option value="unknown">Без суммы</option><option value="missing">Без места</option><option value="finds">Неопознанные детали</option><option value="archive">Архив</option></select></div>`}
    ${rows.length ? html`<div class="table">${rows.map(i=>html`<button class=${'line '+(app.sel.item===i.id?'on':'')} key=${i.id} onClick=${()=>pick(i)}>
      <span>${i.mystery&&html`<span class="pt-dot" aria-label="Неопознанная деталь">?</span>`}<b>${i.label}</b>${i.count>1?' × '+i.count:''}</span><small>${i.place||'Место не указано'}</small><b>${i.retired?'Вернуть':rub(i[key])}</b></button>`)}</div>` :
      html`<div class="up-intro"><h3>${all.length?'Нет подходящих вещей':'Начни с того, что под рукой'}</h3>
        <p class="muted">${all.length?'Измени поиск или фильтр.':'Сфотографируй несколько предметов или запиши их списком. Перед сохранением проверь названия и количество.'}</p>
        ${!live.length&&html`<div class="bar"><${Btn} icon="camera" kind="main" onClick=${photo}>Разобрать фото</${Btn}><${Btn} icon="box" onClick=${()=>app.go('unpack')}>Разобрать вещи</${Btn}></div>`}</div>`}
  </div>`
}
