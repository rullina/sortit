import test from 'node:test'
import assert from 'node:assert/strict'
import { findOne, hearSupply, foldSupplies } from './supplies.js'

const aa = { id: 'aa', label: 'Батарейки AA', supply: { min: 2 }, count: 6 }
const aaa = { id: 'aaa', label: 'Батарейки AAA', supply: { min: 2 }, count: 9 }

test('duplicate labels, shared stems and aliases never pick the first or only tracked item', () => {
  for (const other of [aaa, { ...aaa, label: aa.label }, { id: 'x', label: 'Cells', aliases: ['батарейки'] }]) {
    for (const items of [[aa, other], [other, aa]]) {
      assert.equal(findOne('батареек', items), null)
      for (const text of ['Кончились батарейки', 'Осталось 2 батарейки', 'Купил батарейки 8 шт', 'Купил батарейки']) {
        assert.equal(hearSupply(text, items), null)
        const result = hearSupply(text, items, { includeAmbiguous: true })
        assert.equal(result.kind, 'ambiguous')
        assert.deepEqual(result.matches, items)
      }
    }
  }
})

test('ambiguous purchases stay separate from unlisted purchases and matching shopping requests', () => {
  const wants = [{ id: 's', label: 'Мыло' }, { id: 'b', label: 'Батарейки' }]
  assert.equal(hearSupply('Купил батарейки', [aa, aaa], { wants }), null)
  assert.equal(hearSupply('Купил 3', []), null)
  assert.deepEqual(hearSupply('Купил мыло', [], { wants }), { kind: 'bought', item: null, name: 'мыло', n: null })
  assert.equal(findOne('мыло', wants).id, 's')
  for (const list of [[aa, aaa], [aaa, aa]]) {
    assert.equal(hearSupply('Купил батарейки', [], { wants: list }), null)
    assert.equal(hearSupply('Купил батарейки', [], { wants: list, includeAmbiguous: true }).kind, 'ambiguous')
  }
})

test('an explicit supply reaches its threshold, recovers after a purchase and replays undo', () => {
  for (const items of [[aa, aaa], [aaa, aa]]) {
    const log = items.map(({ id, ...rest }) => ({ id: 'add-' + id, kind: 'item.add', item: id, ...rest }))
    const reload = () => foldSupplies(JSON.parse(JSON.stringify(log))).list
    const low = () => reload().filter(s => s.low).map(s => s.id)
    const left = hearSupply('Осталось 2 батарейки AA', items)
    assert.deepEqual(left, { kind: 'left', item: aa, n: 2 })
    log.push({ id: 'left', kind: 'item.edit', item: left.item.id, count: left.n })
    assert.deepEqual(low(), ['aa'])
    const bought = hearSupply('Купил батарейки AA 8 шт', items)
    assert.equal(bought.item.id, 'aa')
    log.push({ id: 'buy', kind: 'item.edit', item: bought.item.id, count: left.n + bought.n })
    assert.deepEqual(low(), [])
    assert.equal(reload().find(s => s.id === 'aa').n, 10)
    log.push({ id: 'undo', kind: 'void', of: 'buy' })
    assert.deepEqual(low(), ['aa'])
    assert.equal(reload().find(s => s.id === 'aaa').n, 9)
  }
})
