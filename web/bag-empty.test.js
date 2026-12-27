import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { runInNewContext } from 'node:vm'
import { setImmediate as tick } from 'node:timers/promises'
import htm from './vendor/htm.js'
import { kindOf, litres, specOf, balance } from './bags.js'
import { similar } from './guess.js'

const Catalog = createRequire(import.meta.url)('../packing/things.js')
const read = name => readFileSync(new URL(name, import.meta.url), 'utf8')
const solver = read('../packing/solver.js')
const source = read('bag.js').replace(/^import .*$/gm, '').replaceAll('export ', '').replaceAll('import.meta.url', JSON.stringify(import.meta.url))
const html = htm.bind((tag, props, ...children) => ({ tag, props: props || {}, children }))
const nodes = x => Array.isArray(x) ? x.flatMap(nodes) : x?.tag ? [x, ...nodes(x.children)] : []
const text = x => Array.isArray(x) ? x.map(text).join('') : x?.tag ? text(x.children) : typeof x === 'string' ? x : ''
const pack = id => ({ id, label: id, pack: id })
const bag = { id: 'bag', label: 'Bag', look: 'backpack' }

// Exercise the actual templates, event handlers and effects without a browser or GPU.
function panel(route, compare = false) {
  const calls = [], focus = [], workers = [], effects = [], states = [], refs = [], results = []
  let s, r, e, clock = 0, tree, hold = false, jump = 0, stopped = 0
  const useState = initial => {
    const i = s++
    if (!(i in states)) states[i] = initial
    return [states[i], value => { states[i] = typeof value === 'function' ? value(states[i]) : value }]
  }
  const useRef = current => refs[r++] ??= { current }
  function useEffect(cb, deps) {
    const i = e++, old = effects[i]
    if (!old || deps.some((d, k) => !Object.is(d, old.deps[k]))) effects[i] = { cb, deps, end: old?.end }
  }
  const ctx = { performance: { now: () => jump ? clock += jump : performance.now() } }
  runInNewContext(solver, ctx)
  const Solver = { ...ctx.Solver,
    *search(...args) {
      calls.push(args[2].ms)
      try { return yield* ctx.Solver.search(...args) } finally { stopped++ }
    },
    finish(state) { const result = ctx.Solver.finish(state); results.push(result); return result }
  }
  class Worker {
    constructor() { workers.push(this) }
    postMessage({ bag, things, options }) {
      calls.push(options.ms)
      this.send = () => {
        const result = ctx.Solver.solve(bag, things, options)
        results.push(result)
        this.onmessage?.({ data: { result } })
      }
      if (!hold) queueMicrotask(this.send)
    }
    terminate() { this.closed = true }
  }
  const View = { init() {}, drawBag() {}, setLayout() {}, update() {}, setHidden() {}, setFocus(ids) { focus.push(ids) }, dropIn() {} }
  const deps = { html, useState, useRef, useEffect, useLayoutEffect: useEffect, similar, kindOf, balance, litres, specOf,
    document: { createElement: () => ({ setAttribute() {}, remove() {} }), head: { append: s => s.onload() } },
    window: { Catalog, Solver, View }, THREE: {}, Worker: route === 'worker' ? Worker : undefined,
    Icon: 'Icon', Btn: 'Btn', Modal: 'Modal', setInterval: () => 1, clearInterval() {},
    setTimeout: fn => hold ? null : setTimeout(fn), clearTimeout,
    performance: { now: () => hold ? clock += 8 : 0 } }
  const api = Function(...Object.keys(deps), source + '\nreturn {BagView, Compare, solve, main, side}')(...Object.values(deps))
  const inside = new Set(), picks = []
  function draw(items, place = bag) {
    s = r = e = 0
    const bags = [place, { id: 'case', label: 'Case', look: 'suitcase' }]
    tree = (compare ? api.Compare : api.BagView)({ items, bag: place, bags, inside, onPick: id => picks.push(id) })
    for (const node of nodes(tree)) if (node.props.ref) node.props.ref.current = { prepend() {} }
    for (const effect of effects) if (effect.cb) {
      effect.end?.(); effect.end = effect.cb(); effect.cb = null
    }
  }
  return { api, calls, focus, workers, results, inside, picks, draw, pause: v => { hold = v }, jump: v => { jump = v },
    async show(items, place) { draw(items, place); await tick(); draw(items, place) },
    get stopped() { return stopped }, close() { for (const effect of effects) effect.end?.() },
    get text() { return text(tree) }, get play() { return nodes(tree).find(n => n.props.icon === 'play') },
    get retry() { return nodes(tree).find(n => ['Btn', 'button'].includes(n.tag) && /Повторить/.test(text(n))) } }
}

