import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { searchLane } from './bag-search.js'
import { request, preview, visibility, status } from './bag-plan.js'
import { scripts, viewer } from './bag-view.js'

const require = createRequire(import.meta.url)
const { BAGS, THINGS, resolve } = require('../packing/things.js')
const Solver = require('../packing/solver.js')
const bag = BAGS.backpack
const items = ['shoeL', 'sock1', 'lap'].map(id => resolve(THINGS.find(t => t.id === id)))
const input = request(items, i => i)
const blocked = () => { throw Error('Workers unavailable') }
const fakeWorker = () => ({
  postMessage(payload) { this.payload = payload },
  deliver(result) { this.onmessage({ data: { result } }) },
  terminate() { this.stopped = true }
})

test('09P deadline, same-budget retry, nested instructions and actual visibility', async t => {
  let ticks = 0, jump = 6000
  t.mock.method(performance, 'now', () => ticks += jump)
  const before = structuredClone(items)
  const lane = searchLane(blocked, Solver)
  const first = await lane.solve(bag, items, 2600)
  assert.equal(first.stats.tried, 0)
  assert.equal(status(input, first), 'timeout')
  assert.deepEqual(first.left, ['shoeL', 'sock1'])
  assert.deepEqual(preview(input, bag, first, Solver).steps.map(s => s.id), ['lap'])
  jump = 250
  const second = await lane.solve(bag, items, 2600)
  assert.ok(second.stats.tried > 0)
  assert.equal(status(input, second), 'ready')
  const plan = preview(input, bag, second, Solver)
  assert.deepEqual(plan.steps.map(s => s.id), ['lap', 'sock1', 'shoeL'])
  const inside = new Set(['shoeL'])
  assert.deepEqual(visibility(plan, null, inside), { hidden: ['lap', 'sock1'], focus: null })
  assert.deepEqual(visibility(plan, 1, inside), { hidden: [], focus: ['sock1'] })
  assert.deepEqual(visibility(plan, 0, inside), { hidden: ['sock1', 'shoeL'], focus: ['lap'] })
  assert.deepEqual(inside, new Set(['shoeL']))
  assert.deepEqual(items, before)
  assert.equal(await lane.solve(bag, items, 2600), second)
})

test('unknown, empty, estimated, mixed, pocket-only and counted items remain distinct', () => {
  const laptop = items[2], unknown = { id: 'untested', label: 'Unit', n: 3 }
  const convert = i => i === unknown ? null : i
  const mixed = request([unknown, laptop], convert)
  assert.deepEqual(mixed.unknown, ['Unit × 3'])
  assert.equal(status(request([], convert)), 'empty')
  assert.equal(status(request([unknown], convert)), 'unknown')
  const result = Solver.solve(bag, [laptop], { ms: 0 })
  assert.equal(status(mixed, result), 'partial')
  assert.equal(status(request([laptop], convert), result), 'ready')
  const copies = request([{ id: 'a', label: 'A', n: 2 }, { id: 'a#1', label: 'B' }], convert)
  assert.deepEqual(copies.estimates, ['A × 2', 'B'])
  assert.equal(copies.owner.size, 3)
  assert.deepEqual([...copies.owner.values()], ['a', 'a', 'a#1'])
})

test('stale worker results cannot fill the cache or replace another panel', async () => {
  const workers = [], make = () => { const w = fakeWorker(); workers.push(w); return w }
  const lane = searchLane(make, Solver), side = searchLane(make, Solver)
  const result = Solver.solve(bag, items, { ms: 0 })
  const stale = lane.solve(bag, items, 123)
  const replaced = lane.solve(bag, items, 123)
  const comparing = side.solve(bag, items, 123)
  assert.equal(await stale, null)
  assert.ok(workers[0].stopped)
  workers[0].deliver(result)
  lane.cancel()
  assert.equal(await replaced, null)
  assert.ok(!workers[2].stopped)
  workers[2].deliver(result)
  assert.equal(await comparing, result)
  const retry = side.solve(bag, items, 123)
  assert.equal(workers.length, 4)
  assert.equal(workers[3].payload.options.ms, 123)
  workers[3].deliver({ ...result, left: [] })
  await assert.rejects(retry, /Incomplete packing result/)
  assert.ok(workers.every(w => w.stopped))
})

