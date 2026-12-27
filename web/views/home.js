// Only unresolved outbound checks with reported rooms light the map.
import { html, useApp, useEffect, useState, Icon, Btn, Section, Empty, More } from '../ui.js'
import { Panel, ItemCard, PlaceCard, ItemRow } from './cards.js'
import { contents, childrenOf, locate, partsOf, within } from '../../inventory/index.js'
import { departure, obligations, itemPass } from '../transit.js'
import { SETTLE } from '../../trips/index.js'
import { strays } from '../../care/index.js'
import { powerState } from '../../equipment/index.js'
import { Loans } from './loans.js'
import { NextStep } from './prepare.js'
import { Back } from './after.js'
import { things, when, clock } from '../format.js'

export function HomeView() {
  const app = useApp(), { inv, sel, viewer, layout } = app, room = sel.room || app.roomOf(sel.place || (sel.item && locate(inv, sel.item)?.place))
  const board = departure(inv, app.trip, app.roomOf), { rooms } = board
  useEffect(() => { viewer?.setLights(id => rooms.has(id) ? 1.12 : 0.34) }, [viewer, inv, app.trip])
  useEffect(() => {
    app.setTags(layout.rooms.filter(r => r.id !== room || sel.room).map(r => {
      const pending = rooms.get(r.id), label = inv.places.get(r.id)?.label || r.label
      return { room: r.id, pending, key: 'r-' + r.id, at: v => v.at.room(r.id), body: html`<button class="station" aria-pressed=${room === r.id} onClick=${() => app.select({ room: r.id }, true)}>${label}<${Signal} n=${pending} /></button>` }
    }))
  }, [room, sel.room, inv, layout, app.trip, app.tagsMissing])
  return html`<${Rooms} room=${room} board=${board} />${sel.item ? html`<${ItemCard} key=${sel.item} id=${sel.item} />` : sel.place || sel.room ? html`<${PlaceCard} id=${sel.place || sel.room} />` : html`<${Overview} board=${board} />`}`
}
const Signal = ({ n }) => n ? html`<b class="signal" aria-label=${'Проверить по записям: ' + n}>! ${n}</b>` : null
function stationText(inv, room) {
  const name = room && inv.places.get(room)?.label
  return name ? 'По записям · ' + name : 'Без отметки на плане'
}
function ItemStub({ board, id }) {
  const { inv, trip } = useApp(), pass = itemPass(inv, trip, board, id)
  if (!pass) return null
  const reason = as => SETTLE[as]?.label || 'Причина не указана'
  const status = {
    exception: 'Исключение · ' + reason(pass.as),
    pending: pass.separate ? 'Проверить отдельно' : 'Ещё проверить',
    confirmed: 'Проверка подтверждена',
    outside: 'Вне списка этапа',
    prior: 'Открытый вопрос · ' + reason(pass.as)
  }
  const heading = board.result && pass.state !== 'prior' ? 'Этап ' + (board.index + 1) + '/' + trip.legs.length : 'Поездка'
  return html`<section class="item-stub" aria-label="Выбранная вещь в поездке" key=${id}>
    <header><strong>${heading}</strong><span title=${trip.title}>${trip.title}</span></header>
    <b title=${inv.items.get(id).label}>${inv.items.get(id).label}</b>
    <p class=${pass.state}>${status[pass.state]}</p>
    ${pass.open && html`<p>Вопрос открыт</p>`}
    ${pass.prior && html`<p>Открытый вопрос · ${reason(pass.prior)}</p>`}
    ${pass.state === 'pending' && html`<p>${board.phase === 'pack' ? stationText(inv, pass.station) : 'Сверьте заново перед выездом'}</p>`}
  </section>`
}
function Rooms({ room, board }) {
  const { rooms } = board
  const app = useApp(), { inv, layout, sel } = app, at = sel.place || (sel.item && locate(inv, sel.item)?.place)
  const Place = (p, depth) => { const n = contents(inv, p.id, true).length, kids = childrenOf(inv, p.id), open = at && within(inv, at, p.id) && kids.length; return html`<button key=${p.id} class=${`row ${sel.place === p.id ? 'on' : ''}`} style=${`min-height:36px;padding-left:${14 + depth * 16}px`} onClick=${() => app.select({ place: p.id }, true)}><${Icon} n=${p.type === 'bag' ? 'bag' : p.type === 'box' ? 'box' : 'pin'} s=${15} /><span>${p.label}</span><span class="n">${n || ''}</span></button>${open ? kids.map(k => Place(k, depth + 1)) : ''}` }
  return html`<${Panel} side="l" label="Комнаты">${sel.item && html`<${ItemStub} board=${board} id=${sel.item} />`}<${Section} title="Комнаты" aside=${html`<button class="link" onClick=${() => app.editPlace(null, sel.place || room || layout.rooms[0].id)}>Добавить место</button>`}>
    ${layout.rooms.map(r => { const n = contents(inv, r.id, true).length, open = room === r.id; return html`<div key=${r.id}><button class=${`row ${sel.room === r.id ? 'on' : ''}`} aria-expanded=${open} onClick=${() => open && sel.room ? (app.select({}), app.viewer?.focus({ all: true })) : app.select({ room: r.id }, true)}><${Signal} n=${rooms.get(r.id)} /><span><b>${inv.places.get(r.id)?.label || r.label}</b></span><span class="n" title=${things(n)}>${n || ''}</span></button>${open && childrenOf(inv, r.id).map(p => Place(p, 0))}</div>` })}</${Section}></${Panel}>`
}
const HIDE = 'sortit.start.hidden', hidden = () => { try { return !!localStorage.getItem(HIDE) } catch { return false } }
function Start() { // what is invented here and where to begin; goes away with the invented things
  const app = useApp(), [off, setOff] = useState(hidden), example = app.store.log.some(e => e.kind === 'item.add' && e.source === 'example'); if (!example || off) return ''
  return html`<div class="start"><header><h2>С чего начать</h2><button class="mini" aria-label="Скрыть подсказку" onClick=${() => { try { localStorage.setItem(HIDE, '1') } catch { /* it will show again next time */ } setOff(true) }}><${Icon} n="x" s=${15} /></button></header>
    <p>${app.home.own ? 'Комнаты ваши, а вещи и поездка пока выдуманы.' : 'Квартира и вещи здесь выдуманы.'} На них удобно попробовать:</p>
    ${[['search', 'Спросить, где вещь', () => app.askLine('Где головка от стойки?')], ['bag', 'Собрать рюкзак к выезду', () => app.go('trips')], app.viewer && ['camera', 'Поставить свет и камеру', app.startShoot], app.viewer && ['sofa', 'Расставить мебель как дома', app.startDraft]].filter(Boolean).map(([n, t, f]) => html`<button class="row" key=${t} onClick=${() => f()}><${Icon} n=${n} s=${16} /><span>${t}</span><${Icon} n="right" s=${14} /></button>`)}
    <${Btn} kind="main" class="big" icon="pin" onClick=${() => app.setDialog({ type: 'menu', first: 'clean' })}>Записать свои вещи</${Btn}></div>`
}
function Ticket({ board }) {
  const app = useApp(), { inv, trip } = app
  if (!trip) return html`<button class="no-trip" onClick=${() => app.go('trips')}><${Icon} n="bag" />Запланировать поездку<${Icon} n="arrow" /></button>`
  const { result, index, phase, total, rooms } = board, out = phase === 'pack'
  const leg = trip.legs[index], time = out && trip.leaveAt && Number.isFinite(Date.parse(trip.leaveAt))
  const open = obligations(inv, trip, result)
  const issues = [...open.keys()].map(id => inv.items.get(id)?.label || id)
  const first = result?.missing[0], task = first && inv.items.get(first.item)
  const label = leg ? leg.from ? 'Из: ' + leg.from : leg.label : phase === 'road' ? 'Дорога домой' : 'Разобрать вещи'
  const mapped = [...rooms.values()].reduce((a, n) => a + n, 0)
  return html`<section class="ticket" aria-label="Поездка">
    <header><${Icon} n="rail" s=${20} />${trip.example ? 'Пример' : 'Поездка'}<span></span>${leg && 'Этап ' + (index + 1) + ' / ' + trip.legs.length}</header>
    <div class="route"><div><h2 title=${trip.title}>${trip.title}</h2><p>${label}</p></div>${out && html`<div class="leave">${time ? html`<time datetime=${trip.leaveAt}>${clock(trip.leaveAt)}</time>${new Date(trip.leaveAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}` : 'Без времени'}</div>`}</div>
    ${result && html`<div class="manifest">
      ${total ? html`<div><b>Подтверждено</b><strong>${result.packed.length} / ${total}</strong></div>
      <div class="meter"><i style=${'width:' + (100 * result.packed.length / total) + '%'}></i></div>
      <div><span>Проверить: ${result.missing.length}</span><span>Исключения: ${result.settled.length}</span></div>` : 'Список поездки пока пуст'}
      ${first && task && !task.retired && html`<button class="priority" title=${task.label} onClick=${() => app.select({ item: task.id }, true)}><${Icon} n="search" s=${17} /><span>${first.hostPacked ? 'Проверить отдельно' : first.critical ? 'Не забыть' : 'Проверить'}: ${task.label}${out && html`<small>${stationText(inv, board.stations.get(first.item))}</small>`}</span><${Icon} n="right" s=${15} /></button>`}
    </div>`}
    ${!!open.size && html`<p class="exception" title=${issues.join(', ')}>Открытые вопросы (${open.size}): ${issues.join(', ')}</p>`}
    <button class="gate" onClick=${() => app.go('trips')}>${out ? 'Открыть сборы' : leg ? 'Проверить перед выездом' : 'Открыть поездку'}<${Icon} n="arrow" s=${22} /></button>
  </section>${out && !!result?.missing.length && html`<${NextStep} trip=${trip} />`}
  ${!!mapped && html`<div class="legend"><${Signal} n=${mapped} />Проверить по комнатам · по записям</div>`}`
}

