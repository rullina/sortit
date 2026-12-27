'use strict'
// node search.cjs <clean PR7 checkout> <year-v1.json> <--check|fresh evidence directory>
const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const { once } = require('node:events')
const { createHash } = require('node:crypto')
const { execFileSync } = require('node:child_process')
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const types = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.woff2':'font/woff2', '.svg':'image/svg+xml' }
const pin = 'b02ad84e156ed08c2378ecfe03654754c925d2fa'
const exact = 'Adapter 600', absent = 'Adapter 9999'
const digest = data => createHash('sha256').update(data).digest('hex')

function fixture(root, file) {
  const git = (...args) => execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
  assert.equal(git('rev-parse','HEAD'),pin)
  const dirs = ['web','inventory','trips','capture','care','equipment','packing','scene']
  assert.equal(git('status','--porcelain','-uno','--',...dirs),'')
  const routes = new Map()
  for (const name of git('ls-tree','-r','--name-only',pin,'--',...dirs).split('\n')) {
    if (!types[path.extname(name)] || name.startsWith('web/home/')) continue
    const src = path.join(root,name)
    assert.equal(fs.realpathSync(src),src)
    routes.set('/'+name,src)
  }
  routes.set('/web/',routes.get('/web/index.html'))
  const { id } = JSON.parse(fs.readFileSync(routes.get('/scene/layouts/demo.json')))
  const key = 'sortit.log.v1' + (id ? '.'+id : '')
  const raw = fs.readFileSync(file,'utf8')
  const hash = digest(raw)
  assert.equal(hash,'904599175f411a6d4ff240f65bf4cd3ad8802cb30d8245f5e193c9bb38974fe2')
  const { events } = JSON.parse(raw)
  const items = events.filter(e=>e.kind==='item.add')
  assert.equal(events.length,2666)
  assert.equal(items.length,600)
  assert.equal(items.find(e=>e.item==='q600').label,exact)
  assert.ok(!items.some(e=>e.label===absent))
  return { routes, raw, meta:{ pin, key, hash, routes:routes.size, events:events.length, items:items.length,
    node:process.version, playwright:require('playwright/package.json').version } }
}

// Time the actual input event through the first answer DOM change and two animation frames.
function arm() {
  const answers = document.querySelector('.command .answers')
  window.qaTiming = null
  document.querySelector('#command').addEventListener('input', e => {
    const start = performance.now(), value = e.target.value
    const observer = new MutationObserver(() => {
      observer.disconnect()
      const domMs = performance.now()-start
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        window.qaTiming = { value, domMs, twoFramesMs: performance.now()-start }
      }))
    })
    observer.observe(answers,{childList:true,characterData:true,subtree:true})
    setTimeout(()=>observer.disconnect(),6000)
  },{once:true,capture:true})
}

function state(key) {
  const one = selector => document.querySelector(selector)?.innerText?.trim() || null
  const labels = [...document.querySelectorAll('.command .answers button.row b')].map(e=>e.textContent)
  return { count:labels.length, distinct:new Set(labels).size, first:labels[0], last:labels.at(-1),
    summary:one('.command .answers')?.slice(0,160), target:one('.table button.on b'),
    card:one('.panel.r h2'), events:window.sortit.log.length,
    logStable: JSON.stringify(window.sortit.log)===window.initialEvents,
    primaryStable:localStorage.getItem(key)===window.initialPrimary }
}

