// One trip from the list to the empty bag: pack, leave, check again before coming back, put away.
import { html, useApp, useEffect, useMemo, useState, Icon, Btn, Section, Empty, Modal, Picker } from '../ui.js'
import { Panel } from './cards.js'
import { BagView, Compare } from '../bag.js'
import { planTrip } from '../../capture/plan.js'
import { newId } from '../store.js'
import { guess } from '../guess.js'
import { locate, partsOf, within } from '../../inventory/index.js'
import { check, currentLeg, stage, due, forgottenParts, unpacking, openEnds, depart, legsFor, stopsOf, quantity, trouble, substitutes, lastTaken, SETTLE } from '../../trips/index.js'
import { Quiet, Sweep } from './after.js'
import { collection, quickOptions, recentExit, reviewKit, waypoints } from '../../trips/route.js'
import { tour, pathLength } from '../../scene/plan.js'
import { NextStep, isLate, notClean, prepFor } from './prepare.js'
import { apartEnds, dev, leftPlugged, Rejoin } from './setups.js'
import { cleanCount, wearable } from '../../care/clothes.js'
import { powerState } from '../../equipment/index.js'
import { things, count, when, clock, left, localInput, num } from '../format.js'

// from home, then before leaving every stop, then the road and the unpacking
const stepsOf = trip => ['Собрать', ...trip.legs.slice(1).map((l, i, all) => all.length > 1 ? l.from || l.label : 'Обратно'), 'Дорога', 'Разобрать']
const ON_ME = 'me' // things that travel on the person are checked like the rest, but never fill the bag
export function TripsView() { const app = useApp(); return app.trip ? html`<${Trip} key=${app.trip.id} trip=${app.trip} />` : html`<${NoTrip} />` }

function NoTrip() {
  const app = useApp(), { trips, viewer } = app, past = [...trips.values()].filter(t => t.closed)
  useEffect(() => { viewer && viewer.setLights(() => 0.7) }, [viewer])
  return html`<${Panel} side="l" label="Сборы"><h2>Поездок пока нет</h2><p class="muted">Соберите список один раз. Перед выездом и перед дорогой обратно каждая вещь проверяется заново.</p><${Btn} kind="main" class="big" icon="plus" onClick=${() => plan(app)}>Новая поездка</${Btn}><${Btn} class="big" icon="right" onClick=${() => quick(app)}>Выхожу сейчас</${Btn}>${past.length ? html`<${Past} list=${past} />` : ''}</${Panel}>`
}
function Past({ list }) { const app = useApp(); return html`<${Section} title="Прошлые">${list.map(t => { const ends = openEnds(app.inv, t); return html`<div class="row"><span><b>${t.title}</b><small>${t.closed ? when(t.closed.at, app.now) : ''}${ends.length ? ` · не вернулось: ${ends.map(e => app.inv.items.get(e.item)?.label).join(', ')}` : ''}</small></span><${Btn} class="small" kind="ghost" onClick=${() => plan(app, null, t)}>Повторить</${Btn}></div>` })}</${Section}>` }
// A healthy daily kit stays one click. Review uncertainty before writing a trip.
const lastExit = new WeakMap()
export function quick(app) {
  const view = app.store.view, q = quickOptions(view)
  if (!q.direct) return app.setDialog({ type: 'custom', body: close => html`<${Daily} onClose=${close} />` })
  startExit(app, view, q.preferred.id, q.need)
}

function startExit(app, view, bag, need, save) {
  if (view !== app.store.view) { app.say('Список изменился. Откройте сборы заново.', 'bad'); return false }
  const { now } = app, existing = recentExit(view.trips, lastExit.get(app.store), bag, need, now)
  const trip = existing?.id || newId('trip'), events = save ? [save] : []
  if (!existing) events.push({ kind: 'trip.plan', trip, title: `Выход, ${clock(now)}`, bag, leaveAt: new Date(now + 10 * 6e4).toISOString(), need })
  if (events.length && !app.send(events, `${things(need.length)} на каждый день`)) return false
  lastExit.set(app.store, trip)
  app.go('trips'); app.setTripId(trip); return true
}

