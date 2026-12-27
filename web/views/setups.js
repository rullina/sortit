// How the cables lie, and setups: what was connected where, remembered so that it can be put together again.
import { html, useApp, useEffect, useState, Icon, Btn, Section, Modal } from '../ui.js'
import { Panel } from './cards.js'
import { askLabels } from './labels.js'
import { newId } from '../store.js'
import { locate } from '../../inventory/index.js'
import { assembly, parted, portName, saveSetup } from '../../equipment/index.js'
import { availableCable, connection, setupSpare } from '../../equipment/setup-spare.js'
import { together } from '../../trips/prepare.js'
import { pathLength } from '../../scene/plan.js'
import { count, num } from '../format.js'

export const dev = port => port.split('.')[0]
export const placeOf = (inv, id) => locate(inv, id)?.place ?? null
const open = (inv, p) => inv.places.get(p)?.type === 'surface' // on a desk, not on a shelf or in a bag
// such a cable is hardly still connected
export const apartEnds = (inv, l) => { const ends = [dev(l.from), dev(l.to)]; return together(inv, ...ends) ? [] : ends }
export const endName = (inv, port) => { const n = inv.items.get(dev(port))?.label || dev(port), p = portName(port); return p ? `${n}, ${p}` : n }

// two ways to lay a cable between where the devices stand in the model. Lengths are estimates
export function lay(app, l) {
  const v = app.viewer, ids = [dev(l.from), dev(l.to)]; if (!v || !ids.every(id => v.at.isExact(id))) return null
  const [p, q] = ids.map(id => v.at.item(id)), a = [p.x, p.z], b = [q.x, q.z], L = Math.hypot(p.x - q.x, p.z - q.z), run = app.run()
  if (L < 0.9 && Math.abs(p.y - q.y) < 0.25) return { near: true, length: L * 1.15 }
  const path = run(a, b), wall = path && [a, ...path, b]
  return { straight: { length: (L + p.y + q.y) * 1.05, open: run.open([a, b]), blocked: run.blocked([a, b]) }, wall: wall && { path: wall, length: (pathLength(wall) + p.y + q.y) * 1.05, open: run.open(wall) } }
}
export function Lay({ link }) {
  const app = useApp(), w = lay(app, link), name = app.inv.items.get(link.id)?.label || link.id; if (!w) return ''
  const now = w.near ? w : link.route === 'wall' && w.wall || w.straight, better = !w.near && w.wall && (w.straight.blocked || w.wall.open < w.straight.open - 0.3), spare = link.lengthM ? link.lengthM - now.length : null, set = route => () => app.send([{ kind: 'link.edit', link: link.id, route }], `${name}: ${route === 'wall' ? 'вдоль стен' : 'напрямую'}`)
  const Way = (id, title, o) => html`<button class="way" aria-pressed=${now === o} onClick=${set(id)}><b>${title}</b><span>${num(o.length)} м</span><small>${o.blocked ? 'сквозь стену' : o.open > 0.25 ? `${num(o.open)} м по проходу` : 'проход свободен'}</small></button>`
  return html`<${Section} title="Как лежит">${better || link.route === 'wall' && w.wall ? html`<div class="ways">${Way('straight', 'Напрямую', w.straight)}${Way('wall', 'Вдоль стен', w.wall)}</div>` : ''}
    <p class=${spare != null && spare < 0 ? 'note hot' : 'muted'}>${link.lengthM ? spare >= 0 ? `Провод ${num(link.lengthM)} м, нужно около ${num(now.length)} м. Запас ${num(spare)} м.` : `Провод ${num(link.lengthM)} м, нужно около ${num(now.length)} м. Так он не дотянется.` : `Нужно около ${num(now.length)} м. Длина этого провода не записана.`}</p>
    ${better && now === w.straight ? html`<p class="muted">${w.straight.blocked ? 'Напрямую мешает стена: нужно отверстие или другой путь.' : html`Провод лежит там, где ходят. Вдоль стен на проходе останется ${w.wall.open > 0.25 ? num(w.wall.open) + ' м' : 'почти ничего'}.`}</p>` : ''}</${Section}>`
}

