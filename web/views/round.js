// A walk through the whole home: stand in front of a shelf, say what lies there, go on. It can be stopped at any shelf and continued later.
import { html, useApp, useEffect, useMemo, useRef, useState, Btn, Icon, Section } from '../ui.js'
import {BoxDock} from './box-review.js'
import {bookmarks} from '../box-review.js'
import { Panel } from './cards.js'
import { guess } from '../guess.js'
import { newId } from '../store.js'
import { childrenOf, contents, locate } from '../../inventory/index.js'
import { parseList } from '../../capture/index.js'
import { count, things } from '../format.js'

const FRESH = 60 * 864e5
export function spots(inv, rooms) { // shelf by shelf, the inside before the piece itself
  const walk = p => { const kids = childrenOf(inv, p.id).filter(k => k.type !== 'bag'); return [...kids.flatMap(walk), ...(kids.length && p.type === 'cabinet' ? [] : [p.id])] }
  return rooms.flatMap(r => inv.places.has(r.id) ? walk(inv.places.get(r.id)).map(place => ({ place, room: r.id })) : [])
}
export const checkedAt = (care, place, now) => { const t = care.done.get('zone:' + place); return !!t && now - new Date(t) < FRESH }
// "зонт, ключи 2 шт и книга" is three things; a comma inside a list of lines still means a place there, but here the place is known
const lines = text => text.split(/[\n,;]+|\s+и\s+(?=[а-яёa-z])/i).map(s => s.trim()).filter(Boolean)
export function Round({ onDone }) {
  const app = useApp(), { inv, care, layout, viewer, now } = app, list = useMemo(() => spots(inv, layout.rooms), [inv.places.size, layout]), done = s => checkedAt(care, s.place, now)
  const [at, move] = useState(() => (list.find(s => !done(s)) || list[0])?.place), [text, setText] = useState(''), [gone, setGone] = useState({}), area = useRef(), k = Math.max(0, list.findIndex(s => s.place === at)), spot = list[k], ready = list.filter(done).length
  const here = spot ? contents(inv, spot.place).filter(i => !locate(inv, i.id).attached) : [], items = [...inv.items.values()].filter(i => !i.retired), rows = parseList(lines(text).join('\n'), { items, places: [] }), left = here.filter(i => gone[i.id])
  const setAt = place => { setText(''); setGone({}); move(place) }
  useEffect(() => { if (!spot) return; area.current?.focus({ preventScroll: true }); if (viewer) { viewer.setLights(id => id === spot.room ? 1.15 : 0.16); viewer.highlight({ place: spot.place }); viewer.focus({ place: spot.place }) } }, [viewer, at])
  useEffect(() => () => { if (viewer) { viewer.highlight(null); viewer.focus({ all: true }) } }, [viewer])
  if (!spot) return html`<${Panel} label="Обход"><p>В квартире пока нет мест.</p><${Btn} onClick=${onDone}>Закрыть</${Btn}></${Panel}>`
  const next = () => { const rest = [...list.slice(k + 1), ...list.slice(0, k)].find(s => !done(s)); if (rest) setAt(rest.place); else { app.say('Обход закончен: все места записаны'); onDone() } }
  const mark = bookmarks(app.store.log).get(spot.place)
  const paused = mark && !mark.e.complete
  const save = () => {
    if (paused) return
    if(rows.some(r=>r.ambiguous))return app.say('Уберите неоднозначную строку и выберите карточку в «Мои вещи».','bad')
    const put = rows.flatMap(r => { const item = r.known || newId('i'); return [...(r.known ? [] : [{ kind: 'item.add', item, label: r.label, ...guess(r.label), home: spot.place, count: r.count }]), { kind: 'seen', item, place: spot.place, source: 'round' }] }), named = new Set(rows.map(r => r.known))
    const stay = here.filter(i => !named.has(i.id)).map(i => gone[i.id] ? { kind: 'absent', item: i.id, place: spot.place, source: 'round' } : { kind: 'seen', item: i.id, place: spot.place, source: 'round' }), n = rows.length + here.filter(i => !named.has(i.id) && !gone[i.id]).length
    if (app.send([...put, ...stay, { kind: 'zone.checked', zone: spot.place }], `${app.path(spot.place)}: ${n ? things(n) : 'пусто'}`)) next()
  }
  const isRoom = spot.place === spot.room, name = inv.places.get(spot.place).label
  return html`<${Panel} side="l" label="Ход обхода"><header><h2>Обход квартиры</h2><small>${ready} из ${count(list.length, 'места', 'мест', 'мест')}. Можно остановиться и продолжить потом.</small></header><div class="progress ${ready === list.length ? 'full' : ''}"><i style=${`width:${100 * ready / list.length}%`}></i></div>
      ${layout.rooms.map(r => { const own = list.filter(s => s.room === r.id), n = own.filter(done).length; if (!own.length) return ''; return html`<div key=${r.id}><button class="row" aria-expanded=${spot.room === r.id} onClick=${() => setAt((own.find(s => !done(s)) || own[0]).place)}><span class=${`dot ${spot.room === r.id ? 'lit' : ''}`}></span><span><b>${r.label}</b></span><span class="n">${n === own.length ? html`<${Icon} n="check" s=${15} />` : `${n} из ${own.length}`}</span></button>${spot.room === r.id && own.map(s => html`<button key=${s.place} class=${`row ${s.place === at ? 'on' : ''}`} style="min-height:34px;padding-left:30px" onClick=${() => setAt(s.place)}><${Icon} n=${done(s) ? 'check' : 'pin'} s=${14} /><span>${s.place === r.id ? 'Остальное в комнате' : app.path(s.place, 2)}</span></button>`)}</div>` })}</${Panel}>
    <${Panel} label="Что лежит здесь" foot=${html`${!paused && html`<${Btn} kind="main" class="big" onClick=${save}>${rows.length || here.length > left.length ? 'Записать и дальше' : 'Здесь пусто, дальше'}</${Btn}>`}<div class="bar"><${Btn} class="grow" onClick=${next}>Пропустить</${Btn}><${Btn} onClick=${onDone}>Закончить позже</${Btn}></div>`}>
      <header><h2>${isRoom ? 'Остальное в комнате' : name}</h2><small>${isRoom ? name : app.path(inv.places.get(spot.place).parent)}</small></header>
      ${paused ? html`<${BoxDock} place=${spot.place}/><p class="muted">Разбор на паузе. Продолжи его или пропусти коробку.</p>`:html`
      ${!!here.length && html`<${Section} title="По записям лежит здесь"><div class="group">${here.map(i => html`<div class=${`row ${gone[i.id] ? 'lost' : ''}`} key=${i.id}><span><b>${i.label}</b>${gone[i.id] && html`<small>запишу, что здесь её нет</small>`}</span><${Btn} class="small" kind="ghost" onClick=${() => setGone({ ...gone, [i.id]: !gone[i.id] })}>${gone[i.id] ? 'Есть' : 'Нет'}</${Btn}></div>`)}</div></${Section}>`}
      <${Section} title=${here.length ? 'Что ещё здесь лежит' : 'Что здесь лежит'}><textarea ref=${area} rows="5" aria-label="Что здесь лежит" value=${text} onInput=${e => setText(e.target.value)} onKeyDown=${e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save() } }} placeholder=${'Зонт, перчатки, батарейки 4 шт'}></textarea><p class="muted">Через запятую или с новой строки. Ctrl+Enter записывает и ведёт дальше.</p></${Section}>
      ${!!rows.length && html`<div class="list">${rows.map(r => html`<div class="line" key=${r.label}><span><b>${r.known ? inv.items.get(r.known).label : r.label}</b>${r.count > 1 ? html` <small>${r.count} шт.</small>` : ''}</span><small>${r.ambiguous?'Несколько карточек. Уточните вещь.':r.known ? 'уже в списке, запишу место' : 'новая'}</small></div>`)}</div>`}`}</${Panel}>`
}
