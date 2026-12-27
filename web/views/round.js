// A walk through the whole home: stand in front of a shelf, say what lies there, go on. It can be stopped at any shelf and continued later.
import { html, useApp, useEffect, useMemo, useRef, useState, Btn, Icon, Section } from '../ui.js'
import { Panel } from './cards.js'
import { childrenOf } from '../../inventory/index.js'
import { shelfReview, shelfEvents, reopenedShelves } from '../shelf.js'
import { count, things, when } from '../format.js'

const FRESH = 60 * 864e5
export function spots(inv, rooms) { // shelf by shelf, the inside before the piece itself
  const walk = p => { const kids = childrenOf(inv, p.id).filter(k => k.type !== 'bag'); return [...kids.flatMap(walk), ...(kids.length && p.type === 'cabinet' ? [] : [p.id])] }
  return rooms.flatMap(r => inv.places.has(r.id) ? walk(inv.places.get(r.id)).map(place => ({ place, room: r.id })) : [])
}
export const checkedAt = (care, place, now) => { const t = care.done.get('zone:' + place); return !!t && now - new Date(t) < FRESH }
export function Round({ onDone }) {
  const app = useApp(), { inv, care, layout, viewer, now } = app, list = useMemo(() => spots(inv, layout.rooms), [inv.places, layout])
  const open = useMemo(() => reopenedShelves(app.store.log, inv), [inv])
  const done = s => !open.has(s.place) && checkedAt(care, s.place, now)
  const [at, move] = useState(() => (list.find(s => !done(s)) || list[0])?.place)
  const [draft, setDraft] = useState(null), area = useRef()
  const k = Math.max(0, list.findIndex(s => s.place === at)), spot = list[k], ready = list.filter(done).length
  const { text = '', marks = new Map() } = draft || {}
  const stale = draft && (draft.inv !== inv || draft.place !== spot?.place)
  const edit = (text, marks) => setDraft(text || marks.size ? { text, marks, inv, place: spot.place } : null)
  const mark = (id, value) => {
    const next = new Map(marks)
    if (marks.get(id) === value) next.delete(id)
    else next.set(id, value)
    edit(text, next)
  }
  const leave = () => !draft || window.confirm('Не сохранять?')
  const setAt = place => {
    if (place === at || !leave()) return
    setDraft(null)
    move(place)
  }
  useEffect(() => { if (!spot) return; area.current?.focus({ preventScroll: true }); if (viewer) { viewer.setLights(id => id === spot.room ? 1.15 : 0.16); viewer.highlight({ place: spot.place }); viewer.focus({ place: spot.place }) } }, [viewer, at])
  useEffect(() => () => { if (viewer) { viewer.highlight(null); viewer.focus({ all: true }) } }, [viewer])
  if (!spot) return html`<${Panel} label="Обход"><p>В квартире пока нет мест.</p><${Btn} onClick=${onDone}>Закрыть</${Btn}></${Panel}>`
  const review = shelfReview(inv, spot.place, text, marks)
  const { here, rows, all, pending, blocked } = review
  const disabled = !!stale || blocked || (!all && !rows.length && pending > 0 && pending === here.length)
  const next = () => {
    const rest = [...list.slice(k + 1), ...list.slice(0, k)].find(s => !done(s))
    setDraft(null)
    if (rest) move(rest.place)
    else onDone() // Keep the save or quota receipt. A skipped place stays open.
  }
  const save = explicit => {
    if (disabled) return
    const events = shelfEvents(review, explicit)
    if (!events.length) return
    app.store.sync()
    if (app.store.trouble === 'read' || app.store.view.inv !== inv) { app.say('С тех пор изменилось', 'bad'); return }
    const seen = events.filter(e => e.kind === 'seen').length, missing = events.filter(e => e.kind === 'absent').length
    const note = [app.path(spot.place), seen && `Есть: ${seen}`, missing && `Там не нашли: ${missing}`, !seen && !missing && 'пусто', !all && pending && `Не проверено: ${pending}`].filter(Boolean).join(' · ')
    if (app.send(events, note)) next()
  }
  const isRoom = spot.place === spot.room, name = inv.places.get(spot.place).label
  return html`<${Panel} side="l" label="Ход обхода"><header><h2>Обход квартиры</h2><small>${ready} из ${count(list.length, 'места', 'мест', 'мест')}. Можно остановиться и продолжить потом.</small></header><div class="progress ${ready === list.length ? 'full' : ''}"><i style=${`width:${100 * ready / list.length}%`}></i></div>
      ${layout.rooms.map(r => { const own = list.filter(s => s.room === r.id), n = own.filter(done).length; if (!own.length) return ''; return html`<div key=${r.id}><button class="row" aria-expanded=${spot.room === r.id} onClick=${() => setAt((own.find(s => !done(s)) || own[0]).place)}><span class=${`dot ${spot.room === r.id ? 'lit' : ''}`}></span><span><b>${r.label}</b></span><span class="n">${n === own.length ? html`<${Icon} n="check" s=${15} />` : `${n} из ${own.length}`}</span></button>${spot.room === r.id && own.map(s => html`<button key=${s.place} class=${`row ${s.place === at ? 'on' : ''}`} style="min-height:34px;padding-left:30px" onClick=${() => setAt(s.place)}><${Icon} n=${done(s) ? 'check' : 'pin'} s=${14} /><span>${s.place === r.id ? 'Остальное в комнате' : app.path(s.place, 2)}</span></button>`)}</div>` })}</${Panel}>
    <${Panel} label="Что лежит здесь" foot=${html`
      ${stale || blocked ? html`<small role="alert">${stale ? 'С тех пор изменилось' : 'Эту запись нельзя добавить'} · <button class="link" onClick=${() => setDraft(null)}>Отменить</button></small>` :
        !!here.length && html`<small role="status">Есть: ${here.filter(i => i.mark === 'seen').length} · Нет: ${here.filter(i => i.mark === 'absent').length} · Не проверено: ${pending}</small>`}
      <${Btn} kind="main" class="big" disabled=${disabled} onClick=${() => save(true)}>${all ? `Все на местах · ${things(here.length)} →` : rows.length || here.length ? 'Записать и дальше' : 'Здесь пусто, дальше'}</${Btn}>
      <div class="bar"><${Btn} class="grow" onClick=${() => { if (leave()) next() }}>Пропустить</${Btn}><${Btn} onClick=${() => { if (leave()) onDone() }}>Закончить позже</${Btn}></div>`}>
      <header><h2>${isRoom ? 'Остальное в комнате' : name}</h2><small>${isRoom ? name : app.path(inv.places.get(spot.place).parent)}</small></header>
      ${!!here.length && html`<${Section} title="По записям лежит здесь"><div class="group">${here.map(i => html`
        <div class="row" key=${i.id}>
          <span style="overflow-wrap:anywhere"><b>${i.label}${i.duplicate && ` · ${i.id}`}</b>
            <small>${i.mark === 'absent' ? 'запишу, что здесь её нет' : i.mark ? 'Лежит здесь' : i.at.doubt ? `Там не нашли · ${when(i.at.doubt.at, now)}` : when(i.at.at, now)}</small>
          </span>
          <div class="seg" role="group" aria-label=${i.duplicate ? `${i.label} · ${i.id}` : i.label}>
            ${['seen', 'absent'].map(value => html`<button key=${value} disabled=${!!stale || i.typed} aria-pressed=${i.mark === value} onClick=${() => mark(i.id, value)}>${value === 'seen' ? 'Есть' : 'Нет'}</button>`)}
          </div>
        </div>`)}</div></${Section}>`}
      <${Section} title=${here.length ? 'Что ещё здесь лежит' : 'Что здесь лежит'}><textarea ref=${area} rows="3" disabled=${!!stale} aria-label="Что здесь лежит" value=${text} onInput=${e => edit(e.target.value, marks)} onKeyDown=${e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(false) } }} placeholder=${'Зонт, перчатки, батарейки 4 шт'}></textarea><p class="muted">Через запятую или с новой строки. ${text.trim() && 'Ctrl+Enter записывает и ведёт дальше.'}</p></${Section}>
      ${!!rows.length && html`<div class="list">${rows.map((r, n) => html`
        <div class="line" key=${n}>
          <span style="overflow-wrap:anywhere"><b>${r.label}</b>${r.count > 1 ? html` <small>${r.count} шт.</small>` : ''}</span>
          <small>${r.issue === 'duplicate' ? 'уже есть. Уточните название.' : r.issue ? 'Эту запись нельзя добавить' : r.known ? `уже в списке, запишу место · ${app.path(r.from) || 'Место неизвестно'} → ${name}` : 'новая'}</small>
        </div>`)}</div>`}
    </${Panel}>`
}