const progress = (gear, s) => { const steps = assembly(s, gear.links); return [steps.filter(x => x.state === 'on').length, steps.length] }
export function Setups() {
  const app = useApp(), { gear } = app, list = gear.setups.filter(s => s.links.length && !(s.trip && (n => n[0] === n[1])(progress(gear, s)))); if (!list.length && !gear.links.length) return ''
  return html`<${Section} title="Схемы" aside=${!!gear.links.length && html`<button class="link" onClick=${() => app.setDialog({ type: 'custom', body: close => html`<${Remember} onClose=${close} />` })}>Запомнить, как сейчас</button>`}>${list.map(s => { const [a, b] = progress(gear, s); return html`<button class="row" key=${s.id} onClick=${() => app.select({ setup: s.id })}><${Icon} n="wire" s=${16} /><span><b>${s.label}</b><small>${a === b ? 'всё подключено' : `подключено ${a} из ${b}`}</small></span><${Icon} n="right" s=${16} /></button>` })}${!list.length && html`<p class="muted">Запомните, что куда воткнуто. После переезда или уборки сайт проведёт по шагам обратно.</p>`}<div class="bar"><${Btn} class="small" kind="ghost" icon="list" onClick=${() => askLabels(app, 'cable')}>Напечатать бирки</${Btn}></div></${Section}>`
}
function Remember({ onClose }) {
  const app = useApp(), { inv, gear } = app, [label, setLabel] = useState(gear.setups.some(s => s.label === 'Рабочее место') ? '' : 'Рабочее место'), [off, setOff] = useState(new Set()), list = gear.links.filter(l => !off.has(l.id)), twin = gear.setups.find(s => !s.trip && s.label.toLowerCase() === label.trim().toLowerCase())
  const save = e => { e.preventDefault(); if (!label.trim() || !list.length) return; onClose(); app.send([saveSetup(twin?.id || newId('setup'), label.trim(), list)], `Схема «${label.trim()}» запомнена`) }
  return html`<${Modal} title="Запомнить схему" onClose=${onClose}><form class="form" onSubmit=${save}><label>Название<input value=${label} onInput=${e => setLabel(e.target.value)} placeholder="Например, стол для стрима" /></label><div class="options">${gear.links.map(l => html`<label class="tick row" key=${l.id}><input type="checkbox" checked=${!off.has(l.id)} onChange=${() => { const s = new Set(off); s.has(l.id) ? s.delete(l.id) : s.add(l.id); setOff(s) }} /><span>${inv.items.get(l.id)?.label || l.id}<small>${endName(inv, l.from)} → ${endName(inv, l.to)}</small></span></label>`)}</div>${twin && html`<div class="note">Схема с таким названием уже есть. Она станет такой, как сейчас.</div>`}<div class="bar"><button class="btn main" type="submit" disabled=${!label.trim() || !list.length}>Запомнить</button><${Btn} onClick=${onClose}>Отмена</${Btn}></div></form></${Modal}>`
}
// one cable at a time, from the source to the last device. The scene shows the cable of the current step
export function Assemble({ setup, paint }) {
  const app = useApp(), { inv, gear, viewer } = app, steps = assembly(setup, gear.links), done = steps.filter(s => s.state === 'on').length, [pick, setPick] = useState(null), cur = steps.find(s => s.link === pick && s.state !== 'on') || steps.find(s => s.state !== 'on') || null, name = id => inv.items.get(id)?.label || id, room = cur && app.roomOf(placeOf(inv, dev(cur.to)) || placeOf(inv, dev(cur.from)))
  useEffect(() => { if (!viewer) return; viewer.setLights(id => !room ? 0.7 : id === room ? 1 : 0.12); viewer.setCables(steps.map((s, i) => ({ id: s.link, from: dev(s.from), to: dev(s.to), color: paint(s.link, i), hot: s === cur, dim: s !== cur && s.state !== 'on', path: s.route === 'wall' ? lay(app, { ...s, id: s.link })?.wall?.path : null }))); if (cur) viewer.focus(placeOf(inv, dev(cur.to)) ? { place: placeOf(inv, dev(cur.to)) } : { all: true }); return () => viewer.setCables(null) }, [viewer, inv, gear.links, cur?.link])
  useEffect(() => { app.setTags(cur ? [dev(cur.from), dev(cur.to)].map((id, i) => ({ key: 'e-' + id, at: v => v.at.item(id), body: html`<div class="end" style="transform:translate(-50%,-150%)">${endName(inv, i ? cur.to : cur.from)}</div>` })) : []) }, [inv, cur?.link])
  const available = s => availableCable(inv, s.link, app.trips)
  const details = x => [x.carries || '?', Number.isFinite(x.lengthM) && x.lengthM > 0 ? num(x.lengthM) + ' м' : '? м'].join(' · ')
  const dest = (id, to) => [to, inv.items.get(id)?.home].find(p => p && open(inv, p)) || null // where it must be to be plugged in
  const confirmed = new Set(steps.filter(s => s.state === 'on').map(s => s.by || s.link))
  const toReview = s => gear.links.filter(x => s.review?.includes(x.id) || x.id === s.link ||
    (!confirmed.has(x.id) && dev(x.from) === dev(s.from) && dev(x.to) === dev(s.to)))
  const step = s => {
    const cable = inv.items.get(s.link), l = locate(inv, s.link), to = placeOf(inv, dev(s.to)), away = [dev(s.from), dev(s.to)].filter(id => !open(inv, placeOf(inv, id))), gone = !available(s)
    const candidate = gone && s.state === 'off' && setupSpare(inv, gear.links, s, app.trips, steps.map(x => x.link))
    const other = candidate?.item
    const check = toReview(s)
    return html`<div class="step3"><p>${endName(inv, s.from)}<br />→ ${endName(inv, s.to)}</p><small>${s.state === 'busy' ? 'Этот провод сейчас записан в другом подключении.' : gone && (!l?.place || l.doubt) ? 'Где провод, неизвестно.' : gone ? app.path(l.place) : `Провод: ${app.path(l.place, 2) || app.path(l.place)}.`} · ${details({ ...s, lengthM: s.lengthM ?? cable?.lengthM })}</small>
      ${!!check.length && html`<div class="note warm"><b>Проверить разъёмы</b>
        ${check.map(x => html`<div key=${x.id}><button class="link" onClick=${() => app.select({ item: x.id })}>${name(x.id)} →</button>
          <small>${endName(inv, x.from)} → ${endName(inv, x.to)} · ${x.carries || '?'}</small></div>`)}
      </div>`}
      ${other && html`<div class="note ${candidate.matches ? '' : 'warm'}"><b>${other.label}</b> · Разъёмы те же<br />${details(other)}
        <small>${app.path(placeOf(inv, other.id))}</small>
        ${!candidate.matches && html`<button class="link" onClick=${() => app.editItem(other.id)}>Изменить</button>`}</div>`}
      ${away.map(id => html`<div class="banner note warm"><span>${name(id)}: ${app.path(placeOf(inv, id), 2) || 'место неизвестно'}.</span>${dest(id, to) && html`<${Btn} class="small" title=${`Записать: ${app.path(dest(id, to), 2)}`} onClick=${() => app.report([{ kind: 'seen', item: id, place: dest(id, to), source: 'tap' }])}>Уже на месте</${Btn}>`}</div>`)}
      <div class="choice">
        ${gone ? cable && !cable.retired && html`<${Btn} class="small" onClick=${() => app.select({ item: s.link }, true)}>${name(s.link)} →</${Btn}>` : html`<${Btn} class="small" kind="main" icon="check" onClick=${() => app.send([connection(s)], `${name(s.link)}: подключён`)}>${s.state === 'busy' ? 'Переключил сюда' : 'Записать подключение'}</${Btn}>`}
        ${candidate?.matches && html`<${Btn} class="small" kind="main" icon="check" onClick=${() => app.send([connection(s, other)], `${name(other.id)}: подключён`)}>Записать подключение: ${name(other.id)}</${Btn}>`}</div></div>` }
  const rest = steps.filter(s => s.state === 'off')
  const canConfirmAll = rest.length > 1 && rest.length + done === steps.length && rest.every(s => !toReview(s).length && available(s))
  return html`<${Panel} side="l" label=${setup.label} foot=${html`<div class="progress ${cur ? '' : 'full'}"><i style=${`width:${100 * done / steps.length}%`}></i></div>${canConfirmAll ? html`<${Btn} onClick=${() => app.send(rest.map(s => connection(s)), `${setup.label}: всё подключено`)}>Всё уже подключено</${Btn}>` : ''}<div class="bar"><${Btn} kind=${cur ? 'soft' : 'main'} class="grow" onClick=${() => app.select({})}>${cur ? 'Продолжить позже' : 'Готово'}</${Btn}><${Btn} icon="trash" onClick=${() => { app.select({}); app.send([{ kind: 'setup.drop', setup: setup.id }], `Схема «${setup.label}» забыта`) }}>Забыть</${Btn}></div>`}>
    <header><h2>${setup.label}</h2><small>${cur ? `${count(steps.length, 'провод', 'провода', 'проводов')}, по одному от источника. Подключено ${done}.` : 'Всё подключено, как было.'}</small></header>
    <div class="group">${steps.map((s, i) => html`<div key=${s.link}><button class=${`row ${s.state === 'on' ? 'done' : s === cur ? 'on' : ''}`} onClick=${() => setPick(s.link)}><span class="pip">${s.state === 'on' ? html`<${Icon} n="check" s=${14} />` : i + 1}</span><span><b>${name(s.by || s.link)}</b>${s !== cur && html`<small>${name(dev(s.from))} → ${name(dev(s.to))}</small>`}</span></button>${s === cur && step(s)}</div>`)}</div></${Panel}>`
}

