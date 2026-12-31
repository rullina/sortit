import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checks, departure } from './checks.js'
import { field } from './field.js'
import { points } from './points.js'

test('safety entries have unique IDs and HTTPS source URLs', () => {
  const all = [...points, ...checks, ...field]
  assert.equal(new Set(all.map(c => c.id)).size, all.length)
  for (const entry of all) {
    assert.ok(entry.id)
    const sources = entry.sources ?? [entry]
    assert.ok(sources.length, entry.id)
    for (const { url } of sources) assert.equal(new URL(url).protocol, 'https:', entry.id)
  }
  for (const [kind, n] of Object.entries({ water: 3, smoke: 3, extinguisher: 1 })) {
    assert.equal(points.filter(p => p.kind === kind).length, n)
  }
})

for (const days of ['short', 'day', 'long', 'week']) {
  for (const gas of ['unknown', 'no', 'yes']) {
    test(`departure checklist for ${days} with gas ${gas}`, () => {
      const ids = departure(days, gas).map(c => c.id)
      assert.equal(new Set(ids).size, ids.length)
      assert.equal(ids.includes('gas-unknown'), gas === 'unknown')
      assert.equal(ids.includes('gas-over-24'), gas === 'yes' && days !== 'short')
      assert.equal(ids.includes('gas-over-48'), gas === 'yes' && ['long', 'week'].includes(days))
      assert.equal(ids.includes('week-plan'), days === 'week')
    })
  }
}
