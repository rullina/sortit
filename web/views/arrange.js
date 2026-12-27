// Where the furniture stands. Dragging is a draft. It becomes a fact, or a variant to look at, only by a button.
import { html, useApp, useEffect, useRef, useState, Modal, Btn, Section } from '../ui.js'
import { Panel } from './cards.js'
import { newId } from '../store.js'
import { contents, childrenOf } from '../../inventory/index.js'
import { collision, roomAt } from '../../scene/plan.js'
import { freeSpot } from '../../scene/arrange.js'
import { sizeOf } from '../../scene/furniture.js'
import { FLOORS, WALLS } from '../../scene/finish.js'
import { things } from '../format.js'

const PIECES = { cabinet: ['Шкаф', 5], rack: ['Стеллаж', 4], wardrobe: ['Гардероб', 4], chest: ['Комод', 0], desk: ['Рабочий стол', 0], table: ['Стол', 0], round: ['Круглый стол', 0], coffee: ['Журнальный столик', 0], nightstand: ['Тумбочка', 0], tvunit: ['Тумба под ТВ', 0], shoes: ['Обувница', 0], bench: ['Скамья', 0], boxes: ['Коробки', 0], sofa: ['Диван', 0], bed: ['Кровать', 0], armchair: ['Кресло'], chair: ['Стул'], office: ['Рабочее кресло'], fridge: ['Холодильник'], washer: ['Стиральная машина'], treadmill: ['Беговая дорожка'], floorlamp: ['Торшер'], plant: ['Растение'] }
const nameOf = f => f.label || PIECES[f.type]?.[0] || 'Предмет', cm = v => String(Math.round(v * 100)), ownPlace = (inv, f) => f.place || inv.places.get(f.shelves?.[0])?.parent || null
const bump = (layout, hit) => hit === 'wall' ? 'упирается в стену' : hit === 'outside' ? 'выходит за комнату' : `упирается: ${nameOf(layout.furniture.find(f => f.id === hit) || {}).toLowerCase()}`
const Size = ({ f, set }) => html`<div class="three">${[['w', 'Ширина, см'], ['d', 'Глубина, см'], ['h', 'Высота, см']].map(([k, n]) => html`<label>${n}<input type="number" min="10" max="600" value=${f[k]} onInput=${e => set({ ...f, [k]: e.target.value })} /></label>`)}</div>`
const metres = f => { const s = [f.w, f.d, f.h].map(v => +v / 100); return s.every(v => v >= 0.1 && v <= 6) ? s : null }

