import test from 'node:test'
import assert from 'node:assert/strict'
import { choicesFor, applyChoices } from '../../web/lens-decisions.js'

const row = (label, options) => ({ label, count: 1, uncertain: false, selected: true, ...options })
const appWith = (...items) => ({ inv: { items: new Map(items.map(item => [item.id, item])) } })
const app = appWith()
const freeze = rows => Object.freeze(rows.map(Object.freeze))

test('adds only explicit choices, keeps uncertain additions unchecked and ignores a distinct skipped item', () => {
  const rows = freeze([row('Тетрадь')])
  const found = freeze([row('Ножницы'), row('Ключи'), row('Брелок', { uncertain: true })])
  const choices = choicesFor(app, rows, rows, found)
  assert.ok(choices.every(c => c.canAdd && !c.canRename && !c.row.selected))
  assert.throws(() => applyChoices(app, rows, rows, choices, ['skip', 'skip', 'skip']))
  const result = applyChoices(app, rows, rows, choices, ['add', 'skip', 'add'])
  assert.deepEqual(result.rows, [rows[0], row('Ножницы'), row('Брелок', { uncertain: true, selected: false })])
  assert.deepEqual(result.original.map(r => r.label), ['Тетрадь', 'Ножницы', 'Брелок'])
  assert.equal(result.added, 2)
  assert.equal(result.renamed, 0)
  assert.ok(choices.every(c => !c.row.selected))
})

test('renames from the first label without resetting manual count, checkmark or uncertainty', () => {
  const original = freeze([row('Наушники'), row('Кабель')])
  const rows = freeze([row('Моя гарнитура', { count: 4, selected: false }), row('Кабель', { count: 7, uncertain: true })])
  const found = [row('Белые наушники', { uncertain: true }), row('USB-кабель')]
  const choices = choicesFor(app, rows, original, found)
  assert.ok(choices.every((c, i) => c.index === i && c.canRename && !c.canAdd))
  const result = applyChoices(app, rows, original, choices, ['rename', 'rename'])
  assert.deepEqual(result.rows, [
    row('Белые наушники', { count: 4, selected: false, uncertain: true }),
    row('USB-кабель', { count: 7, uncertain: true }),
  ])
  assert.deepEqual(result.original, original)
  assert.equal(result.added, 0)
  assert.equal(result.renamed, 2)
  const [again] = choicesFor(app, result.rows, result.original, [row('Наушники')])
  assert.equal(again.canAdd, false)
  assert.equal(again.index, 0)
})

test('rejects two renames targeting the same row without applying any earlier action', () => {
  const rows = freeze([row('Кабель', { selected: false })])
  const choices = choicesFor(app, rows, rows, [row('Очки'), row('Кабель белый'), row('USB-кабель')])
  assert.ok(choices[1].canRename && choices[2].canRename)
  assert.throws(() => applyChoices(app, rows, rows, choices, ['add', 'rename', 'rename']), /одно название/)
  assert.deepEqual(rows, [row('Кабель', { selected: false })])
})

test('unchecked rows block original names, edited names and current near matches', () => {
  const rows = [row('Термометр', { selected: false })], original = [row('Датчик')]
  for (const label of ['Термометр', 'Датчик', 'Термметр']) {
    const choices = choicesFor(app, rows, original, [row(label)])
    assert.equal(choices[0].canAdd, false, label)
    assert.ok(choices[0].reason)
    assert.throws(() => applyChoices(app, rows, original, choices, ['add']))
  }
})

test('blocks inventory aliases and matches on rename but ignores retired entries', () => {
  const catalog = appWith(
    { id: '1', label: 'Гарнитура', aliases: ['Белые наушники'] },
    { id: '2', label: 'Кружка', retired: 'event' },
  )
  const rows = [row('Наушники')]
  const [alias, known, retired] = choicesFor(catalog, rows, rows, [row('Белые наушники'), row('Гарнитура'), row('Кружка')])
  assert.ok(!alias.canRename && !alias.canAdd && alias.reason)
  assert.ok(!known.canAdd && known.reason)
  assert.ok(retired.canAdd)
  assert.throws(() => applyChoices(catalog, rows, rows, [alias], ['rename']))
})

test('duplicate crop choices cannot both be added, including typo matches caught at apply time', () => {
  for (const labels of [['Кабель белый', 'Белый USB-кабель'], ['Термометр', 'Термметр']]) {
    const choices = choicesFor(app, [], [], labels.map(label => row(label)))
    assert.throws(() => applyChoices(app, [], [], choices, ['add', 'add']))
  }
})

test('respects the 30 row limit and rejects a late overflow atomically', () => {
  const rows = freeze(Array.from({ length: 29 }, (_, i) => row('Книга ' + i)))
  const choices = choicesFor(app, rows, rows, [row('Зонт'), row('Часы')])
  const next = applyChoices(app, rows, rows, choices, ['add', 'skip'])
  assert.equal(next.rows.length, 30)
  assert.equal(next.original.length, 30)
  assert.throws(() => applyChoices(app, rows, rows, choices, ['add', 'add']), /30/)
  assert.equal(rows.length, 29)
})

test('rejects incomplete or invalid actions and divergent original length', () => {
  const rows = [row('Зонт')], choices = choicesFor(app, rows, rows, [row('Очки')])
  for (const actions of [[], ['add', 'skip'], ['rename'], ['replace']]) {
    assert.throws(() => applyChoices(app, rows, rows, choices, actions))
  }
  assert.throws(() => applyChoices(app, rows, [], choices, ['add']))
})

test('a single match after manual edits cannot resolve an ambiguous original label', () => {
  const original = [row('Белые наушники'), row('Чёрные наушники')]
  const rows = [row('Моя гарнитура'), original[1]]
  const [choice] = choicesFor(app, rows, original, [row('Наушники')])
  assert.equal(choice.index, -1)
  assert.ok(!choice.canRename && !choice.canAdd && choice.reason)
})

test('a more specific cable description cannot bypass a live inventory match', () => {
  const catalog = appWith({ id: '1', label: 'Кабель белый' })
  const [choice] = choicesFor(catalog, [], [], [row('Белый USB-кабель')])
  assert.equal(choice.canAdd, false)
  assert.ok(choice.reason)
})

test('a near match to a manually replaced original label still blocks an addition', () => {
  const [choice] = choicesFor(app, [row('Датчик')], [row('Термометр')], [row('Термметр')])
  assert.equal(choice.canAdd, false)
  assert.ok(choice.reason)
})
