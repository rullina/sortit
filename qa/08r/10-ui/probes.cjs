'use strict'
// node probes.cjs <menu|search> <checkout> <full HEAD> <fresh out dir> [year-v1.json]
// node probes.cjs --self-test <checkout> <full HEAD> <08R evidence root>
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { createHash } = require('node:crypto')
const sha = value => createHash('sha256').update(value).digest('hex')
const read = file => fs.readFileSync(file, 'utf8')
const exact = 'Adapter 600', absent = 'Adapter 9999'
const dialog = '[role=dialog][aria-modal=true]'
const origin = 'http://127.0.0.1:8278'
const mime = { '.js':'text/javascript', '.html':'text/html', '.json':'application/json',
  '.css':'text/css', '.woff2':'font/woff2', '.svg':'image/svg+xml' }

function source(root, pin, year) {
  root = fs.realpathSync(root)
  const git = (...args) => execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
  assert.match(pin,/^[0-9a-f]{40}$/)
  assert.equal(git('rev-parse','HEAD'),pin)
  assert.equal(git('status','--porcelain'),'', 'Use a clean worktree and external output')
  const routes = new Map()
  const dirs = ['web','scene','care','capture','equipment','inventory','packing','trips','contracts/v1']
  for (const name of git('ls-tree','-r','--name-only',pin,'--',...dirs).split('\n')) {
    if (name.startsWith('web/home/') || !mime[path.extname(name)]) continue
    const file = path.join(root,name)
    assert.equal(fs.realpathSync(file),file)
    routes.set('/'+name,file)
  }
  const demo = JSON.parse(read(routes.get('/contracts/v1/room-trip.json')))
  assert.equal(demo.synthetic,true)
  const head = demo.items.find(i => i.id==='head').label
  const phrase = demo.events.find(e => e.id==='obs2').utterance
  assert.ok(head && phrase && read(routes.get('/web/demo.js')).includes(head))
  routes.set('/web/',routes.get('/web/index.html'))
  const { id } = JSON.parse(read(routes.get('/scene/layouts/demo.json')))
  const key = 'sortit.log.v1' + (id ? '.' + id : '')
  const raw = year ? read(year) : null
  if (year) {
    assert.equal(sha(raw),'904599175f411a6d4ff240f65bf4cd3ad8802cb30d8245f5e193c9bb38974fe2')
    const items = JSON.parse(raw).events.filter(e=>e.kind==='item.add')
    assert.equal(items.length,600)
    assert.equal(items.find(i=>i.item==='q600').label,exact)
    assert.ok(!items.some(i=>i.label===absent))
  }
  return { routes, head, phrase, key, raw, root }
}

// Grade evidence independently of browser automation. A broad list is a diagnostic.
function grade(kind, r) {
  const failures = []
  const check = (ok, name) => { if (!ok) failures.push(name) }
  if (kind==='menu') {
    check(r.control,'head-control')
    check(r.entered.inside && r.tab.inside,'menu-focus')
    check(r.slash.inside,'menu-slash')
  } else {
    const [hit, miss] = r.samples
    assert.equal(hit.query,exact)
    assert.equal(miss.query,absent)
    check(hit.answers.count===1 && hit.answers.first===exact &&
      hit.enter.target===exact && hit.enter.card===exact,'exact-control')
    check(![miss.answers,miss.enter].some(s=>s.target || s.card),'wrong-target')
  }
  for (const [step,state] of Object.entries(r.states)) {
    check(state.logStable && state.primaryStable,step+'-changed')
  }
  if (kind==='search') check(!r.states.reload.target && !r.states.reload.card,'reload-selection')
  return failures
}

