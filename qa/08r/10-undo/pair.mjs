import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

// Run from a clean baseline checkout with the two local candidate commits available.
const pins = {
  base: 'b02ad84e156ed08c2378ecfe03654754c925d2fa',
  app: process.argv[2] || '9919f5d473887aae21369ac5df33721b04addb76',
  store: process.argv[3] || '148145fa0f41bc5b5cdd41a82f169f6ccd8e9135'
}
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' })
for (const value of Object.values(pins)) assert.match(value, /^[a-f0-9]{40}$/)
git('diff', '--exit-code', pins.base, '--', 'inventory', 'trips', 'equipment', 'care')
const source = (pin, file) => git('show', pin + ':web/' + file)
const app = source(pins.app, 'app.js'), dialog = source(pins.store, 'views/dialogs.js')
const load = src => import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'))
const url = pathToFileURL(resolve('web/store.js'))
const { createStore } = await load(source(pins.store, 'store.js').replace(/from '([.][.][^']+)'/g, (_, p) => "from '" + new URL(p, url).href + "'"))
const { connect } = await load(source(pins.app, 'cloud.js'))
const { locate } = await import(new URL('../inventory/index.js', url))
function between(src, start, end) {
  const a = src.indexOf(start), b = src.indexOf(end, a + start.length)
  assert.ok(a >= 0 && b > a, start)
  return src.slice(a, b)
}
// Execute original handlers with synthetic hooks. No DOM, browser or provider.
const actions = new Function('store', 'say', [
  between(app, 'const REASONS =', 'const local ='),
  between(app, 'const send = (list, note)', '// A report about'),
  between(app, 'const undo = ()', 'const select ='),
  'return { send, undo }'
].join('\n'))
const itemHandler = new Function('useApp', 'useState', 'id', 'draft', 'onClose',
  between(dialog.slice(dialog.indexOf('export function ItemDialog(')), 'const app = useApp()', 'return html`') + 'return { save, set }')
