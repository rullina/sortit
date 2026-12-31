// Node 24. Synthetic fixtures only. No browser, microphone, network or storage.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'

const root = process.env.SORTIT_QA_SRC
assert(root, 'Set SORTIT_QA_SRC to the snapshot directory')
const pins = {
  b02ad84: 'b02ad84e156ed08c2378ecfe03654754c925d2fa',
  f621495: 'f621495e8b7dd416f0424ffff194c1555ec4353b'
}
const manifest = JSON.parse(readFileSync(join(root, 'pins.json'), 'utf8').replace(/^\uFEFF/, ''))
const seen = (place, item = 'head') => ['seen', item, place]
const bag = seen('bag')
const checks = [
  ['direct', 'Головку положил в рюкзак', [bag]],
  ['cancel', 'Головку положил в рюкзак', [], {cancel: true}],
  ['alias', 'Шарик положил в рюкзак', [bag], {alias: true}],
  ['unknown', 'Шарик положил в рюкзак', []],
  ['cabinet', 'Головку положил в шкаф 02', [seen('cab2')]],
  ['shelf-collision', 'Головку положил на полку 03', []],
  ['shelf-qualified', 'Головку положил в шкаф 02 на полку 03', [seen('t03')]],
  ['shelf-missing', 'Головку положил в шкаф 02 на полку 09', []],
  ['denied-place', 'Головку положил не в рюкзак', []],
  ['denied-refinement', 'Головку положил в рюкзак, не в передний карман', [bag]],
  ['denied-list', 'Стойку и головку положил не в рюкзак', []],
  ['denied-verb', 'Не положил головку в рюкзак', []],
  ['mixed', 'Не положил головку в рюкзак, а стойку положил в шкаф 02', [seen('cab2', 'stand')]],
  ['denied-correction', 'Головку положил не в рюкзак, а в шкаф 02', [seen('cab2')], {mayAsk: true}],
  ['doubt', 'Кажется, головку положил в рюкзак', []],
  ['future', 'Завтра положу головку в рюкзак', []],
  ['question', 'Головку положил в рюкзак?', []],
  ['failed-search-here', 'Не нашёл головку в шкафу 01 на полке 03', [['absent', 'head', 's03']]],
  ['failed-search-elsewhere', 'Не нашёл головку в рюкзаке', [], {allowAbsentAtBag: true}]
]

