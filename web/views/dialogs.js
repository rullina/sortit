// Dialogs: choosing a place, adding a thing or a place, attaching a part, and everything about the file with data.
import {SavedPlaceFields,sizeDraft} from './where-fit.js'
import {measurable,placeSizes} from '../fit-places.js'
import { KIND, kindOf, wrongSize } from '../bags.js'
import { html, Licenses, useApp, useState, useRef, Modal, Picker, Btn, Icon } from '../ui.js'
import { childrenOf, within, contents, chain } from '../../inventory/index.js'
import { newId, readBackup } from '../store.js'
import {places as safePlaces,reason,tripBags,floorPlan} from '../unpack.js'
import { parseList } from '../../capture/index.js'
import { keepHome, forgetHome } from '../home.js'
import { seedEvents } from '../seed.js'
import { saveFile } from '../files.js'
import { askLabels } from './labels.js'
import { packPhotos, photoCount, unpackPhotos } from '../photos.js'
import { COLORS } from '../colors.js'
import { count, things, lower } from '../format.js'
import { LOOKS } from '../../scene/things.js'
import { guess } from '../guess.js'
import { graphics } from '../stage.js'

export const LOOK_NAMES = { box: 'Коробка', camera: 'Камера', lens: 'Объектив', light: 'Свет', stand: 'Стойка', head: 'Головка стойки', case: 'Чехол, кейс', pouch: 'Мешочек', battery: 'Аккумулятор', charger: 'Зарядка', bank: 'Павербанк', cable: 'Кабель', hub: 'Хаб, адаптер', laptop: 'Ноутбук', tablet: 'Планшет', phones: 'Наушники', keys: 'Ключи', passport: 'Документ', book: 'Книга', shirt: 'Футболка, рубашка, кофта', pants: 'Брюки, джинсы, юбка', jacket: 'Куртка', hat: 'Шапка, кепка', socks: 'Носки', towel: 'Полотенце', shoes: 'Обувь', bottle: 'Бутылка', brush: 'Щётка', umbrella: 'Зонт', tool: 'Инструмент', small: 'Мелочь', crate: 'Ящик', backpack: 'Рюкзак', suitcase: 'Чемодан' }
export const placeOptions = (app, filter = () => true) => [...app.inv.places.values()].filter(p => (p.parent || (app.home.personal && p.id !== 'home')) && filter(p)).map(p => ({ id: p.id, label: p.label, hint: app.path(p.parent) })).sort((a, b) => (a.hint + a.label).localeCompare(b.hint + b.label, 'ru'))

