import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { openLedger } from '../store.mjs'
import { visionService } from '../vision.mjs'
import { createStore } from '../../web/store.js'
import { recognizePhoto, recognizeCrop, reviewRows, saveRows } from '../../web/photo-intake.js'
import { lensProposals } from '../../web/lens-merge.js'
import { choicesFor, applyChoices } from '../../web/lens-decisions.js'

const jpeg = readFileSync(new URL('./fixtures/canvas.jpg', import.meta.url))
const body = jpeg.toString('base64')
const whole = { op: 'analyze', body, confirmed: true }
const crop = { ...whole, frames: 1, crop: true }
const cable = { label: 'Кабель USB-C', count: 2, uncertain: false }
const cup = { label: 'Кружка', count: 1, uncertain: true }
const analyze = async () => [cable, cup]

function setup(t, mock = analyze) {
  const ledger = openLedger(':memory:')
  t.after(() => ledger.close())
  const { db } = ledger
  const run = visionService(db, mock)
  const store = createStore({
    read: () => JSON.stringify({ gen: 'lens-qa', events: ledger.log() }),
    commit: (events, revision) => ledger.write({ action: 'append', events, revision })
  })
  const app = {
    get inv() { return store.view.inv },
    get trips() { return store.view.trips },
    send: (...args) => store.send(...args).ok
  }
  // Include DDL: opening or analyzing a photo must not even create the draft table.
  const writes = () => db.prepare('SELECT total_changes() AS changes, schema_version FROM pragma_schema_version').get()
  return { ledger, db, run, store, app, writes }
}

test('the two request helpers send only the expected fields and route identical JPEGs separately', async t => {
  const calls = []
  const { run, writes } = setup(t, async (bytes, signal, frames, isCrop) => {
    assert.ok(bytes.length > 1000 && bytes.length < jpeg.length)
    assert.equal(bytes.includes(Buffer.from('ICC_PROFILE')), false)
    calls.push({ bytes, signal, frames, isCrop })
    return [isCrop ? cup : cable]
  })
  const before = writes()
  const { signal } = new AbortController()
  const requests = []
  t.mock.method(globalThis, 'fetch', async (path, options) => {
    assert.equal(path, '/vision')
    assert.equal(options.method, 'POST')
    assert.equal(options.signal, signal)
    const cmd = JSON.parse(options.body)
    assert.ok(cmd.body === body)
    delete cmd.body
    requests.push(cmd)
    return Response.json(await run({ ...cmd, body }, options.signal))
  })
  const input = { body, frames: 1, crop: true, originals: ['private'], previews: ['preview'], rows: [cup], place: 'room' }
  for (const cached of [false, true]) {
    const photo = await recognizePhoto(input, signal)
    const detail = await recognizeCrop(input, signal)
    assert.deepEqual(photo, { cached, rows: [{ ...cable, selected: true }] })
    assert.deepEqual(detail, { cached, rows: [{ ...cup, selected: false }] })
  }
  const legacy = { op: 'analyze', confirmed: true, frames: 1 }
  const focused = { ...legacy, crop: true }
  assert.deepEqual(requests, [legacy, focused, legacy, focused])
  assert.equal(calls.length, 2)
  assert.ok(calls[0].bytes.equals(calls[1].bytes))
  assert.deepEqual(calls.map(c => [c.frames, c.isCrop]), [[1, false], [1, true]])
  assert.ok(calls.every(c => c.signal === signal))
  assert.deepEqual(writes(), before)
})

test('crop first does not prime a legacy request; false shares the original photo and collage cache', async t => {
  const calls = []
  const { run, writes } = setup(t, async (_bytes, _signal, frames, isCrop) => {
    calls.push([frames, isCrop])
    return [isCrop ? cup : { ...cable, count: frames }]
  })
  const before = writes()
  assert.equal((await run(crop)).cached, false)
  for (const frames of [1, 2, 3, 4]) {
    const legacy = frames === 1 ? whole : { ...whole, frames }
    const first = await run(legacy)
    assert.equal(first.cached, false)
    assert.deepEqual(first.rows, [{ ...cable, count: frames, selected: true }])
    assert.deepEqual(await run({ ...whole, frames, crop: false }), { ...first, cached: true })
  }
  assert.deepEqual(calls, [[1, true], [1, false], [2, false], [3, false], [4, false]])
  assert.deepEqual(writes(), before)
})

