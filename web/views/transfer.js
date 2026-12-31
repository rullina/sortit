import { html, useApp, useLayoutEffect, useRef, useState, Btn, Modal } from '../ui.js'
import { relatedIds, saveTransfer } from '../parts.js'
import { copyProblem, listingDraft, transferPlan, transferReview } from '../transfer.js'

const title = 'Что останется без пары?'
const stale = 'Записи изменились. Открой карточку заново и сверь состав.'
const options = [['give', 'Отдать'], ['keep', 'Оставить'], ['check', 'Проверить']]

function snapshot(store, id, now) {
  const { inv, kits } = store.view
  return { id, inv, revision: store.log.length, review: transferReview(inv, kits, id, relatedIds(inv, id), now) }
}

function Info({ row }) {
  return html`<div class="transfer-info">
    <b>${row.label}</b>
    ${row.reasons.length > 0 && html`<span>${row.reasons.join(' · ')}</span>`}
    <small>${row.where}</small>
    ${row.alerts.map(text => html`<small class="transfer-alert">${text}</small>`)}
  </div>`
}

export function TransferDialog({ id, onClose }) {
  const app = useApp(), { store } = app
  const [session, update] = useState(() => snapshot(store, id, app.now))
  const [decisions, setDecisions] = useState(new Map()), [confirmed, confirm] = useState(false)
  const [draft, edit] = useState(null), [status, tell] = useState('')
  const text = useRef(null), lock = useRef(false)
  const { review, inv, revision } = session
  const current = () => session.id === id && app.inv === inv && store.view.inv === inv &&
    store.log.length === revision && review && [review.main, ...review.rows].every(row => {
      const item = inv.items.get(row.id)
      return item && !item.retired
    })
  useLayoutEffect(() => { if (draft !== null) text.current?.focus() }, [draft !== null])
  if (!current()) return html`<${Modal} title=${title} onClose=${onClose}>
    <p role="alert">${review ? stale : 'Вещи больше нет в списке.'}</p>
  </${Modal}>`
  const plan = transferPlan(review, decisions)
  const saved = inv.items.get(id).transfer || []
  const changed = plan.choices.length !== saved.length ||
    plan.choices.some((c, i) => c.item !== saved[i]?.item || c.decision !== saved[i]?.decision)
  function choose(item, decision) {
    setDecisions(old => new Map(old).set(item, decision))
    confirm(false)
    tell('')
  }
  function save(advance) {
    if (lock.current || (advance && (!confirmed || review.main.blocked))) return
    lock.current = true
    try {
      store.sync()
      if (!current()) return tell(stale)
      if (changed && !saveTransfer(app, id, plan.choices, revision))
        return tell('Не удалось сохранить выбор. Сверь записи и попробуй ещё раз.')
      if (!advance) return onClose()
      if (changed) update(snapshot(store, id, app.now))
      edit(listingDraft(plan, confirmed))
      tell('')
    } finally { lock.current = false }
  }
  async function copy() {
    store.sync()
    if (!current()) return tell(stale)
    if (copyProblem(draft)) return
    try {
      await navigator.clipboard.writeText(draft)
      if (text.current?.value === draft) tell('Текст скопирован.')
    } catch {
      text.current?.select()
      tell('Скопируй выделенный текст вручную.')
    }
  }
  if (draft !== null) return html`<${Modal} key="draft" wide title="Черновик объявления" onClose=${onClose}>
    <div class="form transfer">
      <label>Текст объявления<textarea rows="7" ref=${text} value=${draft}
        onInput=${e => { edit(e.target.value); tell('') }} /></label>
      <small>Проверь названия. Не указывай адрес, телефон и серийные номера. Скопируй правки до выхода из черновика.</small>
      <p role="status">${copyProblem(draft) || status || 'В карточке останется только выбор вещей. Sortit ничего не публикует.'}</p>
      <div class="bar">
        <${Btn} kind="main" disabled=${!!copyProblem(draft)} onClick=${copy}>Скопировать текст</${Btn}>
        <${Btn} onClick=${() => { edit(null); confirm(false); tell('') }}>Вернуться к составу</${Btn}>
        <${Btn} kind="ghost" onClick=${onClose}>Закрыть</${Btn}>
      </div>
    </div>
  </${Modal}>`
  return html`<${Modal} key="review" wide title=${title} onClose=${onClose}>
    <form class="form transfer" onSubmit=${e => e.preventDefault()}>
      <div class="transfer-main"><${Info} row=${review.main} /></div>
      ${review.rows.length ? html`<div>
        ${review.rows.map((row, i) => html`<div class="transfer-row" key=${row.id}>
          <${Info} row=${row} />
          <div class="bar" role="group" aria-label=${row.label}>
            ${options.map(([value, name]) => html`<${Btn} key=${value} class="small"
              disabled=${value === 'give' && row.blocked} aria-pressed=${plan.choices[i].decision === value}
              onClick=${() => choose(row.id, value)}>${name}</${Btn}>`)}
          </div>
        </div>`)}
      </div>` : html`<p>Связанных вещей в записях нет. Проверь, что лежит в чехле и коробке.</p>`}
      <div class="transfer-summary" aria-live="polite">
        <b>${plan.included.length ? 'Вместе с вещью — ' + plan.included.map(i => i.label).join(', ') : 'Без дополнений'}</b>
        ${plan.pending > 0 && html`<small>Осталось проверить · ${plan.pending}. Эти вещи пока не войдут в черновик.</small>`}
        ${plan.warnings.length > 0 && html`<div class="note warm"><b>Если отдать в таком составе</b>
          ${plan.warnings.map(w => html`<p>${w}</p>`)}</div>`}
      </div>
      <small>Проверь карманы и чехлы. Сохранится только твой выбор.</small>
      ${!review.main.blocked && html`<label class="tick"><input type="checkbox" checked=${confirmed}
        onChange=${e => confirm(e.target.checked)} />Состав проверен. Могу передать эти вещи.</label>`}
      ${status && html`<p class="note hot" role="alert">${status}</p>`}
      <div class="bar">
        ${!review.main.blocked && html`<${Btn} kind="main" disabled=${!confirmed}
          onClick=${() => save(true)}>${changed ? 'Сохранить и открыть черновик' : 'Открыть черновик'}</${Btn}>`}
        ${changed && html`<${Btn} onClick=${() => save(false)}>Сохранить выбор</${Btn}>`}
        <${Btn} kind="ghost" onClick=${onClose}>Закрыть</${Btn}>
      </div>
    </form>
  </${Modal}>`
}