test('sliced fallback closes its generator immediately and preserves the worker budget', async t => {
  let now = 0, stopped = 0, tried = 0
  t.mock.method(performance, 'now', () => now += 20)
  const solver = {
    *search(spec, list, opts) {
      assert.equal(opts.ms, 345)
      try { while (true) { tried++; yield } } finally { stopped++ }
    },
    finish() { assert.fail('cancelled') }
  }
  const worker = fakeWorker(), lane = searchLane(() => worker, solver)
  const first = lane.solve(bag, items, 345)
  worker.onerror({ preventDefault() {} })
  assert.ok(worker.stopped)
  lane.cancel()
  assert.equal(await first, null)
  assert.equal(tried, 1)
  assert.equal(stopped, 1)
})

test('worker cache includes budget, openings, orientation, fragility, nesting and folds', async () => {
  let count = 0
  const lane = searchLane(() => ({
    postMessage() { count++; this.onmessage({ data: { result } }) },
    terminate() {}
  }), Solver)
  const laptop = items[2], result = Solver.solve(bag, [laptop], { ms: 0 })
  await lane.solve(bag, [laptop], 77)
  await lane.solve(bag, [structuredClone(laptop)], 77)
  assert.equal(count, 1)
  await lane.solve(bag, [laptop], 77, true)
  assert.equal(count, 2)
  await lane.solve(bag, [laptop], 78)
  await lane.solve({ ...bag, clearOpeningMm: [70, 100] }, [laptop], 77)
  for (const edit of [{ lay: ['up'] }, { fragile: false }, { nests: true }, { forms: [] }]) {
    await lane.solve(bag, [{ ...laptop, ...edit }], 77)
  }
  assert.equal(count, 8)
})

test('a completed worker candidate cannot hide a replay failure', () => {
  const result = Solver.solve(bag, [items[2]], { ms: 0 })
  assert.throws(() => preview(input, bag, result, { ...Solver, replay: () => ({ placed: [], over: 99 }) }), /replay failed/)
})

test('a worker error after progress stops without increasing the budget', async () => {
  const worker = fakeWorker()
  const lane = searchLane(() => worker, { search() { assert.fail('unexpected fallback') } })
  const trial = lane.solve(bag, items, 2048)
  worker.onmessage({ data: { progress: { tried: 2 } } })
  worker.onerror({ preventDefault() {} })
  await assert.rejects(trial)
  assert.ok(worker.stopped)
})

test('flat mode and missing WebGL skip view code. A failed init can recover', async () => {
  let loads = 0, init = 0, probes = 0
  const canvas = { getContext() { return ++probes > 1 ? {} : null }, setAttribute() {} }
  const page = { document: { createElement: () => canvas }, location: { search: '?flat' },
    View: { init() { if (++init === 1) throw Error('GPU blocked') } } }
  const get = viewer(async () => { loads++ }, page, {})
  assert.equal(await get(), null)
  assert.equal(probes, 0)
  page.location.search = ''
  assert.equal(await get(), null)
  assert.equal(loads, 0)
  assert.equal(await get(), null)
  const ready = await get()
  assert.equal(ready.canvas, canvas)
  assert.equal(await get(), ready)
  assert.equal(init, 2)
})

test('script errors clear the failed promise and concurrent loads share one request', async () => {
  const tags = []
  const load = scripts(f => f, { createElement: () => ({}), head: { append: tag => tags.push(tag) } })
  const first = load('solver.js')
  assert.equal(load('solver.js'), first)
  tags[0].onerror()
  await assert.rejects(first)
  const retry = load('solver.js')
  tags[1].onload()
  await retry
  assert.equal(load('solver.js'), retry)
  assert.equal(tags.length, 2)
})
