// Hush keeps the next decision local. Opening a guide never records a check.
import { html, Icon, useApp, useState } from './ui.js'
import { chain, locate, pathLabel } from '../inventory/index.js'
import { check, currentLeg, SETTLE } from '../trips/index.js'
import { focusLocation } from './hush.js'
import { when } from './format.js'

export function evidence(inv, id) {
  const last = locate(inv, id)
  // A failed check may concern a host or predate its move. Never infer the search site.
  if (last?.doubt) return { kind: 'disputed', title: 'Место под вопросом', hint: 'Уточните, где вещь сейчас.' }
  if (!last?.place) return { kind: 'unknown', title: 'Место неизвестно', hint: 'Запишите место, когда увидите вещь.' }
  if (chain(inv, last.place).some(p => p.type === 'person'))
    return { kind: 'person', title: 'Запись связана с человеком', hint: 'Уточните у него, где вещь сейчас.' }
  if (!focusLocation(inv, id))
    return { kind: 'uncertain', title: 'Место не подтверждено', hint: 'Проверьте саму вещь. На связанную запись пока нельзя опираться.' }
  const path = pathLabel(inv, last.place)
  if (last.attached) return { kind: 'host', title: 'Место известно по креплению', path, hint: `Проверьте крепление к вещи «${inv.items.get(last.via).label}». Деталь могла быть снята.` }
  return last.exact
    ? { kind: 'direct', title: 'Насколько точна запись?', path, hint: 'Это последнее записанное место. Вещь могла переместиться.' }
    : { kind: 'area', title: 'Известно только общее место', path, hint: 'Внутри место не указано. Проверьте это место целиком.' }
}

function Guide({ trial, title, icon, children }) {
  const [open, show] = useState(false)
  return html`<details class=${'hush-guide hush-' + trial} onToggle=${e => show(e.currentTarget.open)}>
    <summary data-trial=${trial} onClick=${e => { if (document.querySelector('[aria-modal="true"]')) e.preventDefault() }}><${Icon} n=${icon} s=${17} /><span>${title}</span><${Icon} n="down" s=${15} /></summary>
    ${open && html`<div class="hush-page">${children}</div>`}
  </details>`
}

export function ItemGuide({ id }) {
  const { inv, trip } = useApp(), info = evidence(inv, id), item = inv.items.get(id)
  const due = item.fits && trip && !trip.home && currentLeg(trip) && check(inv, trip).missing.some(m => m.item === id)
  const home = item.home && inv.places.has(item.home) && !chain(inv, item.home).some(p => p.type === 'person')
  const comparison = home && info.kind === 'direct' && (locate(inv, id).place === item.home ? 'Совпадает с обычным местом.' : 'Отличается от обычного места.')
  return html`<${Guide} trial="item" icon="pin" title=${info.title}>
    <p>${comparison && html`<b>${comparison} </b>`}${info.hint}</p>
    ${due && html`<p>В текущих сборах у этой детали пока нет своей отметки.</p>`}
  </${Guide}>`
}

// The default follows the checklist. A vanished explicit pick must never open another item.
export function findChoice(options, picked, checklist) {
  if (picked != null) return options.find(i => i.id === picked)
  const live = new Map(options.map(i => [i.id, i]))
  const next = checklist?.missing.find(({ item }) => live.has(item))
  return live.get(next?.item) ?? options.find(i => i.critical) ?? options[0]
}

function canNavigate(app) {
  return app.store.view.inv === app.inv && !document.querySelector('[aria-modal="true"]')
}

export function FindGuide({ live, checklist }) {
  const empty = !live.length
  return html`<${Guide} trial="find" icon=${empty ? 'home' : 'search'} title=${empty ? 'Начать с одной комнаты' : 'Найти по названию'}>
    <${Choice} live=${live} checklist=${checklist} />
  </${Guide}>`
}

