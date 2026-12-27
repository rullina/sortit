// Apartment overview. Selection opens the place tree. Light follows the outbound list.
import { html, useApp, useEffect, useState, useMemo, Icon, Btn, Section, Empty, More } from '../ui.js'
import { Panel, ItemCard, PlaceCard, ItemRow } from './cards.js'
import { contents, childrenOf, locate, within } from '../../inventory/index.js'
import { orbitWork, selectionPlace, neighborhood } from '../orbit.js'
import { glyph, RoomLens } from '../orbit-guide.js'
import { stage } from '../../trips/index.js'
import { strays } from '../../care/index.js'
import { powerState } from '../../equipment/index.js'
import { Loans } from './loans.js'
import { NextStep } from './prepare.js'
import { Back } from './after.js'
import { things, when, left } from '../format.js'

function Cue({ ids }) {
  return ids?.length ? html`<strong class="orbit-count" aria-label=${`По списку: ${things(ids.length)}`}>${ids.length}</strong>` : null
}

export function HomeView() {
  const app = useApp(), { inv, sel, viewer, layout, trip } = app, room = (!sel.item && sel.room) || app.roomOf(selectionPlace(app))
  const work = useMemo(() => orbitWork(app), [inv, trip, layout])
  const { rooms } = work
  useEffect(() => { viewer?.setLights(id => rooms.has(id) ? 1.07 : 0.19) }, [viewer, rooms])
  const tags = useMemo(() => layout.rooms.filter(r => r.id !== room || sel.room).map(r => {
      const ids = rooms.get(r.id), label = inv.places.get(r.id)?.label || r.label
      const hint = ids ? `По списку: ${ids.map(id => inv.items.get(id)?.label || id).join(', ')}` : label
      return { key: 'r-' + r.id, at: v => v.at.room(r.id), body: html`<button class="orbit-tag" title=${hint}
        aria-current=${sel.room === r.id ? 'location' : undefined} onClick=${() => app.select({ room: r.id }, true)}>
        <${Icon} n=${glyph(r.id)} s=${17} /><span>${label}</span><${Cue} ids=${ids} />
      </button>` }
    }), [room, sel.room, inv, rooms, layout, viewer])
  // Reopening Home clears tags even when the room and inventory stay unchanged.
  useEffect(() => { if (app.tags !== tags) app.setTags(tags) }, [tags, app.tags])
  return html`<${Rooms} room=${room} work=${work} />${sel.item ? html`<${ItemCard} key=${sel.item} id=${sel.item} />` : sel.place || sel.room ? html`<${PlaceCard} id=${sel.place || sel.room} />` : html`<${Overview} work=${work} />`}`
}
function Rooms({ room, work }) {
  const app = useApp(), { inv, layout, sel } = app, at = selectionPlace(app)
  const Place = (p, depth) => { const n = contents(inv, p.id, true).length, kids = childrenOf(inv, p.id), open = at && within(inv, at, p.id) && kids.length; return html`<button key=${p.id} class=${`row ${sel.place === p.id ? 'on' : ''}`} style=${`min-height:36px;padding-left:${14 + depth * 16}px`} onClick=${() => app.select({ place: p.id }, true)}><${Icon} n=${p.type === 'bag' ? 'bag' : p.type === 'box' ? 'box' : 'pin'} s=${15} /><span>${p.label}</span><span class="n">${n || ''}</span></button>${open ? kids.map(k => Place(k, depth + 1)) : ''}` }
  const inBag = sel.item && app.trip?.bag && at && within(inv, at, app.trip.bag)
  const ids = !inBag && work.rooms.get(room)
  return html`<${Panel} side="l" label="Комнаты">
    <${Section} title="Комнаты" aside=${html`<button class="link" onClick=${() => app.editPlace(null, sel.place || room || layout.rooms[0].id)}>Добавить место</button>`}>
      <div class="orbit-grid">${layout.rooms.map(r => {
        const n = contents(inv, r.id, true).length, open = room === r.id, label = inv.places.get(r.id)?.label || r.label
        return html`<button key=${r.id} class="row" title=${`${label} · ${things(n)}`} aria-expanded=${open}
          onClick=${() => open && sel.room ? (app.select({}), app.viewer?.focus({ all: true })) : app.select({ room: r.id }, true)}>
          <${Icon} n=${glyph(r.id)} s=${22} /><b>${label}</b><${Cue} ids=${work.rooms.get(r.id)} />
        </button>`
      })}</div>
      ${room && !sel.item && work.rooms.size > 0 && html`<small class="orbit-key"><${Icon} n="lamp" s=${15} />К сборам по последним записям</small>`}
      ${sel.item && !room && work.pending?.missing.some(m => m.item === sel.item) && html`<small class="orbit-key"><${Icon} n="warn" s=${16} />Нужно проверить. Комната не подтверждена.</small>`}
    </${Section}>
    ${ids && html`<${Nearby} key=${room} ids=${ids} />`}
    ${room && html`<${Section} title=${inv.places.get(room)?.label}>${childrenOf(inv, room).map(p => Place(p, 0))}</${Section}>`}
  </${Panel}>`
}
function Nearby({ ids }) {
  const { inv, sel } = useApp(), { index, list } = neighborhood(ids, sel.item)
  const context = id => {
    const i = ids.indexOf(id)
    const position = index < 0 ? '' : i === index ? 'Выбрано' : i === index - 1 ? 'Предыдущая' : i === index + 1 ? 'Следующая' : ''
    return [position, inv.items.get(id)?.critical && 'нельзя забыть'].filter(Boolean).join(' · ')
  }
  return html`<${Section} title=${sel.item ? 'В этой комнате' : 'Взять по списку'}
    aside=${index >= 0 && html`<small class="orbit-ordinal" key=${sel.item}>№ ${index + 1} из ${ids.length}</small>`}>
    ${sel.item && html`<small class="orbit-caption">${index >= 0 ? 'По списку сборов' : 'Тоже нужно проверить'}</small>`}
    <${More} list=${list} n=${sel.item ? 3 : 6} row=${id => html`<${ItemRow} key=${id} id=${id} on=${id === sel.item} sub=${context(id)} />`} />
  </${Section}>`
}
function Departure({ work }) {
  const app = useApp(), { trip, now } = app, { pending, unmapped } = work
  if (!pending) return null
  const { packed, missing, settled } = pending, total = packed.length + missing.length + settled.length
  const out = stage(trip) === 'pack'
  return html`<section class="orbit-trip">
    <button class="orbit-open" onClick=${() => app.go('trips')}>
      <span class="orbit-meter" style=${`--packed:${360 * packed.length / Math.max(total, 1)}deg`} aria-hidden="true"><${Icon} n="bag" s=${25} /></span>
      <span><small>${out ? trip.leaveAt ? `Выезд ${left(trip.leaveAt, now)}` : 'Перед выездом' : 'Перед отъездом'}</small>
        <h2>${trip.title}</h2></span>
      <${Icon} n="right" />
    </button>
    <div class="orbit-manifest"><span>${missing.length ? `${out ? 'Осталось взять' : 'Проверить заново'}: ${things(missing.length)}` : total ? 'Список проверен' : 'Список поездки пуст'}</span>
      <button class="link" onClick=${() => app.go('trips')}>${missing.length && out ? 'Собрать' : 'К списку'}</button>
    </div>
    ${!!settled.length && html`<small>Уложено: ${packed.length} · Исключения: ${settled.length}</small>`}
    ${work.rooms.size > 0 && html`<small class="orbit-key"><${Icon} n="lamp" s=${16} />Число у комнаты — сколько вещей там искать по последним записям.</small>`}
    ${!!unmapped && html`<small>Без отметки на плане: ${things(unmapped)}. Проверьте отдельно.</small>`}
    ${out && !!missing.length && html`<${NextStep} trip=${trip} />`}
  </section>`
}
const HIDE = 'sortit.start.hidden', hidden = () => { try { return !!localStorage.getItem(HIDE) } catch { return false } }
function Start() { // what is invented here and where to begin; goes away with the invented things
  const app = useApp(), [off, setOff] = useState(hidden), example = app.store.log.some(e => e.kind === 'item.add' && e.source === 'example'); if (!example || off) return ''
  return html`<div class="start"><header><h2>С чего начать</h2><button class="mini" aria-label="Скрыть подсказку" onClick=${() => { try { localStorage.setItem(HIDE, '1') } catch { /* it will show again next time */ } setOff(true) }}><${Icon} n="x" s=${15} /></button></header>
    <p>${app.home.own ? 'Комнаты ваши, а вещи и поездка пока выдуманы.' : 'Квартира и вещи здесь выдуманы.'} На них удобно попробовать:</p>
    ${[['search', 'Спросить, где вещь', () => app.askLine('Где головка от стойки?')], ['bag', 'Собрать рюкзак к выезду', () => app.go('trips')], app.viewer && ['camera', 'Поставить свет и камеру', app.startShoot], app.viewer && ['sofa', 'Расставить мебель как дома', app.startDraft]].filter(Boolean).map(([n, t, f]) => html`<button class="row" key=${t} onClick=${() => f()}><${Icon} n=${n} s=${16} /><span>${t}</span><${Icon} n="right" s=${14} /></button>`)}
    <${Btn} kind="main" class="big" icon="pin" onClick=${() => app.setDialog({ type: 'menu', first: 'clean' })}>Записать свои вещи</${Btn}></div>`
}
function Overview({ work }) {
  const app = useApp(), { inv, trip, gear, now } = app, live = [...inv.items.values()].filter(i => !i.retired), away = strays(inv, p => inv.places.get(p)?.type === 'person' || trip && trip.bag && within(inv, p, trip.bag)), c = work.pending
  const apart = live.filter(i => i.critical && i.fits && inv.items.get(i.fits) && !inv.items.get(i.fits).retired && !locate(inv, i.id)?.attached && locate(inv, i.id)?.place !== locate(inv, i.fits)?.place), doubts = live.filter(i => locate(inv, i.id)?.doubt), old = live.filter(i => { const l = locate(inv, i.id); return !l || !l.at || now - new Date(l.at) > 14 * 864e5 })
  const low = trip && c ? trip.need.filter(id => inv.items.get(id)?.power && ['low', 'partial'].includes(powerState(gear.readings.get(id))) && !gear.charging.has(id)) : []
  return html`<${Panel} label="Обзор">
    <${Back} /><${Departure} work=${work} />
    <div class="orbit-home">
    <div class="stats"><button onClick=${() => app.showThings(null)}><strong>${live.length}</strong><small>${things(live.length).replace(/^\d+ /, '')}</small></button><button onClick=${() => app.showThings('away')}><strong>${away.length}</strong><small>не на месте</small></button><button onClick=${() => app.showThings('old')}><strong>${old.length}</strong><small>давно не видели</small></button></div>
    ${live.length > 0 && html`<${RoomLens} mode="find" title="Найти по комнатам" />`}
    ${!live.length && html`<div class="note orbit-empty"><${Icon} n="orbit" s=${34} /><b>Список пуст.</b>
      <${RoomLens} mode="find" title="Первая вещь в комнате" empty />
      <p>Можно сразу <button class="link" onClick=${() => app.editItem(null)}>добавить вещь</button>,
      <button class="link" onClick=${app.startRound}>обойти квартиру</button> или вставить
      <button class="link" onClick=${() => app.setDialog({ type: 'list' })}>целый список</button>.</p>
    </div>`}
    <div class="pair"><${Btn} icon="right" onClick=${app.quick}>Выхожу</${Btn}><${Btn} icon="shirt" onClick=${app.startDress}>Что надеть</${Btn}></div><button class="link" style="justify-self:start;align-self:flex-start" onClick=${app.startJournal}>Журнал: что и когда записано</button>
    </div>
    <${Start} />
    ${!!apart.length && html`<${Section} title="Хранится отдельно"><${More} list=${apart} row=${i => html`<${ItemRow} key=${i.id} id=${i.id} sub=${`съёмная часть вещи: ${inv.items.get(i.fits).label}`} />`} /></${Section}>`}
    ${!!low.length && !trip.leaveAt && html`<${Section} title="Зарядить к выезду" aside=${html`<button class="link" onClick=${() => app.go('wires')}>План</button>`}>${low.map(id => html`<${ItemRow} id=${id} sub=${`было ${Math.round(gear.readings.get(id).level * 100)}%, ${when(gear.readings.get(id).at, now)}`} />`)}</${Section}>`}
    ${!!doubts.length && html`<${Section} title="Искали и не нашли"><${More} list=${doubts} row=${i => html`<${ItemRow} key=${i.id} id=${i.id} sub=${`не там: ${app.path(locate(inv, i.id).doubt.place)}`} />`} /></${Section}>`}
    ${!!app.plans.size && app.viewer && html`<${Section} title="Планы съёмки">${[...app.plans.values()].map(s => html`<button class="row" key=${s.id} onClick=${() => app.startShoot(s.id)}><${Icon} n="camera" s=${16} /><span><b>${s.title}</b></span></button>`)}</${Section}>`}
    <${Loans} />
    ${!!live.length && html`<${Section} title="Не на своём месте">${away.length ? html`<${More} list=${away} row=${id => html`<${ItemRow} key=${id} id=${id} sub=${app.path(locate(inv, id).place)} act=${html`<${Btn} class="small" kind="ghost" title=${`Вернуть сюда: ${app.path(inv.items.get(id).home)}`} onClick=${() => app.report([{ kind: 'seen', item: id, place: inv.items.get(id).home, source: 'tap' }])}>На место</${Btn}>`} />`} />` : html`<${Empty}>Нет отмеченных отклонений.</${Empty}>`}</${Section}>`}
  </${Panel}>`
}
