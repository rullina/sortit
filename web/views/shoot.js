// A shoot planned at home: where the person, the camera and the lights would stand, and what the lens would see.
// It is a plan. Things are written down as brought only by a button.
import { html, useApp, useEffect, useMemo, useRef, useState, Modal, Btn, Icon, Section } from '../ui.js'
import { Panel, ItemRow } from './cards.js'
import { when } from '../format.js'
import { newId } from '../store.js'
import { locate } from '../../inventory/index.js'
import { powerState } from '../../equipment/index.js'
import { LENSES, advice, addLight, frame, sizeName, suggest } from '../../scene/shoot.js'
import { roomAt, area } from '../../scene/plan.js'

const num = (v, d = 1) => v.toFixed(d).replace('.', ','), ofLook = (inv, look) => [...inv.items.values()].filter(i => !i.retired && i.look === look)
const linked = (inv, plan) => { // the first lamps get the lights that are written down in this home
  const free = ofLook(inv, 'light').map(i => i.id), cam = ofLook(inv, 'camera')[0]; return { ...plan, cam: { ...plan.cam, item: plan.cam.item || cam?.id || null }, lights: plan.lights.map(l => ({ ...l, item: l.item || free.shift() || null })) }
}
export function startPlan(app) {
  const { sel, layout, inv } = app, picked = sel.room || app.roomOf(sel.place || (sel.item && locate(inv, sel.item)?.place)), room = picked || [...layout.rooms].sort((a, b) => area(b) - area(a))[0].id
  return { id: null, title: '', plan: linked(inv, suggest(layout, room)), pick: null, dirty: false }
}
const Slide = ({ name, value, show, set, ...p }) => html`<label class="slide">${name}<input type="range" value=${value} onInput=${e => set(+e.target.value)} ...${p} /><b>${show}</b></label>`
const Pills = ({ label, value, options, set }) => html`<div class="pillset" role="group" aria-label=${label}>${options.map(([v, n]) => html`<button type="button" class="btn soft small" key=${v} aria-pressed=${v === value} onClick=${() => set(v)}>${n}</button>`)}</div>`
function words(app, plan, a) {
  const f = app.layout.furniture.find(x => x.id === a.by), thing = f ? (f.label || app.path(f.place || f.shelves?.[0]) || 'мебель').toLowerCase() : 'стена', n = plan.lights.findIndex(l => l.id === a.on) + 1, who = a.on === 'cam' ? 'Камера' : a.on === 'subject' ? 'Герой' : `Свет ${n}`
  return { stands: `${who}: место занято (${thing}).`, blocked: a.on === 'cam' ? `Героя не видно, мешает ${thing}.` : `${who} не достаёт до героя, мешает ${thing}.`, front: `Героя частично закрывает ${thing}.`, close: 'Камера ближе 70 см: лицо исказится.', seen: `${who} попадает в кадр.`, window: 'За героем окно: днём лицо уйдёт в тень.', wall: `До фона ${num(a.d || 0)} м: на стене будет тень. Отодвиньте героя.` }[a.what]
}
function SaveDialog({ onClose }) {
  const { shoot, setShoot, send, layout } = useApp(), [title, setTitle] = useState(shoot.title || `Съёмка: ${(layout.rooms.find(r => r.id === roomAt(layout, ...shoot.plan.subject.pos))?.label || 'дома').toLowerCase()}`)
  const save = e => { e.preventDefault(); const t = title.trim(), id = shoot.id || newId('sh'); if (t && send([{ kind: 'shoot.save', shoot: id, title: t, plan: shoot.plan }], `${t}: план сохранён`)) { setShoot({ ...shoot, id, title: t, dirty: false }); onClose() } }
  return html`<${Modal} title="Сохранить план" onClose=${onClose}><form class="form" onSubmit=${save}><label>Название<input value=${title} onInput=${e => setTitle(e.target.value)} /></label><div class="bar"><button class="btn main" type="submit">Сохранить</button><${Btn} onClick=${onClose}>Отмена</${Btn}></div></form></${Modal}>`
}
export function Shoot() {
  const app = useApp(), { inv, layout, viewer, shoot, setShoot, gear } = app, { plan, pick, through } = shoot, canvas = useRef(), room = roomAt(layout, ...plan.subject.pos), f = frame(plan)
  const edit = next => setShoot(s => ({ ...s, dirty: true, plan: { ...s.plan, ...next } })), cam = c => edit({ cam: { ...plan.cam, ...c } }), light = (id, l) => edit({ lights: plan.lights.map(x => x.id === id ? { ...x, ...l } : x) }), again = (r, pose = plan.subject.pose) => edit({ ...linked(inv, suggest(layout, r, { pose, lens: plan.cam.lens })), items: plan.items })
  const bad = useMemo(() => advice(layout, plan), [layout, plan])
  useEffect(() => { viewer.setShoot(plan, pick) }, [viewer, plan, pick])
  useEffect(() => { viewer.setThrough(!!through) }, [viewer, !!through])
  useEffect(() => { viewer.setPreview(through ? null : canvas.current); return () => viewer.setPreview(null) }, [viewer, !!through])
  useEffect(() => { viewer.setLights(id => id === room && plan.lamp ? 1 : 0); if (!through) viewer.focus({ room }) }, [viewer, room, plan.lamp, !!through])
  const free = ofLook(inv, 'light'), cameras = ofLook(inv, 'camera'), need = [...new Set([plan.cam.item, ...plan.lights.map(l => l.item), ...plan.items])].filter(Boolean)
  const extra = [...inv.items.values()].filter(i => !i.retired && !need.includes(i.id)).sort((a, b) => /съём|свет|звук/i.test(b.category || '') - /съём|свет|звук/i.test(a.category || '') || a.label.localeCompare(b.label))
  const unavailable = id => `${inv.items.get(id)?.label || id} · Этой вещи больше нет в списке`
  const Link = (value, list, set, none) => (list.length > 0 || !!value) && html`<select aria-label=${none} value=${value || ''} onChange=${e => set(e.target.value || null)}><option value="">${none}</option>${value && (!inv.items.has(value) || inv.items.get(value).retired) && html`<option disabled value=${value}>${unavailable(value)}</option>`}${list.map(i => html`<option value=${i.id}>${i.label}</option>`)}</select>`
  const bring = id => {
    const item = inv.items.get(id)
    if (!item || item.retired) return html`<div key=${id} class="note warm">${unavailable(id)}</div>`
    const l = locate(inv, id), here = !!room && !l?.attached && !l?.doubt && l?.place === room
    const place = l?.doubt ? `Там не нашли · ${app.path(l.doubt.place)}` : here ? 'уже здесь' : app.path(l?.place) || 'место неизвестно'
    const reading = gear.readings.get(id), charging = gear.charging.has(id)
    const state = Number.isFinite(reading?.level) && reading.level >= 0 && reading.level <= 1 ? powerState(reading) : 'unknown'
    const measured = state === 'unknown' ? 'заряд неизвестен' : `${Math.round(reading.level * 100)}% · ${when(reading.at, app.now)}`
    const charge = !item.power ? '' : charging ? `стоит на зарядке · ${measured}` : state === 'unknown' || state === 'full' ? measured : 'зарядите'
    const confirm = () => app.send([{ kind: 'seen', item: id, place: room, source: 'tap' }], `${item.label}: ${app.path(room, 0)}`)
    return html`<${ItemRow} key=${id} id=${id} sub=${[place, charge].filter(Boolean).join(' · ')} act=${here ? html`<${Icon} n=${item.power && (charging || state !== 'full') ? 'bolt' : 'check'} />` : html`<${Btn} class="small" kind="ghost" disabled=${!room} onClick=${confirm}>Принёс</${Btn}>`} />`
  }
  return html`<${Panel} label="План съёмки" foot=${html`<div class="bar"><${Btn} kind="main" class="grow" disabled=${!shoot.dirty && !!shoot.id} onClick=${() => app.setDialog({ type: 'custom', body: close => html`<${SaveDialog} onClose=${close} />` })}>${shoot.id && !shoot.dirty ? 'Сохранено' : 'Сохранить план'}</${Btn}><${Btn} onClick=${app.stopShoot}>Закрыть</${Btn}></div>`}>
    <header><h2>${shoot.title || 'План съёмки'}</h2><small>Двигайте героя, камеру и свет мышью. Сами вещи остаются на местах.</small></header>
    ${through ? html`<${Btn} icon="undo" class="big" onClick=${() => setShoot({ ...shoot, through: false })}>Вернуться к комнате</${Btn}><${Btn} icon="save" class="big" onClick=${app.picture}>Сохранить кадр картинкой</${Btn}>` : html`<button class="shot" title="Открыть кадр крупно" onClick=${() => setShoot({ ...shoot, through: true })}><canvas ref=${canvas} width="640" height="360" aria-label="Что видит камера"></canvas><span>Открыть кадр</span></button>`}
    <p class="muted">${plan.cam.lens} мм, до героя ${num(f.dist)} м, ${sizeName(f.h)}. Ширина кадра ${num(f.w)} м.</p>
    ${bad.length ? html`<div class="note hot" role="status">${bad.map(a => html`<div>${words(app, plan, a)}</div>`)}</div>` : html`<div class="note good">Кадр чистый: ничего не мешает.</div>`}
    <${Section} title="Сцена" aside=${html`<button class="link" onClick=${() => again(room)}>Расставить за меня</button>`}>
      <select aria-label="Комната" value=${room} onChange=${e => again(e.target.value)}>${layout.rooms.map(r => html`<option value=${r.id}>${r.label}</option>`)}</select>
      <${Pills} label="Герой" value=${plan.subject.pose} options=${[['stand', 'Стоит'], ['sit', 'Сидит']]} set=${pose => edit({ subject: { ...plan.subject, pose }, cam: { ...plan.cam, height: pose === 'sit' ? 1.2 : 1.6 } })} />
      <label class="tick"><input type="checkbox" checked=${plan.lamp} onChange=${e => edit({ lamp: e.target.checked })} />Свет в комнате включён</label></${Section}>
    <${Section} title="Камера"><${Pills} label="Объектив" value=${plan.cam.lens} options=${LENSES.map(l => [l, l + ' мм'])} set=${lens => cam({ lens })} />
      <${Slide} name="Высота" value=${plan.cam.height} show=${num(plan.cam.height, 2) + ' м'} set=${height => cam({ height })} min="0.4" max="2.2" step="0.05" />${Link(plan.cam.item, cameras, item => cam({ item }), 'Камера не выбрана')}</${Section}>
    <${Section} title="Свет" aside=${plan.lights.length < 4 && html`<button class="link" onClick=${() => { const l = addLight(layout, plan), item = free.find(i => !plan.lights.some(q => q.item === i.id))?.id || null; setShoot({ ...shoot, dirty: true, pick: l.id, plan: { ...plan, lights: [...plan.lights, { ...l, item }] } }) }}>Добавить</button>`}>
      ${plan.lights.map((l, i) => html`<div key=${l.id} class=${`lampcard ${pick === l.id ? 'on' : ''}`} onPointerDown=${() => pick !== l.id && setShoot(s => ({ ...s, pick: l.id }))}><header><${Icon} n="lamp" s=${16} /><b>Свет ${i + 1}</b><button class="mini" aria-label=${`Убрать свет ${i + 1}`} onClick=${() => setShoot({ ...shoot, dirty: true, pick: null, plan: { ...plan, lights: plan.lights.filter(x => x !== l) } })}><${Icon} n="x" s=${15} /></button></header>
        <${Slide} name="Яркость" value=${l.power} show=${Math.round(l.power * 100) + '%'} set=${power => light(l.id, { power })} min="0" max="1" step="0.05" /><${Slide} name="Высота" value=${l.height} show=${num(l.height, 2) + ' м'} set=${height => light(l.id, { height })} min="0.6" max="2.3" step="0.05" />
        <${Pills} label="Оттенок" value=${l.tone} options=${[['day', 'Дневной'], ['warm', 'Тёплый']]} set=${tone => light(l.id, { tone })} />${Link(l.item, free, item => light(l.id, { item }), 'Какая лампа, не выбрано')}</div>`)}
      ${!plan.lights.length && html`<p class="muted">Без отдельного света. Останется только свет в комнате.</p>`}</${Section}>
    <${Section} title="Что принести">
      ${need.map(bring)}
      <select aria-label="Добавить вещь" value="" onChange=${e => e.target.value && edit({ items: [...plan.items, e.target.value] })}><option value="">Добавить вещь к списку</option>${extra.map(i => html`<option value=${i.id}>${i.label}</option>`)}</select></${Section}>
    ${shoot.id && html`<${Btn} icon="trash" onClick=${() => { if (app.send([{ kind: 'shoot.drop', shoot: shoot.id }], `${shoot.title}: план удалён`)) app.stopShoot() }}>Удалить план</${Btn}>`}</${Panel}>`
}
