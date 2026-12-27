// Things lent and borrowed, including their returns in the same inventory log.
import { html, useApp, useState, useMemo, Modal, Btn, Section, More, Picker } from '../ui.js'
import { chain, locate } from '../../inventory/index.js'
import { placeOptions } from './dialogs.js'
import { when } from '../format.js'
import { peopleOf, loans, loanNames, nameKey, lendEvents, borrowEvents, loanContext, currentLoanContext, checkLoanContext, returnEvents, loanHistory } from '../loan-history.js'
export { peopleOf, loans, lendEvents }

const dayOf = t => new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
const input = t => t ? new Date(t).toLocaleDateString('sv') : ''
const deadline = l => l.due ? ', ' + (l.late ? 'срок был' : 'до') + ' ' + dayOf(l.due) : ''
const destinations = app => placeOptions(app, p => p.type !== 'person')
const changed = 'Записи изменились. Проверьте их и повторите действие.'

function focusWarning(form) {
  const doc = form?.ownerDocument
  if (doc && doc.activeElement === doc.body) form.querySelector('button')?.focus({ preventScroll: true })
}
const staleDialog = onClose => html`<${Modal} title="Отдано и чужое" onClose=${onClose}>
  <form class="form" ref=${focusWarning} onSubmit=${e => e.preventDefault()}>
    <p class="note hot" role="alert">${changed}</p>
    <${Btn} onClick=${onClose}>Закрыть</${Btn}>
  </form>
</${Modal}>`

export function LoanDialog({ draft = {}, opening, onClose, onRecorded }) {
  const app = useApp()
  const [start] = useState(opening || loanContext(app))
  const [f, setF] = useState({
    dir: draft.dir || 'out', item: draft.item || '', fresh: !draft.item && !!draft.name && !draft.options?.length,
    name: draft.name || '', who: draft.who || '', due: input(draft.due), place: ''
  })
  const [error, setError] = useState(''), out = f.dir === 'out'
  if (!currentLoanContext(app.store, start)) return staleDialog(onClose)
  const { inv } = start, display = loanNames(inv), people = peopleOf(inv)
  const update = patch => {
    setError('')
    const reset = 'name' in patch || 'dir' in patch || 'item' in patch
    setF({ ...f, ...patch, separate: reset ? false : f.separate })
  }
  const set = key => e => update({ [key]: e.target.value })
  const live = [...inv.items.values()].filter(i => !i.retired), away = new Set(loans(inv, app.now).map(l => l.item))
  const mine = live.filter(i => !away.has(i.id)).sort((a, b) => (draft.options || []).includes(b.id) - (draft.options || []).includes(a.id) || a.label.localeCompare(b.label, 'ru'))
  const label = out && !f.fresh ? mine.find(i => i.id === f.item)?.label : f.name.trim()
  const duplicate = (!out || f.fresh) && label && live.some(i => nameKey(i.label) === nameKey(label))
  let freshKey = '+'
  while (inv.items.has(freshKey)) freshKey += '+'
  const save = e => {
    e.preventDefault()
    if (!checkLoanContext(app.store, start)) return setError('Эту запись нельзя добавить')
    const who = f.who.trim()
    if (!who) return setError(out ? 'Кому отдали?' : 'Чья это вещь?')
    if (out && people.filter(p => nameKey(p.label) === nameKey(who)).length > 1) return setError('Кому отдали? Уточните название.')
    if (!label) return setError(out && !f.fresh ? 'Какую вещь отдали?' : 'Как называется вещь?')
    if (duplicate && !f.separate) return setError('«' + label + '» уже есть. Уточните название.')
    if (!out && f.place && !destinations(app).some(o => o.id === f.place)) return setError('Где теперь лежит?')
    const due = f.due ? new Date(f.due + 'T20:00') : null
    if (due && !Number.isFinite(due.getTime())) return setError('Вернуть до?')
    const data = { name: label, who, due: due?.toISOString() || null }
    const events = out ? lendEvents(inv, { ...data, item: f.fresh ? null : f.item, utterance: draft.utterance }) : borrowEvents({ ...data, place: f.place })
    if (app.send(events, label + (out ? ': отдано (' : ': записано, вернуть (') + who + ')')) {
      onClose()
      onRecorded?.(events.find(event => event.item).item)
    }
  }
  return html`<${Modal} title=${out ? 'Отдать на время' : 'Взято у кого-то'} onClose=${onClose}>
    <form class="form" onSubmit=${save}>
      <div class="chips" role="group" aria-label="Направление">
        <button type="button" aria-pressed=${out} onClick=${() => update({ dir: 'out' })}>Я отдаю</button>
        <button type="button" aria-pressed=${!out} onClick=${() => update({ dir: 'in' })}>Мне дали</button>
      </div>
      ${out && html`<label>Вещь<select value=${f.fresh ? freshKey : f.item} onChange=${e => update({ fresh: e.target.value === freshKey, item: e.target.value })}>
        <option value="">Выберите</option><option value=${freshKey}>Новая вещь</option>
        ${mine.map(i => html`<option key=${i.id} value=${i.id}>${display(i)}${display(i) !== i.label ? ' · ' + (app.path(locate(inv, i.id)?.place) || 'место неизвестно') : ''}</option>`)}
      </select></label>`}
      ${(!out || f.fresh) && html`<label>${out ? 'Новая вещь' : 'Вещь'}<input value=${f.name} onInput=${set('name')} placeholder="Например, дрель" /></label>`}
      ${duplicate && html`<label class="tick"><input type="checkbox" checked=${!!f.separate} onChange=${e => setF({ ...f, separate: e.target.checked })} />«${label}» уже есть. Новая вещь?</label>`}
      ${!out && html`<label>Где теперь лежит<select value=${f.place} onChange=${set('place')}><option value="">Не указано</option>${destinations(app).map(o => html`<option value=${o.id}>${o.hint ? o.hint + ' · ' : ''}${o.label}</option>`)}</select></label>`}
      <div class="two"><label>${out ? 'Кому' : 'Чья'}<input list="people" value=${f.who} onInput=${set('who')} placeholder="Имя" /><datalist id="people">${people.map(p => html`<option value=${p.label} />`)}</datalist></label>
        <label>Вернуть до<input type="date" value=${f.due} onInput=${set('due')} /></label></div>
      ${error && html`<div class="note hot" role="alert">${error}</div>`}
      <div class="bar"><button class="btn main" type="submit">Записать</button><${Btn} onClick=${onClose}>Отмена</${Btn}></div>
    </form>
  </${Modal}>`
}
export function askLoan(app, draft, onRecorded) {
  const opening = loanContext(app)
  app.setDialog({ type: 'custom', body: close => html`<${LoanDialog} draft=${draft} opening=${opening} onClose=${close} onRecorded=${onRecorded} />` })
}

