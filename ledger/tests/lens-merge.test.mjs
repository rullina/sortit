import test from 'node:test'
import assert from 'node:assert/strict'
import { lensProposals } from '../../web/lens-merge.js'

const item = (label, count = 1) => ({ label, count, uncertain: false, selected: true })
const compare = (before, after) => lensProposals(null, [item(before)], [item(after)])[0]

test('matches reordered words, inflected colors and added details', () => {
  for (const [before, after] of [
    ['кабель белый', 'белый USB-кабель'],
    ['белый USB-кабель', 'Белый кабель USB-C'],
    ['Кабель USB-C белый', 'Белый USB-кабель'],
    ['белые кабели USB-С', 'кабель USB-C белый'],
    ['очки чёрные', 'ЧЕРНЫЕ — очки'],
    ['синяя щётка', 'Щетка, синее'],
    ['Наушники', 'чёрные беспроводные наушники'],
    ['Наушники белые', 'НАУШНИКИ'],
  ]) {
    const proposal = compare(before, after)
    assert.equal(proposal.index, 0, after)
    assert.ok(proposal.reason)
    assert.equal(proposal.row.label, after)
  }
})

test('keeps distinct objects, variants, models and accessories apart', () => {
  for (const [before, after] of [
    ['Кабель белый', 'чёрный USB-кабель'],
    ['Кабель USB-C', 'Кабель USB-A'],
    ['Кабель USB-C — USB-C', 'Кабель USB-A — USB-C'],
    ['Кабель USB', 'Адаптер USB'],
    ['Кабель', 'Удлинитель для кабеля'],
    ['Наушники', 'Наушники с чехлом'],
    ['Наушники проводные', 'Беспроводные наушники'],
    ['Камера X100', 'Камера X101'],
    ['Белый', 'белые'],
    ['', '—'],
  ]) {
    const proposal = compare(before, after)
    assert.equal(proposal.index, -1, after)
    assert.equal(proposal.reason, '')
  }
})

test('preserves edits and reports count conflicts even for unchecked rows', () => {
  const rows = Object.freeze([Object.freeze(item('Ключи')),
    Object.freeze({ ...item('Кабель белый', 4), selected: false })])
  const found = Object.freeze([
    Object.freeze({ ...item('Белый USB-кабель', 2), uncertain: true, id: 'extra' }),
    Object.freeze(item('Книга')),
  ])
  const [match, fresh] = lensProposals(null, rows, found)
  assert.equal(match.index, 1)
  assert.match(match.reason, /количество/i)
  assert.deepEqual(match.row, { label: 'Белый USB-кабель', count: 2, uncertain: true, selected: false })
  assert.deepEqual(fresh, { row: { ...item('Книга'), selected: false }, index: -1, reason: '' })
  match.row.label = 'Новое название'
  assert.equal(found[0].label, 'Белый USB-кабель')
  assert.equal(rows[1].label, 'Кабель белый')
})

test('never chooses among multiple hits by position, quantity or checkmark', () => {
  const rows = [item('Наушники', 1), { ...item('Наушники белые', 2), selected: false }]
  for (const order of [rows, [...rows].reverse()]) {
    const [proposal] = lensProposals(null, order, [item('Наушники')])
    assert.equal(proposal.index, -1)
    assert.match(proposal.reason, /несколько/)
    assert.equal(proposal.row.selected, false)
  }
})

test('compares only against the review list and never creates additional rows', () => {
  const found = [item('Рюкзак'), item('Рюкзак')]
  assert.deepEqual(lensProposals(null, found, []), [])
  const proposals = lensProposals(null, [], found)
  assert.deepEqual(proposals.map(p => p.index), [-1, -1])
  assert.notEqual(proposals[0].row, proposals[1].row)
  assert.ok(proposals.every(p => !p.row.selected))
})

test('the real overview and both close-up labels refer to the same review candidate',()=>{
  for (const label of ['Белый кабель USB-C', 'Белый кабель USB-C — USB-C']) {
    assert.equal(compare('белый USB-кабель', label).index,0)
    assert.equal(compare(label, 'Белый кабель USB-C').index,0)
  }
})
