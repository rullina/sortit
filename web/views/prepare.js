// The way to the door, by the clock: what to start, until when, and what will not make it.
import { unplug } from './setups.js'
import { html, useApp, Icon, Btn, Modal } from '../ui.js'
import { prepare, chargePlan, conflicts } from '../../trips/prepare.js'
import { currentLeg, due } from '../../trips/index.js'
import { cleanCount, dryAt, wearable, DRY_HOURS } from '../../care/clothes.js'
import { clock, count, lower, things, when } from '../format.js'

export const isLate = (inv, trip) => m => trip.wear.has(m.item) || !!inv.items.get(m.item)?.last
// clothes of the trip that cannot be put on yet
export const notClean = (app, trip, id) => { const i = app.inv.items.get(id), s = app.clothes.get(id); return wearable(i) && s && s.state !== 'clean' && cleanCount(app.clothes, i) < (trip.qty[id] || 1) ? s : null }
export function prepFor(app, trip) {
  const { inv, gear, now } = app, leg = currentLeg(trip); if (!trip.leaveAt || leg !== trip.legs[0].id) return null
  const need = due(trip, leg).map(id => inv.items.get(id)).filter(Boolean), rest = Math.max(0, (Date.parse(trip.leaveAt) - now) / 36e5), not = need.map(i => [i.id, notClean(app, trip, i.id)]).filter(x => x[1])
  return prepare(inv, trip, { now, links: gear.links, late: isLate(inv, trip), on: new Set(gear.charging.keys()),
    charge: chargePlan(need.filter(i => !trip.settled.has(i.id)), gear, rest),
    wash: { dirty: not.filter(x => x[1].state === 'worn').map(x => x[0]), washing: not.filter(x => x[1].state === 'wash').map(([id, s]) => [id, dryAt(s)]), hours: DRY_HOURS.wash + DRY_HOURS.dry } })
}
const TITLES = { charge: 'Поставить на зарядку', short: 'На зарядку может не хватить времени', verify: 'Проверить заряд', wash: 'Постирать и высушить', wet: 'Может не высохнуть', unplug: 'Отсоединить провода', pick: 'Собрать по комнатам', last: 'Взять в последний момент' }
const title = s => s.waiting ? 'Что за чем ставить' : s.id === 'wash' && s.late ? 'Не успеет высохнуть' : TITLES[s.id]
const until = (s, now) => s.id === 'short' || s.id === 'wet' || s.id === 'wash' && s.late ? '' : s.by <= now ? 'пора' : `до ${new Date(s.by).toDateString() === new Date(now).toDateString() ? clock(s.by) : when(s.by, now)}`

