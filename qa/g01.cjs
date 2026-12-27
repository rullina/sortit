// node qa/g01.cjs [checkout] [evidence-dir] [flat|3d|no-webgl ...]
// Requires Playwright and installed Chrome. All mutations go through the UI.
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path'), http = require('node:http')
const git = (...args) => require('node:child_process').execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' })
const { chromium } = require('playwright')
const root = path.resolve(process.argv[2] || '.'), shots = process.argv[3]
const modes = process.argv.length > 4 ? process.argv.slice(4) : ['flat','3d','no-webgl']
const types = { html:'text/html', css:'text/css', js:'text/javascript', json:'application/json', woff2:'font/woff2', svg:'image/svg+xml' }
const files = new Set(git('ls-files','-z','web','scene','inventory','capture','packing','trips','equipment','care').split('\0'))
const server = http.createServer((req, res) => {
  let name = req.url.split('?')[0].slice(1)
  if (name === 'web/') name += 'index.html'
  const type = types[path.extname(name).slice(1)]
  if (!files.has(name) || !type) return res.writeHead(404).end()
  res.setHeader('Content-Type', type)
  fs.createReadStream(path.join(root, name)).on('error', () => res.destroy()).pipe(res)
})
const others = ['Камера А','Петлички','Приёмник петличек','Свет Ф02','Аккумуляторы, 4 шт.','Ноутбук','Футболка белая','Зубная щётка','Ключи','Павербанк']
async function journey(mode) {
  assert.ok(['flat','3d','no-webgl'].includes(mode))
  const browser = await chromium.launch({channel:'chrome', args:mode === 'no-webgl' ? ['--disable-webgl'] : []})
  const origin = 'http://127.0.0.1:' + server.address().port
  const p = await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce',serviceWorkers:'block'})
  p.setDefaultTimeout(20000)
  const errors = []
  p.on('pageerror', e => errors.push(e.message))
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  p.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()) })
  await p.context().route('**/*', r => {
    if (new URL(r.request().url()).origin === origin) return r.continue()
    errors.push('Blocked external request')
    return r.abort()
  })
  const shot = async name => {
    if (!shots) return
    await p.screenshot({path:path.join(shots,mode+'-'+name+'.png'),animations:'disabled',timeout:20000})
  }
  const command = async text => {
    await p.fill('#command', text)
    await p.waitForSelector('.answers')
    await p.press('#command','Enter')
  }
  const put = name => p.getByRole('button',{name:'Уложить: '+name,exact:true}).click()
  const state = async name => {
    const s = await p.evaluate(async () => {
      const { locate } = await import('../inventory/index.js')
      const { check } = await import('../trips/index.js')
      const { inv, trips } = sortit.view, trip = trips.get('demo-trip')
      const { place, exact, kind, leg:seenLeg } = locate(inv,'head')
      const { leg, missing, ready } = check(inv,trip)
      return { place, exact, kind, seenLeg, leg, missing:missing.map(m=>m.item).sort(), ready,
        outbound:trip.departed.get('out')?.took.slice().sort(), length:sortit.log.length, trouble:sortit.trouble }
    })
    console.log(mode,name,JSON.stringify(s))
    assert.equal(s.trouble,null)
    return s
  }
  const reload = async () => {
    const log = () => p.evaluate(() => JSON.stringify(sortit.log))
    const before = await log()
    await p.reload()
    await p.waitForSelector('.tabs')
    assert.equal(await log() === before,true,'Log changed during reload')
  }
  try {
    await p.goto(origin + '/web/' + (mode === 'flat' ? '?flat' : ''))
    await p.waitForSelector('.tabs')
    await p.waitForSelector(mode === '3d' ? '.stage canvas' : '.plan2d')
    const gpu = await p.evaluate(() => {
      const gl = (window.v?.canvas || document.createElement('canvas')).getContext('webgl2')
      const ext = gl?.getExtension('WEBGL_debug_renderer_info')
      return gl ? (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'masked') : null
    })
    console.log(mode, browser.version(), 'WebGL2', gpu)
    if (mode === 'no-webgl') assert.equal(gpu,null)
    await command('Где головка?')
    await p.locator('.panel.r').getByText(/Полка 03/).first().waitFor()
    const initial = await state('shelf')
    assert.equal(initial.place,'s03')
    assert.equal(initial.exact,true)
    assert.equal(initial.missing.length,12)
    await command('Головку убрал в шкаф')
    await p.locator('.panel.r').getByText(/точная полка не названа/).first().waitFor()
    await reload()
    await command('Где головка?')
    await p.locator('.panel.r').getByText(/точная полка не названа/).first().waitFor()
    const coarse = await state('cabinet-reloaded')
    assert.equal(coarse.place,'cab')
    assert.equal(coarse.exact,false)
    assert.equal(coarse.length,initial.length+1)
    assert.deepEqual(coarse.missing,initial.missing)
    assert.match(await p.innerText('.panel.r'),/Шкаф 01/)
    if (mode === '3d') await p.waitForFunction(() => window.v?.at.isExact('head') === false)
    else assert.equal(await p.locator('.plan2d rect[fill="#ffb454"]').count(),1)
    await shot('cabinet')
    await p.getByRole('tab',{name:/Сборы/}).click()
    for (const leg of ['out','back']) {
      await put('Стойка С01')
      const afterStand = await state(leg+'-stand')
      assert.equal(afterStand.leg,leg)
      assert.equal(afterStand.place,leg === 'out' ? 'cab' : 'front')
      assert.equal(afterStand.ready,false)
      assert.deepEqual(afterStand.missing, initial.missing.filter(i=>i !== 'stand'))
      for (const item of others) {
        await put(item)
        if (await p.locator('.modal').count()) await p.getByText('Лежит в рюкзаке отдельно').click()
      }
      const pending = await state(leg+'-pending')
      assert.deepEqual(pending.missing,['head'])
      assert.equal(pending.ready,false)
      await p.getByText(leg === 'out' ? /Выехать раньше/ : /Уехать без них/).click()
      assert.match(await p.innerText('.modal'),/Головка Г01[^]*нельзя забыть/)
      await shot(leg+'-warning')
      await p.getByText('Вернуться к сборам').click()
      assert.equal((await state(leg+'-cancel')).length,pending.length)
      await command('Головку положил в передний карман')
      const go = leg === 'out' ? 'Выезжаем' : 'Едем домой'
      await p.getByRole('button',{name:go}).waitFor()
      await reload()
      await p.getByRole('button',{name:go}).waitFor()
      const clear = await state(leg+'-clear-reloaded')
      assert.deepEqual([clear.leg,clear.ready,clear.place,clear.exact,clear.kind,clear.seenLeg],
        [leg,true,'front',true,'packed',leg])
      assert.equal(clear.length,pending.length+1)
      assert.deepEqual(clear.missing,[])
      await shot(leg+'-ready')
      if (leg === 'out') {
        await p.getByRole('button',{name:go}).click()
        await p.waitForSelector('.steps .now:has-text("Обратно")')
        await reload()
        await p.waitForSelector('.steps .now:has-text("Обратно")')
        const back = await state('departed-reloaded')
        assert.deepEqual(back.outbound,initial.missing)
        assert.deepEqual(back.missing,initial.missing)
        assert.equal(back.ready,false)
      } else assert.deepEqual(clear.outbound,initial.missing)
    }
    assert.deepEqual(errors,[])
    console.log(mode,'PASS')
  } catch (e) {
    console.error(mode,'FAIL',e,errors)
    await shot('failure').catch(()=>{})
    process.exitCode = 1
  } finally { await browser.close() }
}
;(async()=>{
  console.log(new Date().toISOString(),git('rev-parse','HEAD').trim(),process.version,require('playwright/package.json').version)
  await new Promise(done=>server.listen(0,'127.0.0.1',done))
  for (const mode of modes) await journey(mode)
})().catch(e=>{ console.error(e); process.exitCode=1 }).finally(()=>server.close())