function editor(tab) {
  const state = []
  let closed = false
  return {
    render() {
      let i = 0
      const useState = value => {
        const key = i++
        if (!(key in state)) state[key] = value
        return [state[key], v => { state[key] = v }]
      }
      return itemHandler(() => ({ inv: tab.a.view.inv, send: tab.ui.send, select() {} }), useState, 'head', {}, () => { closed = true })
    },
    get closed() { return closed },
    change() { this.render().set('label')({ target: { value: 'Old draft' } }) },
    submit() { this.render().save({ preventDefault() {} }) }
  }
}
const add = (item, label) => ({ kind: 'item.add', item, label })
const seen = (item, place) => ({ kind: 'seen', item, place })
const edit = { kind: 'item.edit', item: 'spare', label: 'New spare' }
const label = (s, id = 'head') => s.view.inv.items.get(id)?.label ?? null
const where = s => s.view.inv.items.has('head') ? locate(s.view.inv, 'head')?.place ?? null : null
const flush = () => new Promise(resolve => setImmediate(resolve))
async function pair() {
  const events = [add('spare', 'Spare'), ...['desk','cab'].map(place => ({ kind: 'place.add', place, label: place }))]
    .map((e, i) => ({ ...e, id: 'seed-' + i, received: '2026-01-01T00:00:00Z' }))
  let t = Date.UTC(2026, 0, 2), raw = JSON.stringify({ version: 1, format: 'sortit-log', gen: 'first', events })
  const disk = {
    read() { if (this.fault === 'read') throw Error('read'); return raw },
    write(v) { if (this.fault === 'write') throw Error('quota'); raw = v }
  }
  const reload = () => createStore(disk, { now: () => new Date(t += 1000).toISOString() })
  const a = reload(), b = reload(), notices = [], writes = [], states = [], signals = []
  const ui = actions(a, (text, kind) => notices.push(kind || 'plain'))
  const save = (tab, value) => assert.equal(tab.send(value).saved, true)
  function replace(reuse = true) {
    b.sync()
    const next = [{ ...add(reuse ? 'head' : 'other', 'Replacement'), id: 'replacement', received: '2026-01-01T00:00:00Z' }]
    assert.equal(b.replaceSafely(next, { read: () => null, keep: () => true, put() {} }, 'second'), true)
  }
  const db = {
    doc(path) { return { onSnapshot(fn) { fn({ exists: true, metadata: {}, data: () => ({ gen: 'first' }) }); return () => {} }, async set() { writes.push(path) } } },
    collection(path) { return {
      onSnapshot(fn) { fn({ docs: [{ id: 'base', data: () => ({ events }) }], metadata: {} }); return () => {} },
      doc(id) { return { async set(payload) { writes.push({ path, kinds: payload.events.map(e => e.kind) }) } } }
    } }
  }
  const stop = await connect(a, db, { device: 'synthetic', onState: s => states.push(s) })
  await flush()
  save(a, [add('head', 'Head'), seen('head', 'desk')])
  await flush()
  assert.equal(writes.length, 1)
  writes.length = states.length = 0
  a.subscribe(source => signals.push(source || 'local'))
  return { a, b, disk, reload, ui, save, replace, notices, writes, states, stop, signals }
}
const results = []
async function check(name, run) {
  const p = await pair()
  const { a, reload, notices, writes, states, signals } = p
  let outcome
  try { outcome = await run(p); await flush() } finally { p.stop() }
  const disk = reload()
  const summarize = s => ({ gen: s.gen, head: label(s), place: where(s), spare: label(s, 'spare'), events: s.log.map(e => e.kind) })
  results.push({ name, ...outcome, notices, signals, writes, states, memory: summarize(a), reload: summarize(disk) })
}
await check('dependent sighting', ({ a, b, save, ui, notices, reload }) => {
  save(b, seen('head', 'cab'))
  ui.undo()
  return { pass: a.undoReason === 'dependent-events' && notices.at(-1) === 'bad' && where(reload()) === 'cab' && !!a.undoable }
})
await check('unrelated edit', ({ a, b, save, ui, reload }) => {
  save(b, edit)
  ui.undo()
  return { pass: !a.undoable && !label(reload()) && label(reload(), 'spare') === 'New spare' }
})
await check('undo older move only', ({ a, b, save, ui, reload }) => {
  save(a, seen('head', 'cab'))
  save(b, seen('head', 'desk'))
  ui.undo()
  return { pass: where(reload()) === 'desk' && reload().view.inv.sightings.get('head').length === 2 }
})
await check('replace before undo', async ({ a, replace, ui, reload, writes, notices, signals }) => {
  replace()
  ui.undo()
  await flush()
  return { pass: a.undoReason === 'generation-changed' && !a.undoable && notices.at(-1) === 'bad' && !writes.length && signals.join() === 'sync' && label(reload()) === 'Replacement' }
})
for (const fault of ['read', 'write']) for (const timing of ['unrelated', 'before', 'after']) {
  await check(fault + ' fault, B ' + timing, ({ a, b, disk, save, ui, notices, reload }) => {
    if (timing === 'before') save(b, seen('head', 'cab'))
    disk.fault = fault
    ui.undo()
    disk.fault = null
    const atFault = { warning: notices.at(-1), trouble: a.trouble, reason: a.undoReason, memory: label(a), disk: label(reload()) }
    if (timing === 'after') save(b, seen('head', 'cab'))
    if (timing === 'unrelated') save(b, { kind: 'item.edit', item: 'spare', note: 'Keep' })
    const beforeRetry = where(reload())
    a.sync(true, disk.read())
    const afterSync = where(a)
    const accepted = ui.send(edit, 'Saved')
    const diskAfter = reload()
    const retained = timing === 'unrelated' ? !label(diskAfter) && diskAfter.view.inv.items.get('spare').note === 'Keep' : where(diskAfter) === 'cab'
    return { pass: atFault.warning === 'bad' && retained, atFault, beforeRetry, afterSync, accepted }
  })
}
for (const step of ['first', 'retry', 'synced', 'missing', 'same-generation']) {
  await check('manual edit ' + step, async p => {
    const form = editor(p)
    form.change()
    if (step === 'same-generation') p.save(p.b, { kind: 'item.edit', item: 'head', critical: true, note: 'Keep' })
    else p.replace(step !== 'missing')
    if (step === 'synced' || step === 'missing') p.a.sync(true, p.disk.read())
    if (step === 'missing') {
      try { form.render(); return { pass: true } }
      catch (e) { return { pass: false, renderError: e.message } }
    }
    form.submit()
    if (step === 'retry') {
      assert.equal(form.closed, false)
      assert.equal(p.notices.at(-1), 'bad')
      form.submit()
    }
    await flush()
    const item = p.reload().view.inv.items.get('head')
    const pass = step === 'same-generation' ? item.critical === true && item.note === 'Keep' : item.label === 'Replacement' && !p.writes.length
    return { pass, closed: form.closed, critical: item.critical, note: item.note }
  })
}
const failed = results.filter(r => !r.pass).map(r => r.name)
console.log(JSON.stringify({ utc: new Date().toISOString(), node: process.version, pins, total: results.length, failed, results }, null, 2))
process.exitCode = failed.length ? 1 : 0
