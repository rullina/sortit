// Project live records on demand. The folded index never confirms a trip check.
import { byInitial, evidence, indexHint } from './loom.js'

export function pendingPages(inv, review) {
  const items = new Map(), unavailable = []
  for (const { item } of review?.missing || []) {
    const record = inv.items.get(item)
    if (record && !record.retired) items.set(item, record)
    else unavailable.push(record?.label || item)
  }
  return { pages: byInitial({ items }), unavailable }
}

export function crossReferences(inv, id) {
  const pages = byInitial(inv)
  const records = [...pages.values()].flat()
  const at = records.findIndex(i => i.id === id)
  if (at < 0) return null
  const page = [...pages.entries()].find(([, list]) => list.includes(records[at]))
  const pair = inv.items.get(records[at].fits)
  const related = pair && !pair.retired && pair.id !== id ? pair : null
  const adjacent = [records[at - 1], records[at + 1]].filter(i => i && i !== related)
  return { letter: page[0], position: page[1].indexOf(records[at]) + 1, total: page[1].length, related, adjacent, previous: records[at - 1] }
}

export function letterTarget(key, letters, at) {
  if (!letters.length) return -1
  if (key === 'Home') return 0
  if (key === 'End') return letters.length - 1
  if (key === 'ArrowLeft') return (at + letters.length - 1) % letters.length
  if (key === 'ArrowRight') return (at + 1) % letters.length
  return letters.indexOf(key.toLocaleUpperCase('ru'))
}

function openCard(app, item) {
  if (document.querySelector('[aria-modal="true"]') || app.store.view.inv !== app.inv) return
  const jump = !!evidence(app.inv, item)
  if (app.tab === 'trips' && !jump) app.go('home')
  app.select({ item }, jump)
  requestAnimationFrame(() => {
    const card = document.querySelector('[data-trial="item"]')
    if (card?.dataset.record === item && !document.querySelector('[aria-modal="true"]')) card.focus()
  })
}

function reference(html, app, item, note) {
  return html`<button key=${item.id} type="button" data-file=${item.id} onClick=${() => openCard(app, item.id)}>
    <b>${item.label}</b><small>${note}</small></button>`
}

// Accept the view's template tag so the projections remain testable without browser imports.
export function cardIndex(html, app, id) {
  if (app.tab !== 'home') return null
  const cross = crossReferences(app.inv, id)
  if (!cross) return null
  const { letter, position, total, related, adjacent, previous } = cross
  return html`<details class="loom-fold">
    <summary data-trial="item" data-record=${id}><b>${letter}</b>В картотеке · ${position} из ${total}</summary>
    <div class="loom-leaf">
      ${related && reference(html, app, related, 'Совместимая вещь')}
      ${adjacent.map(item => reference(html, app, item, item === previous ? 'Предыдущая карточка' : 'Следующая карточка'))}
      ${!related && !adjacent.length && html`<p>В картотеке одна вещь.</p>`}
      ${app.trip && html`<button type="button" onClick=${() => app.go('trips')}>К сборам · ${app.trip.title}</button>`}
    </div>
  </details>`
}

export function tripIndex(html, app, review, leg) {
  if (!review?.missing.length) return null
  const { pages, unavailable } = pendingPages(app.inv, review)
  const out = leg === app.trip.legs[0].id
  return html`<details class="loom-fold" key=${leg}>
    <summary data-trial="trip"><b>${review.missing.length}</b>${out ? 'Осталось взять' : 'Ещё проверить'} · А–Я</summary>
    <div class="loom-leaf">
      ${[...pages].map(([letter, list]) => html`<details key=${letter}>
        <summary><b>${letter}</b>${list.length === 1 ? list[0].label : 'Карточек · ' + list.length}</summary>
        ${list.map(item => reference(html, app, item, out ? indexHint(app.inv, item.id, app.path) : 'Открыть карточку'))}
      </details>`)}
      ${unavailable.map(label => html`<p>${label} · Нет в каталоге, проверьте список поездки.</p>`)}
    </div>
  </details>`
}
