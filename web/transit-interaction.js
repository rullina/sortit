import { html, useApp, useLayoutEffect, useState, Icon, More } from './ui.js'
import { SETTLE } from '../trips/index.js'
import { departure, itemPass, known, priorityGroups, relatedChecks } from './transit.js'

const lanes = { separate: 'Отдельно', critical: 'Важные', other: 'Остальные', exception: 'Исключения', prior: 'Открытые вопросы' }
const reason = as => SETTLE[as]?.label || 'Причина не указана'
const stageName = (trip, board) => board.result ? 'Этап ' + (board.index + 1) + '/' + trip.legs.length : 'Поездка'
const preventCovered = e => {
  if (document.querySelector('[role="dialog"]')) {
    e.preventDefault()
    return true
  }
  return false
}

function RecordLink({ id, label, hint }) {
  const app = useApp()
  const open = e => {
    if (preventCovered(e) || app.store.view.inv !== app.inv) return
    const jump = !!known(app.inv, id)
    if (app.tab === 'things' || (!jump && app.tab !== 'home')) app.go('home')
    app.select({ item: id }, jump)
    // Hand keyboard focus to the new card only if the user has not moved on.
    requestAnimationFrame(() => {
      const card = document.querySelector('.pair-pass')
      if (document.activeElement === document.body && card?.dataset.record === id && !document.querySelector('[role="dialog"]')) {
        card.querySelector('summary').focus()
      }
    })
  }
  return html`<button type="button" class="pass-record" data-record=${id} onClick=${open}>
    <span>${label}<small>${hint}</small></span><${Icon} n="right" s=${16} />
  </button>`
}

function LanePicker({ groups, board, active, rows, setChoice }) {
  const { inv } = useApp()
  const hint = row => {
    if (row.as) return reason(row.as)
    if (active === 'separate') return 'Основа уже проверена. Сверьте саму деталь.'
    if (board.phase !== 'pack') return 'Проверить заново перед отъездом'
    const room = inv.places.get(board.stations.get(row.id))
    return room ? 'По записям · ' + room.label : 'Без отметки на плане'
  }
  return html`<div class="pass-lanes">
    ${groups.length > 1 ? html`<div class="pass-switch" role="group" aria-label="Какую группу показать">
      ${groups.map(([key, records]) => html`<button key=${key} type="button" aria-pressed=${active === key}
        onClick=${e => !preventCovered(e) && setChoice(key)}>${lanes[key]} <b>${records.length}</b></button>`)}
    </div>` : html`<b>${lanes[active]} · ${rows.length}</b>`}
    <div class="pass-run" data-lane=${active} key=${active}>
      <${More} list=${rows} n=${5} row=${row => html`<${RecordLink} key=${row.id} ...${row} hint=${hint(row)} />`} />
    </div>
  </div>`
}

export function BoardingQueue({ board, review = false }) {
  const { inv, trip } = useApp()
  const groups = priorityGroups(inv, trip, board.result)
  if (!groups.length) return null
  return html`<${QueuePanel} key=${JSON.stringify([trip.id, board.result?.leg])} groups=${groups} board=${board} review=${review} />`
}

function QueuePanel({ groups, board, review }) {
  const [choice, setChoice] = useState(null)
  const [active, rows] = groups.find(([key]) => key === choice) || groups[0]
  // Follow priority until the first explicit choice. If it empties, keep
  // the fallback selected even when undo brings the old lane back.
  useLayoutEffect(() => {
    if (choice !== null && choice !== active) setChoice(active)
  }, [choice, active])
  return html`<details class=${review ? 'boarding-review' : 'boarding-queue'}>
    <summary class="priority" data-trial=${review ? 'trip' : 'find'} onClick=${preventCovered}>
      <${Icon} n=${review ? 'rail' : 'search'} s=${18} />
      <span>${review ? 'По приоритету' : 'Выбрать вещь'}<small title=${rows[0].label}>${lanes[active]} · ${rows[0].label}</small></span>
      <${Icon} n="down" s=${16} />
    </summary>
    <${LanePicker} groups=${groups} board=${board} active=${active} rows=${rows} setChoice=${setChoice} />
  </details>`
}