function Daily({ onClose }) {
  const app = useApp(), [view] = useState(app.store.view), { inv } = view
  const { choices, kit, free, preferred } = quickOptions(view), live = [...inv.items.values()].filter(i => !i.retired)
  const [chosen, choose] = useState(kit), [bag, setBag] = useState(free.includes(preferred) ? preferred.id : '')
  const [on, setOn] = useState(new Set(kit ? reviewKit(inv, kit.items).need : choices.length ? [] : live.filter(i => ['keys', 'passport', 'bank', 'phones'].includes(i.look)).map(i => i.id)))
  const [skip, setSkip] = useState(false), [update, setUpdate] = useState(false)
  const { need, valid, parts } = reviewKit(inv, on), { stale } = reviewKit(inv, chosen?.items || [])
  const changed = view !== app.store.view, ready = !changed && bag && valid && (chosen || !choices.length) && (!parts.length || skip)
  const save = e => {
    e.preventDefault(); if (!ready) return
    const event = (!chosen || update) && { kind: 'kit.save', kit: chosen?.id || 'daily', label: chosen?.label || 'Каждый день', items: need, words: chosen?.words || [] }
    if (startExit(app, view, bag, need, event)) onClose()
  }
  return html`<${Modal} title="Что вы берёте каждый день?" onClose=${onClose}><form class="form" onSubmit=${save}>
    ${choices.length > 1 && html`<label>Подходит несколько наборов<select value=${chosen?.id || ''} onChange=${e => {
      const k = view.kits.get(e.target.value); choose(k); setOn(new Set(reviewKit(inv, k?.items || []).need)); setSkip(false); setUpdate(false)
    }}><option value="">Выберите набор</option>${choices.map((k, i) => html`<option value=${k.id}>${i + 1}. ${k.label} · ${things(k.items.length)}</option>`)}</select></label>`}
    ${!preferred ? html`<div class="note hot">Сначала добавьте сумку как место в квартире.</div>` : !free.length ? html`<div class="note hot">Все сумки сейчас в поездках.</div>` : html`<label>${!free.includes(preferred) ? 'Обычная сумка занята. Выберите другую' : 'Во что собираем'}<select value=${bag} onChange=${e => setBag(e.target.value)}><option value="">Выберите сумку</option>${free.map(b => html`<option value=${b.id}>${b.label}</option>`)}</select></label>`}
    ${!!stale.length && html`<div class="note hot">В инвентаре больше нет: ${stale.map(id => inv.items.get(id)?.label || id).join(', ')}. Проверьте состав.</div>`}
    ${chosen && !chosen.items.length && html`<p class="muted">Набор пуст. Выберите вещи для выхода.</p>`}
    ${(chosen || !choices.length) && html`<div class="options" style="max-height:320px;grid-template-columns:1fr 1fr">${live.map(i => html`<label class="tick row" key=${i.id} style="min-height:36px"><input type="checkbox" checked=${on.has(i.id)} onChange=${() => { const s = new Set(on); s.has(i.id) ? s.delete(i.id) : s.add(i.id); setOn(s); setSkip(false) }} />${i.label}</label>`)}</div>`}
    ${!live.length && html`<p class="muted">В списке пока нет вещей.</p>`}
    ${!!parts.length && html`<div class="note hot">Съёмные части вне списка: ${parts.map(id => inv.items.get(id).label).join(', ')}.
      <${Btn} onClick=${() => { setOn(new Set([...on, ...parts])); setSkip(false) }}>Добавить в список</${Btn}>
      <label class="tick"><input type="checkbox" checked=${skip} onChange=${e => setSkip(e.target.checked)} />Сегодня без них</label></div>`}
    ${chosen && html`<label class="tick"><input type="checkbox" checked=${update} onChange=${e => setUpdate(e.target.checked)} />Обновить набор «${chosen.label}»</label>`}
    ${changed && html`<div class="note hot" role="alert">Данные изменились. Откройте сборы заново.</div>`}
    <div class="bar"><button class="btn main" type="submit" disabled=${!ready}>${!choices.length || update ? 'Запомнить и собираться' : 'Начать сборы'}</button><${Btn} onClick=${onClose}>Отмена</${Btn}></div>
  </form></${Modal}>`
}
export const plan = (app, trip, from, phrase) => app.setDialog({ type: 'custom', body: close => html`<${TripForm} trip=${trip} from=${from} phrase=${phrase} onClose=${close} />` })