export function draftEvents(app, changes) { // what the drag means for the log: the piece moved, and its place may now be in another room
  const { inv, layout } = app, out = []
  for (const [id, c] of Object.entries(changes)) {
    const f = layout.furniture.find(x => x.id === id), own = f && ownPlace(inv, f), room = roomAt(layout, ...c.at); if (!f) continue
    out.push({ kind: 'furn.edit', furn: id, pos: c.at, rot: c.rot })
    if (own && room && inv.places.has(room) && app.roomOf(own) !== room) out.push({ kind: 'place.move', place: own, to: room })
  }
  return out
}
function AddPiece({ now, onAdded, onClose }) {
  const app = useApp(), { inv, layout } = app
  const fresh = (type, was = {}) => { const [w, d, h] = sizeOf({ type }), base = PIECES[type][0], used = new Set([...inv.places.values(), ...layout.furniture].map(x => x.label)); let label = base; for (let n = 2; used.has(label); n++) label = `${base} ${String(n).padStart(2, '0')}`; return { room: layout.rooms[0].id, ...was, type, label, w: cm(w), d: cm(d), h: cm(h), n: PIECES[type][1] } }
  const [f, setF] = useState(() => fresh('cabinet')), [error, setError] = useState('')
  const add = e => {
    e.preventDefault(); const size = metres(f), label = f.label.trim(), id = newId('f'), holds = PIECES[f.type][1] !== undefined; if (!label) return setError('Нужно название'); if (!size) return setError('Размеры нужны от 10 до 600 см')
    const n = holds && PIECES[f.type][1] ? Math.min(9, Math.max(1, Math.round(+f.n) || 1)) : 0, place = holds ? newId('p') : undefined, shelves = n ? Array.from({ length: n }, () => newId('p')) : undefined, rail = f.type === 'wardrobe' ? newId('p') : undefined
    const spot = freeSpot(now(), f.room, { id, type: f.type, size }); if (!spot) return setError('В этой комнате не нашлось свободного места такого размера. Проверьте размеры или сначала подвиньте другую мебель.')
    const events = [{ kind: 'furn.add', furn: id, type: f.type, label, size, pos: spot.at, rot: spot.rot, place, shelves, rail }, ...(holds ? [{ kind: 'place.add', place, parent: f.room, label, type: n ? 'cabinet' : 'surface' }] : []), ...(shelves || []).map((s, i) => ({ kind: 'place.add', place: s, parent: place, label: `Полка ${String(n - i).padStart(2, '0')}`, type: 'shelf' })).reverse(), ...(rail ? [{ kind: 'place.add', place: rail, parent: place, label: 'Штанга', type: 'shelf' }] : [])]
    if (app.send(JSON.parse(JSON.stringify(events)), `${label}: теперь в квартире`)) { onAdded(id); onClose() }
  }
  return html`<${Modal} title="Новая мебель" onClose=${onClose}><form class="form" onSubmit=${add}><div class="two"><label>Что это<select value=${f.type} onChange=${e => setF(fresh(e.target.value, { room: f.room }))}>${Object.entries(PIECES).map(([k, p]) => html`<option value=${k}>${p[0]}</option>`)}</select></label><label>Комната<select value=${f.room} onChange=${e => setF({ ...f, room: e.target.value })}>${layout.rooms.map(r => html`<option value=${r.id}>${r.label}</option>`)}</select></label></div>
    <div class=${PIECES[f.type][1] ? 'two' : ''}><label>Название<input value=${f.label} onInput=${e => setF({ ...f, label: e.target.value })} /></label>${!!PIECES[f.type][1] && html`<label>Сколько полок<input type="number" min="1" max="9" value=${f.n} onInput=${e => setF({ ...f, n: e.target.value })} /></label>`}</div>
    <${Size} f=${f} set=${setF} /><p class="muted">Встанет к свободной стене. Потом её можно подвинуть мышью.</p>${error && html`<div class="note hot" role="alert">${error}</div>`}<div class="bar"><button class="btn main" type="submit">Поставить</button><${Btn} onClick=${onClose}>Отмена</${Btn}></div></form></${Modal}>`
}
function EditPiece({ piece, now, onClose }) {
  const app = useApp(), { inv } = app, size0 = sizeOf(piece), [f, setF] = useState({ label: nameOf(piece), w: cm(size0[0]), d: cm(size0[1]), h: cm(size0[2]) }), [error, setError] = useState(''), own = ownPlace(inv, piece)
  const save = e => {
    e.preventDefault(); const size = metres(f), label = f.label.trim(), same = size && size.every((v, i) => Math.abs(v - size0[i]) < 0.005); if (!label) return setError('Нужно название'); if (!size) return setError('Размеры нужны от 10 до 600 см')
    const L = now(), here = L.furniture.find(x => x.id === piece.id), hit = !same && collision(L, { ...here, size }); if (hit) return setError(`С такими размерами ${bump(L, hit)}. Сначала подвиньте.`)
    if (app.send([{ kind: 'furn.edit', furn: piece.id, label, ...(same ? {} : { size }) }, ...(own && inv.places.get(own)?.label !== label ? [{ kind: 'place.edit', place: own, label }] : [])], `${label}: сохранено`)) onClose()
  }
  return html`<${Modal} title="Правка мебели" onClose=${onClose}><form class="form" onSubmit=${save}><label>Название<input value=${f.label} onInput=${e => setF({ ...f, label: e.target.value })} /></label><${Size} f=${f} set=${setF} />${error && html`<div class="note hot" role="alert">${error}</div>`}<div class="bar"><button class="btn main" type="submit">Сохранить</button><${Btn} onClick=${onClose}>Отмена</${Btn}></div></form></${Modal}>`
}
function Finish() {
  const app = useApp(), { layout, wear, viewer } = app, [room, setRoom] = useState(app.sel.room || layout.rooms[0].id), base = layout.rooms.find(r => r.id === room), now = { floor: base.floor || 'planks_oak', ...wear[room] }, put = o => app.setTryLook({ ...app.tryLook, [room]: { ...app.tryLook?.[room], ...o } })
  const Row = (title, list, key) => html`<div class="lab">${title}<div class="swatches" role="group" aria-label=${title}>${list.map(([id, name, color]) => html`<button type="button" key=${id} title=${name} aria-label=${name} aria-pressed=${now[key] === id} style=${`background:${color}`} onClick=${() => put({ [key]: id })}></button>`)}</div></div>`
  return html`<${Section} title="Отделка"><select aria-label="Комната для отделки" value=${room} onChange=${e => { setRoom(e.target.value); viewer.focus({ room: e.target.value }) }}>${layout.rooms.map(r => html`<option value=${r.id}>${r.label}</option>`)}</select>${Row('Стены', WALLS, 'wall')}${Row('Пол', FLOORS, 'floor')}</${Section}>`
}
export function Arrange({ draft }) {
  const app = useApp(), { inv, layout, viewer } = app, moved = Object.keys(draft.changes).length, painted = Object.entries(app.tryLook || {}).filter(([r, v]) => ['wall', 'floor'].some(k => v[k] && v[k] !== app.paint[r]?.[k])).length, changed = moved + painted, bad = Object.keys(draft.clashes).length, wait = useRef(null), now = () => ({ ...layout, furniture: layout.furniture.map(f => ({ ...f, ...draft.changes[f.id] })) })
  const f = layout.furniture.find(x => x.id === draft.pick), own = f && ownPlace(inv, f), parts = f ? [...(f.shelves || []), f.rail].filter(p => inv.places.has(p)) : [], inside = own && inv.places.has(own) ? contents(inv, own, true).length : 0, boxes = own && inv.places.has(own) ? childrenOf(inv, own).filter(p => !parts.includes(p.id)).length + parts.reduce((n, p) => n + childrenOf(inv, p).length, 0) : 0
  useEffect(() => { if (wait.current && layout.furniture.some(x => x.id === wait.current)) { viewer.pick(wait.current); wait.current = null } }, [layout])
  const open = body => app.setDialog({ type: 'custom', body }), drop = () => app.send([{ kind: 'furn.drop', furn: f.id }, ...[...parts, own].filter(p => inv.places.has(p)).map(place => ({ kind: 'place.retire', place }))], `${nameOf(f)}: больше нет в квартире`)
  return html`<${Panel} label="Расстановка" foot=${html`<${Btn} kind="main" class="big" disabled=${!changed || !!bad} onClick=${() => app.stopDraft('real')}>Так и стоит дома</${Btn}><div class="bar"><${Btn} class="grow" disabled=${!!bad || !changed && !app.variant && !app.look} onClick=${() => app.stopDraft('variant')}>${changed || !app.variant && !app.look ? 'Оставить вариантом' : 'Убрать вариант'}</${Btn}><${Btn} onClick=${() => app.stopDraft()}>${changed ? 'Отмена' : 'Готово'}</${Btn}></div>`}>
    <header><h2>Расстановка</h2><small>Потяните мебель мышью. Вещи поедут вместе с ней. Стены и пол меняются ниже.</small></header>
    ${f ? html`<div class=${`note ${draft.clashes[f.id] ? 'hot' : ''}`}><b>${nameOf(f)}</b><br />${sizeOf(f).map(cm).join(' × ')} см${draft.clashes[f.id] ? html`<br />${bump(layout, draft.clashes[f.id])}` : ''}<div class="choice"><${Btn} class="small" icon="turn" onClick=${() => viewer.rotatePick()}>Повернуть</${Btn}><${Btn} class="small" icon="edit" onClick=${() => open(close => html`<${EditPiece} piece=${f} now=${now} onClose=${close} />`)}>Изменить</${Btn}>${!inside && !boxes && html`<${Btn} class="small" icon="trash" onClick=${drop}>Убрать</${Btn}>`}</div>${inside || boxes ? html`<small>Чтобы убрать, сначала запишите, где теперь то, что внутри${inside ? `: ${things(inside)}` : ''}.</small>` : ''}</div>` : html`<div class="note">Пока ничего не выбрано.</div>`}
    <${Btn} icon="plus" class="big" onClick=${() => open(close => html`<${AddPiece} now=${now} onAdded=${id => { wait.current = id }} onClose=${close} />`)}>Добавить мебель</${Btn}>
    <${Finish} />
    ${!!changed && html`<${Section} title=${moved ? 'Сдвинуто' : 'Отделка изменена'} aside=${html`<button class="link" onClick=${app.resetDraft}>Как было</button>`}>${Object.keys(draft.changes).map(id => { const x = layout.furniture.find(q => q.id === id); return x && html`<button class="row" key=${id} onClick=${() => viewer.pick(id)}><span class="dot ${draft.clashes[id] ? 'lit' : ''}"></span><span><b>${nameOf(x)}</b>${draft.clashes[id] && html`<small>${bump(layout, draft.clashes[id])}</small>`}</span></button>` })}</${Section}>`}
    <p class="muted">«Так и стоит дома» запишет новые места. «Вариантом» покажет, как будет, но настоящее останется в записях.</p></${Panel}>`
}