async function main(root,file,out) {
  assert.ok(root && file && out,'See usage')
  const {routes,raw,meta} = fixture(fs.realpathSync(root),file)
  if (out==='--check') return console.log(meta)
  fs.mkdirSync(out)
  const data = {...meta,start:new Date().toISOString(),viewport:{width:1440,height:900},samples:[],review:[],errors:[],cleanup:[]}
  const save = () => fs.writeFileSync(path.join(out,'search.json'),JSON.stringify(data,null,2))
  const server = http.createServer((req,res)=>{
    const src = routes.get(req.url.split('?')[0])
    if (req.method!=='GET'||!src) return res.writeHead(404).end()
    res.setHeader('Content-Type',types[path.extname(src)])
    fs.createReadStream(src).on('error',()=>res.destroy()).pipe(res)
  })
  let browser,ctx,page,step='launch'
  const issue = err => data.errors.push({step,message:String(err).slice(0,900)})
  const shot = name => page.screenshot({path:path.join(out,name+'.png'),timeout:7000})
  try {
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
    const origin = 'http://127.0.0.1:'+server.address().port
    browser = await chromium.launch({channel:'chrome',headless:true,timeout:20000})
    data.chrome = browser.version()
    ctx = await browser.newContext({viewport:data.viewport,reducedMotion:'reduce',serviceWorkers:'block',
      storageState:{cookies:[],origins:[{origin,localStorage:[{name:meta.key,value:raw}]}]}})
    await ctx.route('**/*',r=>{
      if (new URL(r.request().url()).origin===origin) return r.continue()
      issue('Blocked off-origin request')
      return r.abort()
    })
    page = await ctx.newPage()
    page.setDefaultTimeout(8000)
    page.on('pageerror',issue)
    page.on('console',m=>{if (m.type()==='error') issue(m.text())})
    page.on('response',r=>{if (r.status()>=400) issue([r.status(),new URL(r.url()).pathname])})
    const cdp = await ctx.newCDPSession(page)
    const heap = async()=> {
      try { return (await cdp.send('Runtime.getHeapUsage')).usedSize }
      catch (err) { data.heapUnavailable=String(err); return null }
    }
    step='inventory'
    await page.goto(origin+'/web/?flat#things',{timeout:20000})
    await page.locator('.table button.line').first().waitFor()
    await page.locator('.stage.plan2d svg').first().waitFor({state:'attached'})
    data.initial = await page.evaluate(async key=>{
      await document.fonts.ready
      window.initialPrimary = localStorage.getItem(key)
      window.initialEvents = JSON.stringify(window.sortit.log)
      return {header:document.querySelector('.table .head span').innerText,rows:document.querySelectorAll('.table button.line').length,
        items:window.sortit.view.inv.items.size,events:window.sortit.log.length,renderer:'flat',hash:location.hash}
    },meta.key)
    await shot('inventory')
    save()
    assert.equal(data.initial.rows,600)
    assert.equal(data.initial.items,600)
    assert.equal(data.initial.events,2666)
    assert.equal(digest(await page.evaluate(()=>window.initialPrimary)),meta.hash)
    assert.deepEqual(JSON.parse(await page.evaluate(()=>window.initialEvents)),JSON.parse(raw).events)
    const input = page.locator('#command')
    const frames = ()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
    data.initialHeapBytes=await heap()
    for (let round=0;round<=5;round++) for (const query of [exact,absent]) {
      step = (query===exact?'exact':'absent')+'-'+round
      const row = {round,warmup:round===0,query}
      data.samples.push(row)
      assert.equal(await page.locator('.table button.on').count(),0)
      await input.focus()
      await page.locator('.command .answers').waitFor()
      await page.evaluate(arm)
      await input.fill(query)
      await page.waitForFunction(()=>window.qaTiming!==null)
      row.timing=await page.evaluate(()=>window.qaTiming)
      assert.equal(row.timing.value,query)
      row.answers=await page.evaluate(state,meta.key)
      row.heapBytes=await heap()
      if (round===5) await shot(step+'-choices')
      await input.press('Enter')
      await frames()
      row.enter=await page.evaluate(state,meta.key)
      if (round===5) await shot(step+'-enter')
      if (query===exact && (row.answers.count!==1 || row.answers.first!==exact || row.enter.target!==exact || !row.enter.card?.includes(exact))) data.review.push(step+' exact mismatch')
      if (query===absent && (row.answers.count>7 || row.enter.target || row.enter.card)) data.review.push(step+' missing number fallback')
      if ([row.answers,row.enter].some(s=>!s.logStable || !s.primaryStable)) data.review.push(step+' log changed')
      if (await input.inputValue()) await input.press('Escape')
      await input.blur()
      await page.keyboard.press('Escape')
      await frames()
      row.afterEscapeHeapBytes=await heap()
      save()
    }
  } catch (err) {
    issue(err)
    if (page) await shot('interrupted').catch(issue)
  } finally {
    for (const [name,obj] of [['context',ctx],['browser',browser]]) if (obj) {
      try { await obj.close(); data.cleanup.push(name) } catch(err) { issue(err) }
    }
    if (server.listening) {
      await new Promise(done=>{server.close(done);server.closeAllConnections()})
      data.cleanup.push('server')
    }
    data.finish=new Date().toISOString()
    save()
    console.log({samples:data.samples.length,review:data.review,errors:data.errors,cleanup:data.cleanup})
    process.exitCode=data.errors.length?2:data.review.length?1:0
  }
}
main(...process.argv.slice(2)).catch(err=>{console.error(err);process.exitCode=2})
