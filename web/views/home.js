// Light shows outstanding outbound checks. Selection has its own outline.
import { light, roomWork, usable } from '../focus.js'
import { html, useApp, useEffect, useMemo, useState, Icon, Btn, Section, Empty, More } from '../ui.js'
import { Panel, ItemCard, PlaceCard, ItemRow } from './cards.js'
import { chain, contents, childrenOf, locate, within } from '../../inventory/index.js'
import { check, currentLeg, stage } from '../../trips/index.js'
import { strays } from '../../care/index.js'
import { powerState } from '../../equipment/index.js'
import { Loans } from './loans.js'
import { NextStep } from './prepare.js'
import { Back } from './after.js'
import { things, count, when } from '../format.js'

export function HomeView() {
  const app = useApp(), { inv, sel, viewer, layout } = app, room = sel.room || app.roomOf(sel.place || (sel.item && usable(inv, sel.item) && locate(inv, sel.item)?.place))
  const { trip } = app
  const list = useMemo(() => trip && !trip.home && currentLeg(trip) ? check(inv, trip) : null, [inv, trip])
  const work = useMemo(() => roomWork(inv, trip, list, app.roomOf), [inv, trip, list, layout])
  useEffect(() => { viewer && viewer.setLights(id => light(work, id)) }, [viewer, work])
  useEffect(() => { app.setTags(layout.rooms.map(r => ({
    key: 'r-' + r.id, pending: work.get(r.id)?.length, at: v => r.id === room && !sel.room ? null : v.at.room(r.id),
    body: html`<button class="room-tag" tabindex="-1" aria-pressed=${sel.room === r.id} onClick=${() => app.select({ room: r.id }, true)}>${inv.places.get(r.id)?.label || r.label}<${Work} ids=${work.get(r.id)} /></button>`
  }))) }, [room, sel.room, inv, work, viewer])
  if (!sel.item && !sel.room && !sel.place) return html`<${Overview} work=${work} c=${list} />`
  return html`<${Rooms} room=${room} work=${work} />${sel.item ? html`<${ItemCard} key=${sel.item} id=${sel.item} />` : html`<${PlaceCard} id=${sel.place || sel.room} />`}`
}

function Work({ ids }) {
  const { inv } = useApp()
  if (!ids?.length) return null
  return html`<span class="work" title=${ids.map(id => inv.items.get(id)?.label).filter(Boolean).join(', ')}><span class="visually-hidden">Проверить перед выездом: </span>${ids.length}</span>`
}

function Rooms({ room, work, inline }) {
  const app = useApp(), { inv, layout, sel } = app, at = sel.place || (sel.item && usable(inv, sel.item) && locate(inv, sel.item)?.place)
  const Place = (p, depth) => { const n = contents(inv, p.id, true).length, kids = childrenOf(inv, p.id), open = at && within(inv, at, p.id) && kids.length; return html`<button key=${p.id} class=${`row ${sel.place === p.id ? 'on' : ''}`} style=${`min-height:36px;padding-left:${14 + depth * 16}px`} onClick=${() => app.select({ place: p.id }, true)}><${Icon} n=${p.type === 'bag' ? 'bag' : p.type === 'box' ? 'box' : 'pin'} s=${15} /><span>${p.label}</span><span class="n">${n || ''}</span></button>${open ? kids.map(k => Place(k, depth + 1)) : ''}` }
  const content = html`<${Section} title="Комнаты" aside=${html`<button class="link" onClick=${() => app.editPlace(null, sel.place || room || layout.rooms[0].id)}>Добавить место</button>`}>
    <div class="room-list">${layout.rooms.map(r => {
      const n = contents(inv, r.id, true).length, open = room === r.id
      return html`<div key=${r.id}><button class=${`row ${open ? 'on' : ''}`} title=${things(n)} aria-expanded=${open} onClick=${() => open && sel.room ? (app.select({}), app.viewer?.focus({ all: true })) : app.select({ room: r.id }, true)}>
        <span><b>${inv.places.get(r.id)?.label || r.label}</b></span><${Work} ids=${work.get(r.id)} />${!inline && html`<span class="n" title=${things(n)}>${n || ''}</span>`}
      </button>${open && childrenOf(inv, r.id).map(p => Place(p, 0))}</div>`
    })}</div>
  </${Section}>`
  return inline ? html`<nav class="panel l directory" aria-label="Комнаты">${content}</nav>` : html`<${Panel} side="l" label="Комнаты">${content}</${Panel}>`
}