function recordReturn(app, id, place, expected) {
  if (!checkLoanContext(app.store, expected)) {
    app.say(app.store.trouble === 'read' ? 'Эту запись нельзя добавить' : changed, 'bad')
    return false
  }
  const { inv } = expected, events = returnEvents(inv, id, place)
  if (!events.length) return false
  const i = inv.items.get(id), text = i.owner ? 'вернули (' + i.owner + ')' : app.path(place)
  return app.send(events, i.label + ': ' + text)
}
export const giveBack = (app, id, start = loanContext(app)) => recordReturn(app, id, null, start)
export function backHome(app, id, start = loanContext(app)) {
  app.setDialog({ type: 'custom', body: close => html`<${ReturnPlace} id=${id} start=${start} onClose=${close} />` })
}

function ReturnPlace({ id, start, onClose }) {
  const app = useApp(), { inv } = app, i = inv.items.get(id)
  if (!currentLoanContext(app.store, start)) return staleDialog(onClose)
  const loan = loans(inv, app.now).find(l => l.item === id)
  if (!i || loan?.dir !== 'out') return staleDialog(onClose)
  const identity = loanNames(inv)(i) + ' · ' + loan.who + deadline(loan)
  const roots = [...inv.places.values()].filter(p => !p.parent && p.type === 'home')
  const pick = p => { if (recordReturn(app, id, p.id, start)) onClose() }
  return html`<${Modal} title=${'Где теперь лежит: ' + identity + '?'} onClose=${onClose}>
    ${roots.map(p => html`<${Btn} icon="home" onClick=${() => pick(p)}>Дома · ${p.label}</${Btn}>`)}
    <${Picker} options=${destinations(app)} onPick=${pick} placeholder="Комната, шкаф, полка или коробка" autofocus=${false} />
  </${Modal}>`
}

const actions = { out: 'Отдано', in: 'Взято у кого-то', back: 'Вернули', given: 'Вернули владельцу', retired: 'Больше нет', seen: 'Записано' }
function History({ display }) {
  const { store, inv, path, now } = useApp()
  const rows = useMemo(() => loanHistory(store.log, inv), [inv])
  return rows.length ? html`<ul class="hist" style="overflow-wrap:anywhere"><${More} list=${rows} row=${r => html`<li key=${r.id}><span>
    <b>${display(inv.items.get(r.item))}</b> · ${actions[r.action]}${r.who && ' · ' + r.who}${deadline(r)}
    ${r.place && ' · ' + (path(r.place) || 'место убрано')}<br /><small>${when(r.at, now)}</small>
  </span></li>`} /></ul>` : html`<p class="muted">Ничего не нашлось</p>`
}
// Keep the full decision visible. Only move the containing panel, never the page.
function revealLoan(row, focus) {
  const panel = row?.closest('.scroll')
  if (!panel) return
  const bounds = panel.getBoundingClientRect(), box = row.getBoundingClientRect(), pad = 10
  const target = box.height + 2 * pad > panel.clientHeight ? focus.getBoundingClientRect() : box
  const above = target.top - bounds.top - pad, below = target.bottom - bounds.bottom + pad
  if (above < 0) panel.scrollTop += Math.floor(above)
  else if (below > 0) panel.scrollTop += Math.ceil(below)
}

