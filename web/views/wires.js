// Two separate questions: what is connected to what, and what will be charged in time.
import { html, useApp, useEffect, useState, Icon, Btn, Section, Empty, Modal } from '../ui.js'
import { Panel } from './cards.js'
import { locate } from '../../inventory/index.js'
import { impact, levelNow, plan, portName, powerState, spares } from '../../equipment/index.js'
import { currentLeg, due } from '../../trips/index.js'
import { Assemble, Lay, Setups, apartEnds, dev, endName, lay, placeOf } from './setups.js'
import { hours, when, clock, left, lower } from '../format.js'

const PAINT = { ink: '#8fa0ff', yellow: '#ffc533', steel: '#c4c9cd', red: '#ff6a57', teal: '#3fc7b0', orange: '#ff8a4b' }
export function WiresView() {
  const app = useApp(), { inv, gear, viewer, sel, trip, now } = app, name = id => inv.items.get(id)?.label || id, color = (id, i) => { const c = inv.items.get(id)?.color; return c && c !== 'ink' && PAINT[c] || ['#6fc8ff', '#ff9f6b', '#b58cff', '#7ee08a', '#ffd35c'][i % 5] }
  const links = gear.links.map((l, i) => ({ ...l, paint: color(l.id, i) })), picked = links.find(l => l.id === sel.item) || null, fx = picked && impact(gear.links, picked.id)
  const near = picked || links[0], room = near && app.roomOf(locate(inv, dev(near.to))?.place)
  const place = id => placeOf(inv, id), apart = near ? apartEnds(inv, near) : [], setup = gear.setups.find(s => s.id === sel.setup) || null
  useEffect(() => { if (!viewer || setup) return; viewer.setLights(id => !room ? 0.7 : id === room ? 1 : 0.12); viewer.setCables(links.map(l => ({ id: l.id, from: dev(l.from), to: dev(l.to), color: l.paint, hot: picked?.id === l.id, dim: picked && picked.id !== l.id, path: l.route === 'wall' ? lay(app, l)?.wall?.path : null }))); if (room) { const at = locate(inv, dev(near.to))?.place; viewer.focus(at && !apart.length && place(dev(near.from)) === at ? { place: at } : picked && !apart.length && app.roomOf(place(dev(near.from))) !== room ? { all: true } : { room }) } return () => viewer.setCables(null) }, [viewer, inv, gear.links, picked?.id, room, !!setup])
  useEffect(() => { if (setup) return; const ends = [...new Set((picked ? [picked] : links).flatMap(l => [dev(l.from), dev(l.to)]))]; app.setTags(ends.map(id => ({ key: 'e-' + id, at: v => v.at.item(id), body: html`<div class="end" style="transform:translate(-50%,-150%)">${name(id)}</div>` }))) }, [inv, picked?.id, gear.links, !!setup])
  if (setup) return html`<${Assemble} key=${setup.id} setup=${setup} paint=${color} /><${Charging} />`
  return html`<${Panel} side="l" label="Подключения" foot=${html`<${Btn} icon="plus" onClick=${() => app.setDialog({ type: 'custom', body: close => html`<${LinkForm} onClose=${close} />` })}>Записать подключение</${Btn}>`}>
      <h2>Что с чем соединено</h2>${links.length ? html`<div class="group">${links.map(l => html`<button key=${l.id} class=${`row ${picked?.id === l.id ? 'on' : ''}`} onClick=${() => app.select(picked?.id === l.id ? {} : { item: l.id })}><i class="swatch" style=${`background:${l.paint}`}></i><span><b>${name(l.id)}</b><small>${endName(inv, l.from)} → ${endName(inv, l.to)}${l.carries ? ` · ${l.carries}` : ''}</small></span></button>`)}</div>` : html`<${Empty}>Пока ни одного подключения. Запишите первый провод: откуда, куда и что по нему идёт.</${Empty}>`}
      ${picked && html`<${Section} title=${`Если вынуть: ${name(picked.id)}`}>${fx.safe ? html`<div class="note good"><b>Ничего не прервётся.</b> По записанным подключениям есть другой путь или дальше ничего нет.</div>` : html`<div class="note hot">${fx.lost.map(x => html`<div><b>${name(x.to)}</b> потеряет сигнал от: ${lower(name(x.from))}.</div>`)}</div>`}<${Chain} links=${links} cut=${picked.id} name=${name} />${!!apart.length && html`<div class="note warm">Концы сейчас в разных местах: ${apart.map(id => `${name(id)}, ${app.path(place(id), 2) || 'неизвестно'}`).join('; ')}. Возможно, провод уже отключён.</div>`}${!apart.length && html`<${Lay} link=${picked} />`}<${Spare} link=${picked} /><div class="bar"><${Btn} class="small" onClick=${() => { app.select({}); app.send([{ kind: 'link.cut', link: picked.id }], `${name(picked.id)}: отключён`) }}>Записать, что отключили</${Btn}><${Btn} class="small" kind="ghost" icon="edit" onClick=${() => app.setDialog({ type: 'custom', body: close => html`<${LinkForm} link=${picked} onClose=${close} />` })}>Изменить</${Btn}></div><small>Сайт знает только записанные провода. Питание и сеть, которых тут нет, он не проверит.</small></${Section}>`}
      <${Setups} />
    </${Panel}><${Charging} />`
}
function Chain({ links, cut, name }) { // the path through the chosen cable, everything after it goes dark
  const l = links.find(x => x.id === cut), before = [], after = []; let at = dev(l.from), n = 0; for (let k; (k = links.find(x => dev(x.to) === at)) && n++ < 9;) { before.unshift(k); at = dev(k.from) } at = dev(l.to); for (let k; (k = links.find(x => dev(x.from) === at)) && n++ < 9;) { after.push(k); at = dev(k.to) }
  const all = [...before, l, ...after], pos = all.indexOf(l)
  return html`<div class="chain"><div class="dev">${name(dev(all[0].from))}</div>${all.map((k, i) => html`<div class=${`lk ${i === pos ? 'cut' : ''}`} style=${`--c:${k.paint}`}>${name(k.id)}${i === pos ? ', вынут' : ''}</div><div class=${`dev ${i >= pos ? 'off' : ''}`}>${name(dev(k.to))}${i >= pos ? html`<small style="color:inherit">нет сигнала</small>` : ''}</div>`)}</div>`
}
function Spare({ link }) { // what could take the place of this cable, with everything that is not known about it
  const app = useApp(), { inv, gear } = app, list = spares(gear.links, [...inv.items.values()], link.id), name = id => inv.items.get(id).label
  if (!list) return html`<p class="muted">Чтобы подобрать запасной, <button class="link" onClick=${() => app.editItem(link.id)}>укажите разъёмы</button> этого провода.</p>`
  if (!list.length) return html`<p class="muted">Запасного с такими же разъёмами в списке нет.</p>`
  return html`<div class="group"><h3>Запасной</h3>${list.slice(0, 3).map(s => html`<div class="row" key=${s.id}><span><b>${name(s.id)}</b><small>${app.path(locate(inv, s.id)?.place) || 'место неизвестно'}. Разъёмы те же${s.short ? ', но короче' : ''}.${s.unknown.includes('carries') ? ' Что он передаёт, не записано: проверьте.' : ` Передаёт: ${inv.items.get(s.id).carries}.`}${s.unknown.includes('length') ? ' Длина не записана.' : ''}</small></span><${Btn} class="small" onClick=${() => { if (app.send([{ kind: 'link.cut', link: link.id }, { kind: 'link.add', link: s.id, from: link.from, to: link.to, carries: link.carries, ...(inv.items.get(s.id).lengthM ? { lengthM: inv.items.get(s.id).lengthM } : {}) }, { kind: 'seen', item: s.id, place: locate(inv, link.to.split('.')[0])?.place || locate(inv, link.id)?.place, source: 'tap' }].filter(e => e.kind !== 'seen' || e.place), `${name(s.id)}: подключён вместо «${name(link.id)}»`)) app.select({ item: s.id }) }}>Заменить</${Btn}></div>`)}</div>`
}
function Charging() {
  const app = useApp(), { inv, gear, trip, now } = app, leg = trip && !trip.home ? currentLeg(trip) : null
  const need = leg ? new Set(due(trip, leg)) : null, all = [...inv.items.values()].filter(i => !i.retired && i.power)
  const mine = need ? all.filter(i => need.has(i.id)) : all, other = need ? all.filter(i => !need.has(i.id)) : []
  const departure = leg && leg === trip.legs[0].id && trip.leaveAt
  const left0 = departure ? (Date.parse(trip.leaveAt) - now) / 36e5 : 12, room = Math.max(0, left0)
  const p = plan(mine.map(i => ({ id: i.id, hours: i.power.hours, level: levelNow(gear, i) })), gear.chargers, room)
  const span = Math.max(room, p.ends, 1) * 1.02, name = id => inv.items.get(id).label
  const late = p.jobs.filter(j => j.status === 'late'), blocked = p.jobs.filter(j => j.status === 'no-charger'), untimed = p.jobs.filter(j => j.status === 'unknown-time')
  const timed = p.jobs.filter(j => j.end != null)
  const durationText = h => h < 1 / 60 ? 'меньше минуты' : hours(h)
  const Row = i => {
    const r = gear.readings.get(i.id), l = levelNow(gear, i), c = gear.charging.has(i.id), st = powerState(r)
    const hasTime = Number.isFinite(i.power.hours) && i.power.hours > 0
    const percent = l == null ? null : l === 1 ? 100 : Math.min(99.99, l * 100).toLocaleString('ru-RU', { maximumFractionDigits: 2 })
    return html`<div class="row" key=${i.id} style="flex-wrap:wrap;row-gap:5px"><${Icon} n="bolt" s=${16} />
      <span><b>${i.label}</b><small>${l == null ? 'заряд неизвестен' : `последняя запись: ${c && l > 0 && l < 1 ? 'примерно ' : ''}${percent}% · ${when(r.at, now)}`}${c ? ' · стоит на зарядке' : ''}${hasTime ? '' : ' · время зарядки неизвестно'}</small></span>
      <${Btn} class="small" kind="ghost" onClick=${() => app.setDialog({ type: 'custom', body: close => html`<${Level} item=${i} onClose=${close} />` })}>${st === 'unknown' ? 'Указать' : 'Обновить'}</${Btn}>
      <div class="progress ${st === 'full' ? 'full' : ''}" style="flex-basis:100%"><i style=${`width:${(l || 0) * 100}%;${st === 'low' && !c ? 'background:var(--hot)' : ''}`}></i></div></div>`
  }
  return html`<${Panel} label="Зарядка"><h2>${trip && leg ? 'Зарядить к выезду' : 'Зарядка'}</h2>
    ${!mine.length ? html`<${Empty}>${need ? 'В этой поездке нет вещей с аккумулятором.' : 'Укажите у вещи время полной зарядки, и она появится здесь.'}</${Empty}>` : html`${left0 <= 0 ? html`<div class="note hot"><b>Время выезда прошло.</b> Поправьте его в поездке.</div>`
        : html`<div class=${`note ${p.ready ? 'warm' : 'hot'}`}>
          ${!!late.length && html`<b>На зарядку может не хватить времени.</b> ${late.map(j => !j.unknown && departure ? `${name(j.id)}: к выезду около ${Math.min(99, Math.floor(j.reach * 100))}%` : name(j.id)).join(', ')}. `}
          ${!!blocked.length && html`Не указано подходящее зарядное место: ${blocked.map(j => name(j.id)).join(', ')}. `}
          ${!!untimed.length && html`Время зарядки неизвестно: ${untimed.map(j => name(j.id)).join(', ')}. `}
          ${p.ends > 0 && html`Время приблизительное · ${durationText(p.ends)}${p.ends >= 1 / 60 ? ` (${when(now + p.ends * 36e5, now)})` : ''}. `}
          ${timed.some(j => gear.charging.has(j.id)) && html`Прошедшее время зарядки не учтено. `}
          ${timed.some(j => j.unknown) && html`Заряд неизвестен, в плане заложен полный цикл. `}
          <b>${p.ends > 0 ? 'Проверьте заряд и совместимость.' : 'Проверьте заряд.'}</b>
        </div>`}
      ${p.ends > 0 && left0 > 0 && html`<${Section} title="Что за чем ставить"><div class="charge">${gear.chargers.flatMap(c => Array.from({ length: c.channels }, (_, k) => ({ c, k: k + 1 }))).map(({ c, k }) => { const jobs = p.jobs.filter(j => j.charger === c.id && j.channel === k), slim = j => (j.end - j.start) / span < 0.35; return html`<div class="track" title=${`${c.label}, гнездо ${k}`}>${jobs.map(j => html`<i class=${`${j.status === 'late' ? 'late' : j.unknown ? 'dim' : ''} ${slim(j) ? 'slim' : ''}`} style=${`left:${100 * j.start / span}%;width:${100 * (j.end - j.start) / span}%`} title=${`${name(j.id)}: ${durationText(j.end - j.start)}`}>${slim(j) ? j === jobs.at(-1) && html`<span>${jobs.filter(slim).map(x => name(x.id)).join(', ')}</span>` : name(j.id)}</i>`)}${left0 > 0 && html`<u style=${`left:${100 * room / span}%`}></u>`}</div>` })}</div><small style="display:flex;justify-content:space-between"><span>сейчас</span><span>${departure ? `жёлтая черта: выезд ${left(trip.leaveAt, now)}` : 'ближайшие 12 часов'}</span></small></${Section}>`}
      <${Section} title="Уровень">${mine.map(Row)}</${Section}>`}
    ${!!other.length && html`<${Section} title="Не едут">${other.map(Row)}</${Section}>`}
    <${Section} title="Зарядные места" aside=${html`<button class="link" onClick=${() => app.setDialog({ type: 'custom', body: close => html`<${ChargerForm} onClose=${close} />` })}>Изменить</button>`}><p class="muted">${gear.chargers.map(c => `${c.label}: ${c.channels}`).join(', ') || 'Не указаны, поэтому план не построить.'}</p></${Section}></${Panel}>`
}
function Level({ item, onClose }) {
  const app = useApp(), c = app.gear.charging.has(item.id), [v, setV] = useState(null)
  // The first stop means no new measurement. The next is a deliberate zero.
  const choose = e => {
    const value = e.target.value
    setV(value !== '' && Number.isInteger(+value) && +value >= 0 && +value <= 100 ? +value : null)
  }
  const valueText = v == null ? 'без нового замера' : `${v}%`
  const save = toggle => {
    if (!toggle && v == null) return
    const events = v == null ? [] : [{ kind: 'charge.reading', item: item.id, level: v / 100 }]
    if (toggle) events.push({ kind: c ? 'charge.stop' : 'charge.start', item: item.id })
    const say = item.label + (v == null ? '' : `: ${v}%`) + (toggle ? c ? ', снято с зарядки' : ', на зарядке' : '')
    if (app.send(events, say)) onClose()
  }
  return html`<${Modal} title=${item.label} onClose=${onClose}><div class="form">
    <label>Сколько сейчас: ${valueText}<input type="range" min="-1" max="100" step="1" value=${v ?? -1} aria-valuetext=${valueText} onInput=${choose} /></label>
    <div class="bar"><${Btn} kind="main" disabled=${v == null} onClick=${() => save(false)}>Записать</${Btn}><${Btn} icon="bolt" onClick=${() => save(true)}>${c ? 'Снять с зарядки' : 'Поставить на зарядку'}</${Btn}></div></div></${Modal}>`
}
function ChargerForm({ onClose }) {
  const app = useApp(), c = app.gear.chargers[0], [n, setN] = useState(c?.channels || 2)
  return html`<${Modal} title="Сколько вещей заряжается сразу?" onClose=${onClose}><form class="form" onSubmit=${e => { e.preventDefault(); onClose(); app.send([{ kind: 'charger.set', charger: c?.id || 'charger', label: c?.label || 'Зарядка', channels: Math.max(1, Math.min(12, +n || 1)) }], 'Зарядные места записаны') }}><label>Гнёзд одновременно<input type="number" min="1" max="12" value=${n} onInput=${e => setN(e.target.value)} /></label><div class="bar"><button class="btn main" type="submit">Сохранить</button><${Btn} onClick=${onClose}>Отмена</${Btn}></div></form></${Modal}>`
}
function LinkForm({ link, onClose }) {
  const app = useApp(), { inv, gear } = app, live = [...inv.items.values()].filter(i => !i.retired), cables = live.filter(i => i.look === 'cable' && (i.id === link?.id || !gear.links.some(l => l.id === i.id))), devices = live.filter(i => i.look !== 'cable'), [f, setF] = useState(link ? { cable: link.id, from: dev(link.from), to: dev(link.to), a: portName(link.from), b: portName(link.to), carries: link.carries || '', length: link.lengthM || '' } : { cable: cables[0]?.id || '', from: '', to: '', a: '', b: '', carries: 'видео', length: cables[0]?.lengthM || '' }), port = (id, p) => id + '.' + (p.trim().length > 1 ? p.trim() : 'a'), [error, setError] = useState(''), set = k => e => setF({ ...f, [k]: e.target.value })
  const save = e => { e.preventDefault(); if (!f.cable || !f.from || !f.to) return setError('Нужны провод и оба конца'); if (f.from === f.to) return setError('Концы должны быть разными'); if (app.send([{ kind: link ? 'link.edit' : 'link.add', link: f.cable, from: port(f.from, f.a), to: port(f.to, f.b), carries: f.carries.trim(), ...(+f.length > 0 ? { lengthM: +f.length } : link ? { lengthM: null } : {}) }], `${inv.items.get(f.cable).label}: ${link ? 'сохранено' : 'подключён'}`)) { onClose(); app.select({ item: f.cable }) } }
  const Pick = ({ k, list }) => html`<select value=${f[k]} onChange=${set(k)}><option value="">Выберите</option>${list.map(i => html`<option value=${i.id}>${i.label}</option>`)}</select>`
  return html`<${Modal} title=${link ? 'Правка подключения' : 'Записать подключение'} onClose=${onClose}><form class="form" onSubmit=${save}><label>Провод<select value=${f.cable} disabled=${!!link} onChange=${e => setF({ ...f, cable: e.target.value, length: inv.items.get(e.target.value)?.lengthM || '' })}><option value="">Выберите</option>${cables.map(i => html`<option value=${i.id}>${i.label}${i.ends || i.note ? ` (${i.ends ? i.ends.join(' и ') : i.note})` : ''}</option>`)}</select></label><div class="two"><label>Откуда идёт сигнал${Pick({ k: 'from', list: devices })}</label><label>Куда${Pick({ k: 'to', list: devices })}</label></div><div class="two"><label>В какой разъём<input value=${f.a} onInput=${set('a')} placeholder="Например, HDMI или порт 2" /></label><label>В какой разъём там<input value=${f.b} onInput=${set('b')} placeholder="USB-C слева" /></label></div><div class="two"><label>Что по нему идёт<input value=${f.carries} onInput=${set('carries')} placeholder="видео, звук, данные" /></label><label>Длина, м<input type="number" min="0" step="0.1" value=${f.length} onInput=${set('length')} placeholder="Если знаете" /></label></div>${!cables.length && html`<div class="note">Свободных проводов в списке нет. Добавьте провод как вещь с видом «Кабель».</div>`}${error && html`<div class="note hot" role="alert">${error}</div>`}<div class="bar"><button class="btn main" type="submit">${link ? 'Сохранить' : 'Записать'}</button><${Btn} onClick=${onClose}>Отмена</${Btn}></div></form></${Modal}>`
}
