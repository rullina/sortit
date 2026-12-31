import { newId } from './store.js'
import { twins } from './twins.js'
import { tripBags, usable } from './unpack.js'
import { check, fold } from './valuation.js'

// Keep a useful clue searchable, including by the regular duplicate check.
export function unknownLabel(inv, clue) {
  if (clue.trim()) return clue.trim()
  let next = 1
  for (const item of inv.items.values()) {
    const n = /^Находка №(\d{1,8})$/i.exec(item.label)
    if (n) next = Math.max(next, Number(n[1]) + 1)
  }
  return 'Находка №' + next
}

export function planUnknown(app, { clue = '', place = '', container = '', name = '' }, photo) {
  const { inv } = app
  check(app.home.personal, 'Открой личную базу.')
  check(clue.length <= 80, 'Сократи подсказку до 80 знаков.')
  const root = container && place === 'home' && inv.places.has(place)
  check(!place || root || usable(inv, place, tripBags(app.trips)), 'Выбери место в квартире.')
  const events = []
  let target = place
  if (container) {
    check(place, 'Выбери, где будет стоять коробка или сумка.')
    check(['box', 'bag'].includes(container), 'Выбери коробку или сумку.')
    const label = name.trim()
    check(label && label.length <= 80, 'Укажи короткое название для нового места.')
    check(![...inv.places.values()].some(p => p.parent === place && fold(p.label) === fold(label)),
      'Здесь уже есть такое место. Выбери его из списка.')
    target = newId('p')
    events.push({ kind: 'place.add', place: target, label, type: container, parent: place,
      look: container === 'box' ? 'crate' : 'duffel' })
  }
  const item = newId('i'), label = unknownLabel(inv, clue)
  const card = { kind: 'item.add', item, label, count: 1, mystery: true, category: 'Разное', look: 'box' }
  events.push(card)
  if (target) events.push({ kind: 'seen', item, place: target, source: 'tap' })
  const matches = twins(card, inv.items.values())
  if (photo) {
    check(photo.body && Array.isArray(photo.matches), 'Проверь фото перед сохранением.')
    for (const match of photo.matches) {
      const same = matches.find(m => m.id === match.id)
      if (same) same.reason += ' · ' + match.reason.toLowerCase()
      else matches.push(match)
    }
  }
  return { inv, item, label, events, matches, skipped: photo?.skipped || 0, body: photo?.body }
}

export function sendUnknown(app, plan, reviewed = false) {
  const { item, label, events, matches, skipped, body } = plan
  app.store.sync()
  check(app.home.personal && app.store.view.inv === plan.inv && app.inv === plan.inv,
    'Список изменился. Вернись к форме и сверь данные ещё раз.')
  check((!matches.length && !skipped) || reviewed === true, 'Сначала сверь похожие карточки.')
  const options = { guardUndo: true }
  if (matches.length) options.review = { item, matches: matches.map(m => m.id) }
  if (body) options.photo = { id: item, body }
  check(app.send(events, label + ' · сохранено', options),
    'Запись не подтверждена. Обнови список перед повтором.')
  return item
}