test('invalid crop flags, multi-frame crops and malformed JPEGs fail before inference or cache reuse', async t => {
  const mock = t.mock.fn(analyze)
  const { run, writes } = setup(t, mock)
  const before = writes()
  const invalid = [
    ...[null, 0, 1, '', 'true', 'false', [], {}].map(crop => ({ crop })),
    ...[null, 0, 1.5, 2, 3, 4, 5, '1'].map(frames => ({ frames })),
    { body: body.slice(0, -16) }
  ]
  for (const warm of [false, true]) {
    if (warm) {
      for (const frames of [1, 2, 3, 4]) await run({ ...whole, frames })
      await run(crop)
    }
    for (const fields of invalid) await assert.rejects(run({ ...crop, ...fields }), { status: 400 })
    assert.equal(mock.mock.callCount(), warm ? 5 : 0)
    assert.deepEqual(writes(), before)
  }
})

test('cold and cached requests require explicit consent and honor pre-cancellation', async t => {
  const mock = t.mock.fn(analyze)
  const { run, writes } = setup(t, mock)
  const before = writes()
  for (const cmd of [crop, whole]) {
    const withoutConsent = { ...cmd }
    delete withoutConsent.confirmed
    for (const cached of [false, true]) {
      const calls = mock.mock.callCount()
      await assert.rejects(run(withoutConsent), { status: 400 })
      for (const confirmed of [false, null, 1, 'true']) {
        await assert.rejects(run({ ...cmd, confirmed }), { status: 400 })
      }
      await assert.rejects(run(cmd, AbortSignal.abort()), { status: 499 })
      assert.equal(mock.mock.callCount(), calls)
      assert.equal((await run(cmd)).cached, cached)
      assert.equal(mock.mock.callCount(), calls + Number(!cached))
    }
  }
  assert.deepEqual(writes(), before)
})

test('an error, invalid result or late completion after abort never writes, caches or changes a draft', async t => {
  const pending = Promise.withResolvers()
  const analyzer = t.mock.fn(analyze)
  const calls = analyzer.mock
  calls.mockImplementationOnce(async () => { throw Error('offline') }, 0)
  calls.mockImplementationOnce(async () => [cable, { ...cup, count: 0 }], 1)
  calls.mockImplementationOnce(() => pending.promise, 2)
  const { run, writes, ledger } = setup(t, analyzer)
  const draft = await run({ op: 'save', revision: 0, rows: [{ ...cup, selected: true }] })
  const before = writes()
  await assert.rejects(run(crop), /offline/)
  await assert.rejects(run(crop), { status: 400 })
  const controller = new AbortController()
  const result = run(crop, controller.signal)
  await assert.rejects(run(whole), { status: 409 })
  controller.abort()
  pending.resolve([cable])
  await assert.rejects(result, { status: 499 })
  assert.equal(calls.callCount(), 3)
  assert.deepEqual(await run({ op: 'read' }), draft)
  assert.deepEqual(writes(), before)
  const retry = await run(crop)
  assert.equal(retry.cached, false)
  assert.deepEqual(await run(crop), { ...retry, cached: true })
  assert.equal(calls.callCount(), 4)
  assert.deepEqual(writes(), before)
  assert.deepEqual(ledger.log(), [])
})

test('a crop cannot overwrite reviewed edits, sum duplicates or opt uncertain rows in', async t => {
  const extra = { selected: true, place: 'room', valueKop: 999, item: 'invented' }
  const duplicate = { ...cable, label: 'Белый USB-C кабель', count: 4 }
  const { app, run, writes, ledger } = setup(t, async (_bytes, _signal, _frames, isCrop) =>
    isCrop ? [{ ...duplicate, ...extra }, { ...cup, ...extra }] : [cable])
  const before = writes()
  const photo = await run(whole)
  const edited = [{ ...photo.rows[0], label: 'Кабель USB-C белый', count: 7 }]
  const original = structuredClone(edited)
  const detail = await run(crop)
  const expected = [{ ...duplicate, selected: true }, { ...cup, selected: false }]
  assert.deepEqual(detail.rows, expected)
  const [match, fresh] = lensProposals(app, edited, detail.rows)
  assert.equal(match.index, 0)
  assert.match(match.reason, /количество/i)
  assert.equal(fresh.index, -1)
  assert.deepEqual([match.row, fresh.row], [{ ...duplicate, selected: false }, { ...cup, selected: false }])
  assert.deepEqual(edited, original)

  const both = [...edited, { ...match.row, selected: true }]
  assert.deepEqual(reviewRows(app, both).map(r => r.blocked), [false, true])
  assert.throws(() => saveRows(app, both), { status: 400 })
  assert.throws(() => saveRows(app, [match.row, fresh.row]), { status: 400 })
  assert.deepEqual(writes(), before)
  assert.ok(saveRows(app, [...edited, match.row, fresh.row]))
  assert.deepEqual(ledger.log().map(e => [e.kind, e.label, e.count]), [['item.add', original[0].label, 7]])
  const saved = writes()
  assert.equal(reviewRows(app, [match.row])[0].blocked, true)
  assert.throws(() => saveRows(app, [{ ...match.row, selected: true, count: 1 }]), { status: 400 })
  assert.deepEqual(writes(), saved)
  assert.deepEqual((await run(whole)).rows, [{ ...cable, selected: true }])
  assert.deepEqual((await run(crop)).rows, expected)
})

