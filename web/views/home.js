// A reusable room, letter and departure index stays open alongside the selected card.
import { html, useApp, useEffect, useMemo, useState, Icon, Btn, Section, Empty, More } from '../ui.js'
import { Panel, ItemCard, PlaceCard, ItemRow } from './cards.js'
import { contents, childrenOf, locate, within } from '../../inventory/index.js'
import { stage } from '../../trips/index.js'
import { strays } from '../../care/index.js'
import { powerState } from '../../equipment/index.js'
import { Loans } from './loans.js'
import { NextStep } from './prepare.js'
import { Back } from './after.js'
import { things, when, left } from '../format.js'
import { letterTarget } from '../loom-interaction.js'
import { ledger, byInitial, indexHint } from '../loom.js'

const Folio = ({ n }) => html`<span class="folio" aria-hidden="true">${String(n + 1).padStart(2, '0')}</span>`
const Lamp = ({ n }) => n ? html`<span class="lamp" role="img" title=${`По списку: ${things(n)}`} aria-label=${`По списку: ${things(n)}`}><${Icon} n="lamp" s=${15} />${n}</span>` : null

export function HomeView({ emptyTags } = {}) {
  const app = useApp(), { inv, trip, sel, viewer, layout } = app, room = sel.room || app.roomOf(sel.place || (sel.item && locate(inv, sel.item)?.place))
  const work = useMemo(() => ledger(inv, trip, app.roomOf), [inv, trip, layout])
  useEffect(() => { viewer?.setLights(work.light) }, [viewer, work])
  const roomTags = useMemo(() => layout.rooms.map((r, i) => ({
      key: 'r-' + r.id, at: v => v.at.room(r.id),
      body: html`<button class="room-tag" aria-pressed=${room === r.id} onClick=${() => app.select({ room: r.id }, true)}><${Folio} n=${i} />${inv.places.get(r.id)?.label || r.label}<${Lamp} n=${work.counts.get(r.id)} /></button>`
    })).filter((_, i) => layout.rooms[i].id !== room || sel.room), [room, sel.room, work, layout])
  // An active Home tab click clears tags without changing the selection.
  useEffect(() => { app.setTags(roomTags) }, [roomTags, emptyTags])
  const example = useMemo(() => app.store.log.some(e => e.kind === 'item.add' && e.source === 'example'), [app.store.log])
  return html`<div class="loom">
    ${example && !sel.item && !sel.room && !sel.place && html`<span class="proof"><${Icon} n="files" s=${16} />Пример · вещи выдуманы</span>`}
    <${Rooms} room=${room} work=${work} />
    ${sel.item ? html`<${ItemCard} key=${sel.item} id=${sel.item} />` : sel.place || sel.room ? html`<${PlaceCard} key=${sel.place || sel.room} id=${sel.place || sel.room} />` : html`<${Overview} c=${work.review} />`}
  </div>`
}

function Cards({ review, mode }) {
  const app = useApp(), { inv, path, sel } = app, [letter, choose] = useState(null)
  const pages = useMemo(() => byInitial(inv), [inv])
  const letters = [...pages.keys()]
  const selected = sel.item && letters.find(c => pages.get(c).some(i => i.id === sel.item))
  const active = selected || (pages.has(letter) ? letter : letters[0])
  const turn = c => {
    if (document.querySelector('[aria-modal="true"]')) return
    if (sel.item && c !== selected) app.select({})
    choose(c)
  }
  const browse = e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || document.querySelector('[aria-modal="true"]')) return
    const next = letterTarget(e.key, letters, letters.indexOf(active))
    if (next < 0) return
    e.preventDefault()
    turn(letters[next])
    e.currentTarget.children[next].focus()
  }
  if (mode === 'letters' && !letters.length) return html`<p class="loom-key">Здесь появятся первые буквы названий.</p>`
  const list = mode === 'letters' ? pages.get(active) || [] : review?.missing.map(m => inv.items.get(m.item) || { id: m.item, retired: true }) || []
  return html`${mode === 'letters' && html`<div class="initials" role="group" aria-label="Первая буква" onKeyDown=${browse}>${letters.map(c => html`<button key=${c} tabindex=${active === c ? 0 : -1} aria-pressed=${active === c} title=${things(pages.get(c).length)} onClick=${() => turn(c)}>${c}</button>`)}</div>
    <small class="loom-key">← → или буква · ${things(list.length)}</small>`}
    <div class="index-list" key=${mode + active}>${list.length ? html`<${More} list=${list} n=${12} row=${i => i.retired ? html`<p key=${i.id}>${i.label || i.id} · Нет в каталоге, проверьте список поездки.</p>` : html`<${ItemRow} key=${i.id} id=${i.id} on=${sel.item === i.id} sub=${indexHint(inv, i.id, path)} />`} />` : html`<p>${mode === 'letters' ? 'Список пуст.' : review?.missing.length ? 'Проверьте список поездки.' : 'Нет вещей для проверки.'}</p>`}</div>`
}

