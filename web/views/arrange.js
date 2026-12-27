// Where the furniture stands. Dragging is a draft. It becomes a fact, or a variant to look at, only by a button.
import { html, useApp, useEffect, useRef, useState, Modal, Btn, Icon, Section } from '../ui.js'
import { Panel } from './cards.js'
import { newId } from '../store.js'
import { contents, childrenOf } from '../../inventory/index.js'
import { collision, roomAt } from '../../scene/plan.js'
import { freeSpot } from '../../scene/arrange.js'
import { sizeOf } from '../../scene/furniture.js'
import { FLOORS, WALLS, finished, mergeFinish } from '../../scene/finish.js'
import { sameLook } from '../../scene/variants.js'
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
const Rename = ({ v, onClose }) => { // a name, or no such variant any more
  const app = useApp(), [name, setName] = useState(v.label), save = e => { e.preventDefault(); const label = name.trim(); if (label && app.send({ kind: 'variant.name', variant: v.id, label }, `${label}: сохранено`)) onClose() }
  return html`<${Modal} title="Вариант квартиры" onClose=${onClose}><form class="form" onSubmit=${save}><label>Название<input value=${name} onInput=${e => setName(e.target.value)} placeholder="Например, диван у окна" /></label><div class="bar"><button class="btn main" type="submit">Сохранить</button><${Btn} onClick=${onClose}>Отмена</${Btn}><span class="grow"></span><${Btn} kind="ghost" icon="trash" onClick=${() => { if (app.send({ kind: 'variant.drop', variant: v.id }, `${v.label}: удалён`)) { app.pickVariant(null); onClose() } }}>Удалить</${Btn}></div></form></${Modal}>`
}
// the same view of the home drawn once for every variant
function Side({ onPick, onClose }) {
  const app = useApp(), { viewer, home, paint } = app, [pics, setPics] = useState([]), all = [{ id: null, label: 'Как сейчас дома', moves: {}, looks: {} }, ...app.variants.values()], [busy, setBusy] = useState(true)
  useEffect(() => {
    let dead = false; const urls = [], back = app.draftNow()
    ;(async () => { viewer.pick(null); for (const v of all) { viewer.applyVariant(v.moves); viewer.setFinish(finished(home.layout, mergeFinish(paint, v.looks))); const url = URL.createObjectURL(await viewer.picture()); urls.push(url); if (dead) return; setPics([...urls]) } })().catch(() => app.say('Нарисовать все варианты не вышло', 'bad')).finally(() => { viewer.applyVariant(back.moves); viewer.setFinish(finished(home.layout, mergeFinish(paint, back.looks))); if (dead) urls.forEach(URL.revokeObjectURL); else setBusy(false) })
    return () => { dead = true; if (urls.length === all.length) urls.forEach(URL.revokeObjectURL) }
  }, [])
  const what = v => { const moved = Object.keys(v.moves).map(id => app.layout.furniture.find(f => f.id === id)).filter(Boolean).map(f => nameOf(f)), rooms = Object.keys(v.looks).map(r => app.layout.rooms.find(x => x.id === r)?.label).filter(Boolean); return [moved.length && `Стоит иначе: ${moved.join(', ')}`, rooms.length && `Отделка: ${rooms.join(', ')}`].filter(Boolean).join('. ') || (v.id ? 'Ничем не отличается' : 'По записям') }
  return html`<${Modal} title="Варианты рядом" wide onClose=${onClose}><div class="sides">${all.map((v, i) => html`<figure key=${v.id || 'now'}><div>${pics[i] ? html`<img src=${pics[i]} alt=${v.label} />` : html`<span class="muted">Рисую…</span>`}</div><figcaption><b>${v.label}</b><small>${what(v)}</small><${Btn} class="small" disabled=${busy} onClick=${() => onPick(v.id)}>Показать</${Btn}></figcaption></figure>`)}</div></${Modal}>`
}
// Review the same place changes makeReal would write. Cancel gets initial keyboard focus.
function ReviewMoves({ log, state, rows, onClose }) {
  const app = useApp(), v = app.variants.get(app.showing)
  const confirm = () => {
    onClose()
    app.store.sync()
    if (app.store.log !== log || !app.viewer || !app.draft || !sameLook(app.draftNow(), state) || Object.keys(app.viewer.draftState().clashes).length) {
      return app.say('Расстановка изменилась. Проверьте ещё раз.', 'bad')
    }
    app.makeReal()
  }
  return html`<${Modal} title="Так и стоит дома?" onClose=${onClose}><div class="form">
    <p>«Так и стоит дома» запишет новые места мебели вместе с содержимым.</p>
    ${rows.map(({ id, name, detail }) => html`<div class="note" key=${id}><b>${name}</b>${detail && html`<br />${detail}`}</div>`)}
    ${Object.keys(state.looks).length > 0 && html`<p>Отделка: ${Object.keys(state.looks).map(id => app.inv.places.get(id)?.label || id).join(', ')}</p>`}
    ${v && html`<p>Вариант «${v.label}» будет удалён.</p>`}
    <div class="bar"><${Btn} onClick=${onClose}>Отмена</${Btn}><${Btn} kind="main" onClick=${confirm}>Так и стоит дома</${Btn}></div>
  </div></${Modal}>`
}
export function Arrange({ draft }) {
  const app = useApp(), { inv, layout, viewer, variants, showing } = app, state = { moves: draft.changes, looks: app.draftNow().looks }, moved = Object.keys(draft.changes).length, painted = Object.keys(state.looks).length, bad = Object.keys(draft.clashes).length, wait = useRef(null), now = () => ({ ...layout, furniture: layout.furniture.map(f => ({ ...f, ...draft.changes[f.id] })) })
  // a variant may hold what has meanwhile become true at home: that is not a change
  const v = variants.get(showing), dirty = !sameLook(state, v && { moves: Object.fromEntries(Object.entries(v.moves).filter(([id, m]) => { const f = layout.furniture.find(x => x.id === id); return f && !sameLook({ moves: { a: f } }, { moves: { a: m } }) })), looks: Object.fromEntries(Object.entries(v.looks).filter(([r, l]) => ['wall', 'floor'].some(k => l[k] && l[k] !== app.paint[r]?.[k]))) }), differs = moved + painted > 0
  const f = layout.furniture.find(x => x.id === draft.pick), own = f && ownPlace(inv, f), parts = f ? [...(f.shelves || []), f.rail].filter(p => inv.places.has(p)) : [], inside = own && inv.places.has(own) ? contents(inv, own, true).length : 0, boxes = own && inv.places.has(own) ? childrenOf(inv, own).filter(p => !parts.includes(p.id)).length + parts.reduce((n, p) => n + childrenOf(inv, p).length, 0) : 0
  useEffect(() => { if (wait.current && layout.furniture.some(x => x.id === wait.current)) { viewer.pick(wait.current); wait.current = null } }, [layout])
  const open = body => app.setDialog({ type: 'custom', body }), drop = () => app.send([{ kind: 'furn.drop', furn: f.id }, ...[...parts, own].filter(p => inv.places.has(p)).map(place => ({ kind: 'place.retire', place }))], `${nameOf(f)}: больше нет в квартире`)
  const moves = new Map(draftEvents(app, state.moves).filter(e => e.kind === 'place.move').map(e => [e.place, e.to]))
  const rows = layout.furniture.filter(x => draft.changes[x.id]).map(x => {
    const place = ownPlace(inv, x), to = moves.get(place)
    const from = to && inv.places.get(app.roomOf(place))?.label
    const detail = to && `${from || '?'} → ${inv.places.get(to).label} · ${things(contents(inv, place, true).length)}`
    return { id: x.id, name: nameOf(x), detail }
  })
  const adopt = () => {
    if (!moves.size) return app.makeReal()
    const log = app.store.log
    open(close => html`<${ReviewMoves} log=${log} state=${state} rows=${rows} onClose=${close} />`)
  }
  // going to another variant never drops what was just moved without a word
  const show = id => dirty ? open(close => html`<${Modal} title="Сохранить то, что сдвинуто?" onClose=${close}><div class="form"><div class="bar"><${Btn} kind="main" disabled=${!!bad} onClick=${() => { if (app.saveVariant()) { close(); app.pickVariant(id) } }}>${v ? `Сохранить в «${v.label}»` : 'Сохранить новым вариантом'}</${Btn}><${Btn} onClick=${() => { close(); app.pickVariant(id) }}>Не сохранять</${Btn}></div></div></${Modal}>`) : app.pickVariant(id)
  return html`<${Panel} label="Расстановка" foot=${html`
    ${dirty ? html`<div class="bar"><${Btn} kind="main" class="grow" disabled=${!!bad} onClick=${() => app.saveVariant()}>${v ? 'Сохранить вариант' : 'Оставить вариантом'}</${Btn}><${Btn} onClick=${app.stopDraft}>Отмена</${Btn}></div>${v && html`<button class="link" disabled=${!!bad} onClick=${() => app.saveVariant(true)}>Сохранить отдельным вариантом</button>`}` : html`<${Btn} kind="main" class="big" onClick=${app.stopDraft}>Готово</${Btn}>`}
    <${Btn} class="big" disabled=${!differs || !!bad} onClick=${adopt} aria-haspopup=${moves.size ? 'dialog' : undefined}>Так и стоит дома</${Btn}>`}>
    <header><h2>Расстановка</h2><small>Потяните мебель мышью. Вариант только покажет, как будет. Вещи и записи останутся на своих местах.</small></header>
    ${!!variants.size && html`<${Section} title="Варианты" aside=${html`<button class="link" disabled=${dirty} title=${dirty ? 'Сначала сохраните или отмените' : ''} onClick=${() => open(close => html`<${Side} onPick=${id => { close(); app.pickVariant(id) }} onClose=${close} />`)}>Рядом</button>`}><div class="chips"><button aria-pressed=${!v} onClick=${() => show(null)}>Как сейчас</button>${[...variants.values()].map(x => html`<button key=${x.id} aria-pressed=${x.id === showing} onClick=${() => x.id === showing && !dirty ? open(close => html`<${Rename} v=${x} onClose=${close} />`) : show(x.id)}>${x.label}${x.id === showing ? html` <${Icon} n="edit" s=${12} />` : ''}</button>`)}</div></${Section}>`}
    ${f ? html`<div class=${`note ${draft.clashes[f.id] ? 'hot' : ''}`}><b>${nameOf(f)}</b><br />${sizeOf(f).map(cm).join(' × ')} см${draft.clashes[f.id] ? html`<br />${bump(layout, draft.clashes[f.id])}` : ''}<div class="choice"><${Btn} class="small" icon="turn" onClick=${() => viewer.rotatePick()}>Повернуть</${Btn}><${Btn} class="small" icon="edit" onClick=${() => open(close => html`<${EditPiece} piece=${f} now=${now} onClose=${close} />`)}>Изменить</${Btn}>${!inside && !boxes && html`<${Btn} class="small" icon="trash" onClick=${drop}>Убрать</${Btn}>`}</div>${inside || boxes ? html`<small>Чтобы убрать, сначала запишите, где теперь то, что внутри${inside ? `: ${things(inside)}` : ''}.</small>` : ''}</div>` : ''}
    ${!!moved && html`<${Section} title="Стоит иначе, чем дома">${rows.map(({ id, name, detail }) => html`<button class="row" key=${id} onClick=${() => viewer.pick(id)}><span class="dot ${draft.clashes[id] ? 'lit' : ''}"></span><span><b>${name}</b>${draft.clashes[id] ? html`<small>${bump(layout, draft.clashes[id])}</small>` : detail && html`<small>${detail}</small>`}</span></button>`)}</${Section}>`}
    ${dirty && html`<button class="link" onClick=${app.resetDraft}>Как было</button>`}
    <${Btn} icon="plus" class="big" onClick=${() => open(close => html`<${AddPiece} now=${now} onAdded=${id => { wait.current = id }} onClose=${close} />`)}>Добавить мебель</${Btn}>
    <${Finish} />
    <p class="muted">«Так и стоит дома» запишет новые места.${v && differs && ` Вариант «${v.label}» будет удалён.`}</p></${Panel}>`
}