export function PlaceDialog({ item, utterance, done, title, onChoose, onClose }) {
  const app = useApp(), thing = app.inv.items.get(item), pick = o => { onClose(); if (onChoose) return onChoose(o.id); if (app.report([{ kind: 'seen', item, place: o.id, ...(utterance ? { utterance } : {}), source: utterance ? 'text' : 'tap' }]) && done) done() }
  return html`<${Modal} title=${title || `Куда положили: ${lower(thing.label)}?`} onClose=${onClose}>${thing?.home && html`<${Btn} icon="home" class="big" style="width:100%;margin-bottom:10px" onClick=${() => pick({ id: thing.home })}>На своё место: ${app.path(thing.home)}</${Btn}>`}<${Picker} options=${placeOptions(app)} onPick=${pick} placeholder="Комната, шкаф, полка или коробка" /></${Modal}>`
}
export function AttachDialog({ item, onClose }) {
  const app = useApp(), thing = app.inv.items.get(item), options = [...app.inv.items.values()].filter(i => !i.retired && i.id !== item).sort((a, b) => (b.id === thing.fits) - (a.id === thing.fits)).map(i => ({ id: i.id, label: i.label, hint: i.id === thing.fits ? 'Подходит к ней' : i.category }))
  return html`<${Modal} title=${`К чему прикрепили: ${lower(thing.label)}?`} onClose=${onClose}><${Picker} options=${options} placeholder="Вещь-основа" onPick=${o => { onClose(); app.report([{ kind: 'attached', item, to: o.id, source: 'tap' }]) }} /></${Modal}>`
}
export function ItemDialog({ id, draft = {}, onClose }) {
  const app = useApp(), was = id ? app.inv.items.get(id) : { ...draft, home: draft.place || null }, [f, setF] = useState({ label: was.label || '', category: was.category || '', look: was.look || 'box', home: was.home || '', fits: was.fits || '', critical: !!was.critical, soft: !!was.soft, fragile: !!was.fragile, count: was.count ?? 1, supply: !!was.supply, min: was.supply?.min ?? 1, w: was.sizeMm ? was.sizeMm[0] / 10 : '', d: was.sizeMm ? was.sizeMm[1] / 10 : '', h: was.sizeMm ? was.sizeMm[2] / 10 : '', mass: was.massG || '', aliases: (was.aliases || []).join(', '), note: was.note || '', hours: was.power?.hours || '', night: was.perNight || '', last: !!was.last, soon: !!was.soon, a: was.ends?.[0] || '', b: was.ends?.[1] || '', length: was.lengthM || '', carries: was.carries || '', color: was.color || '' }), [error, setError] = useState('')
  const set = k => e => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }), cats = [...new Set([...app.inv.items.values()].map(i => i.category).filter(Boolean))].sort(), [wide] = useState(!!(was.power || was.fits || was.aliases?.length || was.note))
  const save = e => {
    e.preventDefault(); const label = f.label.trim(); if (!label) return setError('Назовите вещь'); const dims = [f.w, f.d, f.h].map(Number); if (dims.some(Boolean) && !dims.every(v => v > 0)) return setError('Нужны все три размера или ни одного')
    const twin = [...app.inv.items.values()].find(i => !i.retired && i.id !== id && i.label.toLowerCase() === label.toLowerCase()); if (twin) return setError(`«${twin.label}» уже есть. Уточните название, например цвет или номер.`)
    const it = id || newId('i'), body = { label, category: f.category.trim() || 'Разное', look: f.look, home: f.home || null, fits: f.fits || null, critical: f.critical, soft: f.soft, fragile: f.fragile, count: Math.max(f.supply ? 0 : 1, Math.round(+f.count) || (f.supply ? 0 : 1)), supply: f.supply ? { min: Math.max(0, Math.round(+f.min) || 0) } : null, aliases: f.aliases.split(',').map(s => s.trim()).filter(Boolean), note: f.note.trim(), color: f.color || null, power: +f.hours > 0 ? { hours: +f.hours } : null, perNight: +f.night > 0 ? +f.night : null, last: f.last, soon: f.soon, sizeMm: dims.every(v => v > 0) ? dims.map(v => Math.round(v * 10)) : null, massG: +f.mass > 0 ? +f.mass : null, ...(f.look === 'cable' ? { ends: f.a.trim() && f.b.trim() ? [f.a.trim(), f.b.trim()] : null, lengthM: +f.length > 0 ? +f.length : null, carries: f.carries.trim() || null } : {}) }
    const events = id ? [{ kind: 'item.edit', item: id, ...body }] : [{ kind: 'item.add', item: it, ...body }, ...(f.home ? [{ kind: 'seen', item: it, place: f.home, source: 'tap' }] : [])]
    if (app.send(events, id ? `${label}: сохранено` : `${label}: добавлено`)) { onClose(); app.select({ item: it }, true); draft.done && draft.done(it) }
  }
  return html`<${Modal} title=${id ? 'Правка вещи' : 'Новая вещь'} wide onClose=${onClose}><form class="form" onSubmit=${save}>
    <div class="two"><label>Название<input value=${f.label} onInput=${set('label')} placeholder="Как вы её называете" /></label><label>Раздел<input list="cats" value=${f.category} onInput=${set('category')} placeholder="Например, Кабели" /><datalist id="cats">${cats.map(c => html`<option value=${c} />`)}</datalist></label></div>
    <div class="two"><label>${id ? 'Постоянное место' : 'Где лежит'}<select value=${f.home} onChange=${set('home')}><option value="">Не указано</option>${placeOptions(app).map(o => html`<option value=${o.id}>${o.hint ? o.hint + ' · ' : ''}${o.label}</option>`)}</select></label><label>Вид в квартире<select value=${f.look} onChange=${set('look')}>${LOOKS.filter(k => LOOK_NAMES[k]).map(k => html`<option value=${k}>${LOOK_NAMES[k]}</option>`)}</select></label></div>
    <div class="three"><label>Ширина, см<input type="number" min="0" step="0.1" value=${f.w} onInput=${set('w')} /></label><label>Глубина, см<input type="number" min="0" step="0.1" value=${f.d} onInput=${set('d')} /></label><label>Высота, см<input type="number" min="0" step="0.1" value=${f.h} onInput=${set('h')} /></label></div>
    <div class="two"><label>Вес, г<input type="number" min="0" value=${f.mass} onInput=${set('mass')} /></label><label>Сколько штук<input type="number" min=${f.supply ? 0 : 1} value=${f.count} onInput=${set('count')} /></label></div>
    <div class="bar" style="gap:18px"><label class="tick"><input type="checkbox" checked=${f.critical} onChange=${set('critical')} />Нельзя забыть</label><label class="tick"><input type="checkbox" checked=${f.fragile} onChange=${set('fragile')} />Хрупкая</label><label class="tick"><input type="checkbox" checked=${f.soft} onChange=${set('soft')} />Мягкая, сжимается</label><label class="tick" title="Зубная щётка, зарядка телефона"><input type="checkbox" checked=${f.last} onChange=${set('last')} />Укладывать в последний момент</label><label class="tick" title="Документы, наушники, вода: в сумке лягут сверху"><input type="checkbox" checked=${f.soon} onChange=${set('soon')} />Достаю в дороге</label><label class="tick" title="Салфетки, батарейки, мыло"><input type="checkbox" checked=${f.supply} onChange=${set('supply')} />Расходник, следить за остатком</label></div>
    ${f.supply && html`<label>Напомнить купить, когда останется<input type="number" min="0" value=${f.min} onInput=${set('min')} /></label>`}
    ${f.look === 'cable' && html`<div class="two"><label>Разъём с одного конца<input list="plugs" value=${f.a} onInput=${set('a')} placeholder="USB-C" /></label><label>И с другого<input list="plugs" value=${f.b} onInput=${set('b')} placeholder="HDMI" /></label></div><div class="two"><label>Длина, м<input type="number" min="0" step="0.1" value=${f.length} onInput=${set('length')} /></label><label>Что передаёт<input value=${f.carries} onInput=${set('carries')} placeholder="Если проверяли: видео, данные, заряд" /></label></div><datalist id="plugs">${['USB-C', 'USB-A', 'Micro-USB', 'Lightning', 'HDMI', 'Mini-HDMI', 'Micro-HDMI', 'DisplayPort', 'XLR', '3,5 мм', '6,3 мм', 'Ethernet'].map(x => html`<option value=${x} />`)}</datalist>`}
    ${+f.count > 1 && html`<label>Сколько штук нужно на одну ночь<input type="number" min="0" step="0.5" value=${f.night} onInput=${set('night')} placeholder="Пусто: берём одну" /></label>`}
    <details class="more" open=${wide}><summary>Ещё: цвет, зарядка, съёмная часть, другие названия, заметка</summary>
      <div class="lab">Цвет<div class="swatches" role="group" aria-label="Цвет">${COLORS.map(([id, name, hex]) => html`<button type="button" key=${id} title=${name} aria-label=${name} aria-pressed=${f.color === id} style=${`background:${hex}`} onClick=${() => setF({ ...f, color: f.color === id ? '' : id })}></button>`)}</div></div>
      <div class="two"><label>Съёмная часть от<select value=${f.fits} onChange=${set('fits')}><option value="">Самостоятельная вещь</option>${[...app.inv.items.values()].filter(i => !i.retired && i.id !== id).map(i => html`<option value=${i.id}>${i.label}</option>`)}</select></label><label>Другие названия, через запятую<input value=${f.aliases} onInput=${set('aliases')} placeholder="жёлтый кабель, запасной" /></label></div>
      <div class="two"><label>Полная зарядка, ч<input type="number" min="0" step="0.5" value=${f.hours} onInput=${set('hours')} /></label><label>Заметка<input value=${f.note} onInput=${set('note')} /></label></div></details>
    ${error && html`<div class="note hot" role="alert">${error}</div>`}
    <div class="bar"><button class="btn main" type="submit">${id ? 'Сохранить' : 'Добавить'}</button><${Btn} onClick=${onClose}>Отмена</${Btn}>${id && html`<span class="grow"></span><${Btn} kind="ghost" icon="trash" onClick=${() => { if (app.send([{ kind: 'item.retire', item: id }], `${was.label}: больше нет в списке`)) { onClose(); app.select({}) } }}>Больше нет</${Btn}>`}</div></form></${Modal}>`
}
const KINDS = [['shelf', 'Полка'], ['box', 'Коробка'], ['bag', 'Сумка, рюкзак, чемодан'], ['cabinet', 'Шкаф, стеллаж'], ['surface', 'Поверхность'], ['pocket', 'Карман']]
export function ListDialog({ onClose, initialPlace }) { // many things at once: the text on the left, what the site understood on the right
  const app = useApp(), { inv } = app, [text, setText] = useState(''), [pick, setPick] = useState({}), [cat, setCat] = useState(''), cats = [...new Set([...inv.items.values()].map(i => i.category).filter(Boolean))].sort()
  const [common,setCommon]=useState(initialPlace||''),[error,fail]=useState(''),[onFloor,setFloor]=useState(false)
  const bags=tripBags(app.trips), targets=app.home.personal?safePlaces(inv,bags):null
  const canFloor=targets&&targets.some(p=>p.id===common&&p.type==='room')
  let floorSpot=null, floorError=''
  if(canFloor&&onFloor){
    try{
      floorSpot=floorPlan(inv,common,'@floor')
      if(floorSpot.events.length)targets.push({id:floorSpot.id,label:app.path(common)+' · На полу'})
    }catch(e){floorError=e.message}
  }
  const rows = parseList(text, { items: [...inv.items.values()].filter(i => !i.retired), places: [...inv.places.values()].filter(p => p.parent) }).map(r => ({ ...r, place: pick[r.label] ?? r.place ?? (app.home.personal&&!r.known&&!r.said?(floorSpot?.id||common):null) })), fresh = rows.filter(r => !r.known&&!r.ambiguous), moved = rows.filter(r => r.known && r.place), all = targets?targets.map(p=>({id:p.id,label:p.label})):placeOptions(app)
  const add = () => {
    fail('')
    if(rows.some(r=>r.ambiguous))return
    if(floorError)return fail(floorError)
    if(rows.some(r=>!Number.isSafeInteger(r.count)||r.count>1000000))return fail('Проверь количество в списке.')
    if(targets){
      if(rows.some(r=>r.place&&!targets.some(p=>p.id===r.place)))return fail('Место недоступно. Сверь строки списка.')
      for(const r of moved){
        const i=inv.items.get(r.known),message=reason(inv,i,bags)
        if(message)return fail(i.label+' · '+message+'. Измени эту карточку отдельно.')
      }
    }
    const events = [...fresh.flatMap(r => { const item = newId('i'), home = r.place || null; return [{ kind: 'item.add', item, label: r.label, ...guess(r.label), ...(cat.trim() ? { category: cat.trim() } : {}), home:app.home.personal?null:home, count: r.count }, ...(home ? [{ kind: 'seen', item, place: home, source: 'tap' }] : [])] }), ...moved.map(r => ({ kind: 'seen', item: r.known, place: r.place, source: 'tap' }))]
    if(floorSpot?.events.length&&events.some(e=>e.place===floorSpot.id)){
      const id=newId('p')
      for(const e of events)if(e.place===floorSpot.id)e.place=id
      events.unshift({...floorSpot.events[0],place:id})
    }
    if(events.length>1000)return fail('Слишком длинный список. Раздели его на части.')
    if (app.send(events, [fresh.length && `Добавлено: ${things(fresh.length)}`, moved.length && `место записано: ${things(moved.length)}`].filter(Boolean).join(', '),{guardUndo:true})) onClose();else fail('Запись не подтверждена. Проверь похожие вещи и изменения в других окнах.')
  }
  return html`<${Modal} title="Вещи списком" wide onClose=${onClose}><div class="form up-intake"><p class="muted">Одна вещь на строку. Место можно указать через запятую или отдельной строкой с двоеточием.</p>
    <textarea rows="4" aria-label="Список вещей" value=${text} onInput=${e => {setText(e.target.value);setPick({});fail('')}} placeholder=${'Серое худи\nКабель USB-C 3 шт\nФотоаппарат'}></textarea>
    ${targets&&html`<label class="up-bulkline">Где лежат новые вещи
     <select aria-label="Общее место для новых вещей" value=${common} onChange=${e=>{setCommon(e.target.value);setFloor(false);setPick(prev=>Object.fromEntries(Object.entries(prev).filter(([,v])=>v!=='@floor')));fail('')}}><option value="">Укажу позже</option>${targets.filter(p=>p.id!=='@floor').map(p=>html`<option value=${p.id}>${p.label}</option>`)}</select></label>
     ${canFloor&&html`<div class="up-bulk"><input id="up-floor" type="checkbox" checked=${onFloor} onChange=${e=>{setFloor(e.target.checked);setPick(prev=>Object.fromEntries(Object.entries(prev).filter(([,v])=>v!=='@floor')));fail('')}}/><label for="up-floor">Пока на полу в этой комнате</label></div>`}
     <small>Только для новых строк без адреса. Постоянное место можно выбрать при разборе.</small>`}
    ${error&&html`<p role="alert" class="note hot">${error}</p>`}
    ${!!rows.length && html`<div class="list">${rows.map(r => html`<div class="line" key=${r.label}><span><b>${r.label}</b>${r.count > 1 ? html` <small>${r.count} шт.</small>` : ''}${r.ambiguous&&html`<br /><small class="warn">${r.conflict?'Разные места или количество. Уточни повторяющиеся строки.':'Несколько карточек. Уберите строку и выберите вещь в «Мои вещи».'}</small>`}${r.repeat&&html`<br/><small>Одинаковые строки учтены один раз</small>`}${r.known ? html`<br /><small>уже есть · ${inv.items.get(r.known)?.count??1} шт. · ${r.place?'перенесётся вся карточка':'без изменений'}</small>` : ''}${!r.place && r.said ? html`<small class="warn">${r.options.length ? `«${r.said}»: мест несколько` : `«${r.said}»: такого места нет`}</small>` : ''}</span>
      <select aria-label=${`Место: ${r.label}`} value=${r.place || ''} onChange=${e => setPick({ ...pick, [r.label]: e.target.value })}><option value="">Место потом</option>${[...all].sort((a, b) => r.options.includes(b.id) - r.options.includes(a.id)).map(o => html`<option value=${o.id}>${o.hint ? o.hint + ' · ' : ''}${o.label}</option>`)}</select></div>`)}</div>
      <label>Раздел для новых вещей<input list="lcats" value=${cat} onInput=${e => setCat(e.target.value)} placeholder="Подберу по названию" /><datalist id="lcats">${cats.map(c => html`<option value=${c} />`)}</datalist></label>`}
    <div class="bar"><${Btn} kind="main" disabled=${rows.some(r=>r.ambiguous)||(!fresh.length && !moved.length)} onClick=${add}>${rows.some(r=>r.ambiguous)?'Уточните вещь':fresh.length ? `Добавить: ${things(fresh.length)}` : moved.length ? 'Записать места' : 'Добавить'}</${Btn}><${Btn} onClick=${onClose}>Отмена</${Btn}></div></div></${Modal}>`
}
export function PlaceEditor({ id, parent, onClose }) {
  const app = useApp(), { inv } = app, was = id ? inv.places.get(id) : {}, [f, setF] = useState({ label: was.label || '', type: was.type || 'box', parent: was.parent || parent || '', look: kindOf(was), ...Object.fromEntries(['a', 'b', 'c'].map((k, i) => [k, was.sizeMm ? was.sizeMm[i] / 10 : ''])), mass: was.massG ? was.massG / 1000 : '', limit: was.limitG ? was.limitG / 1000 : '' }), [error, setError] = useState(''), room = id && app.layout.rooms.some(r => r.id === id), set = k => e => setF({ ...f, [k]: e.target.value })
  const [inner,setInner]=useState(()=>sizeDraft(was.innerMm)),[outer,setOuter]=useState(()=>sizeDraft(was.outerMm)),[fitStamp]=useState(app.store.log.length)
  const measure=app.home.personal&&!room&&measurable(f)
  const save = e => {
    e.preventDefault(); const label = f.label.trim(); if (!label) return setError('Нужно название'); if (!room && !f.parent) return setError('Где это стоит?')
    const bag = f.type === 'bag', cm = [f.a, f.b, f.c].map(Number), some = bag && cm.some(Boolean), bad = some && (cm.every(v => v > 0) ? wrongSize(f.look, cm) : 'Нужны все три размера сумки или ни одного'); if (bad) return setError(bad)
    const grams = v => +v > 0 ? Math.round(+v * 1000) : null, look = f.type === 'box' ? 'crate' : bag ? f.look : undefined, more = bag ? { sizeMm: some ? cm.map(v => Math.round(v * 10)) : null, massG: grams(f.mass), limitG: grams(f.limit) } : {}, events = id ? [{ kind: 'place.edit', place: id, label, type: f.type, look, ...more }, ...(f.parent !== was.parent && !room ? [{ kind: 'place.move', place: id, to: f.parent }] : [])] : [{ kind: 'place.add', place: newId('p'), label, type: f.type, parent: f.parent, look, ...more }]
    const dimensions=measure&&(inner.some(Boolean)||outer.some(Boolean))||was.innerMm||was.outerMm
    if(dimensions){
      try{
        const mm=measure?placeSizes(f.type,inner,outer):{innerMm:null,outerMm:null}
        Object.assign(events[0],mm,{fitStamp})
      }catch(e){return setError(e.message)}
    }
    if (app.send(events, `${label}: сохранено`,dimensions?{guardUndo:true}:undefined)) { onClose(); app.select({ place: id || events[0].place }, true) }
  }
  const empty = id && !room && !contents(inv, id, true).length && !childrenOf(inv, id).length
  return html`<${Modal} title=${id ? 'Правка места' : 'Новое место'} onClose=${onClose}><form class="form" onSubmit=${save}><label>Название<input value=${f.label} onInput=${e => setF({ ...f, label: e.target.value, ...(!id && f.type === 'bag' ? { look: /чемодан/i.test(e.target.value) ? 'suitcase' : /спорт|дорожн/i.test(e.target.value) ? 'duffel' : f.look } : {}) })} placeholder="Например, Коробка 08" /></label>
    ${!room && html`<div class="two"><label>Что это<select value=${f.type} onChange=${e => setF({ ...f, type: e.target.value })}>${KINDS.map(([k, n]) => html`<option value=${k}>${n}</option>`)}</select></label><label>Где стоит<select value=${f.parent} onChange=${e => setF({ ...f, parent: e.target.value })}><option value="">Выберите</option>${placeOptions(app, p => !id || !within(inv, p.id, id)).map(o => html`<option value=${o.id}>${o.hint ? o.hint + ' · ' : ''}${o.label}</option>`)}</select></label></div>`}
    ${f.type === 'bag' && html`<label>Какая сумка<select value=${f.look} onChange=${set('look')}>${Object.entries(KIND).map(([k, v]) => html`<option value=${k}>${v[0]}</option>`)}</select></label>
      <div class="three">${KIND[f.look][1].map((n, i) => { const k = 'abc'[i]; return html`<label key=${k}>${n}, см<input type="number" min="1" step="0.5" value=${f[k]} onInput=${set(k)} /></label>` })}</div><p class="muted">Внутри основного отделения, рулеткой. Для мягкой сумки расправьте её. Если размеров нет, возьму типовые.</p>
      <div class="two"><label>Вес пустой, кг<input type="number" min="0" step="0.1" value=${f.mass} onInput=${set('mass')} /></label><label>Предел веса с вещами, кг<input type="number" min="0" step="0.5" value=${f.limit} onInput=${set('limit')} placeholder="Например, норма багажа" /></label></div>`}
    ${measure&&html`<${SavedPlaceFields} type=${f.type} inner=${inner} outer=${outer} setInner=${setInner} setOuter=${setOuter}/>`}
    ${(was.innerMm&&!measure||was.outerMm&&f.type!=='box')&&html`<p class="note warm">После смены типа несовместимые размеры будут убраны.</p>`}
    ${id && f.parent !== was.parent && html`<div class="note">Вместе с этим местом переедет всё, что внутри: ${things(contents(inv, id, true).length)}.</div>`}${error && html`<div class="note hot" role="alert">${error}</div>`}
    <div class="bar"><button class="btn main" type="submit">Сохранить</button><${Btn} onClick=${onClose}>Отмена</${Btn}>${empty && html`<span class="grow"></span><${Btn} kind="ghost" icon="trash" onClick=${() => { if (app.send([{ kind: 'place.retire', place: id }], `${was.label}: убрано`)) { onClose(); app.select({}) } }}>Убрать</${Btn}>`}</div></form></${Modal}>`
}

