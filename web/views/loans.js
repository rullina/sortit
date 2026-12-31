// Things that are with other people, and other people's things that are here.
import { html, useApp, useState, Modal, Btn, Section, More } from '../ui.js'
import { newId } from '../store.js'
import { locate } from '../../inventory/index.js'
import { placeOptions } from './dialogs.js'
import { guess, lookOf } from '../guess.js'
import { ItemRow } from './cards.js'
import { lower } from '../format.js'

const NEW = '+', ME = 'me' // the person who packs: things worn on a trip are not lent
export const peopleOf = inv => [...inv.places.values()].filter(p => p.type === 'person' && p.id !== ME)
export function loans(inv, now) { // [{ item, dir, who, due, late }], the most urgent first
  const names = new Map(peopleOf(inv).map(p => [p.id, p.label]))
  return [...inv.items.values()].filter(i => !i.retired).flatMap(i => { const at = names.get(locate(inv, i.id)?.place), due = i.due || null, x = { item: i.id, due, late: !!due && new Date(due) < now }; return i.owner ? [{ ...x, dir: 'in', who: i.owner }] : at ? [{ ...x, dir: 'out', who: at }] : [] }).sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9')))
}
const dayOf = t => new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }), input = t => t ? new Date(t).toLocaleDateString('sv') : ''
// people: names already added in the same batch of events
export function lendEvents(inv, { item, name, who, due = null, utterance, at }, people = new Map()) {
  const old = peopleOf(inv).find(p => lower(p.label) === lower(who))?.id || people.get(lower(who)), place = old || newId('who'), id = item || newId('i'); people.set(lower(who), place)
  return [...(old ? [] : [{ kind: 'place.add', place, parent: null, label: who, type: 'person', at }]), ...(item ? [] : [{ kind: 'item.add', item: id, label: name, ...guess(name), at }]), { kind: 'seen', item: id, place, source: 'tap', at, ...(utterance ? { utterance } : {}) }, { kind: 'item.edit', item: id, due, at }].map(e => { const { at: t, ...x } = e; return t ? e : x })
}
export function LoanDialog({ draft = {}, onClose }) { // draft comes from a phrase or from a thing's card
  const app = useApp(), { inv } = app, [f, setF] = useState({ dir: draft.dir || 'out', item: draft.item || (draft.name && !draft.options?.length ? NEW : ''), name: draft.name || '', who: draft.who || '', due: input(draft.due), place: '' }), [error, setError] = useState(''), set = k => e => setF({ ...f, [k]: e.target.value }), out = f.dir === 'out'
  const mine = [...inv.items.values()].filter(i => !i.retired && !i.owner).sort((a, b) => (draft.options || []).includes(b.id) - (draft.options || []).includes(a.id) || a.label.localeCompare(b.label, 'ru'))
  const save = e => {
    e.preventDefault(); const who = f.who.trim(), due = f.due ? new Date(f.due + 'T20:00').toISOString() : null; if (!who) return setError(out ? 'Кому отдали?' : 'Чья это вещь?')
    if (out) {
      if (!f.item) return setError('Какую вещь отдали?'); const label = inv.items.get(f.item)?.label || f.name.trim()
      if (app.send(lendEvents(inv, { item: f.item === NEW ? null : f.item, name: label, who, due, utterance: draft.utterance }), `${label}: отдано (${who})`)) onClose()
    } else {
      const label = f.name.trim(), item = newId('i'); if (!label) return setError('Как называется вещь?'); if ([...inv.items.values()].some(i => !i.retired && lower(i.label) === lower(label))) return setError(`«${label}» уже есть. Уточните название.`)
      if (app.send([{ kind: 'item.add', item, label, category: 'Чужое', look: lookOf(label), owner: who, due }, ...(f.place ? [{ kind: 'seen', item, place: f.place, source: 'tap' }] : [])], `${label}: записано, вернуть (${who})`)) onClose()
    }
  }
  return html`<${Modal} title=${out ? 'Отдать на время' : 'Взято у кого-то'} onClose=${onClose}><form class="form" onSubmit=${save}><div class="chips" role="group" aria-label="Направление"><button type="button" aria-pressed=${out} onClick=${() => setF({ ...f, dir: 'out' })}>Я отдаю</button><button type="button" aria-pressed=${!out} onClick=${() => setF({ ...f, dir: 'in' })}>Мне дали</button></div>
    ${out ? html`<label>Вещь<select value=${f.item} onChange=${set('item')}><option value="">Выберите</option>${out && f.name && html`<option value=${NEW}>Новая вещь: ${f.name}</option>`}${mine.map(i => html`<option value=${i.id}>${i.label}</option>`)}</select></label>` : html`<label>Вещь<input value=${f.name} onInput=${set('name')} placeholder="Например, дрель" /></label><label>Где теперь лежит<select value=${f.place} onChange=${set('place')}><option value="">Не указано</option>${placeOptions(app).map(o => html`<option value=${o.id}>${o.hint ? o.hint + ' · ' : ''}${o.label}</option>`)}</select></label>`}
    <div class="two"><label>${out ? 'Кому' : 'Чья'}<input list="people" value=${f.who} onInput=${set('who')} placeholder="Имя" /><datalist id="people">${peopleOf(inv).map(p => html`<option value=${p.label} />`)}</datalist></label><label>Вернуть до<input type="date" value=${f.due} onInput=${set('due')} /></label></div>
    ${error && html`<div class="note hot" role="alert">${error}</div>`}<div class="bar"><button class="btn main" type="submit">Записать</button><${Btn} onClick=${onClose}>Отмена</${Btn}></div></form></${Modal}>`
}
export const askLoan = (app, draft) => app.setDialog({ type: 'custom', body: close => html`<${LoanDialog} draft=${draft} onClose=${close} />` })
export function backHome(app, id) { // a lent thing returns to its shelf, or asks for one
  const i = app.inv.items.get(id), clear = () => app.send([{ kind: 'item.edit', item: id, due: null }]); if (i.home) app.send([{ kind: 'seen', item: id, place: i.home, source: 'tap' }, { kind: 'item.edit', item: id, due: null }], `${i.label}: снова дома, ${app.path(i.home)}`); else app.askPlace(id, null, clear)
}
export const giveBack = (app, id) => { const i = app.inv.items.get(id); return app.send([{ kind: 'item.retire', item: id }], `${i.label}: вернули (${i.owner})`) }
export function Loans({ always }) {
  const app = useApp(), { inv, now } = app, list = loans(inv, now); if (!list.length && !always) return ''
  return html`<${Section} title="Отдано и чужое" aside=${html`<button class="link" onClick=${() => askLoan(app, {})}>Записать</button>`}><${More} list=${list} row=${l => html`<${ItemRow} key=${l.item} id=${l.item} on=${l.late} sub=${`${l.dir === 'out' ? 'сейчас: ' : 'владелец: '}${l.who}${l.due ? `, ${l.late ? 'срок был' : 'до'} ${dayOf(l.due)}` : ''}`} act=${html`<${Btn} class="small" kind=${l.late ? 'main' : 'ghost'} onClick=${() => l.dir === 'out' ? backHome(app, l.item) : giveBack(app, l.item)}>${l.dir === 'out' ? 'Дома' : 'Вернули'}</${Btn}>`} />`} />${!list.length && html`<p class="muted">Все вещи у вас, чужих нет.</p>`}</${Section}>`
}