function selfTest(src, evidence) {
  const load = name => JSON.parse(read(path.join(evidence,name)))
  const stable = {logStable:true,primaryStable:true,target:null,card:null}
  const replay = []
  for (const n of ['01','02']) {
    const k = load('08-keys/chrome-flat-'+n+'/keys.json')
    const get = name => k.checks.find(c=>c.name===name)
    const { appended, persisted } = k.attempt
    assert.ok(persisted.some(e=>e.id && e.item==='head' && e.place==='cab' &&
      appended.some(a=>a.id===e.id && a.utterance===src.phrase)))
    const r = {control:get('Enter opens head').evidence[0]===src.head && get('slash opens command').pass,
      entered:get('menu takes focus').evidence,tab:get('first Tab stays in modal').evidence,
      slash:get('slash stays in modal').evidence.after,
      states:{submit:{...stable,logStable:get('command behind modal cannot change log').pass},
        reload:{...stable,logStable:get('original records after reload').pass}}}
    const failed = grade('menu',r)
    assert.deepEqual(failed,['menu-focus','menu-slash','submit-changed','reload-changed'])
    replay.push({menu:n,failed})
    const inside = {inside:true}
    const good = {...r,entered:inside,tab:inside,slash:inside,states:{submit:stable,reload:stable}}
    assert.deepEqual(grade('menu',good),[])
    assert.deepEqual(grade('menu',{...good,control:false}),['head-control'])
    assert.deepEqual(grade('menu',{...good,states:{reload:{...stable,primaryStable:false}}}),['reload-changed'])
  }
  const { samples } = load('06-browser/run01/search.json')
  assert.equal(samples.length,12)
  for (let i=0;i<samples.length;i+=2) {
    const [hit,miss] = samples.slice(i,i+2)
    // Original search recorded Enter only. Reload is synthetic here.
    const r = {samples:[hit,miss],states:{exact:hit.enter,absent:miss.enter,reload:stable}}
    const failed = grade('search',r)
    assert.deepEqual(failed,['wrong-target'])
    replay.push({search:i/2,target:miss.enter.target,failed})
    r.samples[1] = {...miss,enter:stable}
    assert.deepEqual(grade('search',r),[])
    r.samples[0] = {...hit,enter:stable}
    assert.deepEqual(grade('search',r),['exact-control'])
  }
  console.log(JSON.stringify({utc:new Date().toISOString(),browser:false,routes:src.routes.size,
    fixture:sha(src.raw),replay,simulatedControls:'pass',node:process.version}))
}

async function run(page, kind, src, out, r) {
  const shot = name => page.screenshot({path:path.join(out,name+'.png')})
  const settle = () => page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(done,40)))))
  const ready = async () => {
    await page.locator('.stage.plan2d svg').first().waitFor({state:'attached'})
    await page.locator('#command').waitFor()
    await settle()
  }
  await page.goto(origin+'/web/?flat'+(kind==='search'?'#things':''),{timeout:20000})
  await ready()
  const before = await page.evaluate(key=>({log:window.sortit.log,primary:localStorage.getItem(key)}),src.key)
  assert.ok(before.log.length)
  assert.deepEqual(before.log,JSON.parse(before.primary).events)
  if (src.raw) assert.deepEqual(before.log,JSON.parse(src.raw).events)
  r.initial = {events:before.log.length,hash:sha(before.primary)}
  const logHash = sha(JSON.stringify(before.log))
  async function state(step) {
    const {log,primary,...ui} = await page.evaluate(key=>{
      const text = s=>document.querySelector(s)?.innerText?.trim() || null
      const rows = document.querySelectorAll('.command .answers button.row b')
      const active = document.activeElement
      return {log:window.sortit.log,primary:localStorage.getItem(key),count:rows.length,
        first:rows[0]?.textContent,summary:text('.command .answers')?.slice(0,100),
        target:text('.table button.on b'),card:text('.panel.r h2'),
        focus:active.id,inside:!!active.closest('[role=dialog][aria-modal=true]'),
        modal:!!document.querySelector('[role=dialog][aria-modal=true]')}
    },src.key)
    return r.states[step] = {...ui,events:log.length,appended:log.slice(before.log.length, before.log.length+2),
      logStable:sha(JSON.stringify(log))===logHash,primaryStable:primary===before.primary}
  }
  const press = async key => { await page.keyboard.press(key); await settle() }
  const command = page.locator('#command')
  if (kind==='menu') {
    await press('/')
    assert.equal((await state('outside')).focus,'command','Normal slash unavailable')
    await page.keyboard.type(src.head)
    await press('Enter')
    r.control = (await state('head')).card===src.head
    const opener = page.locator('.top button.iconbtn')
    await opener.press('Enter')
    await page.locator(dialog).waitFor()
    await settle()
    r.entered = await state('entered')
    await press('Tab')
    r.tab = await state('tab')
    // Isolate slash from any opening-focus bug, starting on the same enabled close button.
    await page.locator(dialog+' button.close:enabled').focus()
    assert.ok((await state('close')).inside)
    await press('/')
    r.slash = await state('slash')
    await shot('slash')
    if (r.slash.modal && !r.slash.inside && r.slash.focus==='command') {
      await page.keyboard.type(src.phrase)
      await settle()
      const typed = await state('typed')
      assert.ok(typed.modal && !typed.inside && typed.focus==='command' && await command.inputValue()===src.phrase,
        'Focus or text changed, Enter withheld')
      await shot('preview')
      await press('Enter')
      await state('submit')
      await shot('submit')
    }
  } else {
    r.samples = []
    for (const [name,query] of [['exact',exact],['absent',absent]]) {
      const initial = await state(name+'Start')
      assert.ok(!initial.target && !initial.card,'Selection must start empty')
      await command.fill(query)
      await settle()
      assert.equal(await command.inputValue(),query)
      const answers = await state(name+'Answers')
      assert.equal(answers.focus,'command')
      await shot(name+'-choices')
      await press('Enter')
      const enter = await state(name+'Enter')
      r.samples.push({query,answers,enter})
      await shot(name+'-enter')
      if (name==='exact') {
        if (await command.inputValue()) await command.press('Escape')
        await command.blur()
        await press('Escape')
      }
    }
  }
  await page.reload()
  await ready()
  await state('reload')
  await shot('reload')
  r.failures = grade(kind,r)
}

