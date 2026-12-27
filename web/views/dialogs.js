// Dialogs: choosing a place, adding a thing or a place, attaching a part, and everything about the file with data.
import { KIND, kindOf, wrongSize } from '../bags.js'
import { html, Licenses, useApp, useState, useRef, useLayoutEffect, Modal, Picker, Btn, Icon } from '../ui.js'
import { childrenOf, within, contents, chain } from '../../inventory/index.js'
import { newId, readBackup } from '../store.js'
import { parseList } from '../../capture/index.js'
import { keepHome, forgetHome } from '../home.js'
import { seedEvents } from '../seed.js'
import { saveFile } from '../files.js'
import { askLabels } from './labels.js'
import { canKeep, packPhotos, photoCount, unpackPhotos } from '../photos.js'
import { COLORS } from '../colors.js'
import { count, things, lower } from '../format.js'
import { LOOKS } from '../../scene/things.js'
import { guess } from '../guess.js'
import { graphics } from '../stage.js'

export const LOOK_NAMES = { box: 'Коробка', camera: 'Камера', lens: 'Объектив', light: 'Свет', stand: 'Стойка', head: 'Головка стойки', case: 'Чехол, кейс', pouch: 'Мешочек', battery: 'Аккумулятор', charger: 'Зарядка', bank: 'Павербанк', cable: 'Кабель', hub: 'Хаб, адаптер', laptop: 'Ноутбук', tablet: 'Планшет', phones: 'Наушники', keys: 'Ключи', passport: 'Документ', book: 'Книга', shirt: 'Футболка, рубашка, кофта', pants: 'Брюки, джинсы, юбка', jacket: 'Куртка', hat: 'Шапка, кепка', socks: 'Носки', towel: 'Полотенце', shoes: 'Обувь', bottle: 'Бутылка', brush: 'Щётка', umbrella: 'Зонт', tool: 'Инструмент', small: 'Мелочь', crate: 'Ящик', backpack: 'Рюкзак', suitcase: 'Чемодан' }
export const placeOptions = (app, filter = () => true) => [...app.inv.places.values()].filter(p => p.parent && filter(p)).map(p => ({ id: p.id, label: p.label, hint: app.path(p.parent) })).sort((a, b) => (a.hint + a.label).localeCompare(b.hint + b.label, 'ru'))

