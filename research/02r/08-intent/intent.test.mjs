import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse } from '../../../capture/index.js'
import fixture from '../../../contracts/v1/room-trip.json' with { type: 'json' }
import w from './lexicon.json' with { type: 'json' }
import { current, compare, context, sample, ambiguous, trial, chooseItem, join, limit } from './intent.mjs'
import { cases, score } from './cases.mjs'

const byName = name => cases.find(c => c.name === name)
const result = name => {
  const c = byName(name)
  return compare(c.text, c.second)
}

test('v1 obs2 is cabinet only, stand and head never imply each other or trip checks', () => {
  const seen = { kind: 'seen', item: 'head', place: 'cab' }
  const prior = JSON.stringify(fixture)
  for (const engine of [current, trial]) {
    assert.deepEqual(engine(sample, fixture).events, [seen])
    assert.deepEqual(engine(byName('Standing apart').text, context()).events,
      [{ kind: 'seen', item: 'stand', place: 'bag' }])
  }
  assert.equal(JSON.stringify(fixture), prior)
})

test('baseline uses capture output, with a separate time prepass', () => {
  for (const c of cases) {
    const ctx = context(c.second)
    const result = current(c.text, ctx)
    if (c.name === 'Yesterday') {
      assert.equal(result.dated, true)
      assert.deepEqual(result.rows, parse(byName('Direct').text, ctx))
    } else assert.deepEqual(result.rows, parse(c.text, ctx))
  }
})

test('pending cable and destination choices retain both IDs. A choice reruns the whole input', () => {
  for (const engine of [current, trial]) {
    const [row] = engine(ambiguous, context()).rows
    assert.equal(row.status, fixture.capture.ambiguous.outcome)
    assert.deepEqual(row.items.map(i => i.id), fixture.capture.ambiguous.candidates)
    assert.deepEqual(engine(sample, context(true)).rows[0].places.map(p => p.id), ['cab', 'cab2'])
  }
  const base = byName('Twin cables').text
  for (const phrase of [base, base.toUpperCase().replaceAll(' ', '   '), join(w.inside, w.bag, ambiguous)]) {
    const [row] = compare(phrase).trial.rows
    assert.equal(chooseItem(row, 'head'), null)
    for (const id of ['c01', 'c02']) {
      const next = chooseItem(row, id)
      assert.equal(compare(next).trial.events[0].item, id)
    }
  }
  assert.deepEqual(compare(chooseItem(compare(ambiguous).trial.rows[0], 'c01')).trial.events, [])
})

test('future, denial, questions, doubt and corrections hold every row', () => {
  for (const [name, status] of Object.entries({ Plan: 'future', Denial: 'negated', Search: 'find', Doubt: 'uncertain', Correction: 'held' })) {
    assert.equal(result(name).trial.rows[0].status, status)
  }
  for (const c of cases.filter(c => !c.expected.length)) {
    const r = result(c.name).trial
    assert.equal(r.events.length, 0, c.name)
    assert.ok(r.rows.every(row => !row.event && row.status !== 'ready'), c.name)
  }
  assert.equal(result('Mixed signals').trial.rows[0].status, 'held')
})

test('insertion stress rejects extra material at every token boundary', () => {
  let count = 0
  for (const c of cases.filter(c => c.expected.length === 1 && result(c.name).trial.events.length)) {
    const tokens = c.text.split(' ')
    for (let i = 0; i <= tokens.length; i++) {
      for (const token of [w.no, w.would, w.perhaps, w.tomorrow, '999', '<script>', '\u200B']) {
        const x = tokens.toSpliced(i, 0, token).join(' ')
        assert.deepEqual(compare(x, c.second).trial.events, [], x)
        count++
      }
    }
  }
  console.log('Insertion cases', count)
})

