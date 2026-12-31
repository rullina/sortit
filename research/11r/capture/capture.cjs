'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { execFileSync } = require('node:child_process')
const { createHash } = require('node:crypto')
const { guard, end, engines, landmarks, projectionError, lightGrid, difference, checkLight, checkState } = require('./checks.cjs')
const { validateSentinel, expectedDenial, verifyShadows } = require('./checks.cjs')
const instrument = require('./instrument.cjs')
const root = path.resolve(__dirname, '../../../../../evidence/11R')
const pack = path.join(root, 'Apartment')
const out = path.join(root, 'capture')
const slot = process.argv[2]
const url = pathToFileURL(path.join(pack, 'index.html')).href
const stamp = () => new Date().toISOString()
const started = Date.now()
const report = { started: stamp(), checks: [], errors: [], console: [], files: [], frames: {} }
report.expectedNoWebGL = []
const folder = path.join(out, report.started.replaceAll(':', '-'))
const save = () => fs.writeFileSync(path.join(folder, 'run.json'), JSON.stringify(report, null, 2))
const error = (where, message) => {
  report.errors.push([stamp(), where, String(message)])
  console.error(where, String(message))
  process.exitCode = 1
  save()
}
const check = (label, test) => {
  try {
    test()
    report.checks.push(label)
  } catch (e) { error(label, e.message) }
}
const chromeCount = () => Number(execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
  "$ErrorActionPreference='Stop'; @(Get-CimInstance Win32_Process -Filter \"Name='chrome.exe' OR Name='headless_shell.exe' OR Name='msedge.exe'\" | Where-Object { $_.CommandLine -match '--headless|playwright_chromiumdev_profile|--remote-debugging-pipe' }).Count"
], { windowsHide: true, timeout: 8000, encoding: 'utf8' }).trim())
const local = u => u.startsWith(pathToFileURL(pack + path.sep).href) || /^(data|blob):/.test(u)
const scene = JSON.parse(fs.readFileSync(path.join(root, 'fixture/scene.json')))
const wide = { width: 1440, height: 900 }
const small = { width: 1280, height: 720 }
const rubric = { width: 1366, height: 768 }
const stop = end - 60000
let page, browser, deadline, closing, denyingGL = false
function shutdown() {
  if (!closing) closing = (async () => {
    if (browser) await browser.close()
    report.closed = stamp()
  })()
  return closing
}

async function ready() {
  await page.waitForFunction(() => {
    const s = window.viewer11R?.snapshot()
    return s?.error || (s?.ready && s.frame.width === Math.round(document.querySelector('#three').getBoundingClientRect().width))
  }, null, { timeout: 125000 })
  await page.evaluate(async () => {
    await document.fonts.ready
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
  })
}

