import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = process.env.SORTIT_QA_SRC
assert(root, 'Set SORTIT_QA_SRC to the frozen source directory')
const pins = {
  pr7: 'b02ad84e156ed08c2378ecfe03654754c925d2fa',
  paste: '39851b8177e4d44c9daf5e3850e6749c8eccb7dc',
  pasteIdentity: 'b53701f638221101bfd998c1124c06fef163e136',
  pastePaths: '1c13d7a6ff0b63351fb3dbd87fd3c5b03aee4c00',
  shelf: '4a7a4404dff9ece8202da35a4d233e5ac478fe14'
}
const places = [
  ['r', null, 'room', 'Студия'], ['a', 'r', 'cabinet', 'Шкаф 01'], ['b', 'r', 'cabinet', 'Шкаф 02'],
  ['sa', 'a', 'shelf', 'Полка 03'], ['sb', 'b', 'shelf', 'Полка 03'], ['desk', 'r', 'table', 'Стол']
].map(([place, parent, type, label]) => ({ kind: 'place.add', place, parent, type, label }))
const seed = [...places, ...[['c1', 'Кабель', 1], ['c2', 'Кабель', 1], ['group', 'Лента', 4], ['numbered', 'Лампа 1', 5]]
  .map(([item, label, count]) => ({ kind: 'item.add', item, label, count })),
  { kind: 'seen', item: 'numbered', place: 'desk', source: 'tap' }]
const collisionSeed = seed.map(e => {
  if (e.place === 'b') return { ...e, label: 'Шкаф 01' }
  if (e.place === 'sa' || e.place === 'sb')
    return { ...e, label: 'Полка Лёд'.normalize(e.place === 'sa' ? 'NFC' : 'NFD') }
  return e
})

