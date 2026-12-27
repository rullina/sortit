'use strict'
// node resize.cjs <synthetic repo> <new evidence directory> [chrome|msedge] [flat|3d]
// node resize.cjs --check <synthetic repo>     (no server or browser)
// node resize.cjs --reclassify <matching synthetic repo> <resize.json> [...] > new-report.json
const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { once } = require('node:events')
const sizes = [[1440, 900], [1280, 720], [1366, 768], [1024, 768], [1440, 900]]
const tabs = ['home', 'things', 'trips', 'wires', 'order']
const controls = {
  home: ['.panel.l button[aria-expanded]', '.panel.l button.link'],
  things: ['.panel.l input[type=search]', '.panel.l button.main', '.table button.on', '.panel.r button.mini', '.panel.r .foot button.main'],
  trips: ['.panel.r .foot button.big', '.panel.l button.row[aria-label]'],
  wires: ['.panel.l .foot button'],
  order: ['.panel.l .foot button', '.panel.l .chips button']
}
const types = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.woff2':'font/woff2', '.svg':'image/svg+xml' }

function fixture(root) {
  const git = (...args) => execFileSync('git', ['-C', root, ...args], {encoding:'utf8'}).trim()
  const sha = git('rev-parse','HEAD')
  const dirs = ['web','inventory','capture','trips','care','equipment','scene','packing']
  assert.equal(git('status','--porcelain','-uno','--', ...dirs), '', 'Use clean product sources')
  const routes = new Map()
  for (const name of git('ls-tree','-r','--name-only',sha,'--',...dirs).split('\n')) {
    if (!(path.extname(name) in types) || name.startsWith('web/home/')) continue
    const file = path.join(root, name)
    if (fs.realpathSync(file) !== file) throw Error('Use a direct checkout path')
    routes.set('/' + name, file)
  }
  routes.set('/web/', routes.get('/web/index.html'))
  for (const key of ['/web/', '/web/demo.js', '/scene/layouts/demo.json', '/packing/view.js']) assert.ok(routes.get(key),key)
  assert.ok(!routes.has('/web/home/home.json') && !routes.has('/.git/config'))
  return {sha, routes}
}

// Collect visual evidence before Playwright scrolls anything into view.
function inspect({tab, tabs, selectors}) {
  function measure(el, target) {
    if (!el) return {target, issue:'missing'}
    const r = el.getBoundingClientRect()
    const box = [r.x,r.y,r.width,r.height].map(Math.round)
    const clipped = []
    if (r.left < -1 || r.top < -1 || r.right > innerWidth+1 || r.bottom > innerHeight+1) clipped.push('viewport')
    for (let p=el.parentElement;p;p=p.parentElement) {
      const s = getComputedStyle(p), a = p.getBoundingClientRect()
      if ((s.overflowX !== 'visible' && (r.left < a.left-1 || r.right > a.right+1)) ||
          (s.overflowY !== 'visible' && (r.top < a.top-1 || r.bottom > a.bottom+1))) clipped.push(p.className || p.tagName)
    }
    const hits = [.5,.15,.85].map(x => {
      const at = document.elementFromPoint(r.left+r.width*x, r.top+r.height/2)
      return el.contains(at) ? true : at ? at.tagName + '.' + at.className : 'outside'
    })
    const hidden = !r.width || !r.height || !el.checkVisibility({opacityProperty:true,visibilityProperty:true})
    const issue = hidden ? 'hidden' : el.disabled ? 'disabled' : !hits.includes(true) ? 'covered' :
      clipped.length || hits.some(h=>h!==true) ? 'partial' : null
    return {target, box, hits, clipped, issue}
  }
  const nav = [...document.querySelectorAll('.tabs [role=tab]')]
  const checked = tabs.map((name,i) => measure(nav[i],name))
  for (const sel of ['#command','.top .next','.top button.iconbtn', ...selectors]) checked.push(measure(document.querySelector(sel),sel))
  document.querySelectorAll('.dock button').forEach((b,i) => checked.push(measure(b,'dock-'+i)))
  const stage = document.querySelector('.stage'), canvas = stage?.querySelector('canvas')
  const rect = stage?.getBoundingClientRect()
  const filter = document.querySelector('.panel.l input[type=search]')?.value
  const card = document.querySelector('.panel.r h2')?.innerText
  return {tab, selected:tabs[nav.findIndex(b=>b.getAttribute('aria-selected')==='true')], tabCount:nav.length,
    hash:location.hash, size:[innerWidth,innerHeight], zoom:getComputedStyle(document.querySelector('#app')).zoom,
    renderer:document.querySelector('.stage.plan2d svg')?'flat':canvas?'3d':'none',
    stage:rect && [rect.width,rect.height], buffer:canvas && [canvas.width,canvas.height],
    events:window.sortit.log.length, logStable:JSON.stringify(window.sortit.log)===window.__qaInitialLog,
    filter, card, checked}
}