async function frame(label, pose, task = 'one', coarse = false, selected = null) {
  await ready()
  const state = await page.evaluate(() => {
    const $ = id => document.getElementById(id)
    const boxes = {}
    for (const id of ['three', 'babylon']) {
      const c = $(id), r = c.getBoundingClientRect()
      boxes[id] = {
        x: r.x, y: r.y, width: r.width, height: r.height, buffer: [c.width, c.height],
        visible: getComputedStyle(c).visibility === 'visible',
        pin: !$(id + '-pin').hidden, cross: !$(id + '-cross').hidden, hit: $(id + '-hit').textContent
      }
    }
    return { stamp: new Date().toISOString(), view: [innerWidth, innerHeight, devicePixelRatio],
      scroll: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
      boxes, gl: window.captureAudit(), snapshot: viewer11R.snapshot(), sentinel: window.captureSentinel(),
      location: $('location').textContent, levels: $('levels').textContent, spoken: $('spoken').textContent }
  })
  report.frames[label] = state
  const png = await page.screenshot({ path: path.join(folder, label + '.png'), timeout: 30000 })
  save()
  const { snapshot: s, gl, boxes, view } = state
  console.log(stamp(), label, s.error || s.frame?.width)
  check(label + ' storage', () => validateSentinel(state.sentinel, report.frames.overview.sentinel, label === 'reload'))
  assert.ok(s.ready && !s.error, s.error || 'Viewer unavailable')
  if (['overview', 'reload'].includes(label)) {
    const { three, babylon } = s.engines
    state.shadows = { three: { sizes: three.shadowSizes, filter: three.shadows },
      babylon: babylon.shadows, allocationCounts: { three: gl.three?.allocations, babylon: gl.babylon?.allocations } }
    console.log(label, 'sentinel', state.sentinel, 'shadows', JSON.stringify(state.shadows))
    check(label + ' shadows and maps', () => {
      state.shadows.moonFilter = verifyShadows(scene, s.engines, gl)
    })
  }
  check(label + ' state', () => checkState(scene, s, pose, task, coarse, selected))
  check(label + ' UI', () => {
    assert.equal(state.location, coarse ? 'Cabinet 01 only' : 'Cabinet 01 · Shelf 03')
    assert.equal(state.levels, task === 'one' ? 'Studio 1.15 · Other rooms 0.16' : 'All six rooms 0.16')
    if (!selected) assert.equal(state.spoken, '')
    const { width, height } = page.viewportSize()
    assert.deepEqual(view, [width, height, 1])
    assert.deepEqual(state.scroll, [width, height])
    assert.equal(boxes.three.y, boxes.babylon.y)
    assert.ok(boxes.three.x + boxes.three.width <= boxes.babylon.x)
    for (const e of engines) {
      const b = boxes[e], edge = s.frame.width
      assert.ok(b.visible && b.x >= 0 && b.x + b.width <= width && b.y >= 0 && b.y + b.height <= height)
      assert.deepEqual([b.width, b.height, ...b.buffer, gl[e].width, gl[e].height], Array(6).fill(edge))
      assert.ok(gl[e].renderer && gl[e].calls > 0 && !gl[e].lost)
      assert.equal(b.pin, pose === 'exact')
      assert.equal(b.cross, !!selected)
      assert.equal(b.hit, selected ? 'item · head' : '')
    }
  })
  state.projections = await page.evaluate(rows => rows.map(r => ({
    ...r, three: viewer11R.project('three', r.point), babylon: viewer11R.project('babylon', r.point)
  })), landmarks(scene, pose, s.frame.width))
  check(label + ' landmarks', () => {
    state.maxErrorPx = projectionError(state.projections)
    assert.ok(state.maxErrorPx < 2, 'Landmark error ' + state.maxErrorPx + ' px')
  })
  if (label === 'overview') {
    state.transparent = await page.evaluate(rows => rows.map(row => ({
      id: row.id, three: viewer11R.pick('three', ...row.expected),
      babylon: viewer11R.pick('babylon', ...row.expected)
    })), state.projections.filter(r => ['smoke', 'glass'].includes(r.id)))
    for (const [key, id, node] of [['smoke', 'ktable', 251], ['glass', 'brush', 518]]) {
      for (const e of engines) check(e + ' transparent ' + id, () => {
        const hit = state.transparent.find(r => r.id === key)[e]
        assert.equal(hit?.id, id)
        assert.equal(hit.node, node)
        assert.ok(scene.materials[scene.nodes[node].material].transparent)
      })
    }
  }
  if (pose === 'exact' || coarse) {
    const aim = state.projections.find(r => r.id === 'head')
    state.probes = await page.evaluate(aim => ['three', 'babylon'].map(e => {
      const p = aim[e]
      return { engine: e, own: viewer11R.pick(e, ...p), source: viewer11R.pick(e, ...aim.expected) }
    }), aim)
    check(label + ' head probes', () => {
      for (const result of state.probes) for (const hit of [result.own, result.source]) {
        if (coarse) {
          assert.equal(hit?.id, 'cabinet')
          assert.equal(hit.node, 141)
        }
        else {
          assert.equal(hit?.id, 'head')
          assert.equal(scene.nodes[hit.node].item, 'head')
        }
      }
    })
  }
  if (['overview', 'zero', 'one-again', 'zero-again'].includes(label)) {
    check(label + ' screen samples', () => { state.light = lightGrid(scene, png, boxes) })
  }
  save()
  return state
}

async function inspect(engine) {
  const { boxes, projections } = report.frames.exact
  const [x, y] = projections.find(r => r.id === 'head')[engine]
  await page.mouse.click(boxes[engine].x + x, boxes[engine].y + y)
  await frame('pick-' + engine, 'exact', 'one', false, engine)
}

