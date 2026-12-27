import { html, useApp, useMemo, useState, Icon, More } from './ui.js'
import { orbitWork, tripBreakdown } from './orbit.js'
import { anchor, inventoryRows, roomMatches, tripRows } from './orbit-interaction.js'
import { things } from './format.js'

export const glyph = id => ['studio', 'kitchen', 'store', 'bedroom', 'hall', 'bath'].includes(id) ? id : 'home'
const uncovered = () => !document.querySelector('[role="dialog"]')

export function StorageNotice() {
  const { store, setDialog } = useApp()
  if (!store.trouble) return null
  return html`<button type="button" data-trial="recover" class="orbit-alert" onClick=${() => uncovered() && setDialog({ type: 'menu', first: 'data' })}>
    <b>${store.trouble === 'read' ? 'Ошибка чтения' : 'Не сохранено'}</b>
    <span>Копия и данные <${Icon} n="right" s=${13} /></span>
  </button>`
}

export function TripGuide() {
  const app = useApp(), { inv, trip, layout } = app
  const work = useMemo(() => orbitWork(app), [inv, trip, layout])
  const data = tripBreakdown(work)
  if (!data) return null
  return html`<${RoomLens} key=${work.pending.leg} mode="trip" work=${work} repeat=${data.repeat}
    title=${data.repeat ? 'Проверить заново' : 'Где искать по списку'} count=${data.total} />`
}

export function NearbyItems({ id }) {
  const app = useApp()
  if (app.tab !== 'home' || !anchor(app, id)) return null
  return html`<${RoomLens} mode="item" selected=${id} title="Что ещё в этой комнате" />`
}

export function RoomLens({ mode, title, count, ...props }) {
  const [open, setOpen] = useState(false)
  return html`<div class="orbit-lens">
    <button class="orbit-trigger" type="button" data-trial=${mode} aria-expanded=${open}
      onClick=${() => uncovered() && setOpen(!open)}>
      <${Icon} n=${mode === 'find' ? 'search' : mode === 'trip' ? 'bag' : 'orbit'} s=${17} />
      <span>${title}</span>${!!count && html`<b>${count}</b>`}<${Icon} n="down" s=${16} />
    </button>
    ${open && html`<${RoomContents} mode=${mode} ...${props} />`}
  </div>`
}

function RoomContents({ mode, selected, work, repeat, empty }) {
  const app = useApp(), { inv, trip, layout } = app
  const [room, setRoom] = useState(), [query, setQuery] = useState('')
  const rows = useMemo(() => work ? tripRows(app, work) : inventoryRows(app, selected), [inv, trip, layout, selected, work])
  const filtered = roomMatches(rows, query)
  const counts = new Map()
  for (const row of filtered) counts.set(row.room, (counts.get(row.room) || 0) + 1)
  const available = new Set(rows.map(row => row.room))
  const groups = layout.rooms.filter(r => inv.places.has(r.id) && (empty || available.has(r.id)))
  if (available.has(null)) groups.push({ id: null, label: 'Без комнаты' })
  const active = available.has(room) ? room : undefined
  const matches = active === undefined ? filtered : roomMatches(filtered, '', active)
  const browse = !selected && !repeat
  const choose = id => {
    if (!uncovered()) return
    if (empty) app.editItem(null, { place: id })
    else setRoom(id === active ? undefined : id)
  }
  const result = ({ item, place }) => {
    const text = html`<span><b>${item.label}</b>${place && html`<small>${app.path(place)}</small>`}</span>`
    if (!place) return html`<div class="orbit-record" key=${item.id}><${Icon} n=${repeat ? 'bag' : 'warn'} s=${15} />${text}</div>`
    return html`<button class="orbit-record" type="button" key=${item.id} data-item=${item.id}
      onClick=${() => uncovered() && app.select({ item: item.id }, true)}>
      <${Icon} n="pin" s=${15} />${text}<${Icon} n="right" s=${14} />
    </button>`
  }
  return html`<div class="orbit-results" data-view=${mode}>
    <small>${empty ? 'Выберите комнату для новой вещи. Проверьте место перед сохранением.'
      : repeat ? 'На этом этапе проверьте каждую вещь отдельно.'
      : mode === 'trip' ? 'Последние записи, включая вещи на последнюю минуту. Отмечайте в списке ниже.'
      : selected ? 'По последним записям. Сначала вещи с общим местом хранения.' : 'Выберите комнату или ищите по всем записям.'}</small>
    ${browse && html`<div class="orbit-choices">${groups.map(({ id, label }) => html`<button type="button"
      key=${id === null ? 'unknown' : 'room-' + id} data-room=${id} aria-pressed=${empty ? undefined : active === id}
      onClick=${() => choose(id)}>
      <${Icon} n=${id === null ? 'warn' : glyph(id)} s=${16} />
      <span>${inv.places.get(id)?.label || label}</span>${!empty && html`<b>${counts.get(id) || 0}</b>`}
    </button>`)}</div>`}
    ${mode === 'find' && !empty && html`<input type="search" aria-label="Фильтр по названию вещи" placeholder="Название вещи"
      value=${query} onInput=${e => uncovered() && setQuery(e.currentTarget.value)} />`}
    ${!empty && html`<small role="status">${matches.length ? things(matches.length) : selected ? 'В этой комнате нет других записей с местом.' : 'Совпадений нет.'}</small>
      <div class="orbit-records" key=${JSON.stringify([active === undefined, active, query])}><${More} list=${matches} n=${5} row=${result} /></div>`}
  </div>`
}