const HIDE = 'sortit.start.hidden', hidden = () => { try { return !!localStorage.getItem(HIDE) } catch { return false } }
function Start() { // what is invented here and where to begin; goes away with the invented things
  const app = useApp(), [off, setOff] = useState(hidden), example = app.store.log.some(e => e.kind === 'item.add' && e.source === 'example'); if (!example || off) return ''
  return html`<div class="start"><header><h2>С чего начать</h2><button class="mini" aria-label="Скрыть подсказку" onClick=${() => { try { localStorage.setItem(HIDE, '1') } catch { /* it will show again next time */ } setOff(true) }}><${Icon} n="x" s=${15} /></button></header>
    <p>${app.home.own ? 'Комнаты ваши, а вещи и поездка пока выдуманы.' : 'Квартира и вещи здесь выдуманы.'} На них удобно попробовать:</p>
    ${[['search', 'Спросить, где вещь', () => app.askLine('Где головка от стойки?')], ['bag', 'Собрать рюкзак к выезду', () => app.go('trips')], app.viewer && ['camera', 'Поставить свет и камеру', app.startShoot], app.viewer && ['sofa', 'Расставить мебель как дома', app.startDraft]].filter(Boolean).map(([n, t, f]) => html`<button class="row" key=${t} onClick=${() => f()}><${Icon} n=${n} s=${16} /><span>${t}</span><${Icon} n="right" s=${14} /></button>`)}
    <${Btn} kind="soft" class="big" icon="pin" onClick=${() => app.setDialog({ type: 'menu', first: 'clean' })}>Записать свои вещи</${Btn}></div>`
}
function Overview({ work, c }) {
  const app = useApp(), { inv, trip, gear, now } = app, live = [...inv.items.values()].filter(i => !i.retired), away = strays(inv, p => inv.places.get(p)?.type === 'person' || trip && trip.bag && within(inv, p, trip.bag)), st = trip && stage(trip)
  const apart = live.filter(i => i.critical && i.fits && inv.items.get(i.fits) && !inv.items.get(i.fits).retired && !locate(inv, i.id)?.attached && locate(inv, i.id)?.place !== locate(inv, i.fits)?.place), doubts = live.filter(i => locate(inv, i.id)?.doubt), old = live.filter(i => { const l = locate(inv, i.id); return !l || !l.at || now - new Date(l.at) > 14 * 864e5 })
  const low = trip && c ? trip.need.filter(id => inv.items.get(id)?.power && ['low', 'partial'].includes(powerState(gear.readings.get(id))) && !gear.charging.has(id)) : []
  const example = app.store.log.some(e => e.kind === 'item.add' && e.source === 'example')
  const mapped = [...work.values()].reduce((sum, ids) => sum + ids.length, 0)
  return html`
    <div class="map-key">
      <div><${Icon} n="home" s=${17} />${example ? 'Демонстрация' : 'Квартира'} · ${count(app.layout.rooms.length, 'комната', 'комнаты', 'комнат')} · ${things(live.length)}</div>
      ${st === 'pack' && !!c?.missing.length && html`<p><${Icon} n="lamp" s=${16} />${mapped ? 'Свет — где искать вещи к выезду' : 'Нет подсказок по комнатам'}</p>`}
    </div>
    <${Panel} label="Обзор">
    ${app.store.trouble && html`<div role="alert" class="note hot"><b>${app.store.trouble === 'read' ? 'Не удалось прочитать записи.' : 'Браузер не сохранил записи.'}</b> До закрытия вкладки откройте меню «Копия и данные» и скачайте копию.</div>`}
    <${Back} />
    <section class="manifest">
      ${!live.length && !trip ? html`<h2>Список пуст</h2><p>Напишите сверху «ключи лежат на столе» или добавьте первую вещь.</p>
        <${Btn} kind="main" icon="plus" onClick=${() => app.editItem(null)}>Добавить вещь</${Btn}>
        <div class="choice"><button class="link" onClick=${app.startRound}>Обойти квартиру</button> · <button class="link" onClick=${() => app.setDialog({ type: 'list' })}>Вставить целый список</button></div>` : c ? html`
        <header>
          <div>
            <p class="eyebrow">${st === 'pack' ? 'Сборы к выезду' : 'Перед дорогой обратно'}</p>
            <h2>${trip.title}</h2>
          </div>
          <${Meter} list=${c} />
        </header>
        ${!!c.missing.length && !!c.settled.length && html`<p class="note warm">Есть исключения · ${things(c.settled.length)}</p>`}
        <div class="short-list">
          ${c.missing.slice(0, 3).map(m => html`<${Find} key=${m.item} m=${m} outbound=${st === 'pack'} />`)}
        </div>
        <div class="manifest-end">
          <b>${c.missing.length ? `Проверить · ${things(c.missing.length)}` : c.settled.length ? 'Есть исключения' : c.ready ? 'Все отметки собраны' : 'Список поездки пуст'}</b>
          <${Btn} kind="main" onClick=${() => app.go('trips')}>${c.missing.length && st === 'pack' ? 'Собрать' : 'К поездке'}<${Icon} n="right" s=${16} /></${Btn}>
        </div>
        ${st === 'pack' && mapped < c.missing.length && html`<p class="unmapped">Без привязки к комнате · ${things(c.missing.length - mapped)}</p>`}
      ` : trip ? html`<h2>${trip.title}</h2>
        <${Btn} kind="main" icon="bag" onClick=${() => app.go('trips')}>${trip.home ? 'Разобрать дома' : 'К поездке'}</${Btn}>` : html`
        <h2>Квартира</h2><p>${count(app.layout.rooms.length, 'комната', 'комнаты', 'комнат')} · ${things(live.length)}</p>
        <${Btn} kind="main" icon="box" onClick=${() => app.showThings(null)}>Открыть вещи</${Btn}>`}
    </section>
    ${st === 'pack' && !!c?.missing.length && html`<${NextStep} trip=${trip} />`}
    <${Rooms} work=${work} inline />
    <div class="pair"><${Btn} icon="right" onClick=${app.quick}>Выхожу</${Btn}><${Btn} icon="shirt" onClick=${app.startDress}>Что надеть</${Btn}></div>
    <div class="stats"><button onClick=${() => app.showThings(null)}><strong>${live.length}</strong><small>${things(live.length).replace(/^\d+ /, '')}</small></button><button onClick=${() => app.showThings('away')}><strong>${away.length}</strong><small>не на месте</small></button><button onClick=${() => app.showThings('old')}><strong>${old.length}</strong><small>давно не видели</small></button></div>
    <button class="link" style="align-self:flex-start" onClick=${app.startJournal}>Журнал: что и когда записано</button>
    ${!!apart.length && html`<${Section} title="Хранится отдельно"><${More} list=${apart} row=${i => html`<${ItemRow} key=${i.id} id=${i.id} sub=${`съёмная часть вещи: ${inv.items.get(i.fits).label}`} />`} /></${Section}>`}
    ${!!low.length && !trip.leaveAt && html`<${Section} title="Зарядить к выезду" aside=${html`<button class="link" onClick=${() => app.go('wires')}>План</button>`}>${low.map(id => html`<${ItemRow} id=${id} sub=${`было ${Math.round(gear.readings.get(id).level * 100)}%, ${when(gear.readings.get(id).at, now)}`} />`)}</${Section}>`}
    ${!!doubts.length && html`<${Section} title="Искали и не нашли"><${More} list=${doubts} row=${i => html`<${ItemRow} key=${i.id} id=${i.id} sub=${`не там: ${app.path(locate(inv, i.id).doubt.place)}`} />`} /></${Section}>`}
    ${!!app.plans.size && app.viewer && html`<${Section} title="Планы съёмки">${[...app.plans.values()].map(s => html`<button class="row" key=${s.id} onClick=${() => app.startShoot(s.id)}><${Icon} n="camera" s=${16} /><span><b>${s.title}</b></span></button>`)}</${Section}>`}
    <${Loans} />
    <${Start} />
    <${Section} title="Не на своём месте">${away.length ? html`<${More} list=${away} row=${id => html`<${ItemRow} key=${id} id=${id} sub=${app.path(locate(inv, id).place)} act=${html`<${Btn} class="small" kind="ghost" title=${`Вернуть сюда: ${app.path(inv.items.get(id).home)}`} onClick=${() => app.report([{ kind: 'seen', item: id, place: inv.items.get(id).home, source: 'tap' }])}>На место</${Btn}>`} />`} />` : html`<${Empty}>По записям возвращать нечего.</${Empty}>`}</${Section}>
  </${Panel}>`
}