// PR 7 web/style.css .plan2d reserves both rails and top/bottom gutters.
// web/app.js fit() zooms all insets. The 3D stage always spans the viewport.
function expectedStage([w,h], mode) {
  const zoom = Math.min(1, w / 1180)
  return mode === 'flat' ? [w - (312+32+344+32)*zoom, h - (74+70)*zoom] : [w,h]
}

function review(row, size, mode, query) {
  const notes = row.checked.filter(c=>c.issue).map(c=>c.target+' '+c.issue)
  if (row.selected!==row.tab || row.tabCount!==tabs.length || row.hash!=='#'+row.tab) notes.push('tab state')
  if (String(row.size)!==String(size)) notes.push('viewport mismatch')
  const bounds = expectedStage(size,mode)
  if (row.stage?.length!==2 || bounds.some((s,i)=>!Number.isFinite(row.stage[i]) || Math.abs(s-row.stage[i])>2)) notes.push('stage bounds')
  if (row.renderer!==mode) notes.push('renderer changed or unavailable')
  if (!row.logStable) notes.push('log or document changed')
  if (row.tab==='things' && (row.filter!==query || !row.card?.includes(query))) notes.push('selection or filter changed')
  return notes
}

async function run(root, out, channel='chrome', mode='flat') {
  assert.ok(root && out && ['chrome','msedge'].includes(channel) && ['flat','3d'].includes(mode), 'See usage in script')
  const {sha,routes} = fixture(fs.realpathSync(root))
  fs.mkdirSync(out)
  const evidence = {sha,channel,mode,start:new Date().toISOString(),rows:[],errors:[],warnings:[],cleanup:[]}
  const save = () => fs.writeFileSync(path.join(out,'resize.json'),JSON.stringify(evidence,null,2))
  let browser, ctx, page, step='setup'
  const fail = (kind, err) => evidence.errors.push({step,kind,message:String(err).slice(0,1200)})
  const server = http.createServer((req,res) => {
    const file = routes.get(req.url.split('?')[0])
    if (!file || req.method!=='GET') return res.writeHead(404).end()
    res.setHeader('Content-Type',types[path.extname(file)])
    fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res)
  })
  try {
    const {chromium} = require('playwright')
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
    const origin = 'http://127.0.0.1:'+server.address().port
    browser = await chromium.launch({channel,headless:true,timeout:20000})
    evidence.version = browser.version()
    ctx = await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce',serviceWorkers:'block'})
    await ctx.route('**/*', route => {
      if (new URL(route.request().url()).origin===origin) return route.continue()
      fail('blocked','off-origin request')
      return route.abort()
    })
    page = await ctx.newPage()
    page.setDefaultTimeout(4000)
    page.on('pageerror',e=>fail('page',e))
    page.on('console',m=>{
      if (m.type()==='error') fail('console',m.text())
      if (m.type()==='warning') evidence.warnings.push({step,message:m.text().slice(0,300)})
    })
    page.on('requestfailed',r=>fail('request',[new URL(r.url()).pathname,r.failure()?.errorText]))
    page.on('response',r=>{ if (r.status()>=400) fail('http',[new URL(r.url()).pathname,r.status()]) })
    await page.goto(origin+'/web/'+(mode==='flat'?'?flat':''),{timeout:20000})
    await page.waitForSelector('.tabs [role=tab]',{timeout:10000})
    const query = await page.evaluate(async()=>{
      await document.fonts.ready
      window.__qaInitialLog = JSON.stringify(window.sortit.log)
      return window.sortit.view.inv.items.get('head').label
    })
    const settle = () => page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
    const nav = tab=>page.locator('.tabs [role=tab]').nth(tabs.indexOf(tab))
    for (const [index,size] of sizes.entries()) {
      const [width,height] = size, prefix = index+'-'+width+'x'+height
      step = prefix+'-resize'
      await page.setViewportSize({width,height})
      async function capture(tab,label) {
        step = prefix+'-'+label
        await settle()
        const row = await page.evaluate(inspect,{tab,tabs,selectors:controls[tab]})
        row.step = step
        row.notes = review(row,size,mode,query)
        evidence.rows.push(row)
        await page.screenshot({path:path.join(out,step+'.png'),timeout:7000})
        // A first trip row below the fold can still be reachable by scrolling.
        if (tab==='trips') {
          const first = row.checked.find(c=>c.target==='.panel.l button.row[aria-label]')
          if (first?.issue && first.issue!=='missing') {
            try {
              await page.locator(first.target).first().click({trial:true,timeout:1400})
              first.afterScroll = 'actionable'
            } catch (e) {
              first.afterScroll = 'inconclusive'
              fail('trial after scroll',e)
            }
          }
        }
        save()
      }
      if (index) await capture('things','retained')
      for (const tab of ['home','trips','wires','order','things']) {
        step = prefix+'-'+tab
        try {
          await nav(tab).click()
          await page.waitForFunction(id=>location.hash==='#'+id,tab)
          if (tab==='things') {
            await page.locator('.panel.l input[type=search]').fill(query)
            await page.locator('.table button.line').filter({hasText:query}).first().click()
            await page.locator('.panel.r h2').filter({hasText:query}).first().waitFor()
          }
          await capture(tab,tab)
        } catch (e) {
          fail(e.name==='TimeoutError'?'inconclusive timeout':'interaction or capture',e)
          await page.screenshot({path:path.join(out,step+'-error.png')}).catch(err=>fail('screenshot',err))
          save()
        }
      }
    }
  } catch (e) {
    fail('incomplete run',e)
  } finally {
    for (const [name,resource] of [['context',ctx],['browser',browser]]) if (resource) {
      try { await resource.close(); evidence.cleanup.push(name) } catch (e) { fail('cleanup '+name,e) }
    }
    if (server.listening) {
      await new Promise(resolve=>{ server.close(resolve); server.closeAllConnections() })
      evidence.cleanup.push('server')
    }
    evidence.end = new Date().toISOString()
    const flagged = evidence.rows.filter(row=>row.notes.length)
    evidence.status = evidence.errors.length || flagged.length || evidence.rows.length!==29 ? 'review' : 'checks passed'
    save()
    console.log(evidence.status,{captures:evidence.rows.length,flagged:flagged.length,errors:evidence.errors.length,out})
    if (evidence.status==='review') process.exitCode=1
  }
}

