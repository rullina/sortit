// Current-leg tally and an entry to the stock backup menu.
import { html, useApp } from './ui.js'
import { tally } from './transit.js'

export function LegStub() {
  const { inv, trip } = useApp()
  const t = tally(inv, trip)
  if (!t) return null
  return html`<span class="leg-stub" key=${trip.id + '/' + t.leg}>
    ${t.leg && html`<span>Этап <strong>${t.number}/${trip.legs.length}</strong></span>
    <span>${t.total ? html`Подтверждено <strong>${t.confirmed}/${t.total}</strong>` : 'Список пуст'}</span>
    <span>Исключения <strong>${t.exceptions}</strong></span>`}
    ${!!t.open && html`<span class="stub-open" title="Открытые вопросы за всю поездку">Открыто <strong>${t.open}</strong></span>`}
  </span>`
}

export function StorageFault() {
  const { store, setDialog } = useApp()
  if (!store.trouble) return null
  const read = store.trouble === 'read'
  const advice = 'Не закрывайте вкладку. Откройте «Копия и данные» и выберите «Скачать копию».'
  return html`<span class="storage-fault" role="alert" title=${advice}>
    <strong>${read ? 'Сбой чтения' : 'Не сохранено'}</strong>
    <button type="button" data-trial="recover" aria-haspopup="dialog" aria-label=${'Копия и данные. ' + advice}
      onClick=${() => !document.querySelector('[role="dialog"]') && setDialog({ type: 'menu', first: 'data' })}>Копия и данные →</button>
  </span>`
}