// Keep the complete component body. Replace module bindings with explicit inputs.
// Inspect template arguments only. No HTML parsing, simulated clicks or DOM.
async function load(pin) {
  assert.equal(manifest[pin], pins[pin])
  const read = path => readFileSync(join(root, pin, path), 'utf8')
  const get = path => import(pathToFileURL(join(root, pin, path)).href)
  const inventory = await get('inventory/index.js')
  const {readNotes} = await get('capture/notes.js')
  const deps = {...await get('care/clothes.js'), ...await get('web/guess.js'),
    ...await get('web/format.js'), locate: inventory.locate}
  const source = read('web/views/notes.js')
  const body = source.slice(source.indexOf('const WHY ='))
  assert.match(body, /function Notes\(/)
  const contract = JSON.parse(read('contracts/v1/room-trip.json'))
  assert.equal(contract.synthetic, true)
  const seed = [
    ...[...contract.places, {id:'cab2', parent:'room', label:'Шкаф 02'},
      {id:'t03', parent:'cab2', label:'Полка 03'}]
      .map(({id, ...rest}) => ({kind:'place.add', place:id, ...rest})),
    ...contract.items.map(({id, ...rest}) => ({kind:'item.add', item:id, ...rest})),
    ...['head', 'stand'].map(item => ({kind:'seen', item, place:'s03'}))
  ]

  return function exercise(input, {alias, cancel}) {
    const events = alias ? [...seed, {kind:'item.edit', item:'head', aliases:['Шарик']}] : seed
    const start = inventory.appendAll([], events.map((e, i) => ({...e, id:'seed'+i})))
    assert(start.receipts.every(r => r.status === 'accepted'))
    const inv = inventory.project(start.events)
    const requests = [], boxes = []
    let rows, save, close, disabled, closed = false, newIds = 0
    const app = {inv, path: id => inventory.pathLabel(inv, id),
      report: batch => { requests.push(structuredClone(batch)); return false }}
    const Btn = Symbol('Btn')
    const html = (strings, ...values) => {
      const attr = key => {
        const index = strings.findIndex(s => s.endsWith(' ' + key + '='))
        assert(index >= 0, 'Missing ' + key)
        return values[index]
      }
      if (strings.some(s => s.includes('type="checkbox"'))) {
        boxes.push({checked:attr('checked'), disabled:attr('disabled')})
      }
      if (values.includes(Btn)) {
        disabled = attr('disabled')
        save = attr('onClick')
        close = values[strings.findLastIndex(s => s.endsWith(' onClick='))]
      }
      return null
    }
    const bindings = {...deps, html, Btn, Modal:Symbol(), Icon:Symbol(),
      useApp: () => app, useMemo: fn => fn(), useState: initial => [initial],
      Date: class extends Date { static now() { return Date.UTC(2026, 11, 27, 12) } },
      readNotes: (...args) => (rows = readNotes(...args)),
      newId: prefix => prefix + (++newIds), peopleOf: () => [],
      placeOptions: () => [...inv.places.values()].filter(p => p.parent)}
    const Notes = Function(...Object.keys(bindings), body + '\nreturn Notes')(...Object.values(bindings))
    Notes({start:input, onClose: () => { closed = true }})
    assert.equal(requests.length, 0)
    assert.equal(typeof save, 'function')
    assert.equal(typeof close, 'function')
    assert.equal(boxes.length, rows.length)
    assert.equal(disabled, !boxes.some(b => b.checked))
    if (cancel) { close(); assert(closed) }
    else if (!disabled) save()
    if (cancel || disabled) assert.equal(requests.length, 0)
    assert(requests.length <= 1)
    const batch = requests.flat()
    const replay = inventory.appendAll(start.events, batch.map((e, i) => ({...e, id:'request'+i})))
    const state = inventory.project(replay.events)
    const after = [...new Set(batch.map(e => e.item))].map(item => {
      const loc = inventory.locate(state, item)
      return {item, place:loc?.place ?? null, doubt:!!loc?.doubt}
    })
    return {
      rows: rows.map(({kind, ready, items, places, event, name, why}, i) =>
        ({kind, ready:!!ready, items, places, event, name, why, ...boxes[i]})),
      saveEnabled:!disabled, action:cancel ? 'cancel' : disabled ? 'none' : 'save',
      reportRequests:requests, syntheticReceipts:replay.receipts, syntheticAfter:after
    }
  }
}

const runners = {}
for (const pin of Object.keys(pins)) runners[pin] = await load(pin)
const cases = checks.map(([id, input, target, options = {}]) => {
  const expected = [target]
  if (options.mayAsk) expected.push([])
  if (options.allowAbsentAtBag) expected.push([['absent','head','bag']])
  const observations = {}, verdict = {}
  for (const [pin, run] of Object.entries(runners)) {
    const result = observations[pin] = run(input, options)
    const actual = result.reportRequests.flat().map(e => [e.kind, e.item, e.place ?? null])
    verdict[pin] = expected.some(batch => isDeepStrictEqual(actual, batch)) ? 'pass' : 'hold'
  }
  return {id, input, options, expected, observations, verdict}
})
const limits = [
  'Pasted text only. No browser, voice, manual corrections, trip routing or persistence.',
  'Each expected alternative is an ordered list of [kind,item,place], one entry per event.',
  'Report spy returns false. Synthetic receipts use separate inventory.appendAll replay with test IDs.'
]
console.log(JSON.stringify({panel:'notes', pins, cases, limits}))
