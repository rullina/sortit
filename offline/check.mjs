// Optional desktop browser check. No server. Only run on the output of this checkout.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import { readFileSync, mkdtempSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from './build.mjs'

const require = createRequire(import.meta.url), { chromium } = require('playwright')
const [file, shots, mode] = process.argv.slice(2)
assert(file && shots && mode === '--restart', 'Pass the built page, an evidence directory and --restart')
const html = await build()
assert(readFileSync(file, 'utf8') === html, 'Only a fresh synthetic build is allowed')
const url = pathToFileURL(realpathSync(file)).href
const fixture = JSON.parse(readFileSync(new URL('../contracts/v1/room-trip.json', import.meta.url), 'utf8'))
const cabinet = fixture.places.find(p => p.id === 'cab').label
const utterance = fixture.events.find(e => e.id === 'obs2').utterance
const label = id => fixture.items.find(i => i.id === id).label
const profile = mkdtempSync(join(tmpdir(), 'sortit-check-'))
const digest = raw => createHash('sha256').update(raw).digest('hex')
const log = data => console.log(JSON.stringify(data))
const issues = [], requests = [], workers = []
const short = msg => msg.replace(/(?:file|data|blob):\S+/g, '[local]').slice(0, 160)
let ctx, page, stage
async function launch(disableWebGL) {
  ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chrome', headless: true, chromiumSandbox: true, offline: true,
    args: disableWebGL ? ['--disable-webgl'] : [], viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce', serviceWorkers: 'block'
  })
  ctx.setDefaultTimeout(25000)
  ctx.on('request', request => {
    if (request.url().split(/[?#]/)[0] !== url && !/^(blob|data):/.test(request.url())) requests.push(request.resourceType())
  })
  ctx.on('page', watch)
  page = ctx.pages()[0]
  watch(page)
  log({ browser: ctx.browser()?.version(), playwright: require('playwright/package.json').version, disableWebGL })
}
function watch(p) {
  p.on('pageerror', e => issues.push([stage, 'uncaught', short(e.message)]))
  p.on('console', m => { if (m.type() === 'error') issues.push([stage, 'console', short(m.text())]) })
  p.on('worker', w => workers.push(new URL(w.url()).protocol))
}
async function ready() {
  await page.locator('.tabs').waitFor()
  assert.equal(await page.locator('.tabs [role=tab]').count(), 5)
  const info = await page.evaluate(async () => {
    await document.fonts.ready
    return { protocol: location.protocol, offline: !navigator.onLine, error: sortit.trouble,
      fonts: [...document.fonts].filter(f => f.family === 'Manrope' && f.status === 'loaded').length }
  })
  log({ stage, ...info })
  assert.deepEqual(info, { protocol: 'file:', offline: true, error: null, fonts: 2 })
}
const history = async () => digest(await page.evaluate(() => JSON.stringify(sortit.log)))
const shot = name => page.screenshot({ path: join(shots, name + '.png') })
async function state() {
  return page.evaluate(async () => {
    const { locate } = await import('inventory/index.js'), { check } = await import('trips/index.js')
    const { inv, trips } = sortit.view, spot = locate(inv, 'head')
    return { place: spot.place, exact: spot.exact, due: check(inv, trips.get('demo-trip')).missing.map(m => m.item) }
  })
}
async function checkCabinet() {
  const { place, exact, due } = await state()
  assert.equal(place, 'cab')
  assert.equal(exact, false)
  assert(due.includes('head'))
}
async function pack(id) {
  await page.locator('.row[aria-label$=" ' + label(id) + '"]').first().click()
  if (id === 'head') await page.locator('.modal .btn.main').click()
}
async function run() {
  log({ utc: new Date().toISOString(), htmlSha256: digest(html), restart: !!mode })
  stage = 'initial'
  await launch(false)
  await page.goto(url)
  await ready()
  await page.locator('.stage canvas').waitFor()
  const renderer = await page.evaluate(() => {
    const canvas = window.v.canvas, gl = canvas.getContext('webgl2') || canvas.getContext('webgl')
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
  })
  log({ renderer })
  assert.equal((await state()).place, 's03')
  await page.fill('#command', utterance)
  await page.locator('.answers').filter({ hasText: cabinet }).waitFor()
  await page.press('#command', 'Enter')
  await page.locator('.panel.r').filter({ hasText: cabinet }).waitFor()
  await checkCabinet()
  assert.equal(await page.evaluate(() => v.at.isExact('head')), false)
  await shot('room')
  const before = await history()
  stage = 'reload'
  await page.reload()
  await ready()
  assert.equal(await history(), before)
  await checkCabinet()
  stage = 'packing'
  await page.getByRole('tab').nth(2).click()
  await page.locator('.bagbox canvas').waitFor()
  await page.locator('.player').waitFor()
  assert(workers.includes('blob:'))
  assert.equal(await history(), before, 'A plan must not mark anything packed')
  await shot('packing')
  await pack('stand')
  await checkCabinet()
  assert(!(await state()).due.includes('stand'))
  const packed = await history()
  assert.notEqual(packed, before)
  log({ stage, exactLogSurvivedReload: true, workers, standLeavesHeadPending: true })
  stage = 'reopen'
  await ctx.close()
  await launch(true)
  await page.goto(url)
  await ready()
  await page.locator('.plan2d svg').waitFor()
  assert(await page.evaluate(() => !document.createElement('canvas').getContext('webgl2')))
  assert.equal(await history(), packed)
  await checkCabinet()
  await shot('flat')
  stage = 'flat-bag'
  await page.getByRole('tab').nth(2).click()
  await pack('head')
  assert(!(await state()).due.includes('head'))
  await shot('flat-list')
  const checked = await history()
  stage = 'flat-reload'
  await page.reload()
  await ready()
  assert.equal(await history(), checked)
  assert(!(await state()).due.includes('head'))
  log({ reopened: 'restarted browser', disabled: 'browser flag',
    exactLogSurvivedReopen: true, explicitHeadCheckSurvivedReload: true })
}
try {
  await run()
} catch (error) {
  log({ stage, failure: short(error.message) })
  if (page && !page.isClosed()) await shot('failure').catch(() => {})
  process.exitCode = 1
} finally {
  if (ctx) await ctx.close()
  log({ extraRequests: requests, issues, workers, utc: new Date().toISOString() })
  if (requests.length || issues.length) process.exitCode = 1
}