async function fallback() {
  // Simulate disabled WebGL on the same tab and disposable profile.
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type, ...rest) {
      return /webgl/i.test(type) ? null : get.call(this, type, ...rest)
    }
  })
  denyingGL = true
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.viewer11R?.snapshot().error, null, { timeout: 15000 })
  const fallbackState = async label => {
    const data = await page.evaluate(() => ({
      snapshot: viewer11R.snapshot(), status: document.querySelector('#status').innerText,
      detail: document.querySelector('#detail').innerText, text: document.querySelector('#readout').innerText,
      retry: !!document.querySelector('#retry').offsetWidth, gl: window.captureAudit(),
      sentinel: window.captureSentinel(),
      hidden: [...document.querySelectorAll('canvas')].every(c => getComputedStyle(c).visibility === 'hidden')
    }))
    report.frames[label] = data
    await page.screenshot({ path: path.join(folder, label + '.png') })
    check(label + ' storage', () => validateSentinel(data.sentinel, report.frames.overview.sentinel, true))
    check(label, () => {
      assert.ok(expectedDenial(data.snapshot.error), data.snapshot.error)
      report.expectedNoWebGL.push([stamp(), label, data.snapshot.error])
      assert.equal(data.status, '3D comparison unavailable')
      assert.ok(data.hidden && data.retry && !data.snapshot.ready)
      assert.deepEqual(data.gl, {})
      assert.match(data.detail, /WebGL/i)
      if (label === 'no-webgl') assert.match(data.text, /Shelf 03.*Studio 1\.15/s)
      else {
        assert.match(data.text, /Cabinet 01 only.*All six rooms 0\.16/s)
        assert.doesNotMatch(data.text, /shelf/i)
        assert.equal(data.snapshot.location.point, null)
      }
    })
    save()
  }
  await fallbackState('no-webgl')
  await page.keyboard.press('4')
  await page.keyboard.press('l')
  await fallbackState('no-webgl-coarse')
}

async function journey() {
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  const one = await frame('overview', 'overview')
  await page.click('#exact')
  await frame('exact', 'exact')
  for (const e of engines) await inspect(e)
  await page.click('#coarse')
  await frame('coarse', 'coarse', 'one', true)
  await page.keyboard.press('1')
  await frame('overview-coarse', 'overview', 'one', true)
  await page.keyboard.press('2')
  await frame('studio-coarse', 'studio', 'one', true)
  await page.keyboard.press('3')
  await frame('exact-restored', 'exact')
  await page.focus('#three')
  await page.keyboard.press('Enter')
  await frame('pick-key', 'exact', 'one', false, 'three')
  await page.keyboard.press('r')
  await frame('reset', 'overview')
  await page.click('#zero')
  const zero = await frame('zero', 'overview', 'zero')
  report.lighting = {}
  for (const e of engines) check('one vs zero ' + e, () => {
    assert.deepEqual(one.boxes[e], zero.boxes[e])
    const result = report.lighting[e] = difference(one.light[e], zero.light[e])
    checkLight(result)
  })
  await page.keyboard.press('l')
  const again = await frame('one-again', 'overview')
  await page.keyboard.press('l')
  const dim = await frame('zero-again', 'overview', 'zero')
  report.repeatLighting = {}
  for (const e of engines) check('repeat zero → one → zero ' + e, () => {
    assert.deepEqual(zero.boxes[e], again.boxes[e])
    assert.deepEqual(zero.boxes[e], dim.boxes[e])
    const rise = difference(again.light[e], zero.light[e])
    const fall = difference(again.light[e], dim.light[e])
    report.repeatLighting[e] = { rise, fall, drift: difference(dim.light[e], zero.light[e]) }
    checkLight(rise)
    checkLight(fall)
  })
  await page.keyboard.press('l')
  await page.click('#studio')
  await frame('studio', 'studio')
  await page.setViewportSize(small)
  await frame('studio-small', 'studio')
  await page.click('#exact')
  await frame('exact-small', 'exact')
  await page.click('#coarse')
  await frame('coarse-small', 'coarse', 'one', true)
  await page.keyboard.press('l')
  await page.keyboard.press('r')
  await frame('reset-small', 'overview')
  if (Date.now() < stop - 120000) {
    await page.setViewportSize(rubric)
    await frame('overview-1366', 'overview')
    await page.click('#exact')
    await frame('exact-1366', 'exact')
  } else report.skipped = '1366×768 optional captures skipped to allow reload and denial checks'
  await page.setViewportSize(wide)
  await page.click('#coarse')
  await ready()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await frame('reload', 'overview')
  await fallback()
}