test('bounds, mixed inputs and supported shelf relationships fail closed', () => {
  const shelf = byName('Shelf 03').text
  assert.equal(compare(shelf.replace('01', '02'), true).trial.events[0].place, 't03')
  assert.deepEqual(compare(shelf.replace('01', '02')).trial.events, [])
  assert.equal(compare(sample.padEnd(limit)).trial.events.length, 1)
  for (const text of ['', '\n', sample + '\n' + sample, sample.padEnd(limit + 1), sample + '..', Array(5).fill(sample).join('. ')]) {
    assert.equal(compare(text).trial.events.length, 0)
  }
  assert.equal(compare(sample.repeat(1000)).current.rows[0].status, 'notes')
})

test('40 fixed cases include explicit misses and a comparison with b02ad84', () => {
  assert.equal(new Set(cases.map(c => c.name)).size, 40)
  const r = score()
  assert.deepEqual(r.current.misses, [])
  assert.equal(r.current.falseReady.length, 15)
  assert.equal(r.current.hits.length, 13)
  assert.deepEqual(r.trial.misses, ['Shared verb', 'Now'])
  assert.equal(r.trial.held.length, 27)
  assert.deepEqual(r.trial.falseReady, [])
  assert.ok(r.trial.hits.length / 13 >= 0.75)
  console.log(JSON.stringify(r))
})

test('local trial source contains no storage, network or product writes', () => {
  for (const file of ['ui.mjs', 'intent.mjs', 'cases.mjs', 'index.html']) {
    const text = readFileSync(new URL(file, import.meta.url), 'utf8')
    assert.doesNotMatch(text, /localStorage|indexedDB|sessionStorage|fetch\(|sendBeacon|WebSocket|XMLHttpRequest|app\.report|innerHTML|https?:\/\//)
  }
})

test('CSP permits local JSON modules without allowing external connections', () => {
  const html = readFileSync(new URL('index.html', import.meta.url), 'utf8')
  const policy = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1]
  assert.ok(policy)
  const rules = policy.split(';').map(rule => rule.trim())
  for (const rule of ["default-src 'none'", "connect-src 'self'", "form-action 'none'", "base-uri 'none'"]) {
    assert.ok(rules.includes(rule), rule)
  }
  assert.ok(rules.every(rule => /^[a-z-]+ '(self|none)'$/.test(rule)))
  const source = readFileSync(new URL('intent.mjs', import.meta.url), 'utf8')
  assert.deepEqual([...source.matchAll(/from '([^']+\.json)'/g)].map(m => m[1]),
    ['../../../contracts/v1/room-trip.json', './lexicon.json'])
})

test('held-out shelf regression requires an explicit unique shelf even under a named cabinet', () => {
  const move = join(w.head, w.put)
  for (const second of [false, true]) {
    const parents = ['', join(w.inside, w.cabinet, '01')]
    if (second) parents.push(join(w.inside, w.cabinet, '02'))
    for (const parent of parents) {
      const place = parent.endsWith('02') ? 't03' : 's03'
      const expected = second && !parent ? [] : [{ kind: 'seen', item: 'head', place }]
      const destination = join(parent, w.on).trim()
      for (const form of [w.shelfAcc, w.shelfLoc]) {
        const bare = join(destination, form)
        for (const text of [join(move, bare), join(bare, w.put, w.head)]) {
          const r = compare(text, second).trial
          assert.deepEqual(r.events, [], text)
          assert.equal(r.rows[0].status, 'pending')
          assert.match(r.rows[0].reason, /shelf number/i)
          assert.deepEqual(r.rows[0].places, [])
        }
        for (const number of ['3', '03', '04']) {
          const text = join(move, bare, number)
          assert.deepEqual(compare(text, second).trial.events, number === '04' ? [] : expected, text)
        }
      }
      assert.deepEqual(compare(join(move, destination, w.third, w.shelfAcc), second).trial.events, expected)
    }
  }
  const bare = join(move, w.on, w.shelfAcc)
  assert.equal(compare(bare).current.events[0].place, 's03')
  const mixed = compare(byName('Direct').text + '. ' + bare).trial
  assert.deepEqual(mixed.events, [])
  assert.ok(mixed.rows.every(row => !row.event))
})
