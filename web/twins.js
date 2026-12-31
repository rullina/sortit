const PLACEHOLDERS = new Set([
  'none', 'unknown', 'unspecified', 'default', 'generic', 'universal', 'standard', 'no name',
  'noname', 'model', 'serial', 'test', 'n a', 'na', 'нет', 'нет данных', 'не указан',
  'не указано', 'неизвестно', 'неизвестен', 'без модели', 'без номера', 'б н', 'тест',
])
const GENERIC_MODELS = new Set([
  'usb', 'usb a', 'usb c', 'type c', 'hdmi', 'aaa', 'батарейка', 'кабель',
  'зарядка', 'переходник', 'штатив', 'камера', 'чехол', 'наушники',
])
const SERIAL_KEYS = new Set([
  'serial', 'serial number', 'serial no', 'serial num', 'serialnumber', 'sn', 's n',
  'серийный номер', 'серийный', 'серийник', 'сер номер', 'заводской номер',
])
const PLACEHOLDER_NUMBERS = new Set(['1234', '12345', '123456', '123456789', '1234567890'])
const NON_PRODUCT_PATHS = /^\/(?:catalog(?:ue)?|shop|store|products?|items?|search|category|categories|cart|login|home|index\.html)?\/?$/

function fold(value) {
  return typeof value === 'string'
    ? value.normalize('NFC').toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim()
    : ''
}

function modelOf(value) {
  const name = fold(value)
  if (!name || PLACEHOLDERS.has(name) || GENERIC_MODELS.has(name)) return ''
  const compact = name.replaceAll(' ', '')
  if (GENERIC_MODELS.has(compact) || /^(.)\1+$/u.test(compact)) return ''
  if (/^\p{N}+$/u.test(compact)) {
    return compact.length >= 4 && !PLACEHOLDER_NUMBERS.has(compact) ? compact : ''
  }
  const hasNumber = /\p{N}/u.test(compact)
  if (hasNumber) return compact.length >= 3 ? compact : ''
  return compact.length >= 5 ? name : ''
}

function serialsOf(traits) {
  if (!Array.isArray(traits)) return []
  return traits.flatMap(trait => {
    if (!Array.isArray(trait) || !SERIAL_KEYS.has(fold(trait[0]))) return []
    const name = fold(trait[1])
    const compact = name.replaceAll(' ', '')
    if (compact.length < 4 || PLACEHOLDERS.has(name) || /^(.)\1+$/u.test(compact) ||
        PLACEHOLDER_NUMBERS.has(compact)) return []
    return [compact]
  })
}

function productUrlOf(value) {
  if (typeof value !== 'string' || !URL.canParse(value)) return ''
  const url = new URL(value)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return ''
  const path = url.pathname.toLowerCase()
  if (NON_PRODUCT_PATHS.test(path)) {
    const queryProduct = /^\/(?:products?|items?)?\/?$/.test(path) &&
      ['id', 'product', 'productId', 'item', 'itemId', 'sku'].some(key => url.searchParams.get(key)?.trim())
    if (!queryProduct) return ''
  }
  const tracking = [...url.searchParams.keys()].filter(key => /^(utm_.+|gclid|fbclid|yclid)$/i.test(key))
  for (const key of tracking) url.searchParams.delete(key)
  return url.href
}

function profile(item) {
  return {
    label: fold(item.label),
    aliases: Array.isArray(item.aliases) ? item.aliases.map(fold).filter(Boolean) : [],
    model: modelOf(item.model),
    url: productUrlOf(item.productUrl),
    serials: serialsOf(item.traits),
  }
}

function oneTypo(a, b) {
  if (a[0] !== b[0] || Math.abs(a.length - b.length) > 1 || !/^\p{L}+$/u.test(a) || !/^\p{L}+$/u.test(b)) return false
  if (a.length > b.length) [a, b] = [b, a]
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (a.length !== b.length) return a.slice(i) === b.slice(i + 1)
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
}

function nearNames(a, b) {
  if (!a || !b) return false
  const first = a.split(' ')
  const second = b.split(' ')
  if (first.length !== second.length) return false
  const differences = first.map((word, i) => word === second[i] ? -1 : i).filter(i => i >= 0)
  if (differences.length !== 1) return false
  const [i] = differences
  const min = first.length === 1 ? 8 : 6
  return Math.min(first[i].length, second[i].length) >= min && oneTypo(first[i], second[i])
}

function score(a, b) {
  const serial = a.serials.some(value => b.serials.includes(value))
  const label = !!a.label && a.label === b.label
  const url = !!a.url && a.url === b.url
  const model = !!a.model && a.model === b.model
  const alias = a.aliases.includes(b.label) || b.aliases.includes(a.label) ||
    a.aliases.some(name => !GENERIC_MODELS.has(name) && !PLACEHOLDERS.has(name) && b.aliases.includes(name))

  // A weaker signal can break ties within a stronger one.
  const rank = 32 * serial + 16 * label + 8 * url + 4 * model + 2 * alias
  if (rank) {
    const reason = serial ? 'Совпадает серийный номер'
      : label ? 'Совпадает название'
      : url ? 'Совпадает ссылка на товар'
      : model ? 'Совпадает модель'
      : 'Совпадает псевдоним'
    return { rank, reason }
  }

  const conflictingIdentifiers = (a.model && b.model) || (a.serials.length && b.serials.length)
  if (!conflictingIdentifiers && nearNames(a.label, b.label)) return { rank: 1, reason: 'Похожее название' }
  return null
}

export function twins(draft, items) {
  const query = profile(draft)
  const matches = []
  for (const item of items) {
    if (!item?.id || item.id === draft.id || item.retired) continue
    const match = score(query, profile(item))
    if (match) matches.push({ id: item.id, ...match })
  }
  matches.sort((a, b) => b.rank - a.rank || (a.id < b.id ? -1 : Number(a.id > b.id)))
  return matches.slice(0, 3).map(({ id, reason }) => ({ id, reason }))
}
