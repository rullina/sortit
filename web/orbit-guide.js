import { html, useApp, useMemo, Icon } from './ui.js'
import { orbitWork, tripBreakdown } from './orbit.js'
import { things } from './format.js'

export const glyph = id => ['studio', 'kitchen', 'store', 'bedroom', 'hall', 'bath'].includes(id) ? id : 'home'

export function StorageNotice() {
  const { store } = useApp()
  if (!store.trouble) return null
  return html`<div class="orbit-alert" role="alert">
    <b>${store.trouble === 'read' ? 'Ошибка чтения' : 'Не сохранено'}</b>
    <span>Меню → Копия и данные</span>
  </div>`
}

export function TripGuide() {
  const app = useApp(), { inv, trip, layout } = app
  const data = useMemo(() => tripBreakdown(orbitWork(app)), [inv, trip, layout])
  if (!data) return null
  if (data.repeat) return html`<div class="orbit-strip"><${Icon} n="bag" s=${16} />На этом этапе проверить заново · ${things(data.total)}</div>`
  const label = id => inv.places.get(id)?.label || layout.rooms.find(r => r.id === id)?.label || id
  const others = data.others.reduce((n, g) => n + g.count, 0)
  const summary = [...data.groups, ...data.others].map(g => `${label(g.id)} · ${g.count}`)
  if (data.unmapped) summary.push(`Без отметки на плане · ${data.unmapped}`)
  return html`<div class="orbit-strip" role="group" aria-label=${`Где искать по последним записям: ${summary.join(', ')}`}>
    <span class="orbit-strip-title">По записям</span>
    ${data.groups.map(({ id, count }) => html`<span key=${id} class="orbit-cluster" title=${`${label(id)} · ${things(count)}`}>
      <${Icon} n=${glyph(id)} s=${15} /><span>${label(id)}</span><b key=${count}>${count}</b>
    </span>`)}
    ${!!others && html`<span class="orbit-cluster" title=${data.others.map(g => `${label(g.id)} · ${g.count}`).join(', ')}>Прочие <b>${others}</b></span>`}
    ${!!data.unmapped && html`<span class="orbit-unmapped" title="Нет надёжной привязки к комнате. Проверьте отдельно.">Уточнить <b>${data.unmapped}</b></span>`}
  </div>`
}
