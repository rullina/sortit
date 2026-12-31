import { validateBoxBatch } from '../web/box-review.js'
import {checkWearBatch,validateProfile} from '../web/wardrobe.js'
import { twins } from '../web/twins.js'
import { binary } from './passport.mjs'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { appendAll, fitMessage, project, locate, staleFit } from '../inventory/index.js'
import { check, datePart, fold, stats } from './core.mjs'

function card(data) {
  check(!('innerMm' in data || 'outerMm' in data), fitMessage('invalid-place-size-type'))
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
  return { ...(data.wardrobe!==undefined&&{wardrobe:validateProfile(data.wardrobe)}), label, count, traits, category: text('category'), note: text('note', 4000), model: text('model'),
    purchaseKop: amount('purchaseKop'), valueKop: amount('valueKop'), purchased: datePart(text('purchased', 10)),
    productUrl: url('productUrl'), modelUrl: url('modelUrl'), sizeMm, sizeSource: sizeMm ? text('sizeSource', 2048) : '' }
}

function list(state) {
  return [...state.items.values()].reverse().map(item => {
    const place = state.places.get(locate(state, item.id)?.place)?.label ?? ''
    return { ...item, ...(item.sizeMm && {sizeMm:[item.sizeMm[0],item.sizeMm[2],item.sizeMm[1]]}), count: item.count ?? 1, traits: item.traits || [], place, year: (item.purchased || '').slice(0, 4) }
  })
}

export function openLedger(path, base = []) {
  const db = new DatabaseSync(path)
  db.exec('PRAGMA busy_timeout=4000; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS ledger(seq INTEGER PRIMARY KEY, body TEXT NOT NULL)')
  db.exec('CREATE TABLE IF NOT EXISTS item_photos(id TEXT PRIMARY KEY,mime TEXT,body BLOB)')
  const all = db.prepare('SELECT body FROM ledger ORDER BY seq')
  const insert = db.prepare('INSERT INTO ledger(body) VALUES(?)')
  const log = () => [...base, ...all.all().map(row => {
    const e = JSON.parse(row.body)
    // The original card API takes W,H,D. Scene and packing events use W,D,H.
    if (!e.received && e.sizeMm && e.sizeSource !== undefined) e.sizeMm = [e.sizeMm[0],e.sizeMm[2],e.sizeMm[1]]
    return e
  })]
  function read(events = log()) {
    return { revision: events.length, rows: list(project(events)) }
  }
  function write(cmd) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const events = log()
      check(cmd?.revision === events.length, 'Список изменился. Сверьте данные с новой версией в другой вкладке.', 409)
      if (cmd.action === 'append') {
        const batch = cmd.events
        check(Array.isArray(batch) && batch.length && batch.length <= 1000, 'Проверьте размер записи.')
        check(!staleFit(events, batch), fitMessage('stale-fit'), 409)
        const protectedIds = new Set(base.map(e => e.id))
        for (const e of batch) {
          check(typeof e?.id === 'string' && e.id && typeof e.kind === 'string' &&
            Number.isFinite(Date.parse(e.received)) && !protectedIds.has(e.of), 'Некорректная запись.')
          if (e.kind === 'item.add' || e.kind === 'item.edit') {
            for (const field of ['purchaseKop', 'valueKop']) {
              const v = e[field]
              check(v == null || (Number.isSafeInteger(v) && v >= 0), 'Проверьте сумму.')
            }
            if (e.wardrobe!==undefined) validateProfile(e.wardrobe)
            if (e.purchased != null) datePart(e.purchased)
            if (e.traits != null) card({ label: 'item', traits: e.traits, modelUrl: e.modelUrl, productUrl: e.productUrl })
          }
        }
        try { validateBoxBatch(events,batch) } catch(e) { check(false,e.message,409) }
        const result = appendAll(events, batch)
        const bad = result.receipts.find(r => r.status !== 'accepted')
        check(!bad, fitMessage(bad?.reason) || 'Действие отклонено. Сверьте записи.')
        const before=project(events), after=project(result.events)
        checkWearBatch(events,batch,after.items)
        const added=[...after.items.values()].filter(i=>!i.retired&&!before.items.has(i.id))
        const reviewed=id=>cmd.review?.item===id&&Array.isArray(cmd.review.matches)?cmd.review.matches:[]
        const pool=[...before.items.values()]
        for(const item of added){
          const similar=twins(item,pool)
          check(similar.every(m=>reviewed(item.id).includes(m.id)), 'Похожая вещь уже есть. Сверьте карточки перед добавлением.',422)
          pool.push(item)
        }
        if(cmd.photo){
          const {id,body}=cmd.photo
          check(added.some(i=>i.id===id)&&typeof id==='string'&&id.length<=120&&!id.startsWith('extra:'),'Проверьте карточку фото.')
          const {b,ext}=binary(body,true)
          for(const row of db.prepare('SELECT id FROM item_photos WHERE body=?').all(b)){
            const owner=row.id.startsWith('extra:')?row.id.slice(6,-65):row.id
            const prior=before.items.get(owner)
            check(!prior||prior.retired||reviewed(id).includes(owner),'Это фото уже есть. Проверьте существующую карточку.',422)
          }
          db.prepare('INSERT INTO item_photos VALUES(?,?,?)').run(id,ext==='jpg'?'image/jpeg':'image/png',b)
        }
        const rows = list(after).filter(r => !r.retired)
        for (const key of ['purchaseKop','valueKop']) stats(rows, key, 'place')
        for (const e of batch) insert.run(JSON.stringify(e))
        db.exec('COMMIT')
        return { revision: result.events.length }
      }
      const state = project(events), item = cmd.id || randomUUID(), prev = state.items.get(item)
      check(cmd.id === undefined || prev, 'Карточка не найдена.')
      // A late observation can trail a newer card. Never replay an edit before its own item was created.
      const time = e => Date.parse(e?.at || e?.received) || 0
      const latest = events.reduce((t,e) => e.item===item && e.kind.startsWith('item.') ? Math.max(t,time(e)) : t, time(events.at(-1)))
      const at = new Date(Math.max(Date.now(),latest)).toISOString()
      const batch = []
      const push = e => batch.push({ id: randomUUID(), at, ...e })
      if (cmd.action === 'archive') {
        check(prev && !prev.retired, 'Вещь уже в архиве или не найдена.')
        push({ kind: 'item.retire', item })
      } else if (cmd.action === 'restore') {
        check(prev?.retired, 'Вещи нет в архиве.')
        check(cmd.allowDuplicate===true||!twins(prev,[...state.items.values()]).length,'Похожая вещь уже есть. Подтвердите возврат отдельной карточки.',422)
        push({ kind: 'void', of: prev.retired })
      } else {
        check(cmd.action === 'save' && cmd.data && !prev?.retired, 'Проверьте действие с карточкой.')
        // A partial edit must preserve all omitted fields, including the last sighting.
        const next = card({ ...prev, ...(prev?.sizeMm && {sizeMm:[prev.sizeMm[0],prev.sizeMm[2],prev.sizeMm[1]]}), ...cmd.data })
        if (!prev && cmd.allowDuplicate!==true)
          check(!twins(next,[...state.items.values()]).length,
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
      const normalized = batch.map(e => e.sizeMm ? {...e,sizeMm:[e.sizeMm[0],e.sizeMm[2],e.sizeMm[1]]} : e)
      const result = appendAll(events, normalized)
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
  return { log, read, write, db, close: () => db.close() }
}
