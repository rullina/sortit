import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { fileFor, main, plan, scenarios } = require('./check.cjs')
const flat = 'without 3D the plan still answers'

for (const [paths, root] of [[path.win32, 'D:\\repo'], [path.posix, '/repo']]) {
  test('resolve URL paths under ' + root, () => {
    for (const [url, name] of [
      ['/', 'index.html'], ['/?flat', 'index.html'], ['/web/', 'web/index.html'],
      ['/web/?n=0&pr=0.3', 'web/index.html'], ['/web/sub%20dir/?q=/', 'web/sub dir/index.html'],
      ['/web/app.js?x=/', 'web/app.js'], ['/web', 'web']
    ]) assert.equal(fileFor(url, root, paths), paths.join(root, name))
    for (const bad of ['/%zz', '/%00', '/%2e%2e/repo2/app.js', '/..%5cother', '/D:/other'])
      assert.equal(fileFor(bad, root, paths), null)
  })
}

test('full suite, substring and exact name are distinct, bad input fails before launch', () => {
  const tests = scenarios(assert)
  const all = plan([], tests)
  assert.equal(all.mode, 'FULL')
  assert.equal(all.queue.length, 22)
  assert.equal(plan(['without 3D'], tests).mode, 'FILTERED')
  assert.equal(plan(['--case', flat], tests).queue[0][0], flat)
  for (const args of [[''], [' '], ['none here'], ['--case', ''], ['--case', 'without 3D'], ['--case', flat, 'x'],
    ['--case', flat, '--case', flat], ['--channel', 'other'], ['--bogus']]) assert.throws(() => plan(args, tests))
})

// Playwright double. Only HTTP and the runner are real. Reuse the demo labels for the flat case.
async function probe(args, failure) {
  const result = { lines: [], closed: 0, timeouts: [] }
  const shelf = require('../contracts/v1/room-trip.json').places.find(p => p.id === 's03').label
  const hall = require('../scene/layouts/demo.json').rooms.find(p => p.id === 'hall').label
  const chromium = { launch(options) {
    result.options = options
    if (failure === 'launch') throw Error('launch failed')
    return {
      version: () => 'synthetic', close() { result.done = true },
      newContext() {
        const events = {}
        const page = {
          on(key, fn) { events[key] = fn }, setDefaultTimeout(ms) { result.timeouts.push(ms) },
          async goto(url) {
            if (failure === 'navigation') throw Error('navigation failed')
            assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/web\/\?n=0&pr=0\.3&flat$/)
            const doc = await fetch(url)
            assert.equal(doc.status, 200)
            assert.match(await doc.text(), /src="\.\/app\.js"/)
            for (const p of ['/web', '/web/missing.js', '/web/%zz'])
              assert.equal((await fetch(new URL(p, url))).status, 404)
            if (failure === 'page') events.pageerror(Error('synthetic error'))
            if (failure === 'console') events.console({ type: () => 'error', text: () => 'synthetic error' })
            if (failure === 'external') await events.route({
              request: () => ({ url: () => 'https://example.invalid/' }), abort() { result.aborted = true }
            })
          },
          waitForSelector() {}, fill() {}, waitForTimeout() {}, press() {}, click() {}, screenshot() {},
          evaluate: () => 'synthetic renderer',
          locator: () => ({ allInnerTexts: async () => [shelf, hall], count: () => failure === 'assertion' ? 0 : 1 })
        }
        return { route(pattern, fn) { events.route = fn }, newPage: () => page, pages: () => [page], close() { result.closed++ } }
      }
    }
  }}
  result.code = await main(args, chromium, (...args) => result.lines.push(args.join(' ')))
  return result
}

test('installed Chrome, browser graphics defaults, real loopback index and strict summary', async () => {
  const r = await probe(['--case', flat, '--channel', 'chrome', '--gpu', '--progress', '--serial'])
  assert.equal(r.code, 0, r.lines.join('\n'))
  assert.equal(r.options.channel, 'chrome')
  assert.equal(r.options.chromiumSandbox, true)
  assert.deepEqual(r.options.args, [])
  assert.deepEqual(r.timeouts, [15000])
  assert.ok(r.lines.some(line => line.includes('synthetic renderer')))
  assert.equal(r.lines.at(-1), 'FILTERED 1/1 scenarios passed, 4/4 assertions passed/attempted')
  assert.equal(r.closed, 1)
  assert.ok(r.done)
})

test('default software run retains all failures and closes all contexts', async () => {
  const r = await probe([], 'navigation')
  assert.equal(r.options.channel, undefined)
  assert.ok(r.options.args.includes('--use-angle=swiftshader'))
  assert.equal(r.options.chromiumSandbox, true)
  assert.equal(r.code, 1)
  assert.equal(r.lines.filter(line => line.startsWith('FAIL')).length, 22)
  assert.equal(r.lines.at(-1), 'FULL 0/22 scenarios passed, 0/0 assertions passed/attempted')
  assert.equal(r.closed, 22)
  assert.ok(r.done)
})

test('launch, page, console, offline and assertion failures cannot pass', async () => {
  await assert.rejects(probe([], 'launch'), /launch failed/)
  for (const failure of ['page', 'console', 'external', 'assertion']) {
    const r = await probe(['--channel', 'msedge', 'without 3D'], failure)
    assert.equal(r.options.channel, 'msedge')
    assert.equal(r.code, 1)
    const fail = r.lines.find(line => line.startsWith('FAIL'))
    assert.ok(fail, r.lines.join('\n'))
    if (failure === 'assertion') assert.match(r.lines.at(-1), /1\/2 assertions/)
    else {
      assert.match(fail, failure === 'external' ? /Blocked nonlocal request/ : /synthetic error/)
      assert.match(r.lines.at(-1), /3\/4 assertions/)
    }
    if (failure === 'external') assert.ok(r.aborted)
    assert.equal(r.closed, 1)
    assert.ok(r.done)
  }
})
