// The home itself. Lamps show where you are looking, the right side says what deserves attention.
import { html, useApp, useEffect, Icon, Btn, Section, Empty } from '../ui.js'
import { Panel, ItemCard, PlaceCard, ItemRow } from './cards.js'
import { contents, childrenOf, locate, partsOf, within } from '../../inventory/index.js'
import { check, currentLeg, stage } from '../../trips/index.js'
import { strays } from '../../care/index.js'
import { powerState } from '../../equipment/index.js'
import { Loans } from './loans.js'
import { things, count, when, left } from '../format.js'

export function HomeView() {
  const app = useApp(), { inv, sel, viewer, layout } = app, room = sel.room || app.roomOf(sel.place || (sel.item && locate(inv, sel.item)?.place))
  useEffect(() => { viewer && viewer.setLights(id => !room ? 0.92 : id === room ? 1.15 : 0.16) }, [viewer, room])
  useEffect(() => { app.setTags(layout.rooms.filter(r => r.id !== room || sel.room).map(r => ({ key: 'r-' + r.id, at: v => v.at.room(r.id), body: html`<button onClick=${() => app.select({ room: r.id }, true)}>${r.label}</button>` }))) }, [room, sel.room, inv])
  return html`<${Rooms} room=${room} />${sel.item ? html`<${ItemCard} key=${sel.item} id=${sel.item} />` : sel.place || sel.room ? html`<${PlaceCard} id=${sel.place || sel.room} />` : html`<${Overview} />`}`
}
function Rooms({ room }) {
  const app = useApp(), { inv, layout, sel } = app, at = sel.place || (sel.item && locate(inv, sel.item)?.place)
  const Place = (p, depth) => { const n = contents(inv, p.id, true).length, kids = childrenOf(inv, p.id), open = at && within(inv, at, p.id) && kids.length; return html`<button key=${p.id} class=${`row ${sel.place === p.id ? 'on' : ''}`} style=${`min-height:36px;padding-left:${14 + depth * 16}px`} onClick=${() => app.select({ place: p.id }, true)}><${Icon} n=${p.type === 'bag' ? 'bag' : p.type === 'box' ? 'box' : 'pin'} s=${15} /><span>${p.label}</span><span class="n">${n || ''}</span></button>${open ? kids.map(k => Place(k, depth + 1)) : ''}` }
  return html`<${Panel} side="l" label="Комнаты"><${Section} title="Комнаты" aside=${html`<button class="link" onClick=${() => app.editPlace(null, sel.place || room || layout.rooms[0].id)}>Добавить место</button>`}>
    ${layout.rooms.map(r => { const n = contents(inv, r.id, true).length, open = room === r.id; return html`<div key=${r.id}><button class=${`row ${sel.room === r.id ? 'on' : ''}`} aria-expanded=${open} onClick=${() => open && sel.room ? (app.select({}), app.viewer?.focus({ all: true })) : app.select({ room: r.id }, true)}><span class=${`dot ${!room || open ? 'lit' : ''}`}></span><span><b>${inv.places.get(r.id)?.label || r.label}</b></span><span class="n">${n || ''}</span></button>${open && childrenOf(inv, r.id).map(p => Place(p, 0))}</div>` })}</${Section}></${Panel}>`
}
function Overview() {
  const app = useApp(), { inv, trip, gear, now } = app, live = [...inv.items.values()].filter(i => !i.retired), away = strays(inv, p => inv.places.get(p)?.type === 'person' || trip && trip.bag && within(inv, p, trip.bag)), st = trip && stage(trip), c = trip && !trip.home && currentLeg(trip) ? check(inv, trip) : null
  const apart = live.filter(i => i.critical && i.fits && inv.items.get(i.fits) && !inv.items.get(i.fits).retired && !locate(inv, i.id)?.attached && locate(inv, i.id)?.place !== locate(inv, i.fits)?.place), doubts = live.filter(i => locate(inv, i.id)?.doubt), old = live.filter(i => { const l = locate(inv, i.id); return !l || !l.at || now - new Date(l.at) > 14 * 864e5 })
  const low = trip && c ? trip.need.filter(id => inv.items.get(id)?.power && ['low', 'partial'].includes(powerState(gear.readings.get(id))) && !gear.charging.has(id)) : []
  return html`<${Panel} label="Обзор">
    <div class="stats"><div><strong>${live.length}</strong><small>${things(live.length).replace(/^\d+ /, '')}</small></div><div><strong>${away.length}</strong><small>не на месте</small></div><div><strong>${old.length}</strong><small>давно не видели</small></div></div>
    ${!app.home.own && html`<div class="note">Это пример: квартира и вещи выдуманы. Свои можно начать через меню справа вверху.</div>`}
    ${!live.length && html`<div class="note good"><b>Список пуст.</b> Напишите сверху, например «ключи лежат на столе», или <button class="link" onClick=${() => app.editItem(null)}>добавьте вещь</button>. Быстрее всего <button class="link" onClick=${app.startRound}>обойти квартиру</button> полка за полкой или вставить <button class="link" onClick=${() => app.setDialog({ type: 'list' })}>целый список</button>.</div>`}
    ${c && (c.missing.length > 0 ? html`<${Section} title=${trip.title} aside=${html`<button class="link" onClick=${() => app.go('trips')}>Собрать</button>`}><p>${st === 'pack' ? `Осталось взять: ${things(c.missing.length)}${trip.leaveAt ? `, выезд ${left(trip.leaveAt, now)}` : ''}.` : `Обратно ещё не проверено: ${things(c.missing.length)}.`}</p><div class="progress"><i style=${`width:${100 * c.packed.length / Math.max(1, c.packed.length + c.missing.length)}%`}></i></div></${Section}>` : html`<div class="note good"><b>${trip.title}:</b> всё в рюкзаке.</div>`)}
    ${!!apart.length && html`<${Section} title="Хранится отдельно">${apart.map(i => html`<${ItemRow} id=${i.id} sub=${`съёмная часть вещи: ${inv.items.get(i.fits).label}`} />`)}</${Section}>`}
    ${!!low.length && html`<${Section} title="Зарядить к выезду" aside=${html`<button class="link" onClick=${() => app.go('wires')}>План</button>`}>${low.map(id => html`<${ItemRow} id=${id} sub=${`было ${Math.round(gear.readings.get(id).level * 100)}%, ${when(gear.readings.get(id).at, now)}`} />`)}</${Section}>`}
    ${!!doubts.length && html`<${Section} title="Искали и не нашли">${doubts.map(i => html`<${ItemRow} id=${i.id} sub=${`не там: ${app.path(locate(inv, i.id).doubt.place)}`} />`)}</${Section}>`}
    ${!!app.plans.size && app.viewer && html`<${Section} title="Планы съёмки">${[...app.plans.values()].map(s => html`<button class="row" key=${s.id} onClick=${() => app.startShoot(s.id)}><${Icon} n="camera" s=${16} /><span><b>${s.title}</b></span></button>`)}</${Section}>`}
    <${Loans} />
    <${Section} title="Не на своём месте">${away.length ? away.slice(0, 8).map(id => html`<${ItemRow} id=${id} sub=${app.path(locate(inv, id).place)} act=${html`<${Btn} class="small" kind="ghost" title=${`Вернуть сюда: ${app.path(inv.items.get(id).home)}`} onClick=${() => app.report([{ kind: 'seen', item: id, place: inv.items.get(id).home, source: 'tap' }])}>На место</${Btn}>`} />`) : html`<${Empty}>Всё по местам.</${Empty}>`}</${Section}>
  </${Panel}>`
}
