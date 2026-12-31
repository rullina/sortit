import { html, useApp, useMemo, useRef, useState, Btn, Modal } from '../ui.js'
import { locate } from '../../inventory/index.js'
import { photoKeys } from '../photos.js'
import { preparePortion, sendPortion, splitAmounts } from '../portion.js'
import { rub } from '../valuation.js'

export function PortionButton({ item }) {
  const app = useApp()
  const draft = useMemo(() => app.home.personal ? preparePortion(app.store, item) : null,
    [app.home.personal, app.store, app.inv, item])
  if (!draft) return null
  const open = () => app.setDialog({
    type: 'custom', body: close => html`<${PortionDialog} draft=${draft} onClose=${close} />`
  })
  return html`<${Btn} class="small" onClick=${open}>Переложить часть</${Btn}>`
}

function Summary({ item, n }) {
  const { kept, moved } = splitAmounts(item, n)
  const row = (title, part) => html`<tr><th scope="row">${title}</th><td>${part.count}</td>
    ${item.purchaseKop != null && html`<td>${rub(part.purchaseKop)}</td>`}
    ${item.valueKop != null && html`<td>${rub(part.valueKop)}</td>`}</tr>`
  return html`<table aria-label="После переноса"><thead><tr><th></th><th>Шт.</th>
    ${item.purchaseKop != null && html`<th>Покупка</th>`}
    ${item.valueKop != null && html`<th>Сейчас</th>`}</tr></thead>
    <tbody>${row('Останется', kept)}${row('Новая карточка', moved)}</tbody></table>`
}

function PortionDialog({ draft, onClose }) {
  const app = useApp(), { inv, item, from, options, others } = draft
  const [amount, setAmount] = useState('1'), [place, setPlace] = useState('')
  const [reviewed, setReviewed] = useState(false), [error, fail] = useState('')
  const lock = useRef(false)
  const n = Number(amount), valid = /^\d+$/.test(amount) && n > 0 && n < item.count
  const problem = app.inv !== inv ? 'Список изменился. Открой карточку заново.' : error
  const ready = valid && place && (!others.length || reviewed) && !problem
  function submit(e) {
    e.preventDefault()
    if (!ready || lock.current) return
    lock.current = true
    let next
    try { next = sendPortion(app, draft, { n, place, reviewed }) }
    catch (err) { fail(err.message); return }
    onClose()
    app.select({ item: next }, true)
  }

  return html`<${Modal} title="Переложить часть" onClose=${onClose}>
    <form class="form portion" onSubmit=${submit}>
      <p><b>${item.label}</b> · ${app.path(from) || 'Место не указано'}</p>
      <div class="portion-fields">
        <label>Сколько из ${item.count}<input type="number" min="1" max=${item.count - 1} step="1" required
          value=${amount} onInput=${e => setAmount(e.target.value)} aria-invalid=${!valid} /></label>
        <label>Куда<select required value=${place} onChange=${e => setPlace(e.target.value)}>
          <option value="">Выбери место</option>
          ${options.map(p => html`<option key=${p.id} value=${p.id}>${p.label}</option>`)}
        </select></label>
      </div>
      <div aria-live="polite">${valid ? html`<${Summary} item=${item} n=${n} />` :
        html`<p class="muted">Укажи целое число от 1 до ${item.count - 1}. Для всех вещей выбери «Записать место» в карточке.</p>`}</div>
      ${photoKeys(item.id).length > 0 && html`<small>Фото останутся в исходной карточке.</small>`}
      ${others.length > 0 && html`<div class="portion-review">
        <b>Похожие карточки</b>
        ${others.map(m => {
          const other = inv.items.get(m.id)
          return html`<p key=${m.id}>${other.label} · ${other.count ?? 1} шт. · ${app.path(locate(inv, m.id)?.place) || 'Место не указано'}
            <small>${m.reason}</small></p>`
        })}
        <label class="tick"><input type="checkbox" checked=${reviewed}
          onChange=${e => setReviewed(e.target.checked)} />Создать отдельную карточку</label>
      </div>`}
      ${problem && html`<p class="note hot" role="alert">${problem}</p>`}
      <div class="bar"><button class="btn main" type="submit" disabled=${!ready}>Переложить</button>
        <${Btn} onClick=${onClose}>Отмена</${Btn}></div>
    </form>
  </${Modal}>`
}