function Trip({ trip }) {
  const app = useApp(), { inv, viewer, now } = app, st = stage(trip), leg = currentLeg(trip), checking = st === 'pack' || st === 'return', c = checking ? check(inv, trip, leg) : null, list = checking ? due(trip, leg) : [], [ask, setAsk] = useState(null)
  const late = isLate(inv, trip), prep = st === 'pack' ? prepFor(app, trip) : null, wet = new Set((prep?.steps || []).filter(s => s.id === 'wet' || s.id === 'wash' && s.late).flatMap(s => s.items)), tail = st === 'pack' ? c.missing.filter(late) : []
  // groups in walking order. From home the route goes through rooms, elsewhere there is one plain list
  const stops = useMemo(() => st === 'pack'
    ? collection(inv, trip, c.missing.filter(m => !late(m)), app.roomOf, app.trips)
    : st === 'unpack' ? group(unpacking(inv, trip).filter(u => !u.put && !trip.settled.has(u.item)), u => app.roomOf(u.home)) : [],
  [inv, trip, st, leg, app.layout, app.trips])
  // A correction within a room can move the waypoint without changing any item or room IDs.
  const door = app.layout.door
  const way = useMemo(() => {
    const at = waypoints(stops, app.spotOf)
    if (!at.length || !door) return { order: at.map(a => a.id), legs: [] }
    const path = tour(app.walk, door, at, st === 'pack' ? door : null)
    return path.legs.length === at.length + (st === 'pack' ? 1 : 0) ? path : { order: at.map(a => a.id), legs: [], incomplete: true }
  }, [stops, viewer, app.walk, st, door])
  const sorted = [...stops].sort((a, b) => (way.order.indexOf(a.room) + 1 || 99) - (way.order.indexOf(b.room) + 1 || 99)), metres = way.legs.reduce((a, l) => a + pathLength(l), 0)
  useEffect(() => {
    if (!viewer) return; const open = new Set(stops.map(s => s.room).filter(Boolean)), hall = app.roomOf(trip.bag)
    viewer.setRoute(way.legs); viewer.setLights(id => open.has(id) ? 1.1 : st === 'return' || st === 'road' ? 0.12 : !open.size ? (id === hall ? 1.1 : 0.55) : id === hall ? 0.5 : 0.14); return () => viewer.setRoute(null)
  }, [viewer, stops, way, st])
  useEffect(() => { app.setTags(way.order.map((id, i) => ({ key: 's-' + id, at: v => v.at.room(id), body: html`<button class="stop" aria-label=${`Остановка ${i + 1}`} onClick=${() => viewer.focus({ room: id })}>${i + 1}</button>` }))) }, [viewer, way])

  const label = id => (inv.items.get(id)?.label || id) + (trip.qty[id] > 1 ? ` × ${trip.qty[id]}` : ''), here = trip.legs.find(l => l.id === leg), next = trip.legs[trip.legs.indexOf(here) + 1], steps = stepsOf(trip)
  const put = m => { const fits = inv.items.get(m.item)?.fits; if (fits && m.hostPacked) return setAsk(m); const me = trip.wear.has(m.item); app.send([...(me && !inv.places.has(ON_ME) ? [{ kind: 'place.add', place: ON_ME, parent: null, label: 'На себе', type: 'person' }] : []), { kind: 'packed', item: m.item, place: me ? ON_ME : trip.bag, leg, trip: trip.id, source: 'tap' }], `${label(m.item)}: ${me ? 'на вас' : 'в рюкзаке'}`) }
  const take = id => { const l = locate(inv, id); app.send([{ kind: 'void', of: l.event }]); app.say(`${label(id)}: снова не проверено`) }
  const others = [...app.trips.values()], instead = m => { const t = st === 'pack' && (trouble(inv, trip, m.item, others) || wet.has(m.item) && { what: 'wet' }), list = t ? substitutes(inv, trip, m.item, others, 9).filter(id => cleanCount(app.clothes, inv.items.get(id)) > 0).slice(0, 2) : []; return t && html`<div class="instead"><span>${t.what === 'lent' ? `Отдано: ${t.who}.` : t.what === 'away' ? `Уехало: ${t.trip}.` : t.what === 'wet' ? 'Не успеет стать чистой и сухой.' : 'Там не нашли.'}${list.length ? ' Вместо этого:' : ' Замены в списке нет.'}</span>${list.map(id => html`<${Btn} class="small" key=${id} onClick=${() => app.send([{ kind: 'trip.need', trip: trip.id, item: m.item, on: false }, { kind: 'trip.need', trip: trip.id, item: id }], `${inv.items.get(id).label}: едет вместо «${label(m.item)}»`)}>${inv.items.get(id).label}</${Btn}>`)}</div>` }
  const row = (m, sub) => html`<div class="row act" style="padding:0" key=${m.item}><button class="row" disabled=${st === 'pack' && (!inv.items.has(m.item) || !!inv.items.get(m.item).retired)} onClick=${() => put(m)} aria-label=${`Уложить: ${label(m.item)}`}><span class=${`pip ${m.critical ? 'must' : ''}`} title=${m.critical ? 'Нельзя забыть' : ''}>${m.critical ? '!' : ''}</span><span><b>${label(m.item)}</b><small>${sub}</small></span></button>${st === 'pack' ? html`<button class="mini" title="Показать, где лежит" aria-label=${`Показать, где лежит ${label(m.item)}`} onClick=${() => { app.select({ item: m.item }); viewer?.focus({ item: m.item }) }}><${Icon} n="pin" s=${16} /></button>` : html`<button class="mini" title="Не едет обратно" aria-label=${`Не едет обратно: ${label(m.item)}`} onClick=${() => settle(m.item)}><${Icon} n="dots" s=${16} /></button>`}</div>${instead(m)}`
  const where = m => {
    const i = inv.items.get(m.item)
    if (!i || i.retired) return 'Вещи нет в инвентаре. Проверьте список поездки.'
    const l = m.last, r = app.gear.readings.get(m.item), parts = [
      i.fits && 'съёмная часть, проверьте отдельно',
      l?.place ? `последняя отметка: ${app.path(l.place)}` : 'место неизвестно',
      l?.attached && `по связи с вещью «${label(l.via)}»`,
      l?.doubt && 'там не нашли', { worn: 'ждёт стирки', wash: 'в стирке' }[notClean(app, trip, m.item)?.state], app.gear.links.some(k => [dev(k.from), dev(k.to)].includes(m.item) && !apartEnds(inv, k).length) && 'подключено, сначала отсоедините', i.power && r && powerState(r) !== 'full' && `заряд ${Math.round(r.level * 100)}%`]
    return parts.filter(Boolean).join(' · ')
  }
  const settle = id => app.setDialog({ type: 'custom', body: close => html`<${Modal} title=${`${label(id)}: что случилось?`} onClose=${close}><div class="form">${Object.entries(SETTLE).map(([k, s]) => html`<${Btn} onClick=${() => { close(); app.send([{ kind: 'trip.settle', trip: trip.id, item: id, leg: leg || trip.legs.at(-1).id, as: k }], `${label(id)}: ${s.label.toLowerCase()}`) }}>${s.label}</${Btn}>`)}<p class="muted">Одолженное, оставленное и потерянное останется в памяти поездки, пока вещь снова не увидят.</p></div></${Modal}>` })
  const leave = () => c.ready ? app.send([depart(inv, trip, leg), ...(st === 'pack' ? leftPlugged(app, trip, c.packed) : [])], st === 'pack' ? 'Хорошей поездки. На обратном пути всё проверим заново.' : next ? `Всё с вами. Следующая проверка перед выездом: ${next.from || next.label}.` : 'Всё с вами. Хорошей дороги.') : app.setDialog({ type: 'custom', body: close => html`<${Leave} trip=${trip} leg=${leg} onClose=${close} />` })
  const forgot = st === 'pack' ? forgottenParts(inv, trip) : [], all = (checking ? list : lastTaken(trip)).map(id => inv.items.get(id)).filter(Boolean), items = all.filter(i => !trip.wear.has(i.id)).map(i => trip.qty[i.id] > 1 ? { ...i, n: trip.qty[i.id] } : i), inside = new Set(checking ? c.packed : st === 'road' ? items.map(i => i.id) : unpacking(inv, trip).filter(u => !u.put).map(u => u.item)), left3 = checking ? c.missing.length : stops.reduce((a, s) => a + s.list.length, 0), total = checking ? list.length : all.length
  const at = st === 'pack' ? 0 : st === 'return' ? trip.legs.indexOf(here) : steps.length - (st === 'road' ? 2 : 1), packed = items.filter(i => inside.has(i.id)).length, bag = inv.places.get(trip.bag)
  return html`<${Panel} side="l" label=${trip.title}>
      <header style="display:flex;gap:8px;align-items:flex-start"><span class="grow"><h2>${trip.title}</h2><small>${st === 'pack' ? trip.leaveAt ? `${when(trip.leaveAt, now)} · ${left(trip.leaveAt, now)}` : 'время выезда не задано' : st === 'unpack' ? 'вы дома' : `выехали ${when([...trip.departed.values()].at(-1).at, now)}`}</small></span><button class="mini" aria-label="Изменить поездку" onClick=${() => plan(app, trip)}><${Icon} n="edit" s=${16} /></button><button class="mini" aria-label="Новая поездка" onClick=${() => plan(app)}><${Icon} n="plus" s=${16} /></button></header>
      ${app.open.length > 1 && html`<div class="chips">${app.open.map(t => html`<button aria-pressed=${t.id === trip.id} onClick=${() => app.setTripId(t.id)}>${t.title}</button>`)}</div>`}
      <div class="steps" style=${`grid-template-columns:repeat(${steps.length},1fr)`}>${steps.map((s, i) => html`<span title=${s} class=${i === at ? 'now' : i < at ? 'past' : ''}>${s}</span>`)}</div>
      <${Quiet} trip=${trip} />
      ${st === 'pack' && html`<${NextStep} trip=${trip} />`}
      ${st === 'pack' && way.incomplete && html`<small>Маршрут построен не полностью. Сверьтесь со списком комнат.</small>`}
      ${st === 'pack' && !!metres && html`<small>Между комнатами около ${num(metres, 0)} м в этом порядке.</small>`}
      ${!!forgot.length && html`<div class="note warm">${forgot.map(id => html`<div class="banner"><span><b>${label(id)}</b> снимается с вещи «${label(inv.items.get(id).fits)}», а в списке её нет.</span><${Btn} class="small" onClick=${() => app.send([{ kind: 'trip.need', trip: trip.id, item: id }], `${label(id)}: в списке поездки`)}>Взять</${Btn}></div>`)}</div>`}
      ${st === 'pack' && sorted.map(s => html`<div class="group" key=${s.key}><header>${s.room ? html`<button class="num" aria-label="Показать комнату" style="text-align:center" onClick=${() => viewer?.focus({ room: s.room })}>${way.order.indexOf(s.room) + 1}</button>` : html`<span class="num">?</span>`}<h3>${s.room ? inv.places.get(s.room)?.label : s.reason}</h3></header>${s.list.map(m => row(m, where(m)))}</div>`)}
      ${[['Надеть на себя', tail.filter(m => trip.wear.has(m.item))], ['В последний момент', tail.filter(m => !trip.wear.has(m.item))]].map(([title, l]) => !!l.length && html`<div class="group" key=${title}><header><span class="num"><${Icon} n="clock" s=${14} /></span><h3>${title}</h3></header>${l.map(m => row(m, where(m)))}</div>`)}
      ${st === 'return' && html`<div class="note">${trip.legs.length > 2 && here.from ? html`<b>Перед выездом: ${here.from}.</b> ` : ''}Проверяем заново: то, что вещь лежала в рюкзаке по дороге туда, ничего не доказывает.</div>${c.missing.length ? html`<div class="group">${c.missing.map(m => row(m, [inv.items.get(m.item)?.fits && `съёмная часть, проверьте отдельно`].filter(Boolean).join(' · ') || 'ещё не видели на этом пути'))}</div>` : ''}<${Btn} icon="plus" onClick=${() => app.setDialog({ type: 'custom', body: close => html`<${Gain} trip=${trip} leg=${leg} onClose=${close} />` })}>Появилось в поездке</${Btn}><${Sweep} trip=${trip} leg=${leg} />`}
      ${checking && !!(c.packed.length + c.settled.length) && html`<${Section} title=${`Проверено: ${c.packed.length + c.settled.length} из ${list.length}`}>${c.packed.map(id => { const l = locate(inv, id); return html`<button class="row done" key=${id} onClick=${() => take(id)} aria-label=${`Снять отметку: ${label(id)}`}><span class="pip"><${Icon} n="check" s=${14} /></span><span><b>${label(id)}</b>${l.attached && html`<small>на вещи: ${label(l.via)}</small>`}</span></button>` })}${c.settled.map(s => html`<button class=${`row ${s.open ? 'lost' : 'done'}`} key=${s.item} onClick=${() => app.send([{ kind: 'trip.settle', trip: trip.id, item: s.item, leg, as: null }], `${label(s.item)}: снова в списке`)}><span class="pip"><${Icon} n=${s.open ? 'warn' : 'check'} s=${13} /></span><span><b>${label(s.item)}</b><small>${SETTLE[s.as]?.label.toLowerCase()}</small></span></button>`)}</${Section}>`}
      ${st === 'road' && html`<div class="note good"><b>Рюкзак проверен.</b> Когда приедете, отметьте это, и список превратится в разбор по местам.</div>`}
      ${st === 'unpack' && (stops.length ? html`${sorted.map(s => html`<div class="group" key=${s.room || 'none'}><header><span class="num">${s.room ? way.order.indexOf(s.room) + 1 : '?'}</span><h3>${s.room ? inv.places.get(s.room)?.label : 'Нет постоянного места'}</h3></header>${s.list.map(u => html`<div class="row act" style="padding:0" key=${u.item}><button class="row" onClick=${() => u.home ? app.report([{ kind: 'seen', item: u.item, place: u.home, source: 'tap' }]) : app.askPlace(u.item)}><span class="pip"></span><span><b>${label(u.item)}</b><small>${u.home ? app.path(u.home, 2) || app.path(u.home) : 'выбрать место'}</small></span></button>${wearable(inv.items.get(u.item)) && html`<${Btn} class="small" kind="ghost" onClick=${() => toWash(app, u.item)}>В стирку</${Btn}>`}<button class="mini" title="В сумке её нет" aria-label=${`В сумке нет: ${label(u.item)}`} onClick=${() => settle(u.item)}><${Icon} n="dots" s=${16} /></button></div>`)}</div>`)}` : html`<div class="note good"><b>Рюкзак пуст.</b> Всё разложено.</div>`)}
      ${st === 'unpack' && html`<${Rejoin} trip=${trip} />`}
      ${st === 'unpack' && !!openEnds(inv, trip).length && html`<${Section} title="Не вернулось">${openEnds(inv, trip).map(e => html`<div class="row lost"><span class="pip"><${Icon} n="warn" s=${13} /></span><span><b>${label(e.item)}</b><small>${SETTLE[e.as].label.toLowerCase()}</small></span></div>`)}</${Section}>`}
    </${Panel}>
    <${Panel} label="Рюкзак" foot=${html`${checking ? html`<div class="progress ${left3 ? '' : 'full'}"><i style=${`width:${100 * (total - left3) / Math.max(1, total)}%`}></i></div><${Btn} kind=${c.ready ? 'main' : 'soft'} class="big" disabled=${!list.length} onClick=${leave}>${c.ready ? st === 'pack' ? 'Выезжаем' : next ? 'Едем дальше' : 'Едем домой' : st === 'pack' ? `Ещё взять: ${left3}. Выехать раньше…` : `Не проверено: ${left3}. Уехать без них…`}</${Btn}>` : st === 'road' ? html`<${Btn} kind="main" class="big" icon="home" onClick=${() => app.send([{ kind: 'trip.home', trip: trip.id }], 'С возвращением')}>Я дома</${Btn}>` : html`<${Btn} kind=${stops.length ? 'soft' : 'main'} class="big" onClick=${() => { if (app.send([{ kind: 'trip.close', trip: trip.id }], `${trip.title}: поездка закрыта`)) app.setTripId(null) }}>${stops.length ? `Закрыть, ещё не разложено: ${left3}` : 'Закрыть поездку'}</${Btn}>`}`}>
      <header style="display:flex;justify-content:space-between;align-items:baseline"><h2>${inv.places.get(trip.bag)?.label || 'Рюкзак'}</h2><small>${packed} из ${items.length}</small></header>
      <${BagView} items=${items} inside=${inside} bag=${bag} />
      ${st === 'pack' && items.length > 0 && html`<button class="link" onClick=${() => app.setDialog({ type: 'custom', body: close => html`<${Compare} items=${items} bag=${bag} bags=${[...inv.places.values()].filter(p => p.type === 'bag')} onPick=${place => { close(); app.send([{ kind: 'trip.edit', trip: trip.id, bag: place }], `Собираем сюда: ${inv.places.get(place).label}`) }} onClose=${close} />` })}>Сравнить с другими сумками</button>`}
      ${checking && c.missing.some(m => m.critical) && html`<div class="note hot"><b>Нельзя забыть:</b> ${c.missing.filter(m => m.critical).map(m => label(m.item)).join(', ')}.</div>`}
      ${bag && html`<small>${bag.sizeMm ? `Раскладка по вашим размерам: ${bag.sizeMm.map(v => v / 10).join(' × ')} см.` : 'Размер сумки типовой, поэтому раскладка примерная.'} <button class="link" onClick=${() => app.editPlace(bag.id)}>${bag.sizeMm ? 'Изменить' : 'Вписать размеры своей'}</button></small>`}
    </${Panel}>
    ${ask && html`<${Modal} title=${`${label(ask.item)}: как едет?`} onClose=${() => setAsk(null)}><div class="form"><p class="muted">Это съёмная часть. Важно, видели ли вы её саму.</p><${Btn} kind="main" onClick=${() => { setAsk(null); app.send([{ kind: 'attached', item: ask.item, to: inv.items.get(ask.item).fits, leg, trip: trip.id, source: 'tap' }], `${label(ask.item)}: на вещи «${label(inv.items.get(ask.item).fits)}»`) }}>На ней или внутри: ${label(inv.items.get(ask.item).fits)}</${Btn}><${Btn} onClick=${() => { setAsk(null); app.send([{ kind: 'packed', item: ask.item, place: trip.bag, leg, trip: trip.id, source: 'tap' }], `${label(ask.item)}: в рюкзаке`) }}>Лежит в рюкзаке отдельно</${Btn}></div></${Modal}>`}`
}
// dirty things leave the bag for the washing machine or basket when the home has one, otherwise for their own shelf
export function toWash(app, id) { const { inv } = app, spot = [...inv.places.values()].find(p => p.type !== 'room' && /стирал|бельё|белья|бельев/i.test(p.label)), place = spot?.id || inv.items.get(id).home, mark = { kind: 'cloth.set', item: id, state: 'worn' }; place ? app.send([{ kind: 'seen', item: id, place, source: 'tap' }, mark], `${inv.items.get(id).label}: ждёт стирки`) : app.send([mark]) && app.askPlace(id) }
const group = (list, key) => { const m = new Map(); for (const x of list) { const k = key(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x) } return [...m].map(([room, list]) => ({ room, list })) }