function reclassify(file,sha,query) {
  const raw = fs.readFileSync(file)
  const {sha:source,mode,channel,version,rows,errors,warnings,cleanup} = JSON.parse(raw)
  assert.equal(source,sha,'Use the captured product revision')
  assert.ok(['flat','3d'].includes(mode))
  const plan = sizes.flatMap((size,i)=>[...(i ? ['retained'] : []),'home','trips','wires','order','things']
    .map(label=>({size,tab:label==='retained'?'things':label,step:[i,size.join('x'),label].join('-')})))
  assert.equal(rows.length,plan.length,'Incomplete capture sequence')
  const results = rows.map((row,i)=>{
    const {step,size,tab} = plan[i]
    assert.equal(row.step,step)
    assert.equal(row.tab,tab)
    const expected = expectedStage(size,mode)
    const notes = review(row,size,mode,query)
    return {step,zoom:row.zoom,observed:row.stage,expected,original:row.notes,notes}
  })
  const originalFlags = results.filter(r=>r.original.length).length
  const flags = results.filter(r=>r.notes.length).length
  return {sha,mode,channel,version,inputSHA256:require('node:crypto').createHash('sha256').update(raw).digest('hex'),
    originalFlags,flags,errors,warnings,cleanup,results}
}

if (process.argv[2]==='--reclassify') {
  const root = fs.realpathSync(process.argv[3])
  const {sha} = fixture(root)
  const query = require(path.join(root,'web/demo.js')).default.items.find(i=>i.id==='head').label
  assert.ok(query && process.argv[4])
  const runs = process.argv.slice(4).map(file=>reclassify(file,sha,query))
  console.log(JSON.stringify({utc:new Date().toISOString(),browser:false,runs},null,2))
  if (runs.some(r=>r.flags || r.errors.length)) process.exitCode=1
} else if (process.argv[2]==='--check') {
  const {sha,routes}=fixture(fs.realpathSync(process.argv[3]))
  const sample={tab:'things',selected:'things',tabCount:5,hash:'#things',size:sizes[3],stage:[399.203125,643.0625],renderer:'flat',logStable:true,filter:'demo',card:'demo',checked:[]}
  const test=(part,mode='flat',size=sizes[3])=>review({...sample,size,renderer:mode,...part},size,mode,'demo')
  assert.deepEqual(test({}),[])
  assert.deepEqual(test({stage:[720,756]},'flat',sizes[0]),[])
  assert.deepEqual(test({stage:[718,758]},'flat',sizes[0]),[])
  assert.deepEqual(test({stage:[717,756]},'flat',sizes[0]),['stage bounds'])
  assert.deepEqual(test({stage:[304,624]}),['stage bounds']) // unscaled insets
  assert.deepEqual(test({stage:[1024,768]}),['stage bounds'])
  assert.deepEqual(test({stage:[1024,768]},'3d'),[])
  assert.deepEqual(test({stage:[1024,765]},'3d'),['stage bounds'])
  assert.deepEqual(test({},'3d'),['stage bounds'])
  assert.deepEqual(test({checked:[{target:'search',issue:'covered'}]}),['search covered'])
  assert.deepEqual(test({filter:'',logStable:false,stage:null}),['stage bounds','log or document changed','selection or filter changed'])
  assert.deepEqual(test({selected:'order',renderer:'3d'}),['tab state','renderer changed or unavailable'])
  console.log({sha,routes:routes.size,playwright:require('playwright/package.json').version,classification:'12/12',browser:false})
} else run(...process.argv.slice(2)).catch(e=>{ console.error(e); process.exitCode=2 })