export function NextStep({ trip }) {
  const app = useApp(), p = prepFor(app, trip), clash = conflicts(trip, app.trips.values()), open = () => app.setDialog({ type: 'custom', body: close => html`<${Schedule} id=${trip.id} onClose=${close} />` }), name = id => app.inv.items.get(id)?.label || id
  return html`${clash.map(c => html`<div class="note hot" key=${c.trip}><b>${c.gone ? 'Уже в поездке' : 'В это же время'}: ${c.title}.</b> ${[c.bag && 'Нужна та же сумка', c.items.length && `${c.items.length > 1 ? 'Те же вещи' : 'Та же вещь'}: ${c.items.slice(0, 4).map(name).join(', ')}${c.items.length > 4 ? ` и ещё ${c.items.length - 4}` : ''}`].filter(Boolean).join('. ')}.</div>`)}
    ${p?.next && html`<button class=${`row next ${p.late ? 'late' : ''}`} onClick=${open}><${Icon} n=${p.next.late ? 'warn' : 'clock'} s=${17} /><span><b>${title(p.next)}</b><small>${[until(p.next, app.now), p.next.id === 'pick' ? things(p.next.items.length) : p.next.items.slice(0, 3).map(name).join(', ')].filter(Boolean).join(' · ')}</small></span><span class="n">план</span></button>`}`
}
function Schedule({ id, onClose }) {
  const app = useApp(), { inv, now } = app, trip = app.trips.get(id), p = trip && prepFor(app, trip), name = i => inv.items.get(i)?.label || i
  if (!p) return html`<${Modal} title="План по времени" onClose=${onClose}><p class="muted">Этот выезд уже начался или у него нет времени.</p></${Modal}>`
  const mark = (s, state, text) => app.send(s.items.map(item => ({ kind: 'cloth.set', item, state })), text), back = trip.need, spare = [...inv.items.values()].filter(i => !i.retired && ['charger', 'bank'].includes(i.look) && !back.includes(i.id)).slice(0, 2)
  const wires = () => { onClose(); app.go('wires') }
  const rows = p.steps.flatMap(s => s.id === 'charge' ? s.queue.map(j => ({ id: s.id, ...j })) : s).sort((a, b) => a.by - b.by)
  const start = item => {
    app.store?.sync()
    if (app.store && app.store.view.gear !== app.gear) return app.say?.('Список изменился. Проверьте его перед выездом ещё раз.', 'bad')
    app.send([{ kind: 'charge.start', item }], `На зарядке: ${name(item)}`)
  }
  const verify = { 'no-charger': 'не указано подходящее зарядное место', 'unknown-time': 'время зарядки неизвестно', 'in-time': 'проверьте показание перед выездом' }
  const backup = () => html`<small>Если берёте запасную зарядку, проверьте совместимость.</small>${spare.length > 0 && html`<div class="choice">${spare.map(i => html`<${Btn} class="small" icon="plus" onClick=${() => app.send([{ kind: 'trip.need', trip: id, item: i.id }], `${i.label}: в списке поездки`)}>Взять: ${lower(i.label)}</${Btn}>`)}</div>`}`
  const body = s => ({
    charge: () => html`<small>${name(s.item)}.${s.unknown ? ` Заряд неизвестен: ${name(s.item)}. В плане заложен полный цикл.` : ''} Проверьте совместимость.</small><div class="choice">${!s.waiting && html`<${Btn} class="small" icon="bolt" aria-label=${`Поставлено: ${name(s.item)}`} onClick=${() => start(s.item)}>Поставлено</${Btn}>`}<${Btn} class="small" kind="ghost" onClick=${wires}>Что за чем</${Btn}></div>`,
    short: () => html`<small>${s.short.map(x => `${name(x.id)}: ${x.reach == null ? 'заряд неизвестен' : `по последнему замеру к выезду около ${Math.floor(x.reach * 100)}%`}`).join('. ')}.</small><div class="choice"><${Btn} class="small" kind="ghost" onClick=${wires}>Уточнить заряд</${Btn}></div>${backup()}`,
    verify: () => html`<small>${s.jobs.map(j => `${name(j.id)}: ${j.unknown ? 'заряд неизвестен, ' : ''}${verify[j.status]}`).join('. ')}.</small><div class="choice"><${Btn} class="small" kind="ghost" onClick=${wires}>Проверить в разделе «Провода»</${Btn}></div>${s.late && !p.steps.some(step => step.id === 'short') && backup()}`,
    wash: () => html`<small>${s.items.map(name).join(', ')}. Стирка и сушка вместе займут примерно ${DRY_HOURS.wash + DRY_HOURS.dry} ч.${s.late ? ' Замену, если она есть, предложит список поездки.' : ''}</small><div class="choice"><${Btn} class="small" onClick=${() => mark(s, 'wash', 'Записал: стирается')}>Уже стирается</${Btn}><${Btn} class="small" kind="ghost" onClick=${() => mark(s, 'clean', 'Записал: чистое')}>Уже чистое</${Btn}></div>`,
    wet: () => html`<small>${s.items.map(name).join(', ')}. Стирка началась поздно, сушка занимает примерно ${DRY_HOURS.dry} ч.</small><div class="choice"><${Btn} class="small" onClick=${() => mark(s, 'clean', 'Записал: высохло')}>Уже сухое</${Btn}></div>`,
    unplug: () => html`<small>${s.items.map(name).join(', ')}. Эти вещи сейчас подключены. Сайт запомнит, что куда было воткнуто, и после поездки поможет собрать обратно.</small><div class="choice"><${Btn} class="small" onClick=${() => app.send(unplug(app, trip, app.gear.links.filter(l => s.items.includes(l.id))), 'Отключено. Схема запомнена')}>Отсоединено</${Btn}><${Btn} class="small" kind="ghost" onClick=${() => { onClose(); app.go('wires'); app.select({ item: s.items[0] }) }}>Показать провода</${Btn}></div>`,
    pick: () => html`<small>${things(s.items.length)}, около ${count(s.minutes, 'минуты', 'минут', 'минут')}.</small>`,
    last: () => html`<small>${s.items.map(name).join(', ')}.</small>`
  })[s.id]()
  return html`<${Modal} title=${`${trip.title}: план по времени`} onClose=${onClose}><ol class="times">${rows.map(s => html`<li key=${s.item ? s.id + ":" + s.item : s.id} class=${s.late ? 'late' : ''}><time>${until(s, now) || '!'}</time><div><b>${title(s)}</b>${body(s)}</div></li>`)}<li class="go"><time>${clock(p.leave)}</time><div><b>Выезд</b><small>${p.leave < now ? 'Время уже прошло. Поправьте его в поездке.' : when(p.leave, now)}</small></div></li></ol><p class="muted">Время приблизительное: полторы минуты на вещь, десять минут на последний круг.</p></${Modal}>`
}