test('ordinary 70 cm cube gets its full search, a warning and no zero-step playback', async () => {
  const p = panel('worker'), items = [{ id: 'cube', label: 'Cube', sizeMm: [700, 700, 700] }]
  await p.show(items)
  assert.deepEqual(p.calls, [2600])
  assert.ok(p.results[0].stats.tried > 0)
  assert.deepEqual([...p.results[0].left], ['cube'])
  if (p.play) { p.play.props.onClick(); p.draw(items) }
  assert.ok(!p.play && !p.retry)
  assert.match(p.text, /Cube/)
  assert.doesNotMatch(p.text, /не проверен/i)
  p.close()
})

test('empty and pocket-only inputs remain distinct, including the Play callback', async () => {
  const p = panel('worker'), items = [pack('lap')]
  await p.show([])
  assert.ok(!p.play)
  await p.show(items)
  assert.equal(p.results[0].stats.tried, 0)
  assert.ok(p.play && !p.retry)
  p.play.props.onClick(); p.draw(items)
  assert.deepEqual(p.focus.at(-1), ['lap'])
  assert.equal(p.inside.size, 0)
  p.close()
})

for (const route of ['worker', 'fallback']) {
  const first = route === 'fallback' ? 5200 : 2600 // existing startup allowance
  test(route + ' forced zero-step timeout has no player and recovers with a real placement', async () => {
    const p = panel(route), items = [pack('shoeL')]
    p.jump(9000)
    await p.show(items)
    assert.ok(!p.play && p.retry)
    assert.match(p.text, /не проверен/i)
    assert.match(p.text, /shoeL/)
    p.jump(700); p.retry.props.onClick()
    await p.show(items)
    p.play.props.onClick(); p.draw(items)
    assert.deepEqual(p.focus.at(-1), ['shoeL'])
    assert.equal(p.inside.size, 0)
    p.close()
  })

  test(route + ' timeout keeps nested leftovers and pocket steps, then retries at the requested budget', async () => {
    const p = panel(route), items = ['shoeL', 'sock1', 'lap'].map(pack)
    p.jump(9000)
    await p.show(items)
    assert.equal(p.results[0].timedOut, true)
    assert.match(p.text, /не проверен/i)
    assert.match(p.text, /shoeL, sock1/)
    assert.doesNotMatch(p.text, /лучшая|не помещается/i)
    assert.ok(p.play && p.retry)
    p.play.props.onClick(); p.draw(items)
    assert.deepEqual(p.focus.at(-1), ['lap'])
    p.jump(700)
    p.retry.props.onClick()
    await p.show(items)
    assert.deepEqual(p.calls, [first, 2600])
    assert.ok(p.results[1].stats.tried > 0)
    assert.equal(p.results[1].parts.nested[0].id, 'sock1')
    assert.ok(p.play && !p.retry)
    assert.equal(p.inside.size, 0)
    p.close()
  })

  test(route + ' comparison retry never recommends a timeout or an empty request', async () => {
    const p = panel(route, true), items = [pack('shoeL')]
    p.jump(9000)
    await p.show(items)
    assert.ok(p.retry)
    assert.equal(p.results.length, 3)
    assert.doesNotMatch(p.text, /Влезает всё|лучшая|Не нашлось места|Собирать сюда/)
    p.jump(700); p.retry.props.onClick()
    await p.show(items)
    assert.equal(p.calls[0], first)
    assert.deepEqual(p.calls.slice(3), [2600, ...p.calls.slice(1, 3)])
    assert.match(p.text, /Влезает всё/)
    assert.match(p.text, /Собирать сюда/)
    assert.ok(!p.retry)
    await p.show([{ id: 'unknown', label: 'Unknown' }])
    assert.match(p.text, /Unknown/)
    assert.doesNotMatch(p.text, /Влезает всё|Собирать сюда/)
    assert.deepEqual(p.picks, [])
    p.close()
  })

  test(route + ' lanes share only completed results with the same budget', async () => {
    const p = panel(route), { solve, main, side } = p.api
    const run = (lane, ms) => solve(Catalog.BAGS.backpack, [Catalog.resolve(Catalog.THINGS.find(t => t.id === 'shoeL'))], ms, lane)
    p.jump(9000)
    assert.ok((await run(main, 2600)).timedOut)
    p.jump(700)
    const result = await run(side, 2600)
    assert.ok(result.stats.tried > 0)
    assert.equal(await run(main, 2600), result)
    assert.notEqual(await run(main, 7800), result)
    assert.deepEqual(p.calls, [first, 2600, 7800])
  })

  test(route + ' switching inputs and closing cancel work without stale delivery', async () => {
    for (const compare of [true, false]) {
      const p = panel(route, compare)
      p.pause(true); p.jump(50)
      await p.show([pack('shoeL')])
      await p.show([pack('sock1')])
      p.close()
      if (route === 'worker') {
        assert.equal(p.workers.length, 2)
        assert.ok(p.workers.every(w => w.closed))
        for (const worker of p.workers) worker.send()
      } else assert.equal(p.stopped, 2)
      await tick()
      assert.equal(p.calls.length, 2)
      assert.deepEqual(p.picks, [])
      assert.equal(p.inside.size, 0)
    }
  })

  test(route + ' replacing a search settles the cancelled promise and ignores a late reply', async () => {
    const p = panel(route), { solve, main } = p.api
    const things = [Catalog.resolve(Catalog.THINGS.find(t => t.id === 'shoeL'))]
    p.pause(true); p.jump(50)
    const stale = solve(Catalog.BAGS.backpack, things, 2600, main)
    p.pause(false); p.jump(9000)
    const next = solve(Catalog.BAGS.backpack, things, 2600, main)
    assert.equal(await Promise.race([stale, tick('unsettled')]), null)
    assert.ok((await next).timedOut)
    p.jump(700)
    if (route === 'worker') p.workers[0].send()
    assert.ok((await solve(Catalog.BAGS.backpack, things, 2600, main)).stats.tried > 0)
    assert.equal(p.calls.length, 3)
  })
}

test('the bounded post-progress worker retry preserves cancellation and failure semantics', async () => {
  const p = panel('worker'), { solve, main } = p.api
  p.pause(true)
  const go = () => solve(Catalog.BAGS.backpack, [Catalog.resolve(Catalog.THINGS.find(t => t.id === 'shoeL'))], 2600, main)
  const fail = w => { w.onmessage({ data: { progress: {} } }); w.onerror({ preventDefault() {} }) }
  const pending = go()
  fail(p.workers[0]); fail(p.workers[1]); fail(p.workers[2])
  await assert.rejects(pending)
  assert.deepEqual(p.calls, [2600, 7800, 23400])
  const cancelled = go()
  fail(p.workers[3])
  main.cancel()
  assert.equal(await cancelled, null)
  assert.ok(p.workers.every(w => w.closed))
})
