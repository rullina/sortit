import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { passport } from './passport.mjs'

function setup(t) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  return passport(db, { rooms: [] })
}

test('one invalid safety record rolls back the import and allows a corrected retry', t => {
  const book = setup(t)
  const start = book.snapshot()
  const records = { incidents: { day: '2026-01-01', text: 'Проверка' } }
  assert.throws(() => book.write({ op: 'legacy', records: { ...records, invalid: {} } }))
  assert.deepEqual(book.snapshot(), start)
  book.write({ op: 'legacy', records })
  book.write({ op: 'legacy', records })
  const saved = book.snapshot().cards.filter(c => c.kind === 'safety')
  assert.equal(saved.length, 1)
  assert.deepEqual(saved[0].data, records.incidents)
})

const labels = { device: 'Прибор', system: 'Сеть', contact: 'Контакт', doc: 'Акт', work: 'Ремонт', meter: 'Счётчик' }
for (const [kind, title] of Object.entries(labels)) {
  test(`${kind} rejects stale edits and invalid attachments without changing history`, t => {
    const book = setup(t)
    const data = kind === 'meter' ? { title, unit: 'м³' } : { title }
    const { id, rev } = book.write({ op: 'card', kind, data, rev: 0 })
    const edit = { op: 'card', id, rev, kind, data: { ...data, title: 'Новая запись' } }
    const updated = book.write(edit)
    assert.throws(() => book.write(edit), err => err.status === 409)
    const history = book.history(id)
    assert.deepEqual(history[0].data, data)
    const saved = book.snapshot()
    for (const name of ['пример.pdf', 'пример.jpg', 'пример.png']) {
      const file = { name, body: Buffer.from('invalid').toString('base64') }
      assert.throws(() => book.write({ ...edit, rev: updated.rev, file }))
    }
    assert.deepEqual(book.history(id), history)
    assert.deepEqual(book.snapshot(), saved)
  })
}

test('a duplicate day or a decreasing reading leaves both meter and history unchanged', t => {
  const book = setup(t)
  const { id, rev } = book.write({ op: 'card', kind: 'meter', rev: 0, data: { title: 'Вода', unit: 'м³' } })
  const first = { op: 'reading', id, rev, day: '2026-01-01', reading: '10' }
  const next = book.write(first)
  const saved = book.snapshot()
  assert.equal(saved.readings.length, 1)
  assert.throws(() => book.write({ ...first, rev: next.rev }))
  assert.throws(() => book.write({ ...first, rev: next.rev, day: '2026-01-02', reading: '9' }))
  assert.deepEqual(book.snapshot(), saved)
  book.write({ ...first, rev: next.rev, day: '2026-01-02', reading: '11' })
  assert.equal(book.snapshot().readings.length, 2)
})
