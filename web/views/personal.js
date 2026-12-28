import { html, useApp, useState, useRef, Modal, Btn, Icon } from '../ui.js'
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
  const [error, fail] = useState(''), [traits, change] = useState(item.traits || []), [ideas, toggle] = useState(false)
  const [advice, hint] = useState(''), form = useRef()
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
  function save(e) {
    e.preventDefault()
    try {
      const data = new FormData(form.current), get = k => String(data.get(k) ?? '').trim()
      const label = get('label'), place = get('place'), model = get('model'), valueKop = money(get('value'))
      check(label, 'Укажите название вещи.')
      const match = [...inv.items.values()].some(i => !i.retired && i.id !== id && fold(i.label) === fold(label) && fold(i.model || '') === fold(model))
      if (match && !confirm('Такая вещь уже есть. Записать ещё одну?')) return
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
      if (!id) Object.assign(body, {look:item.look || guess(label).look, ...(item.fits && {fits:item.fits})})
      events.push({kind,item:it,...body})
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
      if (!app.send(events, label + (id ? ' · изменения сохранены' : ' · добавлено'))) return fail('Запись не подтверждена. Проверьте связь и список в другой вкладке.')
      onClose()
      if (e.submitter?.name === 'next') {
        setTimeout(()=>app.editItem(null, {place:events.find(e=>e.kind==='seen')?.place}),0)
      } else {
        app.select({item:it},true)
        draft.done?.(it)
      }
    } catch (err) { fail(err.message) }
  }
  const add = name => { change([...traits,[name,'']]); toggle(false) }
  return html`<${Modal} title=${id ? 'Изменить вещь' : 'Добавить вещь'} onClose=${onClose}>
    <form class="form intake" ref=${form} onSubmit=${save} autocomplete="off">
      ${field('Что это','label',item.label,{required:true,placeholder:'Название вещи или набора'})}
      ${field('Где сейчас','place',original,{list:'locations',placeholder:'Например, на полу у окна'})}
      <datalist id="locations">${locations.map(([name])=>html`<option value=${name} />`)}</datalist>
      ${field('Цена покупки за всё, ₽','paid',decimal(item.purchaseKop),{inputmode:'decimal',placeholder:'Если помните'})}
      <details class="more"><summary>Подробнее</summary>
        <div class="two">${field('Количество','count',item.count ?? 1,{type:'number',min:item.supply ? 0 : 1,max:1000000,required:true})}
        ${field('Оценка за всё, ₽','value',decimal(item.valueKop),{inputmode:'decimal'})}</div>
        <div class="two">${field('Когда куплено','purchased',item.purchased,{placeholder:'2025 или 2025-03-16'})}
        ${field('Категория','category',item.category,{list:'cats'})}</div>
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
        <button type="submit" class="btn main grow">Сохранить</button>
        ${!id && !draft.done && html`<button type="submit" name="next" class="btn soft">Сохранить и ещё</button>`}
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
  const all = [...app.inv.items.values()].reverse().map(i=>({...i, count:i.count??1, place:placeOf(app,i), year:(i.purchased||'').slice(0,4)}))
  const live = all.filter(i=>!i.retired), total = stats(live,key,'place')
  const eligible = by.startsWith('trait:') ? live.map(i=>({...i,trait:i.traits?.find(([n])=>n===by.slice(6))?.[1]})).filter(i=>i.trait) : live
  const groups = stats(eligible,key,by.startsWith('trait:')?'trait':by).groups
  const rows = all.filter(i=>(mode==='archive'?i.retired:!i.retired) && (mode!=='missing'||!i.place) && (mode!=='unknown'||i[key]==null)
    && fold([i.label,i.category,i.model,i.place,i.note,i.purchased,...(i.aliases||[]),...(i.traits||[]).flat()].join(' ')).includes(fold(q)))
  if (order==='price') rows.sort((a,b)=>(b[key]??-1)-(a[key]??-1))
  if (order==='name') rows.sort((a,b)=>a.label.localeCompare(b.label,'ru'))
  function pick(i) {
    if (!i.retired) return app.select({item:i.id},true)
    if (confirm('Вернуть «'+i.label+'» в список?') && app.send({kind:'void',of:i.retired},'Вещь снова в списке')) filter('all')
  }
  return html`<div class="personal-list">
    <div class="personal-heading"><h2>Мои вещи</h2><button class="link" onClick=${()=>app.setDialog({type:'list'})}>Добавить списком</button></div>
    ${live.length > 0 && html`<div class="personal-intro">
      <div class="personal-heading"><div class="bar">${[['purchaseKop','Покупки'],['valueKop','Оценка сейчас']].map(([k,t])=>html`<${Btn} kind="ghost" class="small" aria-pressed=${key===k} onClick=${()=>metric(k)}>${t}</${Btn}>`)}</div>
      <button class="link" aria-expanded=${show} onClick=${()=>toggle(!show)}>${show?'Свернуть':'Статистика'}</button></div>
      <strong>${total.priced ? rub(total.total) : 'Нет данных'}</strong>
      <small>${things(total.units)} · Сумма указана у ${total.priced} из ${live.length} карточек</small>
      ${show && html`<select aria-label="Разбивка стоимости" value=${by} onChange=${e=>group(e.target.value)}>
        <option value="place">По месту</option><option value="category">По категории</option><option value="year">По году покупки</option>
        ${knownTraits(app).map(n=>html`<option value=${'trait:'+n}>${n}</option>`)}
      </select>${groups.map(g=>html`<div><div class="personal-heading"><span>${g.label} · ${g.cards}</span><b>${rub(g.priced?g.amount:null)}</b></div><progress max=${groups[0].amount||1} value=${g.amount}></progress></div>`)}`}
    </div>`}
    ${all.length > 0 && html`<div class="bar"><input type="search" class="grow" value=${q} placeholder="Название или место" aria-label="Отобрать вещи" onInput=${e=>setQ(e.target.value)} />
      <select aria-label="Сортировка" value=${order} onChange=${e=>sort(e.target.value)}><option value="new">Новые</option><option value="price">Дорогие</option><option value="name">По имени</option></select>
      <select aria-label="Показать" value=${mode} onChange=${e=>filter(e.target.value)}><option value="all">Все вещи</option><option value="unknown">Без суммы</option><option value="missing">Без места</option><option value="archive">Архив</option></select></div>`}
    ${rows.length ? html`<div class="table">${rows.map(i=>html`<button class=${'line '+(app.sel.item===i.id?'on':'')} key=${i.id} onClick=${()=>pick(i)}>
      <span><b>${i.label}</b>${i.count>1?' × '+i.count:''}</span><small>${i.place||'Место не указано'}</small><b>${i.retired?'Вернуть':rub(i[key])}</b></button>`)}</div>` :
      html`<p class="muted">${all.length?'Здесь пока нет вещей.':'Нажмите «Добавить вещь» вверху. Для начала достаточно названия.'}</p>`}
  </div>`
}
