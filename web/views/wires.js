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
function Spare({ link }) {
  const app = useApp(), { inv, gear, open = [] } = app, original = inv.items.get(link.id)
  // Match the item editor's suggestions. Other free text needs manual review.
  const connectors = new Set(['usb-c', 'usb-a', 'micro-usb', 'lightning', 'hdmi', 'mini-hdmi', 'micro-hdmi', 'displayport', 'xlr', '3,5 мм', '6,3 мм', 'ethernet'])
  const pair = i => Array.isArray(i.ends) && i.ends.length === 2 && i.ends.every(e => typeof e === 'string' && connectors.has(e.trim().toLowerCase()))
  const list = spares(gear.links, [...inv.items.values()].filter(pair), link.id)
  if (!list) return html`<p class="muted">Чтобы подобрать запасной, <button class="link" onClick=${() => app.editItem(link.id)}>выберите разъёмы</button> этого провода из списка.</p>`
  if (!list.length) return html`<p class="muted">Запасного с такими же разъёмами в списке нет.</p>`
  const signal = value => typeof value === 'string' ? value.trim() : ''
  const affirmative = /^(?:video|audio|sound|data|power|charge|charging|charging only|power only|data only|ethernet|network|internet|видео|данные|заряд|звук|интернет)$/iu
  const known = value => value.split(/\s+(?:and|и)\s+|\s*[,;+&]\s*/iu).every(part => affirmative.test(part))
  const needed = signal(link.carries) || signal(original.carries)
  const length = cable => Number.isFinite(cable.lengthM) && cable.lengthM > 0 ? cable.lengthM : null
  const available = []
  for (const { id, short } of list) {
    const at = locate(inv, id), cable = inv.items.get(id), carries = signal(cable.carries)
    if (!at?.place || at.doubt || at.attached || at.kind === 'packed' || !inv.places.has(at.place)) continue
    if (open.some(t => !t.home && [...t.departed.values()].at(-1)?.took.includes(id))) continue
    let place = inv.places.get(at.place)
    while (place && place.type !== 'person') place = inv.places.get(place.parent)
    if (place) continue
    const conflict = short || !!(carries && (!known(carries) || (needed && needed !== carries)))
    available.push({ cable, at, carries, short, conflict })
  }
  if (!available.length) return html`<p class="muted">Запасной · нет</p>`
  const swap = (cable, carries) => {
    // Every log change invalidates the rendered projection, including a loan in another tab.
    app.store.sync()
    if (app.store.trouble === 'read') return app.say('Не удалось сверить записи. Замена не записана.', 'bad')
    if (app.store.view.inv !== inv) return app.say('Записи изменились. Проверьте замену ещё раз.', 'bad')
    // Record only this connection. Neither the destination nor the old signal is a new observation.
    const add = { kind: 'link.add', link: cable.id, from: link.from, to: link.to }
    if (carries && carries === signal(link.carries)) add.carries = carries
    if (length(cable)) add.lengthM = cable.lengthM
    if (app.send([{ kind: 'link.cut', link: link.id }, add], `Записано: ${cable.label} вместо «${original.label}». Сигнал не проверен. На схеме — пример отключения.`)) app.select({ item: cable.id })
  }
  return html`<div class="group"><h3>Запасной</h3>
    <div class="note warm">Проверьте разъёмы, сигнал и длину. <br />${original.label} · ${needed || '?'} · ${length(link) ?? length(original) ?? '?'} м</div>
    ${available.sort((a, b) => a.conflict - b.conflict).slice(0, 3).map(({ cable, at, carries, short, conflict }) => html`
      <div class="row" key=${cable.id}><span><b>${cable.label}</b><small>${app.path(at.place)}. Разъёмы те же${short ? ', но короче' : ''}.
        ${carries ? `Что передаёт: ${carries}.` : 'Что он передаёт, не записано: проверьте.'} ${length(cable) ? `${cable.lengthM} м` : 'Длина не записана.'}</small></span>
        ${conflict ? html`<button class="link" onClick=${() => app.editItem(cable.id)}>⚠ Изменить</button>` : html`<${Btn} class="small" title="Записать замену без проверки сигнала" onClick=${() => swap(cable, carries)}>Заменить</${Btn}>`}</div>`)}
  </div>`
}
function Charging() {
  const app = useApp(), { inv, gear, trip, now } = app, leg = trip && !trip.home ? currentLeg(trip) : null, need = leg ? new Set(due(trip, leg)) : null, all = [...inv.items.values()].filter(i => !i.retired && i.power?.hours), mine = need ? all.filter(i => need.has(i.id)) : all, other = need ? all.filter(i => !need.has(i.id)) : []
  const level = i => levelNow(gear, i, now)
  const left0 = trip && leg === trip.legs[0].id && trip.leaveAt ? (Date.parse(trip.leaveAt) - now) / 36e5 : 12, room = Math.max(0, left0), p = gear.chargers.length ? plan(mine.map(i => ({ id: i.id, hours: i.power.hours, level: level(i) })), gear.chargers.map(c => ({ id: c.id, channels: c.channels })), room) : null, span = Math.max(room, p?.ends || 1, 1) * 1.02, name = id => inv.items.get(id).label
  const Row = i => { const r = gear.readings.get(i.id), l = level(i), c = gear.charging.get(i.id), st = powerState(l == null ? null : { level: l }); return html`<div class="row" key=${i.id} style="flex-wrap:wrap;row-gap:5px"><${Icon} n="bolt" s=${16} /><span><b>${i.label}</b><small>${l == null ? 'заряд неизвестен' : `${c ? 'примерно ' : ''}${Math.round(l * 100)}%`}${c ? ' · стоит на зарядке' : r ? ` · ${when(r.at, now)}` : ''}</small></span><${Btn} class="small" kind="ghost" onClick=${() => app.setDialog({ type: 'custom', body: close => html`<${Level} item=${i} onClose=${close} />` })}>${st === 'unknown' ? 'Указать' : 'Обновить'}</${Btn}><div class="progress ${st === 'full' ? 'full' : ''}" style="flex-basis:100%"><i style=${`width:${(l || 0) * 100}%;${st === 'low' ? 'background:var(--hot)' : ''}`}></i></div></div>` }
  return html`<${Panel} label="Зарядка"><h2>${trip && leg ? 'Зарядить к выезду' : 'Зарядка'}</h2>
    ${!mine.length ? html`<${Empty}>${need ? 'В этой поездке нет вещей с аккумулятором.' : 'Укажите у вещи время полной зарядки, и она появится здесь.'}</${Empty}>` : html`${p && (left0 <= 0 ? html`<div class="note hot"><b>Время выезда прошло.</b> Поправьте его в поездке.</div>` : p.ready ? html`<div class="note good"><b>Успеваем.</b> ${p.ends ? `Всё будет готово к ${clock(now + p.ends * 36e5)}${trip?.leaveAt && leg ? `, выезд ${when(trip.leaveAt, now)}` : ''}.` : 'Всё уже заряжено.'}</div>` : html`<div class="note hot"><b>Не всё успеет.</b> ${p.jobs.filter(j => j.status === 'late').map(j => `${name(j.id)}: к выезду около ${Math.round(j.reach * 100)}%`).join('. ')}${p.jobs.some(j => j.status === 'late') ? '.' : ''}</div>`)}
      ${p && html`<${Section} title="Что за чем ставить"><div class="charge">${gear.chargers.flatMap(c => Array.from({ length: c.channels }, (_, k) => ({ c, k: k + 1 }))).map(({ c, k }) => { const jobs = p.jobs.filter(j => j.charger === c.id && j.channel === k), slim = j => (j.end - j.start) / span < 0.35; return html`<div class="track" title=${`${c.label}, гнездо ${k}`}>${jobs.map(j => html`<i class=${`${j.status === 'late' ? 'late' : j.unknown ? 'dim' : ''} ${slim(j) ? 'slim' : ''}`} style=${`left:${100 * j.start / span}%;width:${100 * (j.end - j.start) / span}%`} title=${`${name(j.id)}: ${hours(j.end - j.start)}`}>${slim(j) ? j === jobs.at(-1) && html`<span>${jobs.filter(slim).map(x => name(x.id)).join(', ')}</span>` : name(j.id)}</i>`)}${left0 > 0 && html`<u style=${`left:${100 * room / span}%`}></u>`}</div>` })}</div><small style="display:flex;justify-content:space-between"><span>сейчас</span><span>${trip?.leaveAt && leg ? `жёлтая черта: выезд ${left(trip.leaveAt, now)}` : 'ближайшие 12 часов'}</span></small></${Section}>`}
      <${Section} title="Уровень">${mine.map(Row)}</${Section}>`}
    ${!!other.length && html`<${Section} title="Не едут">${other.map(Row)}</${Section}>`}
    <${Section} title="Зарядные места" aside=${html`<button class="link" onClick=${() => app.setDialog({ type: 'custom', body: close => html`<${ChargerForm} onClose=${close} />` })}>Изменить</button>`}><p class="muted">${gear.chargers.map(c => `${c.label}: ${c.channels}`).join(', ') || 'Не указаны, поэтому план не построить.'}</p></${Section}></${Panel}>`
}
function Level({ item, onClose }) {
  const app = useApp(), r = app.gear.readings.get(item.id), c = app.gear.charging.has(item.id), [v, setV] = useState(Math.round((r?.level ?? 0.5) * 100)), say = `${item.label}: ${v}%`
  return html`<${Modal} title=${item.label} onClose=${onClose}><div class="form"><label>Сколько сейчас: ${v}%<input type="range" min="0" max="100" step="5" value=${v} onInput=${e => setV(+e.target.value)} /></label><div class="bar"><${Btn} kind="main" onClick=${() => { onClose(); app.send([{ kind: 'charge.reading', item: item.id, level: v / 100 }], say) }}>Записать</${Btn}><${Btn} icon="bolt" onClick=${() => { onClose(); app.send(c ? [{ kind: 'charge.reading', item: item.id, level: v / 100 }, { kind: 'charge.stop', item: item.id }] : [{ kind: 'charge.reading', item: item.id, level: v / 100 }, { kind: 'charge.start', item: item.id }], c ? `${say}, снято с зарядки` : `${say}, на зарядке`) }}>${c ? 'Снять с зарядки' : 'Поставить на зарядку'}</${Btn}></div></div></${Modal}>`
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