function section(source, start, end) {
  const i = source.indexOf(start), j = end ? source.indexOf(end, i + 1) : source.length
  assert(i >= 0 && j > i, 'Missing source section ' + start)
  return source.slice(i, j)
}
const compile = (env, code, name) => Function(...Object.keys(env), '"use strict";\n' + code + '\nreturn ' + name)(...Object.values(env))
const noop = () => {}
async function load(key, surface) {
  const dir = join(root, pins[key].slice(0, 7))
  const read = path => readFileSync(join(dir, path), 'utf8').replaceAll('\r\n', '\n')
  const mod = path => import(pathToFileURL(join(dir, path)).href)
  const paste = surface === 'paste'
  const view = read('web/views/' + (paste ? 'dialogs' : 'round') + '.js')
  const entry = paste ? 'ListDialog' : 'Round'
  const body = (paste
    ? section(view, 'export const placeOptions', 'export function PlaceDialog') +
      section(view, 'export function ListDialog', 'export function PlaceEditor')
    : section(view, 'const FRESH =')).replace(/^export /gm, '')
  const env = { ...await mod('web/store.js'), ...await mod('web/format.js'), ...await mod('web/guess.js'),
    ...await mod('inventory/index.js'), ...await mod('capture/index.js'),
    ...(key === 'pr7' ? {} : await mod('web/' + surface + '.js')) }
  const sendCode = section(read('web/app.js'), 'const send = (list, note)', '\n  }\n') + '\n  }'
  return (text, select, fixture = seed) => {
    let bytes = null, receipt = null, attempts = 0, buttons, stateIndex, proposal
    const make = () => env.createStore({ read: () => bytes, write: s => { bytes = s } },
      { now: () => '2026-01-02T01:00:00.000Z' })
    const store = make()
    assert(store.send(fixture).saved)
    const before = store.log.length, { inv, care } = store.view
    if (fixture === collisionSeed) {
      const a = env.pathLabel(inv, 'sa'), b = env.pathLabel(inv, 'sb')
      assert.notEqual(a, b)
      assert.equal(a.normalize(), b.normalize())
    }
    assert.equal(env.locate(inv, 'numbered').place, 'desk')
    const send = store.send.bind(store)
    store.send = (...args) => { attempts++; return receipt = send(...args) }
    const app = { store, inv, care, say: noop, now: Date.parse('2026-01-02T02:00:00Z'),
      path: id => id ? env.pathLabel(inv, id) : '', layout: { rooms: [inv.places.get('r')] },
      send: compile({ store, say: noop, REASONS: {} }, sendCode, 'send') }
    // Keep actual handlers and the actual primary button's disabled binding.
    const states = []
    function useState(initial) {
      const n = stateIndex++
      if (!(n in states)) states[n] = typeof initial === 'function' ? initial() : initial
      return [states[n], value => { states[n] = typeof value === 'function' ? value(states[n]) : value }]
    }
    function html(parts, ...values) {
      for (const [i, s] of parts.entries()) {
        if (s.endsWith('onInput=')) buttons.input ??= values[i]
        if (s.endsWith('onChange=') && /place: e\.target\.value|setPick\(/.test(String(values[i]))) buttons.place = values[i]
        if (s.includes('kind="main"')) {
          const disabled = s.endsWith('disabled=')
          assert(disabled ? parts[i + 1].endsWith('onClick=') : s.endsWith('onClick='))
          buttons.save = values[i + Number(disabled)]
          buttons.disabled = disabled && !!values[i]
        }
      }
      return null
    }
    // Record proposal rows just before the render, leaving decision code intact.
    const boundary = paste ? 'return html`<${Modal} title=' : 'return html`<${Panel} side='
    assert(body.includes(boundary))
    const render = compile({ ...env, html, useState, useRef: () => ({}), useMemo: f => f(),
      useEffect: noop, useApp: () => app, Modal: '', Section: '', Btn: '', Panel: '', Icon: '',
      record: rows => { proposal = rows } },
    body.replace(boundary, () => 'record(' + (paste && key !== 'pr7' ? 'preview' : 'rows') + '); ' + boundary), entry)
    const draw = () => {
      buttons = {}
      stateIndex = 0
      render({ onClose: noop, onDone: noop })
      assert.equal(typeof buttons.save, 'function')
      assert.equal(typeof buttons.input, 'function')
    }
    draw()
    buttons.input({ target: { value: text } })
    draw()
    if (select) {
      assert.equal(proposal.length, 1)
      assert(proposal[0].options.includes(select))
      buttons.place({ target: { value: select } })
      draw()
    }
    if (!buttons.disabled) buttons.save()
    assert.equal(attempts, Number(!buttons.disabled))
    const reopened = make()
    assert.deepEqual(reopened.log, JSON.parse(JSON.stringify(store.log)))
    const delta = reopened.log.slice(before)
    if (receipt?.ok) assert(receipt.saved && receipt.receipts.every(r => r.status === 'accepted'))
    const names = new Map(delta.filter(e => e.kind === 'item.add').map((e, i) => [e.item, 'new' + (i + 1)]))
    const events = delta.map(({ kind, item, label, count, home, place, zone }) =>
      ({ kind, item: names.get(item) || item, label, count, home, place, zone }))
    const final = [...new Set(delta.map(e => e.item).filter(Boolean))].map(id => {
      const restored = reopened.view.inv, item = restored.items.get(id)
      return { id: names.get(id) || id, label: item.label, count: item.count || 1,
        home: item.home ?? null, at: env.locate(restored, id)?.place ?? null }
    })
    return { proposal: proposal.map(({ label, count, place, options, known, blocked, issue, matches, target }) =>
      ({ label, count, place, options, known, blocked, issue, matches: matches?.map(m => m.id), target })),
      disabled: buttons.disabled, attempts, accepted: receipt?.ok ?? null, rejection: receipt?.reason, events, final }
  }
}


const cases = []
for (const surface of ['paste', 'shelf']) {
  const pr7 = await load('pr7', surface), candidate = await load(surface, surface)
  const successors = {}
  if (surface === 'paste') {
    for (const key of ['pasteIdentity', 'pastePaths']) successors[key] = await load(key, surface)
  }
  const defaultPlace = surface === 'shelf' ? 'sa' : null
  const example = (id, text, mode = 'stop', select = null, fixture = seed) => {
    const expected = mode === 'stop' ? 'No submission' :
      mode === 'model' ? 'Stop or add one literal model at the default location' :
      mode === 'ambiguous' ? 'Stop or add one unplaced record' :
      'Add one four-unit group at ' + (select || defaultPlace || 'no location') + ' without setting home'
    const observations = { text, select }
    function classify(o) {
      if (!o.attempts) return mode === 'four' ? 'miss' : 'pass'
      if (mode === 'stop') return 'miss'
      const [item] = o.final, at = select || defaultPlace
      const label = mode === 'model' ? text : 'Клипса'
      const count = mode === 'four' ? 4 : 1
      return o.accepted && o.final.length === 1 && item.label === label && item.count === count &&
        item.at === at && !item.home && o.events.filter(e => e.kind === 'item.add').length === 1 &&
        o.events.filter(e => e.kind === 'seen').length === Number(!!at) ? 'pass' : 'miss'
    }
    const verdict = {}
    for (const [key, submit] of Object.entries({ pr7, candidate, ...successors })) {
      observations[key] = submit(text, select, fixture)
      verdict[key] = classify(observations[key])
    }
    cases.push({ id: surface + '-' + id, expected, observations, verdict })
  }
  example('four', 'Клипса 4 шт', 'four')
  example('model', 'Камера X3', 'model')
  example('spaced-model', 'Камера X 3')
  example('zero', 'Клипса x0')
  example('negative', 'Клипса -2 шт')
  example('fraction', 'Клипса 1.5 шт')
  example('decimal-comma', 'Клипса 1,5 шт')
  example('range', 'Клипса 2-4 шт')
  example('fraction-collision', 'Лампа 1.5 шт' + (surface === 'paste' ? '; Шкаф 01' : ''))
  const suffix = surface === 'paste' ? '; Стол' : ''
  example('homonyms', ['Кабель' + suffix, 'Кабель' + suffix].join('\n'))
  example('partial-group', 'Лента 2 шт' + suffix)
  if (surface === 'paste') {
    example('two-cabinets', 'Клипса; Полка 03', 'ambiguous')
    example('explicit-second', 'Клипса 4 шт; Полка 03', 'four', 'sb')
    example('equivalent-paths', 'Клипса; Полка Лёд', 'ambiguous', null, collisionSeed)
  }
}
const limits = [
  'Node with tagged templates and synchronous hook doubles. No DOM, user interaction, keyboard, visual or accessibility verification.',
  'Each attempt runs the pinned view, send callback and store. Events and final state come from reopening synthetic JSON in RAM. No browser persistence, concurrency or merged candidate tested.',
  'One active walk shelf. Equal-name destinations are tested in paste only. Panel criteria are conservative, not prevalence estimates.'
]
console.log(JSON.stringify({ panel: 'quantity', pins, cases, limits }))