function LoanRow({ id, label, sub, on, act, select }) {
  // A pointer press must not move its own click target.
  const focus = e => { if (e.target.matches(':focus-visible')) revealLoan(e.currentTarget, e.target) }
  return html`<div class=${'row act' + (on ? ' on' : '')} data-loan=${id}
    style="display:grid;gap:4px;padding:6px" onFocusCapture=${focus}>
    <button type="button" class="row" onClick=${select}>
      <span class="dot"></span><span><b>${label}</b><small>${sub}</small></span>
    </button>
    ${act}
  </div>`
}

// A held Space must not activate a revised return through a reused button.
// Include the observing event even when successive borrowers have the same name.
function returnKey(inv, generation, item, loan, destination) {
  const events = [], visited = new Set()
  for (let id = item.id; id; id = inv.hosts.get(id)?.to) {
    if (visited.has(id)) return null
    visited.add(id)
    events.push([id, inv.items.get(id)?.label, inv.hosts.get(id)?.id, inv.sightings.get(id)?.at(-1)?.id])
  }
  const path = destination && chain(inv, item.home).map(place => place.id)
  return JSON.stringify([generation, loan.dir, loan.who, loan.due, events, path, destination])
}

export function Loans({ always }) {
  const app = useApp(), { inv, now } = app, list = loans(inv, now), [history, setHistory] = useState(false)
  const [limit, setLimit] = useState(6)
  if (!list.length && !always) return ''
  const add = e => {
    const opener = e.currentTarget
    askLoan(app, {}, id => {
      // A new loan may sort below the first page. Wait for modal focus restoration.
      const saved = app.store.view.inv
      const position = loans(saved, now).findIndex(l => l.item === id)
      setLimit(shown => Math.max(shown, position + 1))
      requestAnimationFrame(() => {
        if (saved !== app.store.view.inv || !opener.isConnected || opener.ownerDocument.activeElement !== opener) return
        const rows = opener.closest('section').querySelectorAll('[data-loan]')
        const row = [...rows].find(node => node.dataset.loan === id)
        if (!row) return
        const identity = row.querySelector('button.row')
        identity.focus({ preventScroll: true })
        revealLoan(row, identity)
      })
    })
  }
  const display = loanNames(inv)
  const row = l => {
    const i = inv.items.get(l.item), out = l.dir === 'out', kind = l.late ? 'main' : 'soft'
    const identity = display(i) === i.label ? '' : '#' + i.id + ' · '
    const location = locate(inv, i.id)
    const via = out && location?.attached ? ' · на вещи: ' + inv.items.get(location.via).label : ''
    const sub = identity + (out ? 'Отдано: ' : 'владелец: ') + l.who + deadline(l) + via
    const home = inv.places.get(i.home)
    const expected = loanContext(app)
    const info = i.label + ' · ' + sub
    const destination = out && home && home.type !== 'person' && 'Дома · ' + app.path(home.id)
    const key = returnKey(inv, expected.generation, i, l, destination)
    const act = !key ? null : out ? html`<span key=${key} style="display:grid;gap:5px">
      ${destination && html`<${Btn} class="small" kind=${kind} aria-label=${destination + ' · ' + info} style="white-space:normal;height:auto;min-height:32px;padding:6px;overflow-wrap:anywhere" onClick=${() => recordReturn(app, i.id, home.id, expected)}>${destination}</${Btn}>`}
      <button type="button" class="link" style="min-height:28px;text-align:center" aria-label=${'Где теперь лежит · ' + info} onClick=${() => backHome(app, i.id, expected)}>Где теперь лежит</button>
    </span>` : html`<${Btn} key=${key} class="small" kind=${kind} aria-label=${'Вернули · ' + info} onClick=${() => giveBack(app, i.id, expected)}>Вернули</${Btn}>`
    return html`<${LoanRow} key=${i.id} id=${i.id} label=${i.label} on=${l.late} sub=${sub} act=${act} select=${() => app.select({ item: i.id }, true)} />`
  }
  return html`<${Section} title="Отдано и чужое" aside=${html`<button class="link" onClick=${add}>Записать</button>`}>
    <div style="overflow-wrap:anywhere">
      ${list.slice(0, limit).map(row)}
      ${list.length > limit && html`<button class="link" onClick=${() => setLimit(shown => shown + 20)}>Ещё ${list.length - limit}</button>`}
    </div>
    ${!list.length && html`<p class="muted">Отдано: 0, чужих нет.</p>`}
    <button class="link" aria-expanded=${history} onClick=${() => setHistory(!history)}>История</button>
    ${history && html`<${History} display=${display} />`}
  </${Section}>`
}