// Count confirmed items only. A resolved exception never fills the progress ring.
function Meter({ list }) {
  const n = list.packed.length, total = n + list.missing.length + list.settled.length
  if (!total) return null
  const title = `Подтверждено: ${n} из ${total}`
  return html`<span class="meter" role="img" aria-label=${title} title=${title}>
    <svg viewBox="0 0 52 52" aria-hidden="true">
      <circle cx="26" cy="26" r="23" />
      <circle cx="26" cy="26" r="23" pathLength="100" stroke-dasharray=${100 * n / total + ' 100'} />
    </svg>
    <b>${n}/${total}</b>
  </span>`
}

// Opening a clue selects the item without recording a check.
function Find({ m, outbound }) {
  const app = useApp(), { inv } = app, { item, last } = m, thing = inv.items.get(item)
  // Show the pocket without implying the travel bag is still in its usual room.
  const person = !last?.attached && last?.place && chain(inv, last.place).find(p => p.type === 'person')
  const inBag = app.trip.bag && last?.place && within(inv, last.place, app.trip.bag)
  const from = inBag ? chain(inv, app.trip.bag).length - 1 : 1
  const clue = last?.doubt ? 'По последней записи не нашли.' : !outbound ? 'Перед дорогой обратно'
    : person ? person.label : usable(inv, item, last) ? app.path(last.place, from) : 'Место неизвестно.'
  const name = thing?.label || item
  const seen = outbound && usable(inv, item, last) ? when(last.at, app.now) : ''
  const old = last?.at && app.now - new Date(last.at) > 14 * 864e5
  return html`<button class="find" onClick=${() => thing && !thing.retired ? app.select({ item }, true) : app.go('trips')}>
    <span class="sketch"><${Icon} n=${'find-' + thing?.look} s=${24} /></span>
    <span><b>${name}</b><small title=${seen || undefined}>${clue}${seen && (old || !last.at) ? ` · ${seen}` : ''}</small>
      ${m.hostPacked && html`<small class="separate">Проверьте съёмную часть отдельно.</small>`}
    </span>
    <${Icon} n="right" s=${15} />
  </button>`
}
