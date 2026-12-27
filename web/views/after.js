// Before leaving a stop: where things stay behind. After a pause: what the records still do not know.
import { html, useApp, useState, Btn, Icon, Section } from '../ui.js'
import { check, stage } from '../../trips/index.js'
import { overdue, silence, sweep } from '../../trips/after.js'
import { plan } from './trips.js'
import { count, when } from '../format.js'

export function Sweep({ trip, leg }) {
  const app = useApp(), { inv } = app, spots = sweep(inv, trip, leg), left = spots.filter(s => !s.done), missing = new Set(check(inv, trip, leg).missing.map(m => m.item))
  const look = s => app.send([{ kind: 'trip.look', trip: trip.id, leg, spot: s.id, ...(s.done ? { on: false } : {}) }], s.done ? `${s.label}: посмотреть ещё раз` : `${s.label}: осмотрено`)
  return html`<${Section} title="Осмотреться" aside=${html`<small>${left.length ? `${spots.length - left.length} из ${spots.length}` : 'всё осмотрено'}</small>`}>
    ${spots.map(s => { const names = s.items.filter(id => missing.has(id)).map(id => inv.items.get(id).label); return html`<button class=${`row ${s.done ? 'done' : ''}`} key=${s.id} aria-pressed=${s.done} onClick=${() => look(s)}><span class="pip">${s.done && html`<${Icon} n="check" s=${14} />`}</span><span><b>${s.label}</b>${!s.done && !!names.length && html`<small>ещё не видели: ${names.join(', ')}</small>`}</span></button>` })}</${Section}>`
}
// one question about a trip whose time has passed
export function Quiet({ trip, open }) {
  const app = useApp(), what = overdue(trip, app.now); if (!what) return ''
  const home = () => { if (app.send([{ kind: 'trip.home', trip: trip.id }], 'С возвращением. Разложите вещи, а чего нет, отметьте')) { app.go('trips'); app.setTripId(trip.id) } }
  return html`<div class="note warm"><b>${open ? `${trip.title}: ` : ''}${what === 'left' ? `выезд был ${when(trip.leaveAt, app.now)}, а отметки нет.` : 'вы уже дома?'}</b> ${what === 'left' ? 'Что с поездкой?' : 'Отметка о приезде не подтверждает, что все вещи вернулись. Проверьте их отдельно.'}<div class="choice">${what === 'left' ? html`<${Btn} class="small" onClick=${() => plan(app, trip)}>Перенести</${Btn}><${Btn} class="small" onClick=${() => app.send([{ kind: 'trip.close', trip: trip.id }], `${trip.title}: закрыта. Вещи остались там, где их видели`)}>Закрыть её</${Btn}>${open && html`<${Btn} class="small" onClick=${() => { app.go('trips'); app.setTripId(trip.id) }}>Ещё собираюсь</${Btn}>`}` : html`<${Btn} class="small" onClick=${home}>Да, разобрать</${Btn}>`}</div></div>`
}
const GAP = 5
// after a pause the site asks for one thing, not for a recount
export function Back() {
  const app = useApp(), [days] = useState(() => silence(app.store.log, Date.now())), [off, setOff] = useState(false), quiet = app.open.filter(t => overdue(t, app.now)), long = days >= GAP && !off
  return html`${long && html`<div class="start"><header><h2>С возвращением</h2><button class="mini" aria-label="Скрыть" onClick=${() => setOff(true)}><${Icon} n="x" s=${15} /></button></header><p>Последняя запись была ${count(days, 'день', 'дня', 'дней')} назад. Перепроверять всё не нужно: записи просто постарели. Хватит одного места.</p><${Btn} kind="main" class="big" icon="search" onClick=${() => { setOff(true); app.go('order') }}>Проверить одно место</${Btn}></div>`}${quiet.map(t => html`<${Quiet} key=${t.id} trip=${t} open />`)}`
}
