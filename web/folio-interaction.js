import { chain, locate, within } from '../inventory/index.js'
import { SETTLE } from '../trips/index.js'
import { known } from './folio.js'
import { when } from './format.js'

// Only dated sightings belong in the chronological index. Read each current
// projection again for its location, since an attachment or a doubt may follow.
export function recent(inv) {
  const rows = []
  for (const [id, list] of inv.sightings) {
    const item = inv.items.get(id), last = list.at(-1)
    if (!item || item.retired || inv.hosts.has(id) || !last?.timed || !Number.isFinite(Date.parse(last.at))) continue
    rows.push({ id, label: item.label, at: last.at })
  }
  return rows.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
}

// Never turn a person's address, a disputed host or a usual home into a search target.
export function evidence(inv, id) {
  const at = known(inv, id)
  if (at) return { kind: at.exact ? 'exact' : 'coarse', place: at.place }
  const seen = new Set()
  for (let key = id; key && !seen.has(key); key = inv.hosts.get(key)?.to) {
    seen.add(key)
    const item = inv.items.get(key), host = inv.hosts.get(key)
    if (!item || item.retired) break
    // Only resolve the terminal item. A host cycle must never reach recursive locate.
    if (host) {
      if (inv.doubts.has(key)) return { kind: 'disputed' }
      continue
    }
    const last = locate(inv, key)
    // A move changes containment, not where the earlier search happened.
    if (last?.doubt) return { kind: 'disputed' }
    if (last && chain(inv, last.place).some(p => p.type === 'person')) return { kind: 'person' }
  }
  return { kind: 'unknown' }
}

const uncertain = { disputed: 'Место под вопросом', person: 'У человека', unknown: 'Место неизвестно' }
export function locationNote(app, fact) {
  return uncertain[fact.kind] || app.path(fact.place) + (fact.kind === 'coarse' ? ' · без уточнения' : '')
}

// Keep the templates callable without a browser or a second Preact instance.
export function folioProof(html, app, id) {
  const { inv, now } = app, item = inv.items.get(id), fact = evidence(inv, id)
  const host = inv.hosts.get(id), last = inv.sightings.get(id)?.at(-1)
  const source = host ? 'Крепление' : !last ? 'Нет наблюдений' : last.kind === 'packed' ? 'Укладка' : 'Наблюдение'
  const detail = host ? inv.items.get(host.to)?.label : last?.source === 'example' ? 'Пример' : last?.utterance ? 'Со слов' : last?.source === 'tap' ? 'Вручную' : ''
  const at = !host && last?.timed && Number.isFinite(Date.parse(last.at)) ? when(last.at, now) : ''
  return html`<details class="folio-leaf" key=${id}>
    <summary data-trial="item">${uncertain[fact.kind] || 'Источник и обычное место'}</summary>
    <dl class="folio-proof">
      <dt>Источник</dt><dd>${[source, detail, at].filter(Boolean).join(' · ')}</dd>
      <dt>По записи</dt><dd>${locationNote(app, fact)}</dd>
      <dt>Обычно</dt><dd>${app.path(item.home) || 'Не задано'}</dd>
    </dl>
  </details>`
}

// The leg check owns membership. Split missing entries only, with the same
// bag exclusion as the apartment lights. Never suggest home rooms on return.
export function reconcile({ inv, roomOf }, trip, gate) {
  const rooms = new Map(), other = new Map()
  const add = (map, key, id) => {
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(id)
  }
  for (const { item } of gate.missing) {
    const { kind, place } = evidence(inv, item)
    if (!place) add(other, kind, item)
    else if (trip.bag && within(inv, place, trip.bag)) add(other, 'bag', item)
    else {
      const room = gate.leg === trip.legs[0].id && roomOf(place)
      if (room) add(rooms, room, item)
      else add(other, 'outside', item)
    }
  }
  const open = gate.settled.filter(s => s.open), closed = gate.settled.filter(s => !s.open)
  return { rooms, other, open, closed, total: gate.missing.length + gate.packed.length + gate.settled.length }
}

export function folioTally(html, app, trip, gate) {
  if (!gate) return null
  const { rooms, other, open, closed, total } = reconcile(app, trip, gate)
  const labels = { ...uncertain, bag: 'В сумке по записи', outside: gate.leg === trip.legs[0].id ? 'Вне карты' : 'Проверить заново' }
  const label = id => app.inv.items.get(id)?.label || 'Нет карточки'
  const reason = s => label(s.item) + ' · ' + (SETTLE[s.as]?.label || 'Без уточнения')
  const line = (key, name, list, text = label) => list.length ? html`<details class="folio-line" key=${key}>
    <summary><span>${name}</span><b>${list.length}</b></summary>
    <ul>${list.map(entry => html`<li>${text(entry)}</li>`)}</ul>
  </details>` : null
  return html`<details key=${JSON.stringify([trip.id, gate.leg])} class="folio-leaf">
    <summary data-trial="trip">Сверка по списку <b>${total}</b></summary>
    <div class="folio-tally">
      <p>Осталось проверить · ${gate.missing.length}</p>
      ${[...rooms].map(([room, ids]) => line('room-' + room, app.inv.places.get(room).label, ids))}
      ${[...other].map(([kind, ids]) => line('evidence-' + kind, labels[kind], ids))}
      ${line('checked', 'Отмечено в списке', gate.packed)}
      ${line('open', 'Нужно решить', open, reason)}
      ${line('closed', 'Выбыло', closed, reason)}
      ${!total && html`<p>На этом этапе список пуст.</p>`}
    </div>
  </details>`
}
