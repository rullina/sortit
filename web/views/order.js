// Order without guilt: pick the minutes you have, check one zone, keep homes honest.
import { html, useApp, useEffect, useState, Icon, Btn, Section, Empty, Modal, More } from '../ui.js'
import { Panel, ItemRow } from './cards.js'
import { newId } from '../store.js'
import { placeOptions } from './dialogs.js'
import { Loans } from './loans.js'
import { contents, locate, within } from '../../inventory/index.js'
import { dueTasks, session, nextZone, strays, homeHints, service } from '../../care/index.js'
import { Shopping } from './supplies.js'
import { laundry, dryAt } from '../../care/clothes.js'
import { HOWTO } from '../../care/howto.js'
import { count, when, things, lower } from '../format.js'

const WHY = { 'never-seen': 'место не записано', 'not-found': 'в прошлый раз не нашли', old: 'давно не видели', coarse: 'полка не названа' }
const SIDES = [['spots', 'Места'], ['buy', 'Покупки'], ['wash', 'Стирка'], ['gear', 'Техника']]
export function OrderView() {
  const app = useApp(), { inv, care, viewer, now, trip } = app, iso = new Date(now).toISOString(), [min, setMin] = useState(10), [zone, setZone] = useState(null), [side, setSide] = useState('spots'), tasks = dueTasks(care, iso), todo = session(care, iso, min), rest = tasks.filter(t => !todo.some(x => x.id === t.id))
  const zones = [...inv.places.values()].filter(p => p.type === 'cabinet' || p.type === 'surface').map(p => p.id), next = nextZone(inv, care, zones, iso), at = zone || null, room = app.roomOf(at || next?.zone), rooms = new Set([...todo.map(t => app.roomOf(t.zone)), room])
  const away = strays(inv, p => inv.places.get(p)?.type === 'person' || trip?.bag && within(inv, p, trip.bag)), hints = homeHints(inv, p => p !== trip?.bag && !['bag', 'person'].includes(inv.places.get(p)?.type)), key = [...rooms].join()
  useEffect(() => { viewer && viewer.setLights(id => at ? (id === room ? 1.15 : 0.14) : rooms.has(id) ? 1 : 0.14) }, [viewer, key, at])
  useEffect(() => { if (viewer && at) { viewer.highlight({ place: at }); viewer.focus({ place: at }); return () => { viewer.highlight(null); viewer.focus({ all: true }) } } }, [viewer, at])
  const Task = (t, on) => html`<div class="row" key=${t.id}><button class="pip" style="padding:0" aria-label=${`Сделано: ${t.label}`} onClick=${() => app.send([{ kind: 'care.done', task: t.id }], `${t.label}: сделано`)}></button><span><b>${t.label}</b><small>${[t.minutes && `${t.minutes} мин`, inv.places.get(t.zone)?.label, t.due ? t.last ? `прошлый раз ${when(t.last, now)}` : 'ещё не делали' : `через ${count(Math.max(1, -t.overdue), 'день', 'дня', 'дней')}`].filter(Boolean).join(' · ')}</small>${on && t.how && html`<small>${t.how}</small>`}${on && t.howto && html`<${How} id=${t.howto} />`}</span><button class="mini" aria-label=${`Изменить: ${t.label}`} onClick=${() => form(t)}><${Icon} n="edit" s=${15} /></button></div>`
  const form = t => app.setDialog({ type: 'custom', body: close => html`<${TaskForm} task=${t} onClose=${close} />` })
  const wet = laundry(inv, app.clothes), counts = { buy: app.supplies.list.filter(s => s.low).length + app.supplies.wants.length, wash: wet.worn.length + wet.wash.length }
  const gear = () => [...care.devices.values()].map(d => { const s = service(d); return html`<${Section} title=${d.label}>${s.step === 'identify model' ? html`<div class="note">Точная модель неизвестна, поэтому советов по обслуживанию и смазке нет. Обычно наклейка на раме снизу.</div><${Btn} icon="edit" onClick=${() => app.setDialog({ type: 'custom', body: close => html`<${Device} device=${d} onClose=${close} />` })}>Записать модель</${Btn}>` : s.step === 'find manual' ? html`<div class="note"><b>${d.model}.</b> Следующий шаг: инструкция именно к этой модели. До неё сайт ничего не назначает.</div><${Btn} icon="edit" onClick=${() => app.setDialog({ type: 'custom', body: close => html`<${Device} device=${d} onClose=${close} />` })}>Исправить модель</${Btn}>` : html`<p>${d.model}</p>`}</${Section}>` })
  return html`<${Panel} side="l" label="Дела" foot=${html`<${Btn} icon="plus" onClick=${() => form(null)}>Новое дело</${Btn}>`}><h2>Сколько есть времени?</h2><div class="chips" role="group" aria-label="Минуты">${[2, 10, 30].map(m => html`<button aria-pressed=${min === m} onClick=${() => setMin(m)}>${m} минут${m === 2 ? 'ы' : ''}</button>`)}</div>
      ${todo.length ? html`<div class="group">${todo.map(t => Task(t, true))}</div>` : !tasks.length ? html`<div class="note"><b>Дел пока нет.</b> Начните с готовых: пыль у техники, пол, бельё.</div>` : html`<div class="note good"><b>На это время ничего не нужно.</b>${tasks.some(t => t.due) ? ' Остались только дела подлиннее.' : ' Можно отдыхать.'}</div>`}
      <small>Пропуски не копятся: дело остаётся одним делом.</small>${!!rest.length && html`<${Section} title="Позже или дольше">${rest.map(t => Task(t))}</${Section}>`}</${Panel}>
    <${Panel} label="Проверка мест">${at && inv.places.has(at) ? html`<${ZoneCheck} id=${at} onDone=${() => setZone(null)} />` : html`<div class="chips four" role="group" aria-label="Что показать">${SIDES.filter(([id]) => id !== 'gear' || care.devices.size).map(([id, name]) => html`<button key=${id} aria-pressed=${side === id} onClick=${() => setSide(id)}>${name}${counts[id] ? html` <b class="few">${counts[id]}</b>` : ''}</button>`)}</div>${side === 'buy' ? html`<${Shopping} />` : side === 'wash' ? html`<${Laundry} />` : side === 'gear' ? gear() : html`
      ${next ? html`<${Section} title="Одно место на сегодня"><p class="path">${app.path(next.zone)}<small>${things(next.things.length)} под вопросом: ${next.things.slice(0, 3).map(t => `${lower(inv.items.get(t.item).label)} (${WHY[t.why]})`).join(', ')}</small></p><${Btn} kind="main" class="big" icon="search" onClick=${() => setZone(next.zone)}>Проверить</${Btn}></${Section}>` : ![...inv.items.values()].some(i => !i.retired) ? html`<div class="note"><b>Проверять пока нечего.</b> Вещи появятся после первого обхода.</div>` : html`<div class="note good"><b>Все записи свежие.</b> Проверять нечего.</div>`}
      ${!!hints.length && html`<${Section} title="Кажется, у вещи новый дом"><${More} list=${hints} n=${3} row=${h => { const i = inv.items.get(h.item); return html`<div class="note" key=${h.item}><b>${i.label}</b>: уже ${count(h.count, 'раз', 'раза', 'раз')} здесь, ${app.path(h.place)}.<div class="choice"><${Btn} class="small" kind="main" onClick=${() => app.send([{ kind: 'item.edit', item: h.item, home: h.place }], `${i.label}: новое постоянное место`)}>Сделать домом</${Btn}><${Btn} class="small" onClick=${() => app.report([{ kind: 'seen', item: h.item, place: i.home, source: 'tap' }])}>Вернуть</${Btn}></div></div>` }} /></${Section}>`}
      <${Section} title="Не на своём месте" aside=${away.length > 1 && html`<button class="link" onClick=${() => app.report(away.map(id => ({ kind: 'seen', item: id, place: inv.items.get(id).home, source: 'tap' })), `Вернулись на места: ${things(away.length)}`)}>Все на местах</button>`}>${away.length ? html`<${More} list=${away} row=${id => html`<${ItemRow} key=${id} id=${id} sub=${`${app.path(locate(inv, id).place)} → ${app.path(inv.items.get(id).home)}`} act=${html`<${Btn} class="small" kind="ghost" onClick=${() => app.report([{ kind: 'seen', item: id, place: inv.items.get(id).home, source: 'tap' }])}>Вернуть</${Btn}>`} />`} />` : html`<${Empty}>Всё по местам.</${Empty}>`}</${Section}>
      <${Loans} always /><${Section} title="Записать всё заново"><p class="muted">Полка за полкой, с любого места. Годится и для первого раза, и после долгого перерыва.</p><${Btn} icon="pin" onClick=${app.startRound}>Обойти квартиру</${Btn}></${Section}>`}`}</${Panel}>`
}
function How({ id }) { // the technique, opened only when wanted
  const h = HOWTO.find(x => x.id === id), [open, setOpen] = useState(false); if (!h) return ''
  return html`<button class="link" aria-expanded=${open} onClick=${() => setOpen(!open)}>${open ? 'Свернуть' : 'Как делать'}</button>${open && html`<ol class="how">${h.steps.map(s => html`<li>${s}</li>`)}</ol><small>${h.why}${h.src && html` Источник: <a href=${h.src[1]} target="_blank" rel="noopener">${h.src[0]}</a>.`}</small>`}`
}
function Laundry() {
  const app = useApp(), { inv, clothes, now } = app, { worn, wash } = laundry(inv, clothes)
  if (!worn.length && !wash.length) return html`<div class="note good"><b>Всё чистое.</b> Надетое попадёт сюда вечером.</div>`
  const total = id => inv.items.get(id).count || 1, units = id => clothes.get(id).n ?? total(id)
  const label = id => inv.items.get(id).label + (total(id) > 1 || units(id) > 1 ? ` × ${units(id)}` : '')
  // A sighting locates the entire group. Drying a subset cannot locate the other units.
  const home = id => units(id) === total(id) && inv.places.has(inv.items.get(id).home) && inv.items.get(id).home
  const finish = (ids, returned) => app.send(ids.flatMap(item => [
    { kind: 'cloth.set', item, state: 'clean' },
    ...(returned && home(item) ? [{ kind: 'seen', item, place: home(item), source: 'tap' }] : [])
  ]), `${returned ? 'Чистое на местах' : 'Сухое'}: ${ids.map(label).join(', ')}`)
  const row = item => {
    const name = label(item), n = units(item), place = home(item), eta = dryAt(clothes.get(item))
    return html`<div class="row" key=${item}><span><b>${name}</b>
      <small>${eta > now ? `Высохнет примерно ${when(eta, now)}` : 'Проверьте, высохло ли'}${place ? ` · ${app.path(place) || inv.places.get(place).label}` : ''}</small>
      <div class="choice">
        ${n > 1 && html`<${Btn} class="small" aria-label=${`Сухое +1: ${name}`} onClick=${() => app.send([{ kind: 'cloth.set', item, state: 'wash', n: n - 1 }], `Сухое +1: ${name}`)}>Сухое +1</${Btn}>`}
        <${Btn} class="small" aria-label=${`Сухое: ${name}`} onClick=${() => finish([item], false)}>Сухое${n > 1 ? ` × ${n}` : ''}</${Btn}>
        ${place && html`<${Btn} class="small" kind="ghost" aria-label=${`Сухое, разложил: ${name}`} onClick=${() => finish([item], true)}>Сухое, разложил</${Btn}>`}
      </div></span></div>`
  }
  return html`<${Section} title="Стирка">
    ${!!worn.length && html`<p>${worn.map(label).join(', ')}</p><${Btn} onClick=${() => app.send(worn.map(item => ({ kind: 'cloth.set', item, state: 'wash', ...(clothes.get(item).n ? { n: clothes.get(item).n } : {}) })), `Стирается: ${things(worn.length)}`)}>Запустил стирку</${Btn}>`}
    ${!!wash.length && html`<p>Стирается и сохнет:</p><div class="group">${wash.map(row)}</div>
      ${wash.length > 1 && wash.every(home) && html`<${Btn} icon="check" onClick=${() => finish(wash, true)}>Всё сухое, разложил по местам</${Btn}>`}`}
  </${Section}>`
}
function ZoneCheck({ id, onDone }) { // the person looks and answers, one thing at a time
  const app = useApp(), { inv, now } = app, [all] = useState(() => contents(inv, id, true).filter(i => !locate(inv, i.id).attached).map(i => i.id)), [ans, setAns] = useState({}), list = all.filter(i => inv.items.has(i) && locate(inv, i)), done = list.filter(i => i in ans).length
  const say = (item, ok) => { const l = locate(inv, item); if (app.send([ok ? { kind: 'seen', item, place: l.place, source: 'check' } : { kind: 'absent', item, place: l.place, source: 'check' }])) setAns({ ...ans, [item]: ok }) }
  return html`<header style="display:flex"><span class="grow"><h2>${inv.places.get(id).label}</h2><small>${done} из ${list.length}</small></span><button class="mini" aria-label="Закрыть проверку" onClick=${onDone}><${Icon} n="x" /></button></header><div class="progress ${done === list.length ? 'full' : ''}"><i style=${`width:${100 * done / Math.max(1, list.length)}%`}></i></div>
    <div class="group">${list.map(i => html`<div class=${`row ${ans[i] === true ? 'done' : ans[i] === false ? 'lost' : ''}`} key=${i}><span class="pip">${i in ans && html`<${Icon} n=${ans[i] ? 'check' : 'x'} s=${13} />`}</span><span><b>${inv.items.get(i).label}</b><small>${ans[i] === false ? 'не нашли, напомню на обзоре' : app.path(locate(inv, i).place, 3) || app.path(locate(inv, i).place)}</small></span>${!(i in ans) && html`<${Btn} class="small" onClick=${() => say(i, true)}>Тут</${Btn}><${Btn} class="small" kind="ghost" onClick=${() => say(i, false)}>Нет</${Btn}>`}</div>`)}</div>
    ${!list.length && html`<${Empty}>По записям здесь пусто. Если что-то лежит, добавьте это через строку сверху.</${Empty}>`}
    <${Btn} kind=${done === list.length ? 'main' : 'soft'} class="big" onClick=${() => { if (done === list.length) app.send([{ kind: 'zone.checked', zone: id }], `${inv.places.get(id).label}: проверено`); onDone() }}>${done === list.length ? 'Готово' : 'Закончить позже'}</${Btn}>`
}
function TaskForm({ task, onClose }) {
  const app = useApp(), [f, setF] = useState({ label: task?.label || '', zone: task?.zone || '', days: task?.days || 7, minutes: task?.minutes || 10, how: task?.how || '', howto: task?.howto || null }), [error, setError] = useState(''), set = k => e => setF({ ...f, [k]: e.target.value })
  const save = e => { e.preventDefault(); if (!f.label.trim()) return setError('Назовите дело'); if (app.send([{ kind: task ? 'care.edit' : 'care.task', task: task?.id || newId('t'), label: f.label.trim(), zone: f.zone || null, days: Math.max(1, +f.days || 7), minutes: Math.max(1, +f.minutes || 5), how: f.how.trim(), howto: f.howto }], `${f.label.trim()}: сохранено`)) onClose() }
  return html`<${Modal} title=${task ? 'Изменить дело' : 'Новое дело'} onClose=${onClose}><form class="form" onSubmit=${save}>${!task && html`<div class="lab">Готовые дела с подсказкой<div class="chips">${HOWTO.filter(h => ![...app.care.tasks.values()].some(t => t.howto === h.id)).map(h => html`<button type="button" key=${h.id} aria-pressed=${f.howto === h.id} onClick=${() => setF({ ...f, label: h.label, days: h.days, minutes: h.minutes, howto: h.id, zone: app.layout.rooms.find(r => h.room?.test(r.label))?.id || '' })}>${h.label}</button>`)}</div></div>`}<label>Что сделать<input value=${f.label} onInput=${set('label')} placeholder="Протереть стол" /></label>${f.howto && html`<${How} id=${f.howto} />`}<label>Где<select value=${f.zone} onChange=${set('zone')}><option value="">Во всей квартире</option>${placeOptions(app, p => p.type !== 'shelf' && p.type !== 'pocket').map(o => html`<option value=${o.id}>${o.hint ? o.hint + ' · ' : ''}${o.label}</option>`)}</select></label><div class="two"><label>Раз в сколько дней<input type="number" min="1" value=${f.days} onInput=${set('days')} /></label><label>Сколько минут<input type="number" min="1" value=${f.minutes} onInput=${set('minutes')} /></label></div><label>Как именно<input value=${f.how} onInput=${set('how')} /></label>${error && html`<div class="note hot" role="alert">${error}</div>`}<div class="bar"><button class="btn main" type="submit">Сохранить</button><${Btn} onClick=${onClose}>Отмена</${Btn}>${task && html`<span class="grow"></span><${Btn} kind="ghost" icon="trash" onClick=${() => { onClose(); app.send([{ kind: 'care.drop', task: task.id }], `${task.label}: больше не напоминаю`) }}>Убрать</${Btn}>`}</div></form></${Modal}>`
}
function Device({ device, onClose }) {
  const app = useApp(), [v, setV] = useState(device.model || '')
  return html`<${Modal} title=${`${device.label}: модель`} onClose=${onClose}><form class="form" onSubmit=${e => { e.preventDefault(); if (v.trim()) { onClose(); app.send([{ kind: 'device.set', device: device.id, model: v.trim() }], 'Модель записана') } }}><label>Точно как на наклейке<input value=${v} onInput=${e => setV(e.target.value)} /></label><div class="bar"><button class="btn main" type="submit">Записать</button><${Btn} onClick=${onClose}>Отмена</${Btn}></div></form></${Modal}>`
}
