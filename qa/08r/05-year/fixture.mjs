import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { readBackup } from '../../../web/store.js'
import assert from 'node:assert/strict'

export function fixture() {
  const events = []
  function add(data, day = 0) {
    const at = new Date(Date.UTC(2025, 0, 1 + day, 8, 0, events.length)).toISOString()
    events.push({ id: 'evt' + events.length, at, received: at, ...data })
  }
  const places = [
    ['home', 'Home', 'home', null], ['studio', 'Studio', 'room', 'home'],
    ['cab', 'Cabinet', 'cabinet', 'studio'], ['s03', 'Shelf 03', 'shelf', 'cab'],
    ['desk', 'Desk', 'surface', 'studio']
  ]
  for (const [place, label, type, parent] of places) add({ kind: 'place.add', place, label, type, parent })
  for (let n = 1; n <= 600; n++) {
    const item = 'q' + n
    add({ kind: 'item.add', item, label: 'Adapter ' + n, aliases: ['needle' + n], home: 's03' })
    add({ kind: 'seen', item, place: 's03' })
  }
  for (let day = 0; day < 365; day++) {
    for (let k = 0; k < 4; k++) {
      const index = day * 4 + k
      add({ kind: 'seen', item: 'q' + (1 + index % 599), place: index % 2 ? 'desk' : 's03' }, day)
    }
  }
  add({ kind: 'seen', item: 'q600', place: 'cab' }, 364)
  return { format: 'sortit-log', version: 1, gen: 'qa-year', events }
}

if (process.argv[2]) {
  const data = fixture()
  const text = JSON.stringify(data)
  const check = readBackup(text)
  assert.deepEqual(check.bad, [])
  assert.deepEqual(check.events, data.events)
  writeFileSync(join(process.argv[2], 'year-v1.json'), text)
  console.log(data.events.length, Buffer.byteLength(text))
}