async function run() {
  guard(started, os.freemem(), slot, 0)
  const { chromium } = require(path.join(path.dirname(process.execPath), 'node_modules/@playwright/cli/node_modules/playwright'))
  const sessions = chromeCount()
  report.preflight = { stamp: stamp(), sessions, free: os.freemem(), slot }
  guard(Date.now(), report.preflight.free, slot, sessions)
  assert.equal(scene.source, '2155444f6d7597b64202627a297b8b1f1c65eeb1')
  report.pack = {}
  for (const file of ['index.html', 'view.css', 'view.js', 'state.js', 'three.js', 'babylon.js',
    'vendor/three.js', 'vendor/babylon.js', 'fixture/data.js', 'fixture/maps.js']) {
    report.pack[file] = createHash('sha256').update(fs.readFileSync(path.join(pack, file))).digest('hex')
  }
  fs.mkdirSync(folder)
  const lock = path.join(out, 'active.lock')
  fs.writeFileSync(lock, stamp(), { flag: 'wx' })
  console.log(folder)
  try {
    save()
    guard(Date.now(), os.freemem(), slot, sessions)
    assert.ok(Date.now() < stop - 30000, 'Need at least 30 seconds before cleanup')
    deadline = setTimeout(() => {
      error('deadline', 'Stopping owned Chrome before handoff')
      shutdown().catch(e => error('deadline close', e.message))
    }, stop - Date.now())
    browser = await chromium.launch({
      headless: true, channel: 'chrome', timeout: 25000,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist', '--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND']
    })
    report.chrome = browser.version()
    const context = await browser.newContext({ viewport: wide, deviceScaleFactor: 1, offline: true,
      reducedMotion: 'reduce', serviceWorkers: 'block', acceptDownloads: false })
    await context.addInitScript(instrument, url)
    context.on('request', r => {
      if (!local(r.url())) error('blocked request', r.resourceType())
      else if (r.url().startsWith('file:')) report.files.push(r.url().slice(url.lastIndexOf('/') + 1))
    })
    context.on('requestfailed', r => error('request failed', r.failure()?.errorText))
    await context.route('**/*', route => local(route.request().url()) ? route.continue() : route.abort())
    page = await context.newPage()
    page.setDefaultTimeout(20000)
    page.on('pageerror', e => error('page', e.stack || e.message))
    page.on('crash', () => error('page', 'crashed'))
    page.on('websocket', () => error('network', 'WebSocket'))
    page.on('console', m => {
      report.console.push([stamp(), m.type(), m.text()])
      if (denyingGL && expectedDenial(m.text())) report.expectedNoWebGL.push([stamp(), 'console', m.text()])
      else if (m.type() === 'error' || m.text().startsWith('11R audit ')) error('console', m.text())
    })
    await journey()
    report.finishedJourney = true
  } catch (e) {
    error('run', e.stack || e.message)
    if (page && !page.isClosed() && !closing && Date.now() < stop - 6000) {
      await page.screenshot({ path: path.join(folder, 'failure.png'), timeout: 5000 })
        .catch(err => error('failure capture', err.message))
    }
  } finally {
    clearTimeout(deadline)
    await shutdown().catch(e => error('close', e.message))
    report.elapsedMs = Date.now() - started
    report.freeAfter = os.freemem()
    report.passed = !!report.finishedJourney && !report.errors.length && !!report.closed
    save()
    if (report.closed) fs.unlinkSync(lock)
    console.log(stamp(), 'closed', report.closed, 'passed', report.passed, 'errors', report.errors.length)
  }
}

run().catch(e => { console.error(e.message); process.exitCode = 1 })
