import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { passport } from './passport.mjs'
import { openLedger } from './store.mjs'

test('a fresh home has no prefilled address and reopening preserves local edits', t => {
  const ledger = openLedger(':memory:')
  t.after(ledger.close)
  const layout = { id: 'private-home', name: 'Учебная квартира', rooms: [{ id: 'sample', label: 'Зал' }] }
  const book = passport(ledger.db, layout)
  const card = (book, id) => book.snapshot().cards.find(c => c.id === id)
  const home = card(book, 'home')
  assert.deepEqual(home.data, { title: layout.name })
  assert.deepEqual(card(book, 'room-sample').data, { title: 'Зал' })
  const local = { title: 'Моя квартира', entrance: 'Тест' }
  book.write({ op: 'card', id: 'home', kind: 'home', rev: home.rev, data: local })
  const reopened = passport(ledger.db, { ...layout, name: 'Другой пример' })
  assert.deepEqual(card(reopened, 'home').data, local)
})

test('desktop build serves its assets, preserves licenses and starts with demo data alone', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'sortit-package-'))
  const app = join(dir, 'app')
  const root = join(import.meta.dirname, '..')
  const site = join(app, 'site')
  let server
  t.after(async () => {
    if (server?.listening) await new Promise(resolve => server.close(resolve))
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 })
  })
  execFileSync(process.execPath, [join(root, 'ledger/build.mjs'), app])
  assert.deepEqual(readFileSync(join(app, 'inventory/index.js')), readFileSync(join(site, 'inventory/index.js')))
  assert.deepEqual(readFileSync(join(app, 'web/valuation.js')), readFileSync(join(site, 'web/valuation.js')))
  assert.deepEqual(readdirSync(site, {recursive:true}).filter(file => /\.test\.|\.sqlite|\.mjs$/.test(file)), [])
  const profile = join(app, 'profile')
  const names = ['layout.json', 'sun.mjs', 'interior.js', 'outside.html', 'yard.json', 'weather.json']
  const provided = names.filter(name => existsSync(join(root, 'profile', name)))
  assert.deepEqual(existsSync(profile) ? readdirSync(profile).sort() : [], provided.sort())
  if (provided.length) renameSync(profile, join(dir, 'unused-profile'))
  const { installed } = await import(pathToFileURL(join(app, 'ledger/server.mjs')))
  server = await installed(site, ':memory:')
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port
  const get = async path => {
    const response = await fetch(base + path)
    assert.equal(response.status, 200, path)
    return response
  }
  const html = await (await get('/')).text()
  assert.match(html, /<html lang="ru" data-personal>/)
  assert.match(html, /<script nonce="[^"]+" type="importmap">/)
  assert.match(html, /<pre hidden>[\s\S]*The MIT License[\s\S]*SIL OPEN FONT LICENSE/)
  for (const [, path] of html.matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) {
    await (await get(path.slice(1))).arrayBuffer()
  }
  for (const path of ['/web/part-vision.js', '/web/parts.js', '/web/passport/schema.js', '/web/safety/points.js',
    '/web/views/transfer.js', '/web/views/where-fit.js', '/scene/vendor/three.module.min.js', '/packing/solver.js']) {
    const response = await get(path)
    assert.equal(response.headers.get('content-type'), 'text/javascript')
    await response.arrayBuffer()
  }
  assert.equal((await (await get('/health')).json()).app, 'sortit-personal')
  assert.equal((await (await get('/layout')).json()).id, JSON.parse(readFileSync(join(site, 'scene/layouts/demo.json'))).id)
  assert.deepEqual((await (await get('/api')).json()).rows, [])
  assert.deepEqual((await (await get('/passport')).json()).docs, [])
  assert.equal((await fetch(base + '/profile/layout.json')).status, 404)
})
