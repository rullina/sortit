import { attachedTo, locate, partsOf } from '../inventory/index.js'
import { newId } from './store.js'
import { places, reason, tripBags } from './unpack.js'
import { twins } from './twins.js'
import { check } from './valuation.js'

const amounts = ['purchaseKop', 'valueKop']

function usesGear(gear, id) {
  const connected = l => l.id === id || l.link === id ||
    [l.from, l.to].some(port => port === id || port?.startsWith(id + '.'))
  return gear.readings.has(id) || gear.charging.has(id) || gear.chargers.some(c => c.id === id) ||
    gear.links.some(connected) || gear.setups.some(s => s.links.some(connected))
}

// Capture the same immutable projection that supplied the card, places and duplicate review.
export function preparePortion(store, item) {
  const { inv, trips, gear, clothes, care } = store.view
  if (!item || inv.items.get(item.id) !== item || !Number.isSafeInteger(item.count) ||
      item.count < 2 || item.count > 1000000 || item.supply || item.power || item.due || item.fits ||
      amounts.some(k => item[k] != null && (!Number.isSafeInteger(item[k]) || item[k] < 0))) return null

  const id = item.id, bags = tripBags(trips)
  // Per-card choices and rejected matches must stay with their original identity.
  if (item.mystery || item.partOf?.length || item.notFor?.length || item.transfer?.length ||
      [...inv.items.values()].some(i => !i.retired && (i.partOf?.includes(id) || i.transfer?.some(t => t.item === id)))) return null
  if (reason(inv, item, bags) || attachedTo(inv, id).length || partsOf(inv, id).length ||
      usesGear(gear, id) || care.devices.has(id) || (clothes.has(id) && clothes.get(id).state !== 'clean')) return null
  for (const t of trips.values()) {
    if (!t.closed && (t.need.includes(id) || t.wear.has(id) || t.gained.has(id) ||
        [...t.departed.values()].some(d => d.took.includes(id)))) return null
  }

  const from = locate(inv, id)?.place ?? null
  if (from ? !inv.places.has(from) : inv.doubts.has(id)) return null
  if (item.home != null && !inv.places.has(item.home)) return null
  const options = places(inv, bags).filter(p => p.id !== from)
  if (!options.length) return null
  // The ledger compares the new identity against the old pool, including the source.
  const matches = twins({ ...item, id: undefined }, inv.items.values())
  return { inv, item, from, options, matches, others: matches.filter(m => m.id !== id) }
}

export function splitAmounts(item, n) {
  check(Number.isSafeInteger(n) && n > 0 && n < item.count, 'Укажи целое количество меньше исходного.')
  const kept = { count: item.count - n }, moved = { count: n }
  for (const key of amounts) {
    const total = item[key]
    if (total == null) continue
    // Round the new share half up exactly once, even when total * n exceeds MAX_SAFE_INTEGER.
    const units = BigInt(item.count)
    moved[key] = Number((BigInt(total) * BigInt(n) + units / 2n) / units)
    kept[key] = total - moved[key]
  }
  return { kept, moved }
}

export function sendPortion(app, draft, { n, place, reviewed }) {
  const { inv, item, from, options, matches, others } = draft
  const { store } = app
  store.sync()
  check(app.home.personal && store.view.inv === inv && app.inv === inv,
    'Список изменился. Открой карточку заново.')
  const target = options.find(p => p.id === place)
  check(target, 'Выбери другое место.')
  check(!others.length || reviewed === true, 'Сверь похожие карточки.')
  const { kept, moved } = splitAmounts(item, n)

  // A future edit could otherwise overwrite the remainder when the ledger replays by time.
  const at = new Date().toISOString()
  const spots = new Set([from, place, item.home].filter(Boolean))
  check(!store.log.some(e => (e.at || e.received) > at && !inv.voided.has(e.id) &&
    (e.item === item.id || (e.kind.startsWith('place.') && spots.has(e.place)))),
    'Есть более поздняя запись. Проверь время и место.')

  // Only projected card fields travel. Photos and prior sightings stay with their original ID.
  const { id, ...fields } = structuredClone(item)
  const next = newId('i')
  const evidence = { fromItem: id, toItem: next, fromPlace: from, toPlace: place, moved: n, total: item.count }
  const meta = { at, source: 'portion', evidence }
  const events = [
    { kind: 'item.edit', item: id, ...kept, ...meta },
    { kind: 'item.add', item: next, ...fields, ...moved, ...meta },
    { kind: 'seen', item: next, place, ...meta }
  ]
  const review = { item: next, matches: matches.map(m => m.id) }
  const note = item.label + ' · ' + n + ' из ' + item.count + ' шт. → ' + target.label
  check(app.send(events, note, { review, guardUndo: true }),
    'Перенос не подтверждён. Обнови страницу и проверь количество перед повтором.')
  return next
}