export function TripReview() {
  const { inv, trip, roomOf } = useApp()
  return html`<${BoardingQueue} board=${departure(inv, trip, roomOf)} review />`
}

function verdict(pass) {
  if (pass.state === 'exception') return 'Исключение · ' + reason(pass.as)
  if (pass.state === 'prior') return 'Открытый вопрос · ' + reason(pass.as)
  if (pass.state === 'confirmed') return 'Проверено'
  if (pass.state === 'outside') return 'Вне списка'
  return pass.separate ? 'Проверить отдельно' : 'Ещё проверить'
}

export function PairPass({ id }) {
  const app = useApp(), { inv, trip } = app
  if (!trip) return null
  const board = departure(inv, trip, app.roomOf), pass = itemPass(inv, trip, board, id)
  if (!pass) return null
  const pair = relatedChecks(inv, id)
  const next = board.result?.missing.find(m => m.item !== id && inv.items.has(m.item) && !inv.items.get(m.item).retired)
  const hint = pass.state === 'prior' || pass.open ? 'Открытый вопрос по поездке. Уточните, где вещь, в карточке.' :
    pair.length ? 'Каждую часть проверяйте отдельно на каждом этапе.' :
    board.phase === 'return' ? 'Проверки с прошлого этапа не переносятся.' : null
  const pairedHint = i => {
    const target = itemPass(inv, trip, board, i.id)
    const role = i.fits === id ? 'Съёмная часть' : 'Основа'
    return target ? role + ' · ' + verdict(target) : role
  }
  return html`<details class="pair-pass item-stub" data-record=${id} key=${JSON.stringify([trip.id, board.result?.leg, id])}>
    <summary data-trial="item" onClick=${preventCovered}><${Icon} n="rail" s=${18} />
      <span>${pass.state === 'prior' ? 'Поездка' : stageName(trip, board)} · ${verdict(pass)}</span><${Icon} n="down" s=${16} />
    </summary>
    <div class="pass-run">
      ${hint && html`<p>${hint}</p>`}
      ${pass.prior && html`<p>Открытый вопрос · ${reason(pass.prior)}</p>`}
      <${More} list=${pair} n=${3} row=${i => html`<${RecordLink} key=${i.id} id=${i.id} label=${i.label} hint=${pairedHint(i)} />`} />
      ${!pair.length && next && html`<${RecordLink} id=${next.item} label=${inv.items.get(next.item).label} hint="Следующая проверка" />`}
      <button type="button" class="open-checks" onClick=${e => !preventCovered(e) && app.go('trips')}>
        ${board.result ? 'Открыть сборы' : 'Открыть поездку'}<${Icon} n="arrow" s=${17} />
      </button>
    </div>
  </details>`
}

export function FirstBag() {
  const app = useApp()
  const bags = [...app.inv.places.values()].filter(p => p.type === 'bag' && !p.retired)
  if (!bags.length) return null
  return html`<details class="boarding-review">
    <summary data-trial="empty" onClick=${preventCovered}><${Icon} n="bag" /><span>Начать с сумки</span><${Icon} n="down" /></summary>
    <div class="pass-run">
      <p>Выберите сумку и нажмите «Положить сюда», чтобы добавить первую вещь.</p>
      <${More} list=${bags} n=${3} row=${p => html`<button type="button" class="pass-record" key=${p.id} data-bag=${p.id}
        onClick=${e => !preventCovered(e) && app.store.view.inv === app.inv && app.select({ place: p.id }, true)}>
        <span>${p.label}</span><${Icon} n="right" s=${16} />
      </button>`} />
    </div>
  </details>`
}