export function PlaceDialog({ item, utterance, done, title, onChoose, onClose }) {
  const app = useApp(), thing = app.inv.items.get(item), pick = o => { onClose(); if (onChoose) return onChoose(o.id); if (app.report([{ kind: 'seen', item, place: o.id, ...(utterance ? { utterance } : {}), source: utterance ? 'text' : 'tap' }]) && done) done() }
  return html`<${Modal} title=${title || `Куда положили: ${lower(thing.label)}?`} onClose=${onClose}>${thing?.home && html`<${Btn} icon="home" class="big" style="width:100%;margin-bottom:10px" onClick=${() => pick({ id: thing.home })}>На своё место: ${app.path(thing.home)}</${Btn}>`}<${Picker} options=${placeOptions(app)} onPick=${pick} placeholder="Комната, шкаф, полка или коробка" /></${Modal}>`
}
export function AttachDialog({ item, onClose }) {
  const app = useApp(), thing = app.inv.items.get(item), options = [...app.inv.items.values()].filter(i => !i.retired && i.id !== item).sort((a, b) => (b.id === thing.fits) - (a.id === thing.fits)).map(i => ({ id: i.id, label: i.label, hint: i.id === thing.fits ? 'Подходит к ней' : i.category }))
  return html`<${Modal} title=${`К чему прикрепили: ${lower(thing.label)}?`} onClose=${onClose}><${Picker} options=${options} placeholder="Вещь-основа" onPick=${o => { onClose(); app.report([{ kind: 'attached', item, to: o.id, source: 'tap' }]) }} /></${Modal}>`
}
export function ItemDialog({ id, draft = {}, onClose }) {
  const app = useApp(), { store } = app
  const [opened] = useState({ id, gen: store?.gen, log: store?.log, inv: app.inv })
  const was = id ? opened.inv.items.get(id) || {} : { ...draft, home: draft.place || null }
  const [f, setF] = useState({ label: was.label || '', category: was.category || '', look: was.look || 'box', home: was.home || '', fits: was.fits || '', critical: !!was.critical, soft: !!was.soft, fragile: !!was.fragile, count: was.count ?? 1, supply: !!was.supply, min: was.supply?.min ?? 1, w: was.sizeMm ? was.sizeMm[0] / 10 : '', d: was.sizeMm ? was.sizeMm[1] / 10 : '', h: was.sizeMm ? was.sizeMm[2] / 10 : '', mass: was.massG || '', aliases: (was.aliases || []).join(', '), note: was.note || '', hours: was.power?.hours || '', night: was.perNight || '', last: !!was.last, soon: !!was.soon, a: was.ends?.[0] || '', b: was.ends?.[1] || '', length: was.lengthM || '', carries: was.carries || '', color: was.color || '' }), [error, setError] = useState('')
  const [initial] = useState(f)
  const warning = 'Записи изменились в другой вкладке. Проверьте их и повторите действие.'
  // A restored home can reuse every ID. Within a home, also check for undo and re-creation.
  const stale = () => {
    if (opened.gen !== store?.gen || opened.id !== id) return true
    if (!id) return false
    const inv = store?.view.inv || app.inv, current = inv.items.get(id)
    if (!current || current.retired) return true
    if (current === was) return false
    const creation = (log, view) => log.find(e => e.kind === 'item.add' && e.item === id && !view.voided.has(e.id))?.id
    return !store || creation(opened.log, opened.inv) !== creation(store.log, inv) || JSON.stringify(current) !== JSON.stringify(was)
  }
  const ready = () => {
    const conflict = store?.sync()
    if (store?.trouble === 'read') { setError('Браузер не даёт сохранять данные. Скачайте копию в меню.'); return false }
    if (conflict || stale()) { setError(warning); return false }
    return true
  }
  const set = k => e => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }), cats = [...new Set([...app.inv.items.values()].map(i => i.category).filter(Boolean))].sort(), [wide] = useState(!!(was.power || was.fits || was.aliases?.length || was.note))
  const fields = f => {
    const dims = [f.w, f.d, f.h].map(Number)
    return { label: f.label.trim(), category: f.category.trim() || 'Разное', look: f.look, home: f.home || null, fits: f.fits || null, critical: f.critical, soft: f.soft, fragile: f.fragile, count: Math.max(f.supply ? 0 : 1, Math.round(+f.count) || (f.supply ? 0 : 1)), supply: f.supply ? { ...was.supply, min: Math.max(0, Math.round(+f.min) || 0) } : null, aliases: f.aliases.split(',').map(s => s.trim()).filter(Boolean), note: f.note.trim(), color: f.color || null, power: +f.hours > 0 ? { ...was.power, hours: +f.hours } : null, perNight: +f.night > 0 ? +f.night : null, last: f.last, soon: f.soon, sizeMm: dims.every(v => v > 0) ? dims.map(v => Math.round(v * 10)) : null, massG: +f.mass > 0 ? +f.mass : null, ...(f.look === 'cable' ? { ends: f.a.trim() && f.b.trim() ? [f.a.trim(), f.b.trim()] : null, lengthM: +f.length > 0 ? +f.length : null, carries: f.carries.trim() || null } : {}) }
  }
  const save = e => {
    e.preventDefault()
    if (!ready()) return
    const label = f.label.trim(); if (!label) return setError('Назовите вещь'); const dims = [f.w, f.d, f.h].map(Number); if (dims.some(Boolean) && !dims.every(v => v > 0)) return setError('Нужны все три размера или ни одного')
    const twin = [...(store?.view.inv || app.inv).items.values()].find(i => !i.retired && i.id !== id && i.label.toLowerCase() === label.toLowerCase()); if (twin) return setError(`«${twin.label}» уже есть. Уточните название, например цвет или номер.`)
    const it = id || newId('i'), body = fields(f)
    if (id) {
      // A rename is not a new stock count. Leave untouched and absent properties alone.
      const before = fields(initial)
      for (const k of Object.keys(body)) if (JSON.stringify(body[k]) === JSON.stringify(before[k])) delete body[k]
      if (!Object.keys(body).length) return onClose()
    }
    const events = id ? [{ kind: 'item.edit', item: id, ...body }] : [{ kind: 'item.add', item: it, ...body }, ...(f.home ? [{ kind: 'seen', item: it, place: f.home, source: 'tap' }] : [])]
    if (app.send(events, id ? `${label}: сохранено` : `${label}: добавлено`)) { onClose(); app.select({ item: it }, true); draft.done && draft.done(it) }
  }
  const retire = () => { if (ready() && app.send([{ kind: 'item.retire', item: id }], `${was.label}: больше нет в списке`)) { onClose(); app.select({}) } }
  const issue = stale() ? warning : error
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
    ${issue && html`<div class="note hot" role="alert">${issue}</div>`}
    <div class="bar"><button class="btn main" type="submit">${id ? 'Сохранить' : 'Добавить'}</button><${Btn} onClick=${onClose}>Отмена</${Btn}>${id && html`<span class="grow"></span><${Btn} kind="ghost" icon="trash" onClick=${retire}>Больше нет</${Btn}>`}</div></form></${Modal}>`
}
const KINDS = [['shelf', 'Полка'], ['box', 'Коробка'], ['bag', 'Сумка, рюкзак, чемодан'], ['cabinet', 'Шкаф, стеллаж'], ['surface', 'Поверхность'], ['pocket', 'Карман']]
export function ListDialog({ onClose }) { // many things at once: the text on the left, what the site understood on the right
  const app = useApp(), { inv } = app, [text, setText] = useState(''), [pick, setPick] = useState({}), [cat, setCat] = useState(''), cats = [...new Set([...inv.items.values()].map(i => i.category).filter(Boolean))].sort()
  const rows = parseList(text, { items: [...inv.items.values()].filter(i => !i.retired), places: [...inv.places.values()].filter(p => p.parent) }).map(r => ({ ...r, place: pick[r.label] ?? r.place })), fresh = rows.filter(r => !r.known), moved = rows.filter(r => r.known && r.place), all = placeOptions(app)
  const add = () => {
    const events = [...fresh.flatMap(r => { const item = newId('i'), home = r.place || null; return [{ kind: 'item.add', item, label: r.label, ...guess(r.label), ...(cat.trim() ? { category: cat.trim() } : {}), home, count: r.count }, ...(home ? [{ kind: 'seen', item, place: home, source: 'tap' }] : [])] }), ...moved.map(r => ({ kind: 'seen', item: r.known, place: r.place, source: 'tap' }))]
    if (app.send(events, [fresh.length && `Добавлено: ${things(fresh.length)}`, moved.length && `место записано: ${things(moved.length)}`].filter(Boolean).join(', '))) onClose()
  }
  return html`<${Modal} title="Вещи списком" wide onClose=${onClose}><div class="form"><p class="muted">Одна вещь на строку, место через запятую или словами. Строка с двоеточием задаёт место для всех вещей под ней.</p>
    <textarea rows="7" aria-label="Список вещей" value=${text} onInput=${e => setText(e.target.value)} placeholder=${'Зонт, прихожая\nКабель USB-C 3 шт на рабочем столе\n\nКладовка:\nДрель\nИзолента'}></textarea>
    ${!!rows.length && html`<div class="list">${rows.map(r => html`<div class="line" key=${r.label}><span><b>${r.label}</b>${r.count > 1 ? html` <small>${r.count} шт.</small>` : ''}${r.known ? html`<br /><small>уже есть, запишу только место</small>` : ''}${!r.place && r.said ? html`<small class="warn">${r.options.length ? `«${r.said}»: мест несколько` : `«${r.said}»: такого места нет`}</small>` : ''}</span>
      <select aria-label=${`Место: ${r.label}`} value=${r.place || ''} onChange=${e => setPick({ ...pick, [r.label]: e.target.value })}><option value="">Место потом</option>${[...all].sort((a, b) => r.options.includes(b.id) - r.options.includes(a.id)).map(o => html`<option value=${o.id}>${o.hint ? o.hint + ' · ' : ''}${o.label}</option>`)}</select></div>`)}</div>
      <label>Раздел для новых вещей<input list="lcats" value=${cat} onInput=${e => setCat(e.target.value)} placeholder="Подберу по названию" /><datalist id="lcats">${cats.map(c => html`<option value=${c} />`)}</datalist></label>`}
    <div class="bar"><${Btn} kind="main" disabled=${!fresh.length && !moved.length} onClick=${add}>${fresh.length ? `Добавить: ${things(fresh.length)}` : moved.length ? 'Записать места' : 'Добавить'}</${Btn}><${Btn} onClick=${onClose}>Отмена</${Btn}></div></div></${Modal}>`
}
export function PlaceEditor({ id, parent, onClose }) {
  const app = useApp(), { inv } = app, was = id ? inv.places.get(id) : {}, [f, setF] = useState({ label: was.label || '', type: was.type || 'box', parent: was.parent || parent || '', look: kindOf(was), ...Object.fromEntries(['a', 'b', 'c'].map((k, i) => [k, was.sizeMm ? was.sizeMm[i] / 10 : ''])), mass: was.massG ? was.massG / 1000 : '', limit: was.limitG ? was.limitG / 1000 : '' }), [error, setError] = useState(''), room = id && app.layout.rooms.some(r => r.id === id), set = k => e => setF({ ...f, [k]: e.target.value })
  const save = e => {
    e.preventDefault(); const label = f.label.trim(); if (!label) return setError('Нужно название'); if (!room && !f.parent) return setError('Где это стоит?')
    const bag = f.type === 'bag', cm = [f.a, f.b, f.c].map(Number), some = bag && cm.some(Boolean), bad = some && (cm.every(v => v > 0) ? wrongSize(f.look, cm) : 'Нужны все три размера сумки или ни одного'); if (bad) return setError(bad)
    const grams = v => +v > 0 ? Math.round(+v * 1000) : null, look = f.type === 'box' ? 'crate' : bag ? f.look : undefined, more = bag ? { sizeMm: some ? cm.map(v => Math.round(v * 10)) : null, massG: grams(f.mass), limitG: grams(f.limit) } : {}, events = id ? [{ kind: 'place.edit', place: id, label, type: f.type, look, ...more }, ...(f.parent !== was.parent && !room ? [{ kind: 'place.move', place: id, to: f.parent }] : [])] : [{ kind: 'place.add', place: newId('p'), label, type: f.type, parent: f.parent, look, ...more }]
    if (app.send(events, `${label}: сохранено`)) { onClose(); app.select({ place: id || events[0].place }, true) }
  }
  const empty = id && !room && !contents(inv, id, true).length && !childrenOf(inv, id).length
  return html`<${Modal} title=${id ? 'Правка места' : 'Новое место'} onClose=${onClose}><form class="form" onSubmit=${save}><label>Название<input value=${f.label} onInput=${e => setF({ ...f, label: e.target.value, ...(!id && f.type === 'bag' ? { look: /чемодан/i.test(e.target.value) ? 'suitcase' : /спорт|дорожн/i.test(e.target.value) ? 'duffel' : f.look } : {}) })} placeholder="Например, Коробка 08" /></label>
    ${!room && html`<div class="two"><label>Что это<select value=${f.type} onChange=${e => setF({ ...f, type: e.target.value })}>${KINDS.map(([k, n]) => html`<option value=${k}>${n}</option>`)}</select></label><label>Где стоит<select value=${f.parent} onChange=${e => setF({ ...f, parent: e.target.value })}><option value="">Выберите</option>${placeOptions(app, p => !id || !within(inv, p.id, id)).map(o => html`<option value=${o.id}>${o.hint ? o.hint + ' · ' : ''}${o.label}</option>`)}</select></label></div>`}
    ${f.type === 'bag' && html`<label>Какая сумка<select value=${f.look} onChange=${set('look')}>${Object.entries(KIND).map(([k, v]) => html`<option value=${k}>${v[0]}</option>`)}</select></label>
      <div class="three">${KIND[f.look][1].map((n, i) => { const k = 'abc'[i]; return html`<label key=${k}>${n}, см<input type="number" min="1" step="0.5" value=${f[k]} onInput=${set(k)} /></label>` })}</div><p class="muted">Внутри основного отделения, рулеткой. Для мягкой сумки расправьте её. Если размеров нет, возьму типовые.</p>
      <div class="two"><label>Вес пустой, кг<input type="number" min="0" step="0.1" value=${f.mass} onInput=${set('mass')} /></label><label>Предел веса с вещами, кг<input type="number" min="0" step="0.5" value=${f.limit} onInput=${set('limit')} placeholder="Например, норма багажа" /></label></div>`}
    ${id && f.parent !== was.parent && html`<div class="note">Вместе с этим местом переедет всё, что внутри: ${things(contents(inv, id, true).length)}.</div>`}${error && html`<div class="note hot" role="alert">${error}</div>`}
    <div class="bar"><button class="btn main" type="submit">Сохранить</button><${Btn} onClick=${onClose}>Отмена</${Btn}>${empty && html`<span class="grow"></span><${Btn} kind="ghost" icon="trash" onClick=${() => { if (app.send([{ kind: 'place.retire', place: id }], `${was.label}: убрано`)) { onClose(); app.select({}) } }}>Убрать</${Btn}>`}</div></form></${Modal}>`
}

export function Menu({ first = null, onClose: close }) {
  const app = useApp(), { store, home } = app, [step, show] = useState(first), [failure, setFailure] = useState(null), [text, setText] = useState(''), log = useRef(), plan = useRef(), n = [...app.inv.items.values()].filter(i => !i.retired).length
  // A confirmation belongs to the log reviewed here, even after another tab has synced.
  const session = useRef({ generation: store.gen, log: store.log, page: 0, request: 0 }).current
  const { generation, page } = session, undo = store.undoable
  const active = () => !session.closed && session.page === page
  useLayoutEffect(() => () => { session.closed = true }, [])
  const onClose = () => { session.closed = true; close() }
  const setStep = next => { session.page++; setFailure(null); show(next) }
  const ready = (durable = true) => {
    if (!active()) return false
    if (durable && !store.readOnly) store.sync()
    if (!active()) return false
    if (!store.readOnly && (!durable || store.trouble !== 'read') && generation === store.gen && session.log === store.log) return true
    onClose()
    app.say(store.readOnly || store.trouble === 'read' ? storageWarning : 'Записи изменились в другой вкладке. Проверьте их и повторите действие.', 'bad')
    return false
  }
  // Opening another picker, leaving this page or closing the menu cancels an unfinished read.
  const pick = input => { if (ready()) { session.request++; input.current.click() } }
  const read = async (e, accept) => {
    const f = e.target.files[0]; e.target.value = ''
    if (!f || !ready()) return
    const request = ++session.request
    let text
    try { text = await f.text() } catch (error) {
      if (session.request === request && ready()) setStep({ error: String(error) })
      return
    }
    if (session.request === request && ready()) accept(text)
  }
  const check = t => { const r = readBackup(t); setStep(r.error ? { error: r.error } : { restore: r }) }
  const restore = e => read(e, check)
  // Switching plans reloads the page and would discard any memory-only edits.
  const canReload = () => {
    if (!store.trouble) return true
    app.say(storageWarning, 'bad')
    return false
  }
  const loadHome = e => read(e, t => { if (!canReload()) return; const bad = keepHome(t); if (bad) setStep({ error: 'План не подошёл. ' + bad.join('. ') }); else location.reload() })
  const notes = () => {
    if (!ready(false)) return
    onClose()
    setTimeout(() => {
      if (!store.readOnly && generation === store.gen) window.dispatchEvent(new CustomEvent('sortit-notes', { detail: { generation } }))
    })
  }
  const storageWarning = 'Браузер не даёт сохранять данные. Скачайте копию в меню.'
  const incomplete = copy => copy.incomplete || copy.bad?.length !== 0 || !copy.events?.length
  const refusal = 'Записи не загружены. Скачайте копию и проверьте историю.'
  const issue = failure || (step?.restore && incomplete(step.restore) && refusal)
  const warning = issue && html`<div class="note hot" role="alert">${issue}</div>`
  // A replacement cancels copies still being read. Report that once, with the new result.
  let cancelled = false
  const result = (text, kind) => {
    if (cancelled) return app.say(text + ' ' + downloadFailed, 'bad')
    app.say(text, kind)
  }
  const refused = (message = refusal) => {
    setFailure(message); app.say(message, 'bad'); return false
  }
  const previousTitle = 'Прежние записи · Без фото'
  const readPrevious = () => {
    if (store.readOnly) return null
    try { return app.aside.read() } catch { return undefined }
  }
  const previous = (step === 'data' || (failure && step?.restore)) ? readPrevious() : null
  const openPrevious = () => {
    if (!ready(false)) return
    const unsupported = () => {
      const message = 'Не подошли: прежние записи.'
      setStep({ error: message }); app.say(message, 'bad')
    }
    if (typeof previous !== 'string' || previous !== readPrevious() || /[\uD800-\uDFFF]/u.test(previous)) return unsupported()
    try {
      const photos = JSON.parse(previous)?.photos
      if (incomplete(readBackup(previous))) return unsupported()
      if (photos !== undefined && (!photos || typeof photos !== 'object' || Array.isArray(photos) || Object.keys(photos).length)) return unsupported()
    } catch { return unsupported() }
    // Preserve the stored inner JSON, including whitespace. Never serialize the active log.
    session.previous = previous
    setStep('previous')
  }
  if (step === 'previous' && session.previous && !store.readOnly) {
    const snapshot = session.previous
    const current = () => ready(false) && (readPrevious() === snapshot || refused())
    const download = async () => {
      if (!current()) return
      let ok = false
      try { ok = await saveFile('sortit-previous.json', snapshot, 'application/json') } catch { /* leave the text available */ }
      if (!active() || store.readOnly || generation !== store.gen) return
      if (!ok) return refused(downloadFailed)
      setFailure(null)
      if (!globalThis.claude?.use) app.say('Копия скачивается. Если файла нет, возьмите копию текстом.')
    }
    const copy = async () => {
      if (!current()) return
      let message = 'Скопировано'
      try { await navigator.clipboard.writeText(snapshot) } catch { message = 'Скопируйте вручную: Ctrl+A, Ctrl+C в этом поле' }
      if (active() && !store.readOnly && generation === store.gen) app.say(message)
    }
    return html`<${Modal} title=${previousTitle} wide onClose=${onClose}><div class="form">${warning}
      <textarea rows="10" readOnly aria-label="Копия данных" value=${snapshot} onFocus=${e => e.target.select()}></textarea>
      <div class="bar"><${Btn} kind="main" icon="down" onClick=${download}>Скачать копию</${Btn}><${Btn} onClick=${copy}>Скопировать</${Btn}><${Btn} onClick=${() => setStep('data')}>Назад</${Btn}></div>
    </div></${Modal}>`
  }
  const replace = events => {
    if (!ready()) return false
    const pending = transfer(store)
    if (!store.replaceSafely(events, app.aside)) return refused(store.trouble ? storageWarning : undefined)
    cancelled = pending.reading > 0
    transfers.delete(store)
    onClose(); app.select({}); return true
  }
  const clean = () => { const only = (function walk(list) { return list.map(p => ({ ...p, in: p.in && walk(p.in) })) })(home.seed.places); if (!replace(seedEvents({ places: only, items: [], chargers: home.seed.chargers, devices: home.seed.devices }))) return; app.startRound(); result('Чистый список, места остались. Начнём с первого.') }
  const pics = Object.keys(step?.restore?.photos || {}).length
  if (step?.restore) return html`<${Modal} title="Вернуть из копии?" onClose=${onClose}><div class="form">${warning}<p>В копии ${count(step.restore.events.length, 'запись', 'записи', 'записей')}${pics ? ` и ${pics} фото` : ''}. Они заменят то, что есть сейчас.</p>${step.restore.bad?.length ? html`<div class="note warm">Не подошли: ${count(step.restore.bad.length, 'запись', 'записи', 'записей')}. Они не будут загружены.</div>` : ''}<div class="bar"><${Btn} kind="main" disabled=${incomplete(step.restore)} onClick=${async () => {
    if (incomplete(step.restore)) return refused()
    const { events, photos } = step.restore
    if (!replace(events)) return
    if (!pics) return result('Копия загружена')
    const restored = store.gen, restoredLog = store.log, n = await unpackPhotos(photos).catch(() => 0)
    // The replacement may have been superseded before its storage notice arrived.
    if (store.readOnly || restored !== store.gen) return
    store.sync()
    if (store.readOnly || restored !== store.gen) return
    if (store.trouble === 'read') return app.say(storageWarning, 'bad')
    const text = n === pics ? `Копия загружена, фото: ${n}` : `Копия загружена. Фото вернулось ${n} из ${pics}.`
    const receipt = { text, warning: store.log === restoredLog ? storageWarning : 'Записано только до закрытия вкладки: браузер не даёт сохранять данные. Скачайте копию в меню.' }
    if (n !== pics) transfer(store).warning = receipt
    result(photoReceipt(store, receipt), n === pics && !store.trouble ? 'ok' : 'bad')
  }}>Заменить</${Btn}><${Btn} onClick=${() => setStep('data')}>Назад</${Btn}>${failure && previous !== null && html`<${Btn} icon="down" onClick=${openPrevious}>${previousTitle}</${Btn}>`}</div></div></${Modal}>`
  if (step === 'clean' || step === 'example') return html`<${Modal} title=${step === 'clean' ? 'Начать со своими вещами?' : 'Вернуть пример?'} onClose=${onClose}><div class="form">${warning}<p>${step === 'clean' ? `${things(n)} и поездки будут убраны, комнаты и шкафы останутся.` : 'Все нынешние записи заменит пример с выдуманными вещами.'}</p><p class="muted">Нынешние записи останутся в этом меню до следующей замены. Надёжнее ещё и сохранить копию.</p><div class="bar"><${Btn} icon="down" onClick=${() => ready(false) && backup(app)}>Сначала сохранить копию</${Btn}></div><div class="bar"><${Btn} kind="main" onClick=${step === 'clean' ? clean : () => { if (replace(seedEvents(home.seed))) result('Пример на месте') }}>${step === 'clean' ? 'Начать чисто' : 'Вернуть пример'}</${Btn}><${Btn} onClick=${() => setStep('data')}>Назад</${Btn}></div></div></${Modal}>`
  if (step === 'copy') return html`<${Modal} title="Копия текстом" wide onClose=${onClose}><div class="form"><p class="muted">Скопируйте и сохраните в файл. Чтобы вернуть, вставьте сюда такой же текст.</p><textarea rows="10" aria-label="Копия данных" value=${text} onInput=${e => setText(e.target.value)} onFocus=${e => e.target.select()}></textarea><div class="bar"><${Btn} kind="main" onClick=${async () => { try { await navigator.clipboard.writeText(text); app.say('Скопировано') } catch { app.say('Скопируйте вручную: Ctrl+A, Ctrl+C в этом поле') } }}>Скопировать</${Btn}><${Btn} onClick=${() => check(text)}>Вернуть из этого текста</${Btn}><${Btn} onClick=${() => setStep('data')}>Назад</${Btn}></div></div></${Modal}>`
  const old = step === 'data' && previous, at = old && /"exported": ?"([^"]+)/.exec(old), before = at && new Date(at[1]).toLocaleString('ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }), light = app.viewer?.stats().lite, Item = ({ icon, name, sub, ...p }) => html`<button class="row" ...${p}><${Icon} n=${icon} /><span><b>${name}</b><small>${sub}</small></span></button>`
  let photoNote = ''
  if (before) {
    try {
      const photos = JSON.parse(old)?.photos
      if (!photos || typeof photos !== 'object' || !Object.keys(photos).length) photoNote = '. Без фото'
    } catch { /* The existing restore check reports malformed copies. */ }
  }
  if (step === 'data' || step?.error) return html`<${Modal} title="Копия и данные" onClose=${onClose}>${step?.error && html`<div class="note hot" role="alert" style="margin-bottom:10px">${step.error}</div>`}<p class=${store.trouble ? "note hot" : "muted"} style="margin-bottom:8px">${store.trouble ? storageWarning : app.cloud === 'saved' ? 'Записи хранятся в этом браузере и в вашем Claude' : 'Записи хранятся только в этом браузере'}${store.trouble ? ' ' : ': '}${count(store.log.length, 'событие', 'события', 'событий')}, ${things(n)}.</p>
    <${Item} icon="save" name="Скачать копию" sub=${photoCount() ? `Файл со всеми записями и фото (${photoCount()})` : 'Файл со всеми записями'} onClick=${() => ready(false) && backup(app)} /><${Item} icon="box" name="Вернуть из копии" sub="Файл заменит нынешние записи" onClick=${() => pick(log)} /><${Item} icon="edit" name="Копия текстом" sub=${photoCount() ? 'Если файлы не скачиваются. Без фото' : 'Если файлы не скачиваются'} onClick=${() => { if (ready(false)) { setText(store.export()); setStep('copy') } }} />
    ${before && html`<${Item} icon="undo" name="Вернуть прежние записи" sub=${`Те, что были до замены ${before}${photoNote}`} onClick=${() => ready(false) && check(readPrevious())} />`}
    ${step === 'data' && previous !== null && html`<${Item} icon="down" name=${previousTitle} sub="Скачать копию · Копия текстом" onClick=${openPrevious} />`}
    <${Item} icon="broom" name="Начать со своими вещами" sub="Комнаты и шкафы останутся" onClick=${() => setStep('clean')} /><${Item} icon="turn" name="Вернуть пример" sub="Выдуманные вещи и поездка" onClick=${() => setStep('example')} />
    <${Item} icon="home" name="Загрузить свой план квартиры" sub="Файл с комнатами и мебелью, только на этом компьютере" onClick=${() => pick(plan)} />${home.own && !window.SORTIT_HOME && html`<${Item} icon="x" name="Убрать свой план" sub="Вернётся вымышленная квартира" onClick=${() => { if (ready() && canReload()) { forgetHome(); location.reload() } }} />`}
    <${Item} icon="left" name="Назад" sub="Остальное меню" onClick=${() => setStep(null)} />
    <input type="file" accept=".json,application/json" hidden ref=${log} onChange=${restore} /><input type="file" accept=".json,application/json" hidden ref=${plan} onChange=${loadHome} /></${Modal}>`
  return html`<${Modal} title="Меню" onClose=${onClose}>
    <${Item} icon="undo" name="Отменить последнее" sub=${store.undoable ? store.undoable.note || 'последняя запись' : 'в этом окне ещё ничего не менялось'} disabled=${!store.undoable} onClick=${() => { if (ready(false) && undo === store.undoable) { app.undo(); onClose() } }} />
    <${Item} icon="clock" name="Журнал" sub="Все записи по дням и квартира, какой она была" onClick=${() => { onClose(); app.startJournal() }} />
    <${Item} icon="list" name="Вставить надиктованное" sub="Длинный текст из заметок или чата" onClick=${notes} /><${Item} icon="pin" name="Обойти квартиру" sub="Записать, что где лежит, место за местом" onClick=${() => { onClose(); app.startRound() }} /><${Item} icon="list" name="Бирки для печати" sub="Номера на шкафы, полки, коробки и провода" onClick=${() => askLabels(app)} />
    ${app.viewer && html`<${Item} icon="sofa" name=${`Графика: ${light ? 'лёгкая' : 'полная'}`} sub=${light ? 'Тени проще, движение плавнее. Нажмите, чтобы вернуть полную' : 'Если квартира двигается рывками, включите лёгкую'} onClick=${() => { const q = light ? 'full' : 'lite'; graphics(q); app.viewer.setQuality(q); app.say(q === 'lite' ? 'Лёгкая графика включена' : 'Полная графика включена'); onClose() }} />`}
    <${Item} icon="save" name="Копия и данные" sub="Сохранить, вернуть, начать со своими вещами, свой план" onClick=${() => setStep('data')} />
    <${Licenses} />
  </${Modal}>`
}
// A later edit can remain in memory while the restored photos finish decoding.
const photoReceipt = (store, { text, warning }) => store.trouble === 'write'
  ? warning + ' ' + text : text
const backup = async app => {
  const { store } = app, { gen, log } = store, state = transfer(store)
  let incomplete = false
  const active = () => !store.readOnly && store.gen === gen
  const fail = message => {
    if (!active()) return
    app.say(incomplete && state.warning ? photoReceipt(store, state.warning) + ' ' + message : message, 'bad')
  }
  try {
    state.reading++
    let photos
    try { photos = await packPhotos(() => { incomplete = true }) }
    finally { state.reading-- }
    if (!active()) return
    if (log !== store.log) return fail(downloadFailed)
    const available = canKeep(), name = `sortit-${new Date().toLocaleDateString('sv')}.json`
    if (!await saveFile(name, store.export(Object.keys(photos).length ? { photos } : undefined), 'application/json')) return fail('Здесь файлы не скачиваются. Возьмите копию текстом.')
    if (!active() || incomplete) return
    if (!available) return app.say('Без фото', 'bad')
    if (!self.claude?.use) app.say('Копия скачивается. Если файла нет, возьмите копию текстом.')
  } catch { fail(downloadFailed) }
}
const downloadFailed = 'Скачать не вышло. Возьмите копию текстом.'
// One store can outlive several menu instances and home generations.
const transfers = new WeakMap()
function transfer(store) {
  const state = transfers.get(store)
  if (!state || state.gen !== store.gen) transfers.set(store, { gen: store.gen, reading: 0 })
  return transfers.get(store)
}