const alphabetical = new Intl.Collator('ru', { numeric: true })
function Choice({ live, checklist }) {
  const app = useApp(), { inv } = app, [picked, pick] = useState(null), empty = !live.length
  const options = empty ? app.layout.rooms.map(r => inv.places.get(r.id)).filter(Boolean)
    : [...live].sort((a, b) => alphabetical.compare(a.label, b.label))
  if (!options.length) return html`<p>Сначала добавьте место в разделе комнат.</p>`
  const chosen = findChoice(options, picked, empty ? null : checklist), id = chosen?.id
  const info = chosen && !empty && evidence(inv, id)
  const open = () => {
    if (chosen && (empty || info.path) && canNavigate(app)) app.select(empty ? { room: id } : { item: id }, true)
  }
  return html`
    <select aria-label=${empty ? 'Выберите комнату' : 'Выберите вещь'} value=${chosen ? id : ''} onChange=${e => pick(e.currentTarget.value)}>
      ${!chosen && html`<option disabled value="">Выберите заново</option>`}
      ${options.map(i => html`<option key=${i.id} value=${i.id}>${i.label}${i.category && !empty ? ' · ' + i.category : ''}</option>`)}
    </select>
    <div aria-live="polite" aria-atomic="true">
      ${chosen && html`<p key=${id} class="hush-turn">${empty ? 'Откройте комнату и выберите место для первой вещи.' : info.path ? html`<b>${info.path}</b> · ${info.kind === 'host' ? info.title : when(locate(inv, id).at, app.now)}${info.kind === 'area' ? ' · без уточнения' : ''}` : html`<b>${info.title}.</b> ${info.hint}`}</p>`}
    </div>
    ${chosen && (empty || info.path) && html`<button class="link" type="button" onClick=${open}>${empty ? 'Открыть комнату' : 'Открыть карточку'} <${Icon} n="right" s=${14} /></button>`}
  `
}

export function progress(c) {
  const packed = c.packed.length, exceptions = c.settled.length, pending = c.missing.length
  return { total: packed + exceptions + pending, packed, exceptions, pending }
}

export function CheckProgress({ c }) {
  const { packed, exceptions, pending, total } = progress(c)
  if (!total) return null
  const text = `Подтверждено ${packed} из ${total} · осталось ${pending} · исключения ${exceptions}`
  return html`<div class="hush-count">
    <div class="progress" role="img" aria-label=${text}>
      <i style=${`width:${100 * packed / total}%`}></i>
      <i style=${`width:${100 * exceptions / total}%`}></i>
    </div>
    ${!!exceptions && html`<small aria-hidden="true">Подтверждено ${packed} из ${total} · исключения ${exceptions}</small>`}
  </div>`
}

export function reviewPage(inv, c, picked, outbound) {
  const entries = [...c.missing, ...c.settled]
  const index = Math.max(0, entries.findIndex(e => e.item === picked)), entry = entries[index]
  if (!entry) return null
  const { item } = entry, thing = inv.items.get(item), info = outbound && thing && !thing.retired && !entry.as && evidence(inv, item)
  const hint = entry.as ? SETTLE[entry.as]?.label || 'Исключение'
    : entry.hostPacked ? 'Основная вещь уже отмечена. Съёмную часть проверьте отдельно.'
    : !outbound ? 'Нужна новая проверка перед отъездом.'
    : info?.path ? `По записи · ${info.path}${info.kind === 'area' ? ' · без уточнения' : info.kind === 'host' ? ' · по креплению' : ''}`
    : info?.hint || 'Место неизвестно.'
  return { item, index, hint, length: entries.length, next: entries[(index + 1) % entries.length].item,
    previous: entries[(index + entries.length - 1) % entries.length].item }
}

export function TripGuide({ c, label, outbound }) {
  const { inv } = useApp(), [picked, pick] = useState(null)
  if (!c) return null
  const page = reviewPage(inv, c, picked, outbound)
  if (!page) return null
  return html`<div class="hush-review" data-exceptions=${c.settled.length || null}>
    ${!!c.settled.length && html`<${CheckProgress} c=${c} />`}
    <${Guide} trial="trip" title=${`По одной вещи · ${page.length}`} icon="bag">
      <div aria-live="polite" aria-atomic="true">
        <p class="hush-turn" key=${page.item}><b>${page.index + 1} / ${page.length} · ${label(page.item)}</b><br />${page.hint}</p>
      </div>
      ${page.length > 1 && html`<div class="hush-browse">
        <button type="button" class="link" onClick=${() => pick(page.previous)}><${Icon} n="left" s=${15} />Назад</button>
        <button type="button" class="link" onClick=${() => pick(page.next)}>Дальше<${Icon} n="right" s=${15} /></button>
      </div>`}
      <small>Отметки ставятся в списке ниже.</small>
    </${Guide}>
  </div>`
}

export function Recovery() {
  const app = useApp(), read = app.store.trouble === 'read'
  const open = () => { if (app.store.trouble && canNavigate(app)) app.setDialog({ type: 'menu', first: 'data' }) }
  return html`<button class="hush-recover" type="button" data-trial="recover" title=${read ? 'Копия и данные' : 'Скачайте копию до закрытия вкладки'} onClick=${open}>
    <${Icon} n="warn" s=${17} /><span>${read ? 'Сбой чтения' : 'Не сохранено'}<small>К копиям</small></span>
  </button>`
}
