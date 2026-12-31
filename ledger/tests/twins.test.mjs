import test from 'node:test'
import assert from 'node:assert/strict'
import { twins } from '../../web/twins.js'

test('finds exact and normalized labels, ignoring the current item and retired items', () => {
  const draft = Object.freeze({ id: 'self', label: 'Щётка — складная' })
  const items = Object.freeze([
    Object.freeze({ id: 'self', label: draft.label }),
    Object.freeze({ id: 'retired', label: draft.label, retired: 'retire-event' }),
    Object.freeze({ id: 'b', label: '  ЩЕТКА,\tскладная! ' }),
    Object.freeze({ id: 'a', label: draft.label }),
    Object.freeze({ label: draft.label }),
  ])

  assert.deepEqual(twins(draft, items), [
    { id: 'a', reason: 'Совпадает название' },
    { id: 'b', reason: 'Совпадает название' },
  ])
  assert.deepEqual(twins({ label: 'Хаб' }, [{ id: 'hub', label: 'Хаб' }]), [
    { id: 'hub', reason: 'Совпадает название' },
  ])
})

test('checks aliases on both sides and rejects a generic alias shared by different labels', () => {
  const draft = { label: 'Петличка', aliases: ['Радио-микрофон', 'Штатив'] }

  assert.deepEqual(twins(draft, [
    { id: 'a', label: 'Набор для записи', aliases: ['ПЕТЛИЧКА'] },
    { id: 'b', label: 'Радио микрофон' },
    { id: 'c', label: 'Комплект для интервью', aliases: ['радио микрофон'] },
    { id: 'generic', label: 'Подставка настольная', aliases: ['штатив'] },
  ]), [
    { id: 'a', reason: 'Совпадает псевдоним' },
    { id: 'b', reason: 'Совпадает псевдоним' },
    { id: 'c', reason: 'Совпадает псевдоним' },
  ])
})

test('ranks serial, label and product URL matches above model, alias and typo matches', () => {
  const draft = {
    label: 'Полевой регистратор',
    model: 'WH-1000XM5',
    productUrl: 'https://shop.example/p/42?variant=black&utm_source=mail',
    traits: [['Серийный №', 'ZZ-X9815'], ['Серийный номер', 'AX-94810']],
  }
  const items = [
    { id: 'typo', label: 'Полевой регистартор' },
    { id: 'alias', label: 'Станция', aliases: [draft.label] },
    { id: 'model', label: 'Стереосистема', model: 'wh1000xm5' },
    { id: 'url', label: 'Аппаратура', productUrl: 'https://SHOP.example/p/42?variant=black' },
    { id: 'label', label: draft.label },
    { id: 'serial', label: 'Комплект', traits: [['S/N', 'ax 94810']] },
    { id: 'different-variant', label: 'Система записи', productUrl: 'https://shop.example/p/42?variant=white' },
    { id: 'different-trait', label: 'Прибор', traits: [['Артикул', 'AX-94810']] },
  ]

  assert.deepEqual(twins(draft, items), [
    { id: 'serial', reason: 'Совпадает серийный номер' },
    { id: 'label', reason: 'Совпадает название' },
    { id: 'url', reason: 'Совпадает ссылка на товар' },
  ])
  assert.deepEqual(twins(draft, items.slice(0, 3)), [
    { id: 'model', reason: 'Совпадает модель' },
    { id: 'alias', reason: 'Совпадает псевдоним' },
    { id: 'typo', reason: 'Похожее название' },
  ])
  assert.deepEqual(twins(draft, items.slice(-2)), [])
})

test('rejects common placeholders, shared storefront pages and invalid URLs', () => {
  for (const [model, productUrl, serial] of [
    ['USB-C', 'https://shop.example/', '000000'],
    ['не указано', 'https://shop.example/catalog/', 'нет'],
    ['AAA', 'https://shop.example/search?q=кабель', '123456'],
    ['без модели', 'javascript:alert(1)', 'N/A'],
    ['---', 'https://shop.example:broken/x', '---'],
  ]) {
    const details = { model, productUrl, traits: [['serial number', serial]] }
    assert.deepEqual(twins({ label: 'Вещь', ...details }, [{ id: 'other', label: 'Товар', ...details }]), [])
  }
  const productUrl = 'https://shop.example/product?id=42'
  assert.deepEqual(twins({ label: 'Первое название', productUrl }, [
    { id: 'id', label: 'Второе название', productUrl },
  ]), [{ id: 'id', reason: 'Совпадает ссылка на товар' }])
})

test('accepts one typo in a sufficiently long word and skips conflicting identifiers', () => {
  assert.deepEqual(twins({ label: 'Полевой регистратор', model: 'F4 Pro', traits: [['SN', 'A91B']] }, [
    { id: 'extra', label: 'Полевой регисттратор' },
    { id: 'replace', label: 'Полевой регистратар' },
    { id: 'swap', label: 'Полевой регистартор' },
    { id: 'different-model', label: 'Полевой регистартор', model: 'F5 Pro' },
    { id: 'different-serial', label: 'Полевой регистартор', traits: [['serial', 'A91C']] },
    { id: 'multiple', label: 'Полевой регестратар' },
    { id: 'subset', label: 'Регистратор' },
  ]), [
    { id: 'extra', reason: 'Похожее название' },
    { id: 'replace', reason: 'Похожее название' },
    { id: 'swap', reason: 'Похожее название' },
  ])
  assert.deepEqual(twins({ label: 'Камера X100' }, [{ id: 'version', label: 'Камера X101' }]), [])
  assert.deepEqual(twins({ label: 'Пакет' }, [{ id: 'other', label: 'Паркет' }]), [])
  assert.deepEqual(twins({ label: 'Термометр' }, [{ id: 'typo', label: 'Термметр' }]), [
    { id: 'typo', reason: 'Похожее название' },
  ])
})

test('uses supporting signals and stable ID order to return at most three matches', () => {
  const draft = { label: 'Чехол', model: 'T100' }
  const items = [
    { id: 'c', label: 'Чехол' },
    { id: 'b', label: 'Чехол' },
    { id: 'a', label: 'Чехол' },
    { id: 'd', label: 'Чехол', model: 'T100' },
  ]
  const expected = ['d', 'a', 'b'].map(id => ({ id, reason: 'Совпадает название' }))

  assert.deepEqual(twins(draft, items), expected)
  assert.deepEqual(twins(draft, [...items].reverse()), expected)
  assert.deepEqual(twins(draft, []), [])
})
