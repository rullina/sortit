import test from 'node:test'
import assert from 'node:assert/strict'
import { drawPage, labelsFile, placeTags, sheet } from './labels.js'

const tagsFor = rows => {
  const places = new Map(rows.map(([id, label, parent]) => [id, { label, parent }]))
  return placeTags({ places }, rows.map(([id]) => id), parent => parent)
}

test('same shelf numbers keep their distinct parent paths and leading zeros', () => {
  const rows = [['a', '  Shelf 03  ', 'Studio · Cabinet 01'], ['b', 'Shelf 03', 'Hall · Cabinet 02']]
  const tags = tagsFor([...rows, rows[0]])
  assert.deepEqual(tags, rows.map(([, , where]) => ({ kind: 'place', big: '03', small: 'Shelf', where })))
})

test('unnumbered places keep their names, long codes retain every digit', () => {
  const [plain, code] = tagsFor([['a', 'Left drawer', 'Studio'], ['b', 'Box AB-0001234', 'Hall']])
  assert.deepEqual(plain, { kind: 'place', big: 'Left drawer', small: '', where: 'Studio' })
  assert.deepEqual(code, { kind: 'place', big: 'AB-0001234', small: 'Box', where: 'Hall' })
})

test('empty, ambiguous or unreadable selections cannot produce a PDF', async () => {
  const tags = tagsFor([['a', 'Shelf 03', 'Studio'], ['b', ' shelf   03 ', 'Studio'], ['c', ' ', 'Hall'],
    ['d', 'x'.repeat(65), 'Hall'], ['e', '07', 'y'.repeat(97)]])
  assert.ok(tags.every(tag => tag.blocked))
  for (const tag of tags) await assert.rejects(labelsFile([tag]), RangeError)
  await assert.rejects(labelsFile([]), RangeError)
  assert.deepEqual(tagsFor([]), [])
  const [missing] = placeTags({ places: new Map([['x', { label: 'Shelf 03', parent: 'unknown' }]]) }, ['x'], () => '')
  assert.ok(missing.blocked)
})

test('a full tag stays in bounds and keeps the last parent number in both render sizes', t => {
  const parent = 'A'.repeat(60) + ' · Cabinet 0097', name = 'B'.repeat(48), number = '003521'
  const tags = tagsFor([['a', name + ' ' + number, parent]])
  const page = sheet(tags)
  const calls = [], context = {
    scale() {}, fillRect() {}, setLineDash() {}, strokeRect() {},
    measureText(text) { return { width: text.length * parseFloat(this.font.split(' ')[1]) } },
    fillText(text, x, y, width) { calls.push({ text, x, y, width }) }
  }
  const before = globalThis.document
  t.after(() => { if (before === undefined) delete globalThis.document; else globalThis.document = before })
  globalThis.document = { createElement: () => ({ getContext: () => context }) }
  for (const scale of [4, 10]) {
    calls.length = 0
    const canvas = drawPage(page, 0, scale)
    assert.deepEqual([canvas.width, canvas.height], [210 * scale, 297 * scale])
    assert.equal(calls.map(call => call.text).join(''), number + name + parent)
    assert.ok(calls.every(call => call.x >= 10 && call.x + call.width <= 104 && call.y > 10 && call.y < 40))
  }
})

test('the nineteenth place starts a new A4 sheet', () => {
  const tags = tagsFor(Array.from({ length: 19 }, (_, n) => [String(n), 'Shelf ' + n, 'Cabinet 01']))
  const pages = sheet(tags)
  assert.equal(pages[17].page, 0)
  assert.equal(pages[18].page, 1)
})