// ---- a trip takes connected things away: remember the setup, write the cables down as pulled out
export const tripSetup = (gear, trip) => gear.setups.find(s => s.trip === trip.id) || null
export function unplug({ gear }, trip, links) {
  if (!links.length) return []; const was = tripSetup(gear, trip)?.links || [], ids = new Set(links.map(l => l.id))
  return [saveSetup('setup-' + trip.id, `До поездки «${trip.title}»`, [...was.filter(l => !ids.has(l.link)), ...links], { trip: trip.id }), ...links.map(l => ({ kind: 'link.cut', link: l.id }))]
}
export const leftPlugged = (app, trip, took) => unplug(app, trip, parted(app.gear.links, took))
export function Rejoin({ trip }) {
  const app = useApp(), s = tripSetup(app.gear, trip); if (!s) return ''; const [a, b] = progress(app.gear, s); if (a === b) return ''
  return html`<${Section} title="Подключить обратно"><button class="row" onClick=${() => { app.go('wires'); app.select({ setup: s.id }) }}><${Icon} n="wire" s=${16} /><span><b>${count(b - a, 'провод', 'провода', 'проводов')}</b><small>${s.links.map(l => app.inv.items.get(l.link)?.label || l.link).slice(0, 3).join(', ')}</small></span><${Icon} n="right" s=${16} /></button></${Section}>`
}