async function main([kind,root,pin,out,year]) {
  assert.ok(['--self-test','menu','search'].includes(kind) && root && pin && out,'See usage')
  if (kind==='search') assert.ok(year,'Supply the synthetic 05-year file')
  else assert.ok(!year)
  if (kind==='--self-test') year = path.join(out,'05-year/year-v1.json')
  const src = source(root,pin,year)
  if (kind==='--self-test') return selfTest(src,out)
  const dest = path.join(fs.realpathSync(path.dirname(out)),path.basename(out))
  assert.ok(!dest.startsWith(src.root+path.sep),'Use an external evidence directory')
  const { chromium } = require('playwright')
  fs.mkdirSync(dest)
  const r = {kind,pin,script:sha(read(__filename)),start:new Date().toISOString(),states:{},
    fixture:src.raw ? sha(src.raw) : 'demo',errors:[],cleanup:[]}
  const error = e=>r.errors.push(String(e).slice(0,800))
  let browser,ctx,page
  try {
    browser = await chromium.launch({channel:'chrome',headless:true,timeout:20000,
      args:['--disable-webgl','--disable-background-networking']})
    r.chrome = browser.version()
    ctx = await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce',
      serviceWorkers:'block',acceptDownloads:false,
      storageState:src.raw ? {cookies:[],origins:[{origin,localStorage:[{name:src.key,value:src.raw}]}]} : undefined})
    // Fulfill from the tracked map. No listening port or external requests.
    await ctx.route('**/*', async route=>{
      const req = route.request(), u = new URL(req.url())
      const file = u.origin===origin && req.method()==='GET' && src.routes.get(u.pathname)
      if (!file) { error('Blocked unlisted request'); return route.abort() }
      try { await route.fulfill({path:file,contentType:mime[path.extname(file)]}) }
      catch (e) { error(e); await route.abort().catch(error) }
    })
    await ctx.routeWebSocket('**/*',ws=>{ error('Blocked socket'); return ws.close() })
    page = await ctx.newPage()
    page.setDefaultTimeout(8000)
    page.on('pageerror',error)
    page.on('console',m=>{if (m.type()==='error') error(m.text())})
    await run(page,kind,src,dest,r)
    source(root,pin,year)
  } catch (e) {
    error(e)
    if (page) await page.screenshot({path:path.join(dest,'interrupted.png'),timeout:2000}).catch(error)
  } finally {
    for (const [key,obj] of [['context',ctx],['browser',browser]]) {
      if (obj) try { await obj.close(); r.cleanup.push(key) } catch (e) { error(e) }
    }
    r.end = new Date().toISOString()
    r.exit = r.errors.length || !r.failures ? 2 : r.failures.length ? 1 : 0
    fs.writeFileSync(path.join(dest,kind+'.json'),JSON.stringify(r,null,2))
    console.log(JSON.stringify({kind,pin,failures:r.failures,errors:r.errors,cleanup:r.cleanup,exit:r.exit}))
    process.exitCode = r.exit
  }
}
main(process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=2})