function Leave({ trip, leg, onClose }) {
  const app = useApp(), { inv } = app, c = check(inv, trip, leg), out = leg === trip.legs[0].id
  return html`<${Modal} title=${out ? 'Выехать без этих вещей?' : 'Уехать, не проверив их?'} onClose=${onClose}><div class="form"><div class="options">${c.missing.map(m => html`<div class="row lost"><span class="pip"><${Icon} n="warn" s=${13} /></span><span><b>${inv.items.get(m.item).label}</b><small>${m.critical ? 'нельзя забыть · ' : ''}${m.last?.place ? app.path(m.last.place) : 'место неизвестно'}</small></span></div>`)}</div><p class="muted">${out ? 'На обратном пути их в списке не будет.' : 'Поездка запомнит, что они не вернулись.'}</p><div class="bar"><${Btn} kind="main" onClick=${onClose}>Вернуться к сборам</${Btn}><${Btn} onClick=${() => { onClose(); app.send([...(out ? [] : c.missing.map(m => ({ kind: 'trip.settle', trip: trip.id, item: m.item, leg, as: 'lost' }))), depart(inv, trip, leg), ...(out ? leftPlugged(app, trip, c.packed) : [])], out ? `Выехали без ${things(c.missing.length).replace('вещь', 'вещи').replace(/вещи$/, c.missing.length === 1 ? 'вещи' : 'вещей')}` : 'Записано, что проверено не всё') }}>Выехать</${Btn}></div></div></${Modal}>`
}
function Gain({ trip, leg, onClose }) {
  const app = useApp(), [name, setName] = useState('')
  const save = e => { e.preventDefault(); const label = name.trim(); if (!label) return; const id = newId('i'); if (app.send([{ kind: 'item.add', item: id, label, ...guess(label) }, { kind: 'trip.gain', trip: trip.id, item: id, leg }], `${label}: теперь тоже едет домой`)) onClose() }
  return html`<${Modal} title="Появилось в поездке" onClose=${onClose}><form class="form" onSubmit=${save}><label>Покупка, подарок или чужая вещь<input value=${name} onInput=${e => setName(e.target.value)} /></label><div class="bar"><button class="btn main" type="submit">Добавить</button><${Btn} onClick=${onClose}>Отмена</${Btn}></div></form></${Modal}>`
}
function TripForm({ trip, from, phrase = '', onClose }) {
  const app = useApp(), { inv, kits } = app, base = trip || from, bags = [...inv.places.values()].filter(p => p.type === 'bag'), soon = new Date(app.now + 24 * 36e5); soon.setMinutes(0)
  const [f, setF] = useState({ title: base?.title || '', at: localInput(trip?.leaveAt || soon), bag: base?.bag && inv.places.has(base.bag) ? base.bag : app.trip?.bag || (bags.find(b => b.look === 'backpack') || bags[0])?.id || '', need: new Set((base?.need || []).filter(id => inv.items.has(id) && !inv.items.get(id).retired)), nights: base?.nights || 0, qty: { ...base?.qty }, wear: new Set(base?.wear || []), stops: base ? stopsOf(base).join(', ') : '' }), [say, setSay] = useState(phrase), [top, setTop] = useState(new Set(base?.need || [])), [q, setQ] = useState(''), [error, setError] = useState(''), [kitName, setKitName] = useState(null), started = trip && trip.departed.size
  const live = [...inv.items.values()].filter(i => !i.retired), toggle = id => { const need = new Set(f.need); need.has(id) ? need.delete(id) : need.add(id); setF({ ...f, need }) }, norm = s => s.toLowerCase().replaceAll('ё', 'е')
  const list = live.filter(i => norm(i.label + ' ' + i.category).includes(norm(q))).sort((a, b) => top.has(b.id) - top.has(a.id) || (a.category || '').localeCompare(b.category || '', 'ru')), hasKit = k => k.items.filter(id => inv.items.has(id) && !inv.items.get(id).retired).every(id => f.need.has(id))
  // the phrase only fills the form in, everything stays editable
  const alive = id => inv.items.has(id) && !inv.items.get(id).retired, counted = (need, nights, qty) => { const out = { ...qty }; for (const id of need) if (inv.items.get(id)?.perNight) { const { n } = quantity(inv.items.get(id), nights); n > 1 ? out[id] = n : delete out[id] } return out }
  const hear = text => { const r = planTrip(text, { kits: [...kits.values()], now: app.now }), need = new Set([...f.need, ...r.kits.flatMap(k => kits.get(k).items.filter(alive))]); setF({ ...f, title: r.title || f.title, at: r.leaveAt ? localInput(r.leaveAt) : f.at, nights: r.nights || f.nights, need, qty: counted(need, r.nights || f.nights, f.qty), stops: r.stops.length ? r.stops.join(', ') : f.stops }); setTop(need); setError('') }
  useEffect(() => { if (phrase) hear(phrase) }, [])
  const short = [...f.need].map(id => [inv.items.get(id), quantity(inv.items.get(id), f.nights).short]).filter(x => x[1] > 0), wearable = i => i.soft || ['Одежда', 'Обувь'].includes(i.category)
  const save = e => {
    e.preventDefault(); if (!f.title.trim()) return setError('Как назвать поездку?'); if (!f.bag) return setError('Нет ни одной сумки. Добавьте её как новое место в квартире.'); if (!f.need.size) return setError('Отметьте хотя бы одну вещь'); const leaveAt = f.at ? new Date(f.at).toISOString() : null, id = trip?.id || newId('trip')
    const qty = Object.fromEntries(Object.entries(f.qty).filter(([i, n]) => f.need.has(i) && n > 1)), wear = [...f.wear].filter(i => f.need.has(i)), legs = legsFor(f.stops.split(','))
    const events = trip ? [{ kind: 'trip.edit', trip: id, title: f.title.trim(), leaveAt, bag: f.bag, ...(started ? {} : { nights: f.nights, legs }) }, ...(started ? [] : [...new Set([...Object.keys(qty), ...Object.keys(trip.qty)])].filter(i => (qty[i] || 1) !== (trip.qty[i] || 1)).map(item => ({ kind: 'trip.qty', trip: id, item, n: qty[item] || 1 }))), ...(started ? [] : [...new Set([...wear, ...trip.wear])].filter(i => wear.includes(i) !== trip.wear.has(i)).map(item => ({ kind: 'trip.wear', trip: id, item, on: wear.includes(item) }))), ...[...f.need].filter(i => !trip.need.includes(i)).map(item => ({ kind: 'trip.need', trip: id, item })), ...trip.need.filter(i => !f.need.has(i)).map(item => ({ kind: 'trip.need', trip: id, item, on: false }))] : [{ kind: 'trip.plan', trip: id, title: f.title.trim(), leaveAt, bag: f.bag, need: [...f.need], nights: f.nights, qty, wear, legs }]
    if (app.send(events, trip ? 'Поездка изменена' : `${f.title.trim()}: можно собирать`)) { onClose(); app.setTripId(id) }
  }
  return html`<${Modal} title=${trip ? 'Изменить поездку' : 'Новая поездка'} wide onClose=${onClose}><form class="form" onSubmit=${save}>${!trip && html`<div class="lab">Расскажите одной фразой<div class="bar"><input class="grow" style="width:auto" aria-label="Поездка одной фразой" value=${say} placeholder="Завтра в 9 снимаю интервью, ночую две ночи" onInput=${e => setSay(e.target.value)} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); say.trim() && hear(say) } }} /><${Btn} disabled=${!say.trim()} onClick=${() => hear(say)}>Заполнить</${Btn}></div></div>`}<label>Название<input value=${f.title} placeholder="Например, съёмка в парке" onInput=${e => setF({ ...f, title: e.target.value })} /></label>
    <div class="two"><label>Выезд<input type="datetime-local" value=${f.at} onInput=${e => setF({ ...f, at: e.target.value })} /></label><label>Во что собираем<select value=${f.bag} onChange=${e => setF({ ...f, bag: e.target.value })}>${bags.map(b => html`<option value=${b.id}>${b.label}</option>`)}</select></label></div>
    ${!started && html`<div class="two"><label>Сколько ночей<input type="number" min="0" max="60" value=${f.nights} onInput=${e => { const nights = Math.max(0, Math.min(60, Math.round(+e.target.value) || 0)); setF({ ...f, nights, qty: counted(f.need, nights, f.qty) }) }} /></label><label>Остановки по порядку<input value=${f.stops} placeholder="Можно пусто. Или: Саша, студия" onInput=${e => setF({ ...f, stops: e.target.value })} /></label></div>`}
    ${!started && html`<div class="lab">Готовые наборы<div class="chips">${[...kits.values()].map(k => html`<button type="button" aria-pressed=${hasKit(k)} onClick=${() => { const need = new Set(f.need), on = hasKit(k); for (const id of k.items) if (inv.items.has(id) && !inv.items.get(id).retired) on ? need.delete(id) : need.add(id); setF({ ...f, need }) }}>${k.label}</button>`)}${kitName == null ? html`<button type="button" disabled=${!f.need.size} onClick=${() => setKitName('')}>+ Сохранить отмеченное как набор</button>` : html`<input style="width:200px;height:32px" placeholder="Название набора" value=${kitName} onInput=${e => setKitName(e.target.value)} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); if (kitName.trim() && app.send([{ kind: 'kit.save', kit: newId('kit'), label: kitName.trim(), items: [...f.need] }], `Набор «${kitName.trim()}» сохранён`)) setKitName(null) } }} />`}</div></div>
    ${!started && !!app.outfits.size && html`<div class="lab">Образы<div class="chips">${[...app.outfits.values()].map(o => { const own = o.items.filter(alive), on = own.length > 0 && own.every(id => f.need.has(id)); return html`<button type="button" key=${o.id} aria-pressed=${on} onClick=${() => { const need = new Set(f.need), wear = new Set(f.wear), first = !own.some(id => wear.has(id)) && !wear.size, others = new Set([...app.outfits.values()].filter(x => x.id !== o.id && x.items.filter(alive).every(id => f.need.has(id))).flatMap(x => x.items)); for (const id of own) { if (on) { if (!others.has(id)) { need.delete(id); wear.delete(id) } } else { need.add(id); if (first && !(inv.items.get(id).count > 1)) wear.add(id) } } setF({ ...f, need, wear }) }}>${o.label}</button>` })}</div><small>Первый образ едет на вас, остальные в сумке.</small></div>`}
    <div class="lab">Что берём: ${things(f.need.size)}<input type="search" value=${q} placeholder="Найти вещь" aria-label="Найти вещь" onInput=${e => setQ(e.target.value)} /><div class="options" style="max-height:250px;grid-template-columns:1fr 1fr">${list.slice(0, 80).map(i => html`<label class="tick row act" key=${i.id} style="min-height:36px"><input type="checkbox" checked=${f.need.has(i.id)} onChange=${() => toggle(i.id)} /><span class="grow">${i.label}</span>${f.need.has(i.id) && i.count > 1 && !/шт/.test(i.label) && html`<input type="number" class="few" min="1" max=${i.count} aria-label=${`Сколько: ${i.label}`} value=${f.qty[i.id] || 1} onInput=${e => setF({ ...f, qty: { ...f.qty, [i.id]: Math.max(1, Math.min(i.count, Math.round(+e.target.value) || 1)) } })} />`}${f.need.has(i.id) && wearable(i) && html`<button type="button" class="on-me" aria-pressed=${f.wear.has(i.id)} onClick=${() => { const wear = new Set(f.wear); wear.has(i.id) ? wear.delete(i.id) : wear.add(i.id); setF({ ...f, wear }) }}>на себе</button>`}</label>`)}</div>${list.length > 80 && html`<small>Показаны первые 80 из ${list.length}. Остальные найдутся по названию.</small>`}</div>${!!short.length && html`<div class="note warm">На ${count(f.nights, 'ночь', 'ночи', 'ночей')} не хватает: ${short.map(([i, n]) => `${i.label.toLowerCase()}, ещё ${n}`).join('; ')}. Придётся стирать или взять больше.</div>`}`}
    ${started ? html`<div class="note">Вы уже выехали, поэтому список менять нельзя. Новые вещи добавляйте как «Появилось в поездке».</div>` : ''}${error && html`<div class="note hot" role="alert">${error}</div>`}
    <div class="bar"><button class="btn main" type="submit">${trip ? 'Сохранить' : 'Начать сборы'}</button><${Btn} onClick=${onClose}>Отмена</${Btn}>${trip && html`<span class="grow"></span><${Btn} kind="ghost" icon="trash" onClick=${() => { if (app.send([{ kind: 'trip.close', trip: trip.id }], 'Поездка убрана')) { onClose(); app.setTripId(null) } }}>Не едем</${Btn}>`}</div></form></${Modal}>`
}
