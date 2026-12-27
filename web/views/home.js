// The map and its index share one list. Selecting a room never creates work.
import { collection } from '../folio.js'
import { recent, evidence, locationNote } from '../folio-interaction.js'
import { FolioTitle } from '../folio-title.js'
import { html, useApp, useEffect, useMemo, useState, Icon, Btn, Section, Empty, More } from '../ui.js'
import { Panel, ItemCard, PlaceCard, ItemRow } from './cards.js'
import { contents, childrenOf, locate, within } from '../../inventory/index.js'
import { check, currentLeg, stage } from '../../trips/index.js'
import { strays } from '../../care/index.js'
import { powerState } from '../../equipment/index.js'
import { Loans } from './loans.js'
import { NextStep } from './prepare.js'
import { Back } from './after.js'
import { things, when, left } from '../format.js'

export function HomeView() {
  const app = useApp(), { inv, sel, viewer, layout } = app, at = sel.place || (sel.item && evidence(inv, sel.item).place)
  const room = sel.room || app.roomOf(at)
  const work = useMemo(() => collection(app), [inv, app.trip, layout])
  useEffect(() => { viewer?.setLights(work.level) }, [viewer, work])
  useEffect(() => {
    app.setTags(layout.rooms.filter(r => r.id !== room || sel.room).map(r => {
      const n = work.rooms.get(r.id), label = inv.places.get(r.id)?.label || r.label
      return { key: 'r-' + r.id, at: v => v.at.room(r.id), body: html`<button class="folio-tag" aria-current=${r.id === room ? 'location' : undefined}
        onClick=${() => app.select({ room: r.id }, true)}>${label}${n && html`<b aria-label=${'К сбору: ' + n}>${n}</b>`}</button>` }
    }))
  }, [room, sel.room, inv, work, app.roomTagsMissing])
  return html`<${Rooms} room=${room} at=${at} work=${work} />${sel.item ? html`<${ItemCard} key=${sel.item} id=${sel.item} />` : sel.place || sel.room ? html`<${PlaceCard} id=${sel.place || sel.room} />` : html`<${Overview} />`}`
}
function Rooms({ room, at, work }) {
  const app = useApp(), { inv, layout, sel } = app
  const Place = (p, depth) => { const n = contents(inv, p.id, true).length, kids = childrenOf(inv, p.id), open = at && within(inv, at, p.id) && kids.length; return html`<button key=${p.id} class=${`row ${sel.place === p.id ? 'on' : ''}`} style=${`min-height:36px;padding-left:${14 + depth * 16}px`} onClick=${() => app.select({ place: p.id }, true)}><${Icon} n=${p.type === 'bag' ? 'bag' : p.type === 'box' ? 'box' : 'pin'} s=${15} /><span>${p.label}</span><span class="n">${n || ''}</span></button>${open ? kids.map(k => Place(k, depth + 1)) : ''}` }
  return html`<${Panel} side="l" label="Комнаты">
    <nav class=${`folio-index ${sel.item || sel.place || sel.room ? 'detail' : ''}`} aria-label="Комнаты">
      <h2>Комнаты</h2>
      ${layout.rooms.map(r => {
        const n = contents(inv, r.id, true).length, open = room === r.id, pending = work.rooms.get(r.id)
        return html`<div key=${r.id}><button class=${`row ${open ? 'on' : ''}`} aria-expanded=${open} title=${things(n)}
          onClick=${() => open && sel.room ? (app.select({}), app.viewer?.focus({ all: true })) : app.select({ room: r.id }, true)}>
          ${pending ? html`<strong aria-label=${'К сбору: ' + pending}>${pending}</strong>` : html`<i aria-hidden="true"></i>`}
          <span><b>${inv.places.get(r.id)?.label || r.label}</b></span><span class="n" aria-label=${'Всего: ' + things(n)}>${n}</span>
        </button>${open && childrenOf(inv, r.id).map(p => Place(p, 0))}</div>`
      })}
      <button class="link" onClick=${() => app.editPlace(null, sel.place || room || layout.rooms[0].id)}><${Icon} n="plus" s=${17}/>Добавить место</button>
      ${work.total > 0 && html`<p class="folio-key"><${Icon} n="lamp" s=${19} /><span>Слева — к сбору по записям. Справа — всего вещей.${work.elsewhere > 0 && html`<br/>Вне карты: ${work.elsewhere}`}</span></p>`}
    </nav></${Panel}>`
}
const HIDE = 'sortit.start.hidden', hidden = () => { try { return !!localStorage.getItem(HIDE) } catch { return false } }
function Start() { // what is invented here and where to begin; goes away with the invented things
  const app = useApp(), [off, setOff] = useState(hidden), example = app.store.log.some(e => e.kind === 'item.add' && e.source === 'example'); if (!example || off) return ''
  return html`<div class="start"><header><h2>С чего начать</h2><button class="mini" aria-label="Скрыть подсказку" onClick=${() => { try { localStorage.setItem(HIDE, '1') } catch { /* it will show again next time */ } setOff(true) }}><${Icon} n="x" s=${15} /></button></header>
    <p>${app.home.own ? 'Комнаты ваши, а вещи и поездка пока выдуманы.' : 'Квартира и вещи здесь выдуманы.'} На них удобно попробовать:</p>
    ${[['search', 'Спросить, где вещь', () => app.askLine('Где головка от стойки?')], ['bag', 'Собрать рюкзак к выезду', () => app.go('trips')], app.viewer && ['camera', 'Поставить свет и камеру', app.startShoot], app.viewer && ['sofa', 'Расставить мебель как дома', app.startDraft]].filter(Boolean).map(([n, t, f]) => html`<button class="row" key=${t} onClick=${() => f()}><${Icon} n=${n} s=${16} /><span>${t}</span><${Icon} n="right" s=${14} /></button>`)}
    <${Btn} kind="main" class="big" icon="pin" onClick=${() => app.setDialog({ type: 'menu', first: 'clean' })}>Записать свои вещи</${Btn}></div>`
}
const uncovered = () => !document.querySelector('[aria-modal=true]')
function Directory() {
  const app = useApp(), [open, setOpen] = useState(false)
  const rows = useMemo(() => open ? recent(app.inv) : [], [open, app.inv])
  const entry = ({ id, label, at }) => {
    const fact = evidence(app.inv, id)
    return html`<button type="button" key=${id} class="folio-record" data-record=${id}
      onClick=${() => uncovered() && app.select({ item: id }, !!fact.place)}>
      <span><b>${label}</b><small>${locationNote(app, fact)}</small></span><time datetime=${at}>${when(at, app.now)}</time>
    </button>`
  }
  return html`<div class="folio-leaf">
    <button type="button" class="folio-toggle" data-trial="find" aria-expanded=${open} aria-controls="folio-recent"
      onClick=${() => uncovered() && setOpen(!open)}>Последние наблюдения</button>
    <div id="folio-recent" hidden=${!open}>${open && (rows.length
      ? html`<${More} list=${rows} n=${4} step=${8} row=${entry} />`
      : html`<p>Нет отдельных наблюдений с датой. <button class="link" onClick=${() => uncovered() && app.showThings(null)}>Все вещи</button></p>`)}
    </div>
  </div>`
}
function Overview() {
  const app = useApp(), { inv, trip, gear, now } = app, live = [...inv.items.values()].filter(i => !i.retired), away = strays(inv, p => inv.places.get(p)?.type === 'person' || trip && trip.bag && within(inv, p, trip.bag)), st = trip && stage(trip), c = trip && !trip.home && currentLeg(trip) ? check(inv, trip) : null
  const apart = live.filter(i => i.critical && i.fits && inv.items.get(i.fits) && !inv.items.get(i.fits).retired && !locate(inv, i.id)?.attached && locate(inv, i.id)?.place !== locate(inv, i.fits)?.place), doubts = live.filter(i => locate(inv, i.id)?.doubt), old = live.filter(i => { const l = locate(inv, i.id); return !l || !l.at || now - new Date(l.at) > 14 * 864e5 })
  const low = trip && c ? trip.need.filter(id => inv.items.get(id)?.power && ['low', 'partial'].includes(powerState(gear.readings.get(id))) && !gear.charging.has(id)) : []
  return html`<${Panel} label="Обзор">
    <${FolioTitle} /><${Back} />
    <div class="stats"><button onClick=${() => app.showThings(null)}><strong>${live.length}</strong><small>${things(live.length).replace(/^\d+ /, '')}</small></button><button onClick=${() => app.showThings('away')}><strong>${away.length}</strong><small>не на месте</small></button><button onClick=${() => app.showThings('old')}><strong>${old.length}</strong><small>давно не видели</small></button></div>
    ${live.length ? html`<${Directory} />` : html`<div class="note folio-empty">
      <b>Список пуст.</b>Вставьте по одной вещи на строку. Перед записью проверьте названия и места.
      <${Btn} kind="main" icon="list" data-trial="find" onClick=${() => uncovered() && app.setDialog({ type: 'list' })}>Вставить список</${Btn}>
      Можно <button class="link" onClick=${() => app.editItem(null)}>добавить вещь</button> или <button class="link" onClick=${app.startRound}>обойти квартиру</button>.
    </div>`}
    ${c && (c.missing.length > 0 ? html`<div class="folio-depart"><${Section} title=${trip.title} aside=${html`<button class="link" onClick=${() => app.go('trips')}>Собрать</button>`}><p>${st === 'pack' ? `Осталось взять: ${things(c.missing.length)}${trip.leaveAt ? `, выезд ${left(trip.leaveAt, now)}` : ''}.` : `Обратно ещё не проверено: ${things(c.missing.length)}.`}</p><div class="progress"><i style=${`width:${100 * c.packed.length / Math.max(1, c.packed.length + c.missing.length)}%`}></i></div>${st === 'pack' && html`<${NextStep} trip=${trip} />`}</${Section}></div>` : html`<div class=${c.settled.some(m => m.open) ? 'note warm' : 'note good'}><b>${trip.title}:</b> ${c.settled.some(m => m.open) ? 'остались нерешённые вопросы.' : c.ready ? 'проверка завершена.' : 'список пуст.'}</div>`)}
    <div class="pair"><${Btn} icon="right" onClick=${app.quick}>Выхожу</${Btn}><${Btn} icon="shirt" onClick=${app.startDress}>Что надеть</${Btn}></div><button class="link" style="justify-self:start;align-self:flex-start" onClick=${app.startJournal}>Журнал: что и когда записано</button>
    <${Start} />
    ${!!apart.length && html`<${Section} title="Хранится отдельно"><${More} list=${apart} row=${i => html`<${ItemRow} key=${i.id} id=${i.id} sub=${`съёмная часть вещи: ${inv.items.get(i.fits).label}`} />`} /></${Section}>`}
    ${!!low.length && !trip.leaveAt && html`<${Section} title="Зарядить к выезду" aside=${html`<button class="link" onClick=${() => app.go('wires')}>План</button>`}>${low.map(id => html`<${ItemRow} id=${id} sub=${`было ${Math.round(gear.readings.get(id).level * 100)}%, ${when(gear.readings.get(id).at, now)}`} />`)}</${Section}>`}
    ${!!doubts.length && html`<${Section} title="Место под вопросом"><${More} list=${doubts} row=${i => html`<button class="row" key=${i.id} onClick=${() => uncovered() && app.select({ item: i.id })}><span class="dot"></span><span><b>${i.label}</b></span></button>`} /></${Section}>`}
    ${!!app.plans.size && app.viewer && html`<${Section} title="Планы съёмки">${[...app.plans.values()].map(s => html`<button class="row" key=${s.id} onClick=${() => app.startShoot(s.id)}><${Icon} n="camera" s=${16} /><span><b>${s.title}</b></span></button>`)}</${Section}>`}
    <${Loans} />
    <${Section} title="Не на своём месте">${away.length ? html`<${More} list=${away} row=${id => html`<${ItemRow} key=${id} id=${id} sub=${app.path(locate(inv, id).place)} act=${html`<${Btn} class="small" kind="ghost" title=${`Вернуть сюда: ${app.path(inv.items.get(id).home)}`} onClick=${() => app.report([{ kind: 'seen', item: id, place: inv.items.get(id).home, source: 'tap' }])}>На место</${Btn}>`} />`} />` : html`<${Empty}>Пока нет таких записей.</${Empty}>`}</${Section}>
  </${Panel}>`
}
