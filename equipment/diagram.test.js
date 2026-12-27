import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { diagram } from './diagram.js'

const { links, remove } = JSON.parse(readFileSync(new URL('../contracts/v1/room-trip.json', import.meta.url))).equipment
const edge = (id, from, to, carries = 'video') => ({ id, from: from + '.out', to: to + '.in', carries })

test('v1 cut preserves the complete route and source-specific loss', () => {
  assert.deepEqual(diagram(links, remove), { path: links, lost: [{ from: 'camera', to: 'computer' }], alternate: null })
  assert.equal(diagram(links, 'missing'), null)
})

test('bypasses retain actual capability labels, including power and unknown', () => {
  for (const carries of ['power only', 'video', '', 'unknown']) {
    const alt = [edge('a', 'capture', 'switch', carries), edge('b', 'switch', 'computer', carries)]
    const r = diagram([...links, ...alt], remove)
    assert.deepEqual(r.alternate, alt)
    assert.deepEqual(r.lost, [])
    assert.equal('safe' in r, false)
  }
})

test('cycles stop before repeating devices and never imply safety', () => {
  const r = diagram([...links, edge('back', 'computer', 'camera')], remove)
  assert.deepEqual(r.path, links)
  assert.deepEqual(r.lost, [])
  assert.equal(r.alternate, null)
  assert.equal('safe' in r, false)
})

test('fork order does not choose a source or drop a lost pair', () => {
  const fork = edge('b', 'other', 'capture')
  for (const graph of [[fork, ...links], [...links, fork]]) {
    const r = diagram(graph, remove)
    assert.deepEqual(r.path, [links[1]])
    assert.deepEqual(r.lost.map(x => x.from).sort(), ['camera', 'other'])
  }
})

test('long simple chains have no nine-link cutoff', () => {
  const chain = Array.from({ length: 14 }, (_, i) => edge(String(i), 'd' + i, 'd' + (i + 1)))
  assert.deepEqual(diagram(chain, '5').path, chain)
})