function Rooms({ room, work }) {
  const app = useApp(), { inv, layout, sel } = app, at = sel.place || (sel.item && locate(inv, sel.item)?.place)
  const [index, setIndex] = useState('rooms'), { review, counts, outbound } = work
  const mode = index === 'pending' && !review ? 'rooms' : index
  const openIndex = id => {
    if (document.querySelector('[aria-modal="true"]')) return
    setIndex(id)
    if (id === 'letters') requestAnimationFrame(() => {
      if (document.activeElement?.dataset.trial === 'find') document.querySelector('.initials [aria-pressed="true"]')?.focus()
    })
  }
  const tabs = [['rooms', 'Комнаты', 'home'], ['letters', 'А–Я', 'files']]
  if (review) tabs.push(['pending', outbound ? 'Взять' : 'Проверить', 'bag'])
  const Place = (p, depth) => { const n = contents(inv, p.id, true).length, kids = childrenOf(inv, p.id), open = at && within(inv, at, p.id) && kids.length; return html`<button key=${p.id} class=${`row ${sel.place === p.id ? 'on' : ''}`} style=${`min-height:36px;padding-left:${14 + depth * 16}px`} onClick=${() => app.select({ place: p.id }, true)}><${Icon} n=${p.type === 'bag' ? 'bag' : p.type === 'box' ? 'box' : 'pin'} s=${15} /><span>${p.label}</span><span class="n">${n || ''}</span></button>${open ? kids.map(k => Place(k, depth + 1)) : ''}` }
  return html`<aside class="panel l" aria-label="Комнаты">
    <div class="dividers" role="group" aria-label="Картотека">${tabs.map(([id, label, icon]) => html`<button key=${id} data-trial=${id === 'letters' ? 'find' : undefined} aria-pressed=${id === mode} onClick=${() => openIndex(id)}><${Icon} n=${icon} s=${17} />${label}${id === 'pending' && html`<b>${review.missing.length}</b>`}</button>`)}</div>
    <div class="sheet">${mode !== 'rooms' ? html`<${Cards} mode=${mode} review=${review} />` : html`
      <div class="directory">
        <div class="room-grid">${layout.rooms.map((r, i) => {
          const n = contents(inv, r.id, true).length, open = room === r.id
          return html`<button key=${r.id} class=${`row ${open ? 'on' : ''}`} title=${things(n)} aria-expanded=${open} onClick=${() => open && sel.room ? (app.select({}), app.viewer?.focus({ all: true })) : app.select({ room: r.id }, true)}><${Folio} n=${i} /><span><b>${inv.places.get(r.id)?.label || r.label}</b><small>${things(n)}</small></span><${Lamp} n=${counts.get(r.id)} /></button>`
        })}</div>
        ${room && html`<div class="branch">${childrenOf(inv, room).map(p => Place(p, 0))}</div>`}
      </div>
      <div class="legend"><span>${counts.size ? html`<${Icon} n="lamp" s=${16} />Взять по списку` : outbound && review.missing.length ? 'Уточните места' : 'Свет — для сборов'}</span><button class="link" onClick=${() => app.editPlace(null, sel.place || room || layout.rooms[0].id)}>Добавить место</button></div>
    `}</div>
  </aside>`
}
const HIDE = 'sortit.start.hidden', hidden = () => { try { return !!localStorage.getItem(HIDE) } catch { return false } }
function Start() { // what is invented here and where to begin; goes away with the invented things
  const app = useApp(), [off, setOff] = useState(hidden), example = app.store.log.some(e => e.kind === 'item.add' && e.source === 'example'); if (!example || off) return ''
  return html`<div class="start"><header><h2>С чего начать</h2><button class="mini" aria-label="Скрыть подсказку" onClick=${() => { try { localStorage.setItem(HIDE, '1') } catch { /* it will show again next time */ } setOff(true) }}><${Icon} n="x" s=${15} /></button></header>
    <p>${app.home.own ? 'Комнаты ваши, а вещи и поездка пока выдуманы.' : 'Квартира и вещи здесь выдуманы.'} На них удобно попробовать:</p>
    ${[['search', 'Спросить, где вещь', () => app.askLine('Где головка от стойки?')], ['bag', 'Собрать рюкзак к выезду', () => app.go('trips')], app.viewer && ['camera', 'Поставить свет и камеру', app.startShoot], app.viewer && ['sofa', 'Расставить мебель как дома', app.startDraft]].filter(Boolean).map(([n, t, f]) => html`<button class="row" key=${t} onClick=${() => f()}><${Icon} n=${n} s=${16} /><span>${t}</span><${Icon} n="right" s=${14} /></button>`)}
    <${Btn} kind="main" class="big" icon="pin" onClick=${() => app.setDialog({ type: 'menu', first: 'clean' })}>Записать свои вещи</${Btn}></div>`
}
function Overview({ c }) {
  const app = useApp(), { inv, trip, gear, now } = app, live = [...inv.items.values()].filter(i => !i.retired), away = strays(inv, p => inv.places.get(p)?.type === 'person' || trip && trip.bag && within(inv, p, trip.bag)), st = trip && stage(trip)
  const apart = live.filter(i => i.critical && i.fits && inv.items.get(i.fits) && !inv.items.get(i.fits).retired && !locate(inv, i.id)?.attached && locate(inv, i.id)?.place !== locate(inv, i.fits)?.place), doubts = live.filter(i => locate(inv, i.id)?.doubt), old = live.filter(i => { const l = locate(inv, i.id); return !l || !l.at || now - new Date(l.at) > 14 * 864e5 })
  const low = trip && c ? trip.need.filter(id => inv.items.get(id)?.power && ['low', 'partial'].includes(powerState(gear.readings.get(id))) && !gear.charging.has(id)) : []
  return html`<${Panel} label="Обзор">
    <${Back} />
    ${c && html`<section class="ticket">
      <header><span><${Icon} n="bag" s=${16} />${st === 'pack' ? 'К выезду' : 'Перед отъездом'}</span><button class="link" onClick=${() => app.go('trips')}>${c.missing.length ? 'Собрать' : 'Открыть'}<${Icon} n="right" s=${15} /></button></header>
      <h2>${trip.title}</h2>
      <p>${c.missing.length ? st === 'pack' ? `Осталось взять: ${things(c.missing.length)}${trip.leaveAt ? `, выезд ${left(trip.leaveAt, now)}` : ''}.` : `Ещё не проверено: ${things(c.missing.length)}.` : c.ready ? `Проверено: ${c.packed.length}.${c.settled.length ? ` Исключений: ${c.settled.length}.` : ''}` : 'В списке пока нет вещей.'}</p>
      <div class="progress"><i style=${`width:${100 * c.packed.length / Math.max(1, c.packed.length + c.missing.length + c.settled.length)}%`}></i></div>
      ${c.missing.length > 0 && st === 'pack' && html`<${NextStep} trip=${trip} />`}
    </section>`}
    <div class="stats"><button onClick=${() => app.showThings(null)}><strong>${live.length}</strong><small>${things(live.length).replace(/^\d+ /, '')}</small></button><button onClick=${() => app.showThings('away')}><strong>${away.length}</strong><small>не на месте</small></button><button onClick=${() => app.showThings('old')}><strong>${old.length}</strong><small>давно не видели</small></button></div>
    ${!live.length && html`<div class="loom-first"><b>Список пуст.</b>
      <button class="loom-blank" onClick=${() => app.editItem(null)}>＋ Первая карточка<small>Укажите название, место можно добавить позже</small></button>
      <p>Или <button class="link" onClick=${app.startRound}>обойти квартиру</button> по полкам, вставить <button class="link" onClick=${() => app.setDialog({ type: 'list' })}>целый список</button> или написать сверху «ключи лежат на столе».</p>
    </div>`}
    <div class="pair"><${Btn} icon="right" onClick=${app.quick}>Выхожу</${Btn}><${Btn} icon="shirt" onClick=${app.startDress}>Что надеть</${Btn}></div><button class="link" style="justify-self:start;align-self:flex-start" onClick=${app.startJournal}>Журнал: что и когда записано</button>
    <${Start} />
    ${!!apart.length && html`<${Section} title="Хранится отдельно"><${More} list=${apart} row=${i => html`<${ItemRow} key=${i.id} id=${i.id} sub=${`съёмная часть вещи: ${inv.items.get(i.fits).label}`} />`} /></${Section}>`}
    ${!!low.length && !trip.leaveAt && html`<${Section} title="Зарядить к выезду" aside=${html`<button class="link" onClick=${() => app.go('wires')}>План</button>`}>${low.map(id => html`<${ItemRow} id=${id} sub=${`было ${Math.round(gear.readings.get(id).level * 100)}%, ${when(gear.readings.get(id).at, now)}`} />`)}</${Section}>`}
    ${!!doubts.length && html`<${Section} title="Искали и не нашли"><${More} list=${doubts} row=${i => html`<${ItemRow} key=${i.id} id=${i.id} sub=${`не там: ${app.path(locate(inv, i.id).doubt.place)}`} />`} /></${Section}>`}
    ${!!app.plans.size && app.viewer && html`<${Section} title="Планы съёмки">${[...app.plans.values()].map(s => html`<button class="row" key=${s.id} onClick=${() => app.startShoot(s.id)}><${Icon} n="camera" s=${16} /><span><b>${s.title}</b></span></button>`)}</${Section}>`}
    <${Loans} />
    <${Section} title="Не на своём месте">${away.length ? html`<${More} list=${away} row=${id => html`<${ItemRow} key=${id} id=${id} sub=${app.path(locate(inv, id).place)} act=${html`<${Btn} class="small" kind="ghost" title=${`Вернуть сюда: ${app.path(inv.items.get(id).home)}`} onClick=${() => app.report([{ kind: 'seen', item: id, place: inv.items.get(id).home, source: 'tap' }])}>На место</${Btn}>`} />`} />` : html`<${Empty}>Всё по местам.</${Empty}>`}</${Section}>
  </${Panel}>`
}