test('explicit lens choices survive a draft round trip and only reviewed quantities reach inventory', async t => {
  const variant = { ...cable, label: 'Белый кабель USB-C', count: 1 }
  const clock = { label: 'Будильник', count: 3, uncertain: false }
  const { run, app, writes, db, ledger } = setup(t, async (_bytes, _signal, _frames, isCrop) =>
    isCrop ? [variant, cup, clock] : [cable])
  const before = writes()
  const original = (await run(whole)).rows
  const reviewed = [{ ...original[0], label: 'Мой провод', count: 8, selected: false }]
  const found = (await run(crop)).rows
  const choices = choicesFor(app, reviewed, original, found)
  assert.deepEqual(choices.map(c => [c.canRename, c.canAdd]), [[true, false], [false, true], [false, true]])
  const apply = actions => applyChoices(app, reviewed, original, choices, actions)
  assert.throws(() => apply(['add', 'skip', 'skip']))
  assert.throws(() => apply(['rename', 'add', 'rename']))
  assert.deepEqual(reviewed, [{ label: 'Мой провод', count: 8, uncertain: false, selected: false }])
  assert.deepEqual(original, [{ ...cable, selected: true }])
  const next = apply(['rename', 'add', 'add'])
  const expected = [
    { ...variant, count: 8, selected: false },
    { ...cup, selected: false },
    { ...clock, selected: true }
  ]
  assert.deepEqual(next.rows, expected)
  const repeated = choicesFor(app, next.rows, next.original, (await run(crop)).rows)
  assert.ok(repeated.every(choice => !choice.canAdd))
  assert.deepEqual(writes(), before)
  await run({ op: 'save', revision: 0, rows: next.rows })
  const reopened = await visionService(db, analyze)({ op: 'read' })
  assert.deepEqual(reopened.rows, expected)
  assert.deepEqual(ledger.log(), [])
  const final = reopened.rows.map((row, i) => i === 0 ? { ...row, selected: true } : row)
  assert.ok(saveRows(app, final))
  assert.deepEqual(ledger.log().map(e => [e.label, e.count]), [[variant.label, 8], [clock.label, 3]])
  assert.deepEqual(await run({ op: 'read' }), reopened)
  const known = choicesFor(app, [], [], found)
  assert.deepEqual(known.map(choice => choice.canAdd), [false, true, false])
})

test('invalid edits, a late duplicate or a missing destination reject the entire selection', async t => {
  const { app, run, ledger, writes } = setup(t)
  const [first, uncertain] = (await run(crop)).rows
  const second = { ...uncertain, selected: true }
  const before = writes()
  for (const edit of [
    ...['', 0, -1, 1.5, 1000, NaN].map(count => ({ count })),
    ...['   ', '—', 'Кру\nжка', 'я'.repeat(121), 'USB-C КАБЕЛЬ'].map(label => ({ label }))
  ]) {
    const rows = [first, { ...second, ...edit }]
    assert.deepEqual(reviewRows(app, rows).map(r => r.blocked), [false, true])
    assert.throws(() => saveRows(app, rows), { status: 400 })
  }
  assert.throws(() => saveRows(app, [first, second], 'missing'), { status: 400 })
  assert.deepEqual(writes(), before)

  const approved = [first, { ...second, label: '  Термос  ', count: 999 }]
  assert.ok(saveRows(app, approved))
  assert.deepEqual(ledger.log().map(e => [e.label, e.count]), [[cable.label, 2], ['Термос', 999]])
  assert.deepEqual(ledger.read().rows.map(r => r.count).sort((a, b) => a - b), [2, 999])
})

test('a duplicate added by another window after review prevents the whole batch', async t => {
  const { run, app, ledger, store, writes } = setup(t)
  const rows = (await run(crop)).rows.map(row => ({ ...row, selected: true }))
  assert.ok(reviewRows(app, rows).every(r => !r.blocked))
  ledger.write({ action: 'save', revision: 0, data: { label: cup.label, count: 5 } })
  const existing = ledger.read(), before = writes()
  assert.throws(() => saveRows(app, rows), { status: 400 })
  assert.deepEqual(ledger.read(), existing)
  assert.deepEqual(writes(), before)
  assert.deepEqual(store.log, ledger.log())
  assert.equal(store.undoable, null)
  assert.equal(reviewRows(app, rows)[1].blocked, true)
})

