export function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status })
}

export function money(value) {
  if (value == null || value === '') return null
  const s = String(value).trim().replace(/\s*₽$/, '')
  check(/^(?:\d+|\d{1,3}(?:\s\d{3})+)(?:[.,]\d{1,2})?$/.test(s), 'Проверьте сумму в рублях, например 12 500,50.')
  const [whole, fraction = ''] = s.replace(/\s/g, '').split(/[.,]/)
  const kop = Number(whole + fraction.padEnd(2, '0'))
  check(Number.isSafeInteger(kop), 'Сумма слишком велика.')
  return kop
}

export function datePart(s) {
  if (!s) return ''
  const iso = s.length === 4 ? s + '-01-01' : s.length === 7 ? s + '-01' : s
  check(/^[1-9]\d{3}(-\d\d(-\d\d)?)?$/.test(s) && Number.isFinite(Date.parse(iso)) &&
    new Date(iso).toISOString().slice(0, 10) === iso, 'Укажите год, год и месяц или дату вида 2025-08-31.')
  return s
}

export function dimensions(text) {
  if (/упаков|коробк|package|shipping|\d\s*[xх×*]\s*\d+(?:[.,]\d+)?\s*[xх×*]\s*\d+(?:[.,]\d+)?\s*[xх×*]/i.test(text)) return null
  const pattern = /(?:^|[^\p{L}\d.,])(\d+(?:[.,]\d+)?)\s*[xх×*]\s*(\d+(?:[.,]\d+)?)\s*[xх×*]\s*(\d+(?:[.,]\d+)?)\s*(мм|см|mm|cm)(?!\p{L})/giu
  const hits = [...text.matchAll(pattern)]
  if (hits.length !== 1) return null
  const h = hits[0]
  const sizes = h.slice(1, 4).map(n => +(Number(n.replace(',', '.')) * (/см|cm/i.test(h[4]) ? 10 : 1)).toFixed(4))
  return sizes.every(n => n > 0 && n < 1e6) ? sizes : null
}

export const fold = s => s.trim().replace(/\s+/g, ' ').toLowerCase().replaceAll('ё', 'е')
export function stats(rows, key, by) {
  let total = 0, priced = 0, units = 0
  const groups = new Map()
  for (const r of rows) {
    units += r.count

    const label = r[by] || (by === 'place' ? 'Место неизвестно' : by === 'category' ? 'Без категории' : 'Год неизвестен')
    const id = fold(label)
    const g = groups.get(id) || { label, amount: 0, cards: 0, priced: 0 }
    g.cards++
    groups.set(id, g)
    if (r[key] == null) continue
    priced++
    total += r[key]
    check(Number.isSafeInteger(total), 'Сумма превышает допустимый предел.')
    g.amount += r[key]
    g.priced++
  }
  return { total, priced, units, groups: [...groups.values()].sort((a, b) => b.amount - a.amount) }
}

export const decimal = k => k == null ? '' : String(Math.floor(k / 100)) + (k % 100 ? ',' + String(k % 100).padStart(2,'0') : '')
export const rub = k => k == null ? '—' : Math.floor(k / 100).toLocaleString('ru-RU') + (k % 100 ? ',' + String(k % 100).padStart(2,'0') : '') + ' ₽'
