import test from 'node:test'
import assert from 'node:assert/strict'
import { locate } from '../inventory/index.js'
import { createStore, readBackup } from './store.js'
import { seedEvents } from './seed.js'
import { peopleOf, loans, loanNames, lendEvents, borrowEvents, loanContext, currentLoanContext, checkLoanContext, returnEvents, loanHistory } from './loan-history.js'

const due = '2027-01-02T18:00:00Z', who = 'Alex'
function fixture() {
  let raw = null, t = Date.parse('2026-12-27T00:00:00Z')
  const storage = { read: () => raw, write: text => { raw = text } }
  const store = createStore(storage, { now: () => new Date(++t).toISOString() })
  store.replace(seedEvents({
    places: [{ id: 'home', label: 'Home', type: 'home', in: [
      { id: 'cab', label: 'Cabinet', type: 'cabinet', in: [{ id: 's03', label: 'Shelf', type: 'shelf' }] },
      { id: 'bag', label: 'Bag', type: 'bag', in: [{ id: 'front', label: 'Pocket', type: 'pocket' }] }
    ] }, { id: 'me', type: 'person', label: 'Me' }],
    items: [{ id: 'a', label: 'Cable', home: 's03', seen: [['s03', 1]] }, { id: 'b', label: 'Cable' }]
  }, t))
  const inv = () => store.view.inv
  const send = list => assert.equal(store.send(list).saved, true)
  return { inv, store, send, reload: () => createStore(storage), history: () => loanHistory(store.log, inv()) }
}

test('duplicate names have distinct choices and stable identity across loan, return, undo and reload', () => {
  const { inv, store, send, reload, history } = fixture()
  const name = loanNames(inv())
  assert.notEqual(name(inv().items.get('a')), name(inv().items.get('b')))
  send(lendEvents(inv(), { item: 'a', who, due }))
  const person = locate(inv(), 'a').place
  assert.equal(locate(inv(), 'b'), null)
  assert.equal(loans(inv(), Date.parse(due))[0].late, false)
  assert.equal(loans(inv(), Date.parse(due) + 1)[0].late, true)
  send(returnEvents(inv(), 'a', 'cab'))
  assert.equal(store.undoable.ids.length, 2)
  assert.equal(locate(inv(), 'a').place, 'cab')
  assert.equal(locate(inv(), 'a').exact, false)
  assert.equal(inv().items.get('a').due, null)
  assert.deepEqual(history().map(r => [r.action, r.who, r.due]), [['back', who, undefined], ['out', who, due]])
  const next = reload()
  assert.deepEqual(loanHistory(next.log, next.view.inv), history())
  assert.deepEqual(readBackup(store.export()).bad, [])
  store.undo()
  assert.equal(locate(inv(), 'a').place, person)
  assert.equal(inv().items.get('a').due, due)
  assert.deepEqual(history().map(r => r.action), ['out'])
  store.undo()
  assert.equal(locate(inv(), 'a').place, 's03')
  assert.deepEqual(peopleOf(inv()), [])
  assert.deepEqual(history(), [])
})

test('borrowed duplicate with no reported location stays unknown and returning preserves the owner record', () => {
  const { inv, store, send, reload, history } = fixture()
  const borrowed = borrowEvents({ name: 'Cable', who, due }), id = borrowed[0].item
  send(borrowed)
  assert.equal(locate(inv(), id), null)
  assert.deepEqual(loans(inv(), Date.parse(due)), [{ item: id, who, due, dir: 'in', late: false }])
  assert.deepEqual(returnEvents(inv(), id, 's03'), [])
  send(returnEvents(inv(), id))
  assert.deepEqual(loans(inv(), Date.now()), [])
  assert.equal(reload().view.inv.items.get(id).owner, who)
  assert.deepEqual(history().map(r => r.action), ['given', 'in'])
  assert.deepEqual(returnEvents(inv(), id), [])
  assert.equal(locate(inv(), 'a').place, 's03')
  store.undo()
  assert.equal(loans(inv(), Date.now())[0].item, id)
  assert.deepEqual(history().map(r => r.action), ['in'])
  store.undo()
  assert.equal(inv().items.has(id), false)
  assert.deepEqual(history(), [])
})

test('no usual place, invalid targets, explicit home only, and a pocket without packing', () => {
  const { inv, store, send } = fixture()
  assert.deepEqual(returnEvents(inv(), 'b', 'home'), [])
  send(lendEvents(inv(), { item: 'b', who, due }))
  for (const target of [undefined, 'missing', 'me', locate(inv(), 'b').place]) assert.deepEqual(returnEvents(inv(), 'b', target), [])
  send(returnEvents(inv(), 'b', 'home'))
  assert.equal(locate(inv(), 'b').place, 'home')
  store.undo()
  send(returnEvents(inv(), 'b', 'front'))
  assert.deepEqual(store.log.slice(-2).map(e => e.kind), ['seen', 'item.edit'])
  assert.equal(locate(inv(), 'b').leg, undefined)
  store.undo()
  assert.equal(loans(inv(), Date.now())[0].due, due)
})