test('a mid-batch SQLite fault rolls back items and sightings; one retry and one undo cover the batch', async t => {
  const { run, app, ledger, db, store, writes } = setup(t)
  assert.ok(app.send([
    { kind: 'place.add', type: 'home', place: 'home', label: 'Дом' },
    { kind: 'place.add', type: 'room', place: 'room', parent: 'home', label: 'Кухня' }
  ]))
  const rows = (await run(crop)).rows.map(row => ({ ...row, selected: true }))
  const baseline = ledger.log(), undo = store.undoable
  db.exec(`CREATE TEMP TRIGGER fail_second_item BEFORE INSERT ON ledger
           WHEN json_extract(NEW.body, '$.label') = 'Кружка'
           BEGIN SELECT RAISE(ABORT, 'simulated write failure'); END`)
  const before = writes()
  assert.throws(() => saveRows(app, rows, 'room'), { status: 400 })
  // SQLite total_changes includes the two inserts rolled back by the failed transaction.
  assert.equal(writes().changes - before.changes, 2)
  assert.deepEqual(ledger.log(), baseline)
  assert.deepEqual(store.log, baseline)
  assert.equal(store.undoable, undo)
  assert.equal(app.inv.items.size, 0)
  db.exec('DROP TRIGGER fail_second_item')

  assert.ok(saveRows(app, rows, 'room'))
  const batch = ledger.log().slice(baseline.length)
  assert.deepEqual(batch.map(e => e.kind), ['item.add', 'seen', 'item.add', 'seen'])
  assert.deepEqual(ledger.read().rows.map(r => [r.label, r.count, r.place]),
    [[cup.label, 1, 'Кухня'], [cable.label, 2, 'Кухня']])
  assert.equal(db.prepare('SELECT count(*) AS n FROM item_photos').get().n, 0)
  assert.deepEqual(store.undo().ids, batch.map(e => e.id))
  assert.deepEqual(ledger.log().slice(-4).map(e => [e.kind, e.of]), batch.map(e => ['void', e.id]))
  assert.deepEqual(ledger.read().rows, [])
  assert.ok(app.inv.places.has('room'))
})

test('undo cannot discard a later edit by another window', async t => {
  const { run, app, ledger, store, writes } = setup(t)
  assert.ok(saveRows(app, (await run(crop)).rows))
  const { revision, rows: [saved] } = ledger.read()
  ledger.write({ action: 'save', id: saved.id, revision, data: { count: 6 } })
  const before = writes()
  assert.equal(store.undo(), null)
  assert.ok(store.undoError)
  assert.deepEqual(writes(), before)
  assert.equal(ledger.read().rows[0].count, 6)
})

test('an explicit draft stores edited rows only; stale or invalid writes cannot replace it', async t => {
  const { run, db, ledger, writes } = setup(t)
  const other = visionService(db, analyze)
  const [first, second] = (await run(crop)).rows
  const rows = [{ ...first, count: 3, selected: false }, { ...second, label: 'Чашка', selected: true }]
  assert.deepEqual(await other({ op: 'read' }), { revision: 0, rows: null })
  const tainted = rows.map(row => ({ ...row, body, crop: true, place: 'room', source: 'photo' }))
  const saved = await run({ ...crop, op: 'save', revision: 0, rows: tainted, place: 'room' })
  assert.deepEqual(saved, { revision: 1, rows })
  assert.deepEqual(await other({ op: 'read' }), saved)
  const stored = db.prepare('SELECT body FROM photo_draft').all()
  assert.equal(stored.length, 1)
  assert.deepEqual(JSON.parse(stored[0].body), rows)
  assert.equal(db.prepare('SELECT count(*) AS n FROM item_photos').get().n, 0)
  const before = writes()
  await assert.rejects(other({ op: 'save', rows: [second], revision: 0 }), { status: 409 })
  await assert.rejects(other({ op: 'clear', revision: 0 }), { status: 409 })
  await assert.rejects(run({ op: 'save', rows: [first, { ...second, count: 1000 }], revision: 1 }), { status: 400 })
  assert.deepEqual(writes(), before)
  assert.deepEqual(await run({ op: 'read' }), saved)
  assert.deepEqual(await other({ op: 'clear', revision: 1 }), { revision: 2, rows: null })
  assert.deepEqual(await run({ op: 'read' }), { revision: 2, rows: null })
  assert.deepEqual(ledger.log(), [])
})
