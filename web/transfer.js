import { chain, locate, pathLabel } from '../inventory/index.js'

// The checklist can show private information. The listing only receives reviewed names.
const address = /(?:^|[^\p{L}])(?:адрес|улиц|проспект|переулок|шоссе|набережн|бульвар|квартир|подъезд|дом(?!\p{L})|ул\.|кв\.|пер\.|д\.|пр-т|корп\.|address|street|apartment)/iu
const personal = /(?:^|[^\p{L}])(?:телефон\s*[:+]|паспорт|документ|парол|личн|секрет|банковск|снилс|серийн|заводск|s[ /.-]?n(?!\p{L})|serial|imei|private)|[№#@]|https?:|www\.|\d(?:[ .()-]*\d){6}/iu
const code = /(?:^|[^a-z\d-])(?=[a-z\d-]*\d)[a-z\d-]{8,}/iu
const sensitive = text => address.test(text) || personal.test(text) || code.test(text)
const card = /(?:sim|сим|micro\s*sd|sd)[- ]?карт|карт[аыу] памяти|флешк|накопител|(?:^|[^\p{L}])(?:micro\s*sd|sd|sim)(?:$|[^\p{L}])/iu
const device = /камер|фотоаппарат|телефон|смартфон|планшет|ноутбук|диктофон|регистратор/iu
const visible = (inv, id) => inv.items.has(id) && !inv.items.get(id).retired
const label = i => i.label + (Number.isSafeInteger(i.count) && i.count > 1 ? ' · ' + i.count + ' шт.' : '')
const quote = name => '«' + name + '»'
const names = list => list.map(quote).join(', ')

// A mounted item inherits the last known place, but not a fresh sighting.
function describe(inv, id, now) {
  const item = inv.items.get(id), alerts = [], seen = new Set([id]), mounts = []
  let root = id, lost = false
  while (inv.hosts.has(root)) {
    const to = inv.hosts.get(root).to
    if (seen.has(to) || !visible(inv, to)) { lost = true; break }
    seen.add(to)
    mounts.push(inv.items.get(to).label)
    root = to
  }
  const at = lost ? null : locate(inv, root)
  const path = at?.place && pathLabel(inv, at.place)
  const where = [...mounts.map(n => 'На вещи ' + quote(n)), path || 'Место неизвестно'].join(' · ')
  if (item.owner) alerts.push('Чужая вещь. Сначала договорись с владельцем.')
  if ((item.count ?? 1) < 1) alerts.push('По записи ничего не осталось.')
  if (lost) alerts.push('Проверь крепление. Связь с вещью потеряна.')
  if (at?.doubt || [...seen].some(k => k !== root && inv.doubts.has(k))) alerts.push('Здесь не нашли. Сверь место.')
  else if (at?.at && now - Date.parse(at.at) > 14 * 864e5) alerts.push('Записи больше двух недель. Сверь место.')
  if (path && !at.exact) alerts.push('Точное место не указано.')
  if (chain(inv, at?.place).some(p => p.type === 'person' && p.id !== 'me')) alerts.push('Сейчас у другого человека. Уточни возврат.')
  const text = item.label + ' ' + (item.category || '')
  if (card.test(text)) alerts.push('Проверь личные данные на карте или накопителе.')
  else if (device.test(text) || ['camera', 'laptop', 'tablet'].includes(item.look)) alerts.push('Проверь SIM-карту, карту памяти и аккаунты.')
  const privateName = item.private || item.personal || item.look === 'passport' || sensitive(text) ||
    !/^\p{L}[\p{L}\p{M}\p{Zs}«»()–-]{0,79}$/u.test(item.label)
  if (privateName) alerts.push('Для черновика впиши безопасное название вручную.')
  return { id, label: label(item), where, alerts, reasons: [], blocked: !!item.owner || (item.count ?? 1) < 1,
    publicName: privateName ? '' : label(item) }
}

// Only explicit links and kit membership nominate items. Walk physical mounts
// transitively, never turning every other use of a shared part into an inclusion.
export function transferReview(inv, kits, id, direct, now = Date.now()) {
  if (!visible(inv, id)) return null
  const members = new Set([id, ...direct.filter(k => visible(inv, k))])
  const sets = [...kits.values()].map(k => ({
    label: k.label, items: [...new Set(k.items.filter(key => visible(inv, key)))]
  }))
  for (const kit of sets) if (kit.items.includes(id)) for (const key of kit.items) members.add(key)
  const mounts = new Map()
  for (const [child, { to }] of inv.hosts) if (visible(inv, child) && visible(inv, to)) {
    for (const [a, b] of [[child, to], [to, child]]) {
      if (!mounts.has(a)) mounts.set(a, [])
      mounts.get(a).push(b)
    }
  }
  for (const key of members) for (const other of mounts.get(key) || []) members.add(other)
  const cards = new Map([...members].map(key => [key, describe(inv, key, now)]))
  const main = cards.get(id), rows = [...cards.values()].slice(1)
  const pairings = [], groups = []
  const name = key => label(inv.items.get(key))
  for (const item of inv.items.values()) {
    if (item.retired) continue
    const part = item.id, host = inv.hosts.get(part)?.to
    const parents = new Set([...(item.partOf || []), item.fits, host].filter(key => key !== part && visible(inv, key)))
    for (const parent of parents) {
      if (!members.has(part) && !members.has(parent)) continue
      const attached = parent === host, belongs = item.partOf?.includes(parent)
      pairings.push({ part, parent, attached, left: name(part), right: name(parent) })
      const a = cards.get(part), b = cards.get(parent)
      if (a && (part !== id || parents.size > 1)) {
        const reason = (belongs || item.fits === parent ? 'Подходит к вещи ' : 'Закреплено на вещи ') + quote(name(parent))
        if (parents.size > 1 && parent !== id) a.alerts.push('Общая деталь · нужна и для вещи ' + quote(name(parent)))
        else if (!attached && parent !== id) a.reasons.push(reason)
      }
      if (b && parent !== id) b.reasons.push((attached ? 'На вещи ' : belongs ? 'В составе ' : 'Подходит ') + quote(name(part)))
    }
  }
  for (const kit of sets) if (kit.items.some(key => members.has(key))) {
    groups.push({ ...kit, names: kit.items.map(name) })
    for (const key of kit.items) if (key !== id && cards.has(key)) {
      const row = cards.get(key)
      if (kit.items.includes(id)) row.reasons.push('Вместе в наборе ' + quote(kit.label))
      else row.alerts.push('Также в наборе ' + quote(kit.label))
    }
  }
  const saved = new Map((inv.items.get(id).transfer || []).map(c => [c.item, c.decision]))
  for (const row of rows) row.decision = saved.get(row.id) === 'keep' ? 'keep' :
    saved.get(row.id) === 'give' && !row.blocked ? 'give' : 'check'
  return { main, rows, pairings, groups }
}

export function transferPlan(review, decisions) {
  const { main, rows } = review
  const choices = rows.map(row => {
    const d = decisions.get(row.id) || row.decision
    return { item: row.id, decision: d === 'keep' || (d === 'give' && !row.blocked) ? d : 'check' }
  })
  const out = new Set([main.id, ...choices.filter(c => c.decision === 'give').map(c => c.item)])
  const included = rows.filter(row => out.has(row.id))
  const separate = new Set(), leftBehind = new Set(), detach = []
  for (const { part, parent, left, right, attached } of review.pairings) {
    if (out.has(part) === out.has(parent)) continue
    if (attached) {
      detach.push(card.test(left)
        ? 'Проверь, что носитель ' + quote(left) + ' извлечён из устройства ' + quote(right) + '.'
        : 'Разъедини пару ' + quote(left) + ' и ' + quote(right) + '.')
    } else if (out.has(part)) {
      separate.add('Вещь ' + quote(right) + ' останется без детали ' + quote(left) + '.')
    } else if (parent === main.id) {
      leftBehind.add(left)
    } else {
      separate.add('Деталь ' + quote(left) + ' останется отдельно от вещи ' + quote(right) + '.')
    }
  }
  if (leftBehind.size) separate.add('Отдельно ' + (leftBehind.size === 1 ? 'останется ' : 'останутся ') + names([...leftBehind]) + '.')
  const kits = review.groups.flatMap(kit => {
    const rest = kit.names.filter((_, i) => !out.has(kit.items[i]))
    if (!rest.length || rest.length === kit.items.length) return []
    return ['Пересобери набор ' + quote(kit.label) + (rest.length === 1 ? '. Останется ' : '. Останутся ') + names(rest) + '.']
  })
  return { main, choices, included, warnings: [...detach, ...separate, ...kits],
    pending: choices.filter(c => c.decision === 'check').length }
}

export function listingDraft(plan, confirmed) {
  if (confirmed !== true || plan.main.blocked) return ''
  const title = plan.main.publicName || '[Название вещи]'
  const extras = plan.included.map((row, i) => '• ' + (row.publicName || '[Дополнение ' + (i + 1) + ']'))
  return extras.length ? [title, '', 'В комплекте', ...extras].join('\n') : title
}

export function copyProblem(text) {
  if (!text.trim() || /\[(?:Название вещи|Дополнение \d+)\]/u.test(text)) return 'Заполни названия в скобках.'
  return sensitive(text) ? 'Проверь текст. Убери адреса, контакты и серийные номера.' : ''
}
