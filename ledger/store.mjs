import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { appendAll, project, locate } from '../inventory/index.js'
import { check, datePart, fold, stats } from './core.mjs'

function card(data) {
  const text = (key, max = 180) => {
    const s = data[key] ?? ''
    check(typeof s === 'string' && s.length <= max, 'Проверьте длину полей карточки.')
    return s.trim()
  }
  const url = key => {
    const s = text(key, 2048)
    if (!s) return ''
    check(URL.canParse(s) && ['http:', 'https:'].includes(new URL(s).protocol) &&
      !new URL(s).username && !new URL(s).password, 'Нужна полная ссылка на страницу товара или 3D-модель.')
    return s
  }
  const amount = key => {
    const v = data[key] ?? null
    check(v === null || (Number.isSafeInteger(v) && v >= 0), 'Проверьте сумму.')
    return v
  }
  const count = data.count ?? 1, label = text('label'), sizeMm = data.sizeMm ?? null
  check(label, 'Укажите название вещи.')
  check(Number.isInteger(count) && count > 0 && count <= 1000000, 'Укажите целое количество от 1 до 1 000 000.')
  check(sizeMm === null || (Array.isArray(sizeMm) && sizeMm.length === 3 &&
    sizeMm.every(n => Number.isFinite(n) && n > 0 && n < 1e6)), 'Проверьте три размера в миллиметрах.')
  const traits = data.traits ?? []
  check(Array.isArray(traits) && traits.length <= 50 && traits.every(t => Array.isArray(t) && t.length === 2 &&
    t.every(v => typeof v === 'string' && v.trim() && v.length <= 180)) &&
    new Set(traits.map(([name]) => fold(name))).size === traits.length, 'Проверьте названия и значения характеристик. Повторов быть не должно.')
  return { label, count, traits, category: text('category'), note: text('note', 4000), model: text('model'),
    purchaseKop: amount('purchaseKop'), valueKop: amount('valueKop'), purchased: datePart(text('purchased', 10)),
    productUrl: url('productUrl'), modelUrl: url('modelUrl'), sizeMm, sizeSource: sizeMm ? text('sizeSource', 2048) : '' }
}

function list(state) {
  return [...state.items.values()].reverse().map(item => {
    const place = state.places.get(locate(state, item.id)?.place)?.label ?? ''
    return { ...item, place, year: item.purchased.slice(0, 4) }
  })
}

export function openLedger(path) {
  const db = new DatabaseSync(path)
  db.exec('PRAGMA busy_timeout=4000; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS ledger(seq INTEGER PRIMARY KEY, body TEXT NOT NULL)')
  const all = db.prepare('SELECT body FROM ledger ORDER BY seq')
  const insert = db.prepare('INSERT INTO ledger(body) VALUES(?)')
  const log = () => all.all().map(row => JSON.parse(row.body))
  function read(events = log()) {
    return { revision: events.length, rows: list(project(events)) }
  }
  function write(cmd) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const events = log()
      check(cmd?.revision === events.length, 'Список изменился. Сверьте данные с новой версией в другой вкладке.', 409)
      const state = project(events), item = cmd.id || randomUUID(), prev = state.items.get(item)
      check(cmd.id === undefined || prev, 'Карточка не найдена.')
      const at = new Date(Math.max(Date.now(), events.length ? Date.parse(events.at(-1).at) : 0)).toISOString()
      const batch = []
      const push = e => batch.push({ id: randomUUID(), at, ...e })
      if (cmd.action === 'archive') {
        check(prev && !prev.retired, 'Вещь уже в архиве или не найдена.')
        push({ kind: 'item.retire', item })
      } else if (cmd.action === 'restore') {
        check(prev?.retired, 'Вещи нет в архиве.')
        push({ kind: 'void', of: prev.retired })
      } else {
        check(cmd.action === 'save' && cmd.data && !prev?.retired, 'Проверьте действие с карточкой.')
        // A partial edit must preserve all omitted fields, including the last sighting.
        const next = card({ ...prev, ...cmd.data })
        if (!prev && !cmd.allowDuplicate)
          check(![...state.items.values()].some(i => !i.retired && fold(i.label) === fold(next.label) && fold(i.model) === fold(next.model)),
            'Похожая вещь уже есть. Добавить ещё одну отдельную карточку?', 422)
        next.valuedAt = next.valueKop === null ? null : next.valueKop === prev?.valueKop ? prev.valuedAt : at
        push({ kind: prev ? 'item.edit' : 'item.add', item, ...next })
        if ('place' in cmd.data) {
          const raw = cmd.data.place
          check(typeof raw === 'string' && raw.length <= 180, 'Проверьте название места.')
          const label = raw.trim().replace(/\s+/g, ' ')
          const current = locate(state, item)?.place
          check(label || !current, 'Укажите новое место или оставьте последнее известное.')
          if (label) {
            let place = [...state.places.values()].find(p => fold(p.label) === fold(label))?.id
            if (!place) {
              place = randomUUID()
              push({ kind: 'place.add', place, label })
            }
            if (current !== place) push({ kind: 'seen', place, item })
          }
        }
      }
      const result = appendAll(events, batch)
      check(result.receipts.every(r => r.status === 'accepted'), 'Не удалось записать все изменения.')
      const view = read(result.events)
      for (const key of ['purchaseKop', 'valueKop']) stats(view.rows.filter(r => !r.retired), key, 'place')
      for (const e of batch) insert.run(JSON.stringify(e))
      db.exec('COMMIT')
      return { ...view, changed: item }
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  return { read, write, db, close: () => db.close() }
}