export function Menu({ first = null, onClose }) {
  const app = useApp(), { store, home } = app, [step, setStep] = useState(first), [text, setText] = useState(''), log = useRef(), plan = useRef(), n = [...app.inv.items.values()].filter(i => !i.retired).length
  const read = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) return f.text() }
  const restore = async e => { const t = await read(e); if (t) check(t) }, check = t => { const r = readBackup(t); setStep(r.error ? { error: r.error } : { restore: r }) }
  const loadHome = async e => { const t = await read(e); if (!t) return; const bad = keepHome(t); if (bad) setStep({ error: 'План не подошёл. ' + bad.join('. ') }); else location.reload() }
  const clean = () => { const only = (function walk(list) { return list.map(p => ({ ...p, in: p.in && walk(p.in) })) })(home.seed.places); app.aside.keep(); store.replace(seedEvents({ places: only, items: [], chargers: home.seed.chargers, devices: home.seed.devices })); onClose(); app.select({}); app.startRound(); app.say('Чистый список, места остались. Начнём с первого.') }
  const pics = Object.keys(step?.restore?.photos || {}).length
  if (home.personal && step === 'data') return html`<${Modal} title="Копия и данные" onClose=${onClose}><div class="form">
    <p>Копия SQLite содержит вещи, фотографии, паспорт квартиры, документы и отметки о безопасности. План квартиры и 3D-модель хранятся отдельно в папке profile. Держите обе копии в защищённом месте.</p>
    <a class="btn main" href="/backup" download>Скачать всю базу SQLite</a>
    <${Btn} onClick=${() => backup(app)}>Только вещи и журнал с фото · JSON</${Btn}>
    <${Btn} kind="ghost" onClick=${() => setStep(null)}>Назад</${Btn}>
  </div></${Modal}>`
  if (step?.restore) return html`<${Modal} title="Вернуть из копии?" onClose=${onClose}><div class="form"><p>В копии ${count(step.restore.events.length, 'запись', 'записи', 'записей')}${pics ? ` и ${pics} фото` : ''}. Они заменят то, что есть сейчас.</p>${step.restore.bad.length ? html`<div class="note warm">Не подошли: ${count(step.restore.bad.length, 'запись', 'записи', 'записей')}. Они не будут загружены.</div>` : ''}<div class="bar"><${Btn} kind="main" onClick=${async () => { const { events, photos } = step.restore; app.aside.keep(); store.replace(events); onClose(); app.select({}); app.say('Копия загружена'); if (photos) { const n = await unpackPhotos(photos).catch(() => 0); app.say(n === pics ? `Копия загружена, фото: ${n}` : `Копия загружена. Фото вернулось ${n} из ${pics}.`, n === pics ? 'ok' : 'bad') } }}>Заменить</${Btn}><${Btn} onClick=${() => setStep('data')}>Назад</${Btn}></div></div></${Modal}>`
  if (step === 'clean' || step === 'example') return html`<${Modal} title=${step === 'clean' ? 'Начать со своими вещами?' : 'Вернуть пример?'} onClose=${onClose}><div class="form"><p>${step === 'clean' ? `${things(n)} и поездки будут убраны, комнаты и шкафы останутся.` : 'Все нынешние записи заменит пример с выдуманными вещами.'}</p><p class="muted">Нынешние записи останутся в этом меню до следующей замены. Надёжнее ещё и сохранить копию.</p><div class="bar"><${Btn} icon="down" onClick=${() => backup(app)}>Сначала сохранить копию</${Btn}></div><div class="bar"><${Btn} kind="main" onClick=${step === 'clean' ? clean : () => { app.aside.keep(); store.replace(seedEvents(home.seed)); onClose(); app.select({}); app.say('Пример на месте') }}>${step === 'clean' ? 'Начать чисто' : 'Вернуть пример'}</${Btn}><${Btn} onClick=${() => setStep('data')}>Назад</${Btn}></div></div></${Modal}>`
  if (step === 'copy') return html`<${Modal} title="Копия текстом" wide onClose=${onClose}><div class="form"><p class="muted">Скопируйте и сохраните в файл. Чтобы вернуть, вставьте сюда такой же текст.</p><textarea rows="10" aria-label="Копия данных" value=${text} onInput=${e => setText(e.target.value)} onFocus=${e => e.target.select()}></textarea><div class="bar"><${Btn} kind="main" onClick=${async () => { try { await navigator.clipboard.writeText(text); app.say('Скопировано') } catch { app.say('Скопируйте вручную: Ctrl+A, Ctrl+C в этом поле') } }}>Скопировать</${Btn}><${Btn} onClick=${() => check(text)}>Вернуть из этого текста</${Btn}><${Btn} onClick=${() => setStep('data')}>Назад</${Btn}></div></div></${Modal}>`
  const old = step === 'data' && app.aside.read(), at = old && /"exported": ?"([^"]+)/.exec(old), before = at && new Date(at[1]).toLocaleString('ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }), light = app.viewer?.stats().lite, Item = ({ icon, name, sub, ...p }) => html`<button class="row" ...${p}><${Icon} n=${icon} /><span><b>${name}</b><small>${sub}</small></span></button>`
  if (step === 'data' || step?.error) return html`<${Modal} title="Копия и данные" onClose=${onClose}>${step?.error && html`<div class="note hot" role="alert" style="margin-bottom:10px">${step.error}</div>`}<p class="muted" style="margin-bottom:8px">${app.cloud && app.cloud !== 'error' ? (app.cloud === 'empty' ? 'Первая ваша запись сохранится и в этом браузере, и в вашем Claude' : 'Записи хранятся в этом браузере и в вашем Claude') : 'Записи хранятся только в этом браузере'}: ${count(store.log.length, 'событие', 'события', 'событий')}, ${things(n)}.</p>
    <${Item} icon="save" name="Скачать копию" sub=${photoCount() ? `Файл со всеми записями и фото (${photoCount()})` : 'Файл со всеми записями'} onClick=${() => backup(app)} /><${Item} icon="box" name="Вернуть из копии" sub="Файл заменит нынешние записи" onClick=${() => log.current.click()} /><${Item} icon="edit" name="Копия текстом" sub=${photoCount() ? 'Если файлы не скачиваются. Без фото' : 'Если файлы не скачиваются'} onClick=${() => { setText(store.export()); setStep('copy') }} />
    ${before && html`<${Item} icon="undo" name="Вернуть прежние записи" sub=${`Те, что были до замены ${before}`} onClick=${() => check(app.aside.read())} />`}
    <${Item} icon="broom" name="Начать со своими вещами" sub="Комнаты и шкафы останутся" onClick=${() => setStep('clean')} /><${Item} icon="turn" name="Вернуть пример" sub="Выдуманные вещи и поездка" onClick=${() => setStep('example')} />
    <${Item} icon="home" name="Загрузить свой план квартиры" sub="Файл с комнатами и мебелью, только на этом компьютере" onClick=${() => plan.current.click()} />${home.own && !window.SORTIT_HOME && html`<${Item} icon="x" name="Убрать свой план" sub="Вернётся вымышленная квартира" onClick=${() => { forgetHome(); location.reload() }} />`}
    <${Item} icon="left" name="Назад" sub="Остальное меню" onClick=${() => setStep(null)} />
    <input type="file" accept=".json,application/json" hidden ref=${log} onChange=${restore} /><input type="file" accept=".json,application/json" hidden ref=${plan} onChange=${loadHome} /></${Modal}>`
  return html`<${Modal} title="Меню" onClose=${onClose}>
    <${Item} icon="undo" name="Отменить последнее" sub=${store.undoable ? store.undoable.note || 'последняя запись' : 'в этом окне ещё ничего не менялось'} disabled=${!store.undoable} onClick=${() => { app.undo(); onClose() }} />
    <${Item} icon="clock" name="Журнал" sub="Все записи по дням и квартира, какой она была" onClick=${() => { onClose(); app.startJournal() }} />
    <${Item} icon="list" name="Вставить надиктованное" sub="Длинный текст из заметок или чата" onClick=${() => { onClose(); setTimeout(() => window.dispatchEvent(new Event('sortit-notes'))) }} /><${Item} icon="pin" name="Обойти квартиру" sub="Записать, что где лежит, место за местом" onClick=${() => { onClose(); app.startRound() }} /><${Item} icon="list" name="Бирки для печати" sub="Номера на шкафы, полки, коробки и провода" onClick=${() => askLabels(app)} />
    ${app.viewer && html`<${Item} icon="sofa" name=${`Графика: ${light ? 'лёгкая' : 'полная'}`} sub=${light ? 'Тени проще, движение плавнее. Нажмите, чтобы вернуть полную' : 'Если квартира двигается рывками, включите лёгкую'} onClick=${() => { const q = light ? 'full' : 'lite'; graphics(q); app.viewer.setQuality(q); app.say(q === 'lite' ? 'Лёгкая графика включена' : 'Полная графика включена'); onClose() }} />`}
    <${Item} icon="save" name="Копия и данные" sub=${home.personal ? "Скачать записи или личную базу" : "Сохранить, вернуть, начать со своими вещами, свой план"} onClick=${() => setStep('data')} />
    <${Licenses} />
  </${Modal}>`
}
const backup = async app => { try { const name = `sortit-${new Date().toLocaleDateString('sv')}.json`; if (!await saveFile(name, app.store.export(photoCount() ? { photos: await packPhotos() } : undefined), 'application/json')) return app.say('Здесь файлы не скачиваются. Возьмите копию текстом.', 'bad'); if (self.claude?.use) return; app.say('Копия скачивается. Если файла нет, возьмите копию текстом.') } catch { app.say('Скачать не вышло. Возьмите копию текстом.', 'bad') } }