function Overview({ board }) {
  const app = useApp(), { inv, trip, gear, now } = app, live = [...inv.items.values()].filter(i => !i.retired), away = strays(inv, p => inv.places.get(p)?.type === 'person' || trip && trip.bag && within(inv, p, trip.bag)), c = board.result
  const apart = live.filter(i => i.critical && i.fits && inv.items.get(i.fits) && !inv.items.get(i.fits).retired && !locate(inv, i.id)?.attached && locate(inv, i.id)?.place !== locate(inv, i.fits)?.place), doubts = live.filter(i => locate(inv, i.id)?.doubt), old = live.filter(i => { const l = locate(inv, i.id); return !l || !l.at || now - new Date(l.at) > 14 * 864e5 })
  const low = trip && c ? trip.need.filter(id => inv.items.get(id)?.power && ['low', 'partial'].includes(powerState(gear.readings.get(id))) && !gear.charging.has(id)) : []
  return html`<${Panel} label="Обзор">
    <${Back} /><${Ticket} board=${board} /><${Start} /><div class="stats"><button onClick=${() => app.showThings(null)}><strong>${live.length}</strong><small>${things(live.length).replace(/^\d+ /, '')}</small></button><button onClick=${() => app.showThings('away')}><strong>${away.length}</strong><small>не на месте</small></button><button onClick=${() => app.showThings('old')}><strong>${old.length}</strong><small>давно не видели</small></button></div>
    ${!live.length && html`<section class="first-stop"><h2>Список пуст.</h2>
      <p>Начните с одной вещи. Напишите сверху «ключи лежат на столе» или вставьте список по одной вещи на строку.</p>
      <${Btn} kind="main" icon="list" onClick=${() => app.setDialog({ type: 'list' })}>Вставить целый список</${Btn}>
      <div class="pair"><button class="link" onClick=${() => app.editItem(null)}>Добавить вещь</button><button class="link" onClick=${app.startRound}>Обойти квартиру</button></div>
    </section>`}
    <div class="pair"><${Btn} icon="right" onClick=${app.quick}>Выхожу</${Btn}><${Btn} icon="shirt" onClick=${app.startDress}>Что надеть</${Btn}></div><button class="link" style="justify-self:start;align-self:flex-start" onClick=${app.startJournal}>Журнал: что и когда записано</button>
    ${!!apart.length && html`<${Section} title="Хранится отдельно"><${More} list=${apart} row=${i => html`<${ItemRow} key=${i.id} id=${i.id} sub=${`съёмная часть вещи: ${inv.items.get(i.fits).label}`} />`} /></${Section}>`}
    ${!!low.length && !trip.leaveAt && html`<${Section} title="Зарядить к выезду" aside=${html`<button class="link" onClick=${() => app.go('wires')}>План</button>`}>${low.map(id => html`<${ItemRow} id=${id} sub=${`было ${Math.round(gear.readings.get(id).level * 100)}%, ${when(gear.readings.get(id).at, now)}`} />`)}</${Section}>`}
    ${!!doubts.length && html`<${Section} title="Искали и не нашли"><${More} list=${doubts} row=${i => html`<${ItemRow} key=${i.id} id=${i.id} sub=${`не там: ${app.path(locate(inv, i.id).doubt.place)}`} />`} /></${Section}>`}
    ${!!app.plans.size && app.viewer && html`<${Section} title="Планы съёмки">${[...app.plans.values()].map(s => html`<button class="row" key=${s.id} onClick=${() => app.startShoot(s.id)}><${Icon} n="camera" s=${16} /><span><b>${s.title}</b></span></button>`)}</${Section}>`}
    <${Loans} />
    <${Section} title="Не на своём месте">${away.length ? html`<${More} list=${away} row=${id => html`<${ItemRow} key=${id} id=${id} sub=${app.path(locate(inv, id).place)} act=${html`<${Btn} class="small" kind="ghost" title=${`Вернуть сюда: ${app.path(inv.items.get(id).home)}`} onClick=${() => app.report([{ kind: 'seen', item: id, place: inv.items.get(id).home, source: 'tap' }])}>На место</${Btn}>`} />`} />` : html`<${Empty}>Всё по местам.</${Empty}>`}</${Section}>
  </${Panel}>`
}