test('generic retirement and a later sighting cannot certify an explicit return', () => {
  const { inv, send, history } = fixture()
  const borrowed = borrowEvents({ name: 'Drill', who, place: 'cab' })
  send(borrowed)
  assert.equal(locate(inv(), borrowed[0].item).place, 'cab')
  send({ kind: 'item.retire', item: borrowed[0].item })
  send(lendEvents(inv(), { item: 'a', who }))
  send({ kind: 'seen', item: 'a', place: 'home' })
  send({ kind: 'seen', item: 'b', place: 'me' })
  assert.deepEqual(history().map(r => r.action), ['seen', 'out', 'retired', 'in'])
  assert.deepEqual(loans(inv(), Date.now()), [])
})

test('two notes reuse the same person, respect the stated time and keep obligations separate', () => {
  const { inv, send, history } = fixture(), people = new Map(), at = '2026-12-26T23:00:00Z'
  const first = lendEvents(inv(), { item: 'a', who, at, utterance: 'source' }, people)
  const second = lendEvents(inv(), { item: 'b', who: 'ALEX', at, due }, people)
  send([...first, ...second])
  assert.equal(peopleOf(inv()).length, 1)
  assert.equal(locate(inv(), 'a').utterance, 'source')
  assert.equal(history()[0].at, at)
  assert.deepEqual(loans(inv(), Date.now()).map(l => l.item), ['b', 'a'])
  send(returnEvents(inv(), 'a', 'home'))
  assert.deepEqual(loans(inv(), Date.now()).map(l => l.item), ['b'])
})

test('newly lent item and person undo together and a generic item removal has no loan history', () => {
  const { inv, store, send, history } = fixture()
  send({ kind: 'item.retire', item: 'a' })
  send(lendEvents(inv(), { name: 'Drill', who, due }))
  assert.equal(store.undoable.ids.length, 4)
  assert.equal(history().length, 1)
  store.undo()
  assert.equal(inv().items.size, 2)
  assert.deepEqual(history(), [])
})

test('attached head tracks the stand changing from Alex to Sam, with one explicit return and undo', () => {
  const { inv, send, store, history, reload } = fixture()
  send([{ kind: 'item.add', item: 'stand', label: 'Stand' },
    { kind: 'item.add', item: 'head', label: 'Head', home: 's03' },
    { kind: 'attached', item: 'head', to: 'stand' },
    { kind: 'attached', item: 'a', to: 'head' }])
  send(lendEvents(inv(), { item: 'stand', who: 'Alex' }))
  const start = loanContext({ inv: inv(), store }), attachment = locate(inv(), 'head').event
  send(lendEvents(inv(), { item: 'stand', who: 'Sam', due }))
  assert.equal(locate(inv(), 'head').event, attachment)
  assert.equal(checkLoanContext(store, start), false)
  assert.equal(loans(inv(), Date.now()).find(l => l.item === 'a').who, 'Sam')
  assert.deepEqual(history().map(r => r.item), ['stand', 'stand'])
  send(returnEvents(inv(), 'head', 'cab'))
  assert.equal(locate(inv(), 'head').exact, false)
  const next = reload(), rows = loanHistory(next.log, next.view.inv)
  assert.deepEqual(rows.filter(r => r.item === 'head').map(r => [r.action, r.who, r.place]), [['back', 'Sam', 'cab']])
  assert.equal(loans(next.view.inv, Date.now()).find(l => l.item === 'stand').due, due)
  store.undo()
  assert.equal(locate(inv(), 'head').via, 'stand')
  assert.equal(loans(inv(), Date.now()).find(l => l.item === 'head').who, 'Sam')
  assert.equal(history().some(r => r.item === 'head'), false)
})

test('unseen edits invalidate loan drafts and returns before submit, including a reused ID and label', () => {
  for (const change of ['rename', 'lend', 'replace', 'retire']) {
    const { store, inv, reload } = fixture(), other = reload()
    const start = loanContext({ store, inv: inv() })
    assert.equal(checkLoanContext(store, start), true)
    if (change === 'replace') other.replace(other.log)
    if (change === 'rename') other.send({ kind: 'item.edit', item: 'a', label: 'Changed' })
    if (change === 'lend') other.send(lendEvents(other.view.inv, { item: 'a', who: 'Sam' }))
    if (change === 'retire') other.send({ kind: 'item.retire', item: 'a' })
    assert.equal(currentLoanContext(store, start), true)
    assert.equal(checkLoanContext(store, start), false, change)
    assert.equal(currentLoanContext(store, start), false)
    assert.deepEqual(reload().log, other.log)
    assert.equal(checkLoanContext(store, loanContext({ store, inv: inv() })), true)
  }
})

test('a captured incoming return cannot retire an identical replacement after a redraw', () => {
  const { store, send, inv, reload } = fixture()
  const borrowed = borrowEvents({ name: 'Cable', who }), id = borrowed[0].item
  send(borrowed)
  const old = loanContext({ store, inv: inv() }), other = reload()
  other.replace(other.log)
  store.sync()
  assert.notEqual(store.gen, old.generation)
  assert.equal(checkLoanContext(store, old), false)
  assert.equal(checkLoanContext(store, { ...old, generation: store.gen }), false)
  assert.equal(loans(reload().view.inv, Date.now()).find(l => l.item === id).who, who)
})
