// Synthetic event log, local Preact VNodes and a fake clipboard. No DOM or database.
import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { createStore } from '../../web/store.js'
import { relatedIds, saveTransfer } from '../../web/parts.js'
import { copyProblem, listingDraft, transferPlan, transferReview } from '../../web/transfer.js'

const add = (item, label, fields) => ({ kind: 'item.add', item, label, ...fields })
const attach = (item, to) => ({ kind: 'attached', item, to })
const seen = (item, place) => ({ kind: 'seen', item, place })
const place = (place, label, type, parent) => ({ kind: 'place.add', place, label, type, parent })
const retire = item => ({ kind: 'item.retire', item })
function setup(more = []) {
  let log = null
  const store = createStore({ read: () => log, write: value => { log = value } })
  const result = store.send([
    place('home', 'Дом', 'home'), place('shelf', 'Верхняя полка', 'shelf', 'home'),
    place('bag', 'Синий чехол', 'bag', 'shelf'), place('person', 'Знакомый', 'person'),
    place('loan', 'Коробка', 'box', 'person'),
    add('cam', 'Камера', { note: 'Личная запись', traits: [['Серийный номер', 'XYZ12345']], model: 'Secret model' }),
    add('other', 'Другая камера'), add('mount', 'Крепление', { partOf: ['cam', 'other'], fits: 'cam' }),
    add('lens', 'Объектив', { fits: 'cam' }), add('cap', 'Крышка'), add('card', 'Карта памяти'),
    add('light', 'Свет'), add('borrow', 'Чужой кабель', { owner: 'Владелец', fits: 'cam' }),
    add('gone', 'Выбыло', { fits: 'cam' }), retire('gone'), add('near', 'Похожая камера', { notFor: ['cam'] }),
    seen('cam', 'bag'), seen('mount', 'loan'), seen('near', 'bag'),
    attach('lens', 'cam'), attach('cap', 'lens'), attach('card', 'cap'),
    { kind: 'kit.save', kit: 'photo', label: 'Выезд', items: ['cam', 'light', 'gone', 'missing', 'light'] },
    { kind: 'kit.save', kit: 'stand', label: 'Студия', items: ['light', 'other'] },
    ...more
  ])
  assert.ok(result.ok && result.saved, result.reason)
  return {
    store, home: { personal: true }, now: Date.now(), get inv() { return store.view.inv },
    say() {}, send: (...args) => store.send(...args).saved
  }
}
const review = (app, id = 'cam', now) =>
  transferReview(app.inv, app.store.view.kits, id, relatedIds(app.inv, id), now)
const row = (r, id) => r.rows.find(i => i.id === id)

test('all directions, nested mounts, distinct kit peers, no inference from names or places', () => {
  const app = setup(), r = review(app)
  assert.deepEqual(r.rows.map(i => i.id).sort(), ['borrow', 'cap', 'card', 'lens', 'light', 'mount'])
  assert.ok(r.rows.every(i => i.decision === 'check'))
  assert.match(row(r, 'card').where, /Крышка.*Объектив.*Камера.*Верхняя полка.*Синий чехол/)
  assert.match(row(r, 'card').alerts.join(), /личные данные/)
  assert.match(r.main.alerts.join(), /SIM/)
  assert.match(row(r, 'mount').alerts.join(), /Общая деталь.*Другая камера/)
  assert.match(row(r, 'mount').alerts.join(), /другого человека/)
  assert.match(row(r, 'light').reasons.join(), /Выезд/)
  assert.match(row(r, 'light').alerts.join(), /Студия/)
  assert.match(row(r, 'light').where, /неизвестно/)
  assert.ok(row(review(app, 'card'), 'cam'))
  assert.deepEqual(review(app, 'mount').rows.map(i => i.id).sort(), ['cam', 'cap', 'card', 'lens', 'other'])
})

test('a plan explains physical separation and effects outside the offered set without moving anything', () => {
  const app = setup(), before = structuredClone(app.inv)
  const p = transferPlan(review(app), new Map([['mount', 'give'], ['lens', 'give'], ['cap', 'keep'], ['light', 'give']]))
  assert.match(p.warnings.join(), /Разъедини пару «Крышка» и «Объектив»/)
  assert.doesNotMatch(p.warnings.join(), /Разъедини пару «Объектив»|Выезд/)
  assert.match(p.warnings.join(), /Другая камера/)
  assert.match(p.warnings.join(), /Студия/)
  assert.deepEqual(app.inv, before)
})

test('last-seen doubts and stale dates propagate to mounted items, retired hosts cannot give a location', () => {
  const app = setup([{ kind: 'absent', item: 'cam', place: 'bag' }])
  assert.match(row(review(app), 'cap').alerts.join(), /не нашли/)
  const aged = review(setup(), 'cam', Date.now() + 16 * 864e5)
  assert.match(row(aged, 'cap').alerts.join(), /двух недель/)
  assert.ok(app.store.send(retire('cam')).ok)
  assert.equal(review(app), null)
  assert.match(review(app, 'lens').main.where, /неизвестно/)
  assert.doesNotMatch(review(app, 'lens').main.where, /Синий чехол/)
})

test('only explicit inclusions reach a confirmed listing, excluding stale, borrowed and private fields', () => {
  const app = setup(), r = review(app)
  const p = transferPlan(r, new Map([['light', 'give'], ['borrow', 'give'], ['gone', 'give'], ['card', 'keep'], ['other', 'give']]))
  assert.equal(listingDraft(p, false), '')
  assert.equal(listingDraft(p, true), 'Камера\n\nВ комплекте\n• Свет')
  assert.equal(copyProblem(listingDraft(p, true)), '')
  const borrowed = transferPlan(review(app, 'borrow'), new Map())
  assert.equal(listingDraft(borrowed, true), '')
})

test('suspicious titles require a safe typed name and the copy action checks edits', () => {
  for (const label of ['Камера SN ABCDE', 'Камера ул. Тестовая 5', 'Личная карта', 'Камера\nДругая строка', 'ABC12345678']) {
    const app = setup([{ kind: 'item.edit', item: 'cam', label }])
    const draft = listingDraft(transferPlan(review(app), new Map()), true)
    assert.ok(!draft.includes(label) && copyProblem(draft), label)
  }
  for (const text of ['Камера S/N D12', 'IMEI 5123', 'Лот, ул. Тестовая, д. 17', 'Дом 12', '+7 (000) 000-00-00', '']) {
    assert.ok(copyProblem(text), text)
  }
})

test('a shared inclusion names the affected device, while an unrelated object gets a standalone listing', () => {
  const app = setup()
  const p = transferPlan(review(app), new Map([['mount', 'give']]))
  assert.ok(p.warnings.includes('Вещь «Другая камера» останется без детали «Крепление».'))
  const alone = transferPlan(review(app, 'near'), new Map())
  assert.equal(alone.choices.length, 0)
  assert.equal(listingDraft(alone, true), 'Похожая камера')
})

test('a single choice event survives reopening, removed relationships and retired items are dropped', () => {
  const app = setup(), rev = app.store.log.length
  const p = transferPlan(review(app), new Map([['mount', 'give'], ['light', 'give'], ['card', 'keep']]))
  assert.ok(saveTransfer(app, 'cam', p.choices, rev))
  assert.equal(app.store.log.length, rev + 1)
  assert.equal(app.store.log.at(-1).kind, 'item.edit')
  assert.deepEqual(app.inv.items.get('cam').transfer, p.choices)
  assert.deepEqual(transferPlan(review(app), new Map()).choices, p.choices)
  assert.ok(app.store.send([retire('mount'), { kind: 'kit.drop', kit: 'photo' }]).ok)
  assert.equal(listingDraft(transferPlan(review(app), new Map()), true), 'Камера')
  assert.equal(saveTransfer(app, 'cam', p.choices, rev), false)
})

const vendor = { preact: 'preact', 'preact/hooks': 'preact-hooks', htm: 'htm' }
const hooks = registerHooks({ resolve(specifier, context, next) {
  if (!Object.hasOwn(vendor, specifier)) return next(specifier, context)
  return { shortCircuit: true, url: new URL('../../web/vendor/' + vendor[specifier] + '.js', import.meta.url).href }
} })
const { App, Btn, Modal, render, h } = await import('../../web/ui.js')
const { TransferDialog } = await import('../../web/views/transfer.js')
hooks.deregister()
const tick = () => new Promise(setImmediate)
function dialog(t, app) {
  let tree
  const root = { childNodes: [] }
  function Probe() { tree = TransferDialog({ id: 'cam', onClose() {} }); return null }
  const show = () => render(h(App.Provider, { value: app }, h(Probe)), root)
  show()
  t.after(() => render(null, root))
  const nodes = n => [n].flat(Infinity).flatMap(v => v?.props ? [v, ...nodes(v.props.children)] : [])
  const props = type => nodes(tree).filter(n => n.type === type).map(n => n.props)
  const button = name => props(Btn).find(b => b.children === name)
  return { show, props, button }
}

test('top-level review invalidates confirmation on edits and opens a copyable private draft after saving', async t => {
  const app = setup(), before = app.store.log.length, d = dialog(t, app), copied = []
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: s => copied.push(s) } })
  t.after(() => { delete navigator.clipboard })
  assert.equal(d.props(Modal)[0].title, 'Что останется без пары?')
  assert.equal(d.props('textarea').length, 0)
  const accept = async () => { d.props('input')[0].onChange({ target: { checked: true } }); await tick() }
  await accept()
  d.button('Отдать').onClick()
  await tick()
  assert.ok(d.button('Сохранить и открыть черновик').disabled)
  assert.equal(app.store.log.length, before)
  await accept()
  d.button('Сохранить и открыть черновик').onClick()
  await tick()
  assert.equal(app.store.log.length, before + 1)
  assert.equal(d.props('textarea')[0].value, 'Камера\n\nВ комплекте\n• Крепление')
  assert.deepEqual(copied, [])
  d.props('textarea')[0].onInput({ target: { value: 'Камера с креплением' } })
  await tick()
  await d.button('Скопировать текст').onClick()
  assert.deepEqual(copied, ['Камера с креплением'])
  app.store.send(retire('mount'))
  await d.button('Скопировать текст').onClick()
  assert.equal(copied.length, 1)
  d.show()
  assert.equal(d.props('textarea').length, 0)
})

test('a changed log or a failed write keeps a draft closed', async t => {
  const app = setup(), d = dialog(t, app)
  d.props('input')[0].onChange({ target: { checked: true } })
  await tick()
  app.send = () => false
  d.button('Сохранить и открыть черновик').onClick()
  await tick()
  assert.equal(d.props('textarea').length, 0)
  const save = d.button('Сохранить и открыть черновик')
  app.send = () => assert.fail('Cannot write stale choices')
  assert.ok(app.store.send(retire('lens')).ok)
  save.onClick()
  await tick()
  assert.equal(d.props('textarea').length, 0)
  assert.equal(d.props('input').length, 0)
})
