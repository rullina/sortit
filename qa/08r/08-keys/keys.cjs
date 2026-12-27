'use strict'
// node keys.cjs --check <repo> or node keys.cjs <repo> <fresh evidence directory>
const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const assert = require('node:assert/strict')
const { once } = require('node:events')
const { execFileSync } = require('node:child_process')
const { chromium } = require('playwright')
const pin = 'b02ad84e156ed08c2378ecfe03654754c925d2fa'
const mime = {'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.woff2':'font/woff2','.svg':'image/svg+xml'}
const menu = '.top button.iconbtn'
const tab = '.tabs button[role=tab]'
const dialog = '[role=dialog][aria-modal=true]'
const command = '#command'

function fixture(root) {
  const git = (...args) => execFileSync('git', ['-C', root, ...args], {encoding:'utf8'}).trim()
  const dirs = ['web','inventory','capture','care','trips','scene','equipment','packing']
  assert.equal(git('rev-parse','HEAD'), pin)
  assert.equal(git('status','--porcelain','-uno','--',...dirs), '')
  const routes = new Map()
  for (const name of git('ls-tree','-r','--name-only',pin,'--',...dirs).split('\n')) {
    if (!mime[path.extname(name)] || name.startsWith('web/home/')) continue
    const file = path.resolve(root,name)
    assert.equal(fs.realpathSync(file),file)
    routes.set('/'+name,file)
  }
  routes.set('/web/',routes.get('/web/index.html'))
  for (const url of ['/web/','/web/demo.js','/scene/layouts/demo.json','/web/command.js']) assert.ok(routes.get(url))
  const example = JSON.parse(fs.readFileSync(path.join(root,'contracts/v1/room-trip.json'),'utf8'))
  assert.equal(example.synthetic,true)
  const head = example.items.find(i => i.id === 'head').label
  const phrase = example.events.find(e => e.id === 'obs2').utterance
  assert.ok(fs.readFileSync(routes.get('/web/demo.js'),'utf8').includes(head))
  assert.ok(fs.readFileSync(path.join(root,'web/check.cjs'),'utf8').includes(phrase))
  return {routes, head, phrase}
}

async function names(cdp, modal) {
  // Join Chrome's computed names to laid-out native HTML controls by backend node.
  const {documents:[doc],strings} = await cdp.send('DOMSnapshot.captureSnapshot',{computedStyles:['visibility','opacity']})
  const {nodes} = await cdp.send('Accessibility.getFullAXTree')
  const ax = new Map(nodes.filter(x => !x.ignored).map(x => [x.backendDOMNodeId,x]))
  const controls = []
  const attr = i => {
    const attrs = doc.nodes.attributes[i], obj = {}
    for (let k=0;k<attrs.length;k+=2) obj[strings[attrs[k]]] = strings[attrs[k+1]]
    return obj
  }
  for (const [k,i] of doc.layout.nodeIndex.entries()) {
    const tag = strings[doc.nodes.nodeName[i]]
    if (!['INPUT','BUTTON','SELECT','TEXTAREA','A'].includes(tag)) continue
    const attrs = attr(i)
    if (tag === 'A' && !attrs.href) continue
    const [x,y,w,h] = doc.layout.bounds[k]
    const [visibility,opacity] = doc.layout.styles[k].map(n => strings[n])
    if (w<=0 || h<=0 || visibility!=='visible' || opacity==='0' || x+w<=0 || y+h<=0 || x>=1440 || y>=900) continue
    if (modal) {
      let p = doc.nodes.parentIndex[i]
      while (p>=0 && attr(p).role!=='dialog') p = doc.nodes.parentIndex[p]
      if (p<0) continue
    }
    const a = ax.get(doc.nodes.backendNodeId[i])
    controls.push({tag,id:attrs.id,css:attrs.class,box:[x,y,w,h].map(Math.round),role:a?.role?.value,
      name:a?.name?.value?.trim() || '',exposed:!!a})
  }
  return controls
}

function focus() {
  const a = document.activeElement, d = document.querySelector('[role=dialog]')
  const list = [...(d?.querySelectorAll('button:enabled,input:enabled,select:enabled,textarea:enabled,a[href]') || [])].filter(x=>x.offsetParent)
  const b = a.getBoundingClientRect(), hit = document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)
  return {tag:a.tagName,id:a.id,css:a.className,label:a.getAttribute('aria-label') || a.innerText?.slice(0,48),
    dialog:d?.getAttribute('aria-label'),inside:!!d?.contains(a),index:list.indexOf(a),count:list.length,
    visibleFocus:a.matches(':focus-visible'),outline:getComputedStyle(a).outline,
    centerCovered:!a.contains(hit),cover:hit?.closest('.veil')?.className}
}

function motion() {
  const active = [...document.querySelectorAll('body *')].filter(e=>e.getClientRects().length).flatMap(e=>{
    const s = getComputedStyle(e)
    const transition = s.transitionDuration.split(',').some(v=>parseFloat(v)>0)
    return transition || s.animationName!=='none' ? [{tag:e.tagName,css:e.getAttribute('class'),transition:s.transitionDuration,animation:s.animationName}] : []
  })
  return {reduce:matchMedia('(prefers-reduced-motion: reduce)').matches, active}
}

async function test(p, cdp, site, demo, out, r) {
  const check = (name,pass,evidence) => r.checks.push({name,pass:!!pass,evidence})
  const shot = name => p.screenshot({path:path.join(out,name+'.png')})
  const settle = () => p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(done,40)))))
  const press = async key => {
    await p.keyboard.press(key)
    const state = await p.evaluate(focus)
    r.keys.push({key,...state})
    return state
  }
  async function seek(selector,key='Tab',limit=36) {
    for(let i=0;i<=limit;i++) {
      if(await p.evaluate(s=>document.activeElement.matches(s),selector)) return true
      if(i<limit) await press(key)
    }
    return false
  }
  async function scan(view) {
    try {
      const rows = await names(cdp,view==='menu')
      r.names[view] = rows
      if (!rows.length) throw Error('empty control sample')
      const missing = rows.filter(x=>!x.name)
      check(view+' controls have accessible names',!missing.length,{sample:rows.length,missing})
    } catch(e) { r.errors.push({step:'AX '+view,message:e.message}) }
  }
  const log = () => p.evaluate(()=>window.sortit.log)
  const ready = async () => {await p.waitForSelector('.stage.plan2d svg'); await p.waitForSelector(menu); await settle()}
  await p.goto(site+'/web/?flat')
  await ready()
  const before = await log()
  r.initialEvents = before.length
  r.renderer = 'forced flat plan, SVG present'
  await scan('home')
  r.motion = {normal:await p.evaluate(motion)}
  await p.emulateMedia({reducedMotion:'reduce'})
  await settle()
  r.motion.reduced = await p.evaluate(motion)
  check('CSS motion disabled under reduce',r.motion.reduced.reduce && !r.motion.reduced.active.length,
    {normalSamples:r.motion.normal.active.length,reducedSamples:r.motion.reduced.active.length})
  const first = tab+':first-child', second = tab+':nth-child(2)'
  if (await seek(first)) {
    await shot('01-focus')
    r.arrow = await press('ArrowRight')
    r.arrow.selected = await p.locator(tab+'[aria-selected=true]').innerText()
    r.arrow.moved = await p.evaluate(s=>document.activeElement.matches(s),second)
    if(await seek(second)) {
      await press('Enter')
      await settle()
      check('keyboard opens inventory',await p.locator(second).getAttribute('aria-selected')==='true' && p.url().endsWith('#things'),p.url())
      await scan('inventory')
      if(await seek(first,'Shift+Tab',6)) {
        await press('Space')
        await settle()
        check('keyboard returns home',await p.locator(first).getAttribute('aria-selected')==='true' && p.url().endsWith('#home'),p.url())
      } else check('home tab reachable in reverse',false)
    } else check('inventory tab reachable',false)
  } else check('home tab reachable',false)

  const slash = await press('/')
  check('slash opens command',slash.id==='command',slash)
  if (slash.id==='command') {
    await p.keyboard.type(demo.head)
    await settle()
    const matches = await p.locator('.answers').allInnerTexts()
    check('search lists head',matches.join(' ').includes(demo.head),matches)
    await shot('02-search')
    await press('Enter')
    await settle()
    const card = await p.locator('.panel.r h2').allInnerTexts()
    check('Enter opens head',card.join(' ').includes(demo.head),card)
    await shot('03-card')
  }
  check('navigation and search preserve log',JSON.stringify(before)===JSON.stringify(await log()))
  if (!await seek(menu)) return check('menu reachable',false)
  await press('Enter')
  await p.waitForSelector(dialog)
  await settle()
  const entered = await p.evaluate(focus)
  r.firstTarget = await p.evaluate(()=>{
    const el = document.querySelector('.modal').querySelector('input,select,textarea,button:not(.close)')
    return {disabled:el?.disabled,text:el?.innerText}
  })
  check('menu takes focus',entered.inside,entered)
  await shot('04-initial')
  const next = await press('Tab')
  check('first Tab stays in modal',next.inside,next)
  await shot('04-menu')
  await scan('menu')
  const close = dialog+' button.close'
  if (await seek(close,'Tab',45)) {
    const last = await press('Shift+Tab')
    check('backward wraps to last',last.inside && last.count>1 && last.index===last.count-1,last)
    const start = await press('Tab')
    check('forward wraps to first',start.inside && start.index===0,start)
  } else check('menu close button reachable',false)
  await press('Escape')
  await settle()
  check('Escape closes and restores focus',!await p.locator(dialog).count() && await p.evaluate(s=>document.activeElement.matches(s),menu),await p.evaluate(focus))
  check('Escape preserves log',JSON.stringify(before)===JSON.stringify(await log()))
  if (!await seek(menu)) return check('menu reachable again',false)
  await press('Enter')
  await p.waitForSelector(dialog)
  await settle()
  if (!await seek(dialog+' button:enabled','Tab',45)) return check('enabled menu control reachable',false)
  const at = await p.evaluate(focus)
  await press('/')
  await settle()
  const after = await p.evaluate(focus)
  check('slash stays in modal',after.inside,{at,after})
  await shot('05-slash')
  const prior = await log()
  if (after.dialog && after.id==='command') {
    await p.keyboard.type(demo.phrase)
    await settle()
    const typed = await p.evaluate(focus)
    const preview = await p.locator('.answers').allInnerTexts()
    await shot('06-preview')
    r.attempt = {typed,preview,phrase:demo.phrase}
    if (typed.dialog && typed.id==='command' && await p.locator(command).inputValue()===demo.phrase) {
      await press('Enter')
      await settle()
      const now = await log()
      const appended = now.slice(prior.length)
      r.attempt.after = await p.evaluate(focus)
      r.attempt.appended = appended
      check('command behind modal cannot change log',JSON.stringify(prior)===JSON.stringify(now),{prior:prior.length,now:now.length})
      await shot('07-submit')
      await p.reload()
      await ready()
      const saved = await log()
      r.attempt.persisted = appended.filter(e=>e.id && saved.some(s=>s.id===e.id && s.item===e.item && s.place===e.place))
      r.attempt.lastHead = saved.findLast(e=>e.item==='head' && e.kind==='seen')
      check('original records after reload',JSON.stringify(prior)===JSON.stringify(saved),{saved:saved.length})
      await shot('08-reload')
    } else r.errors.push({step:'hidden submit',message:'focus or text changed, Enter withheld'})
  } else r.attempt = {skipped:'Command was not focused beneath a modal'}
}

async function main() {
  const [root,out] = process.argv.slice(2)
  assert.ok(root && out,'Supply repo and fresh evidence directory or --check and repo')
  const demo = fixture(root==='--check' ? out : root)
  if(root==='--check') return console.log(JSON.stringify({pin,routes:demo.routes.size,fixture:true,playwright:require('playwright/package.json').version,browser:false}))
  fs.mkdirSync(out)
  const r = {pin,start:new Date().toISOString(),keys:[],names:{},checks:[],errors:[],blocked:[],cleanup:{}}
  const server = http.createServer((req,res)=>{
    const file = demo.routes.get(req.url.split('?')[0])
    if(!file || req.method!=='GET') return res.writeHead(404).end()
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]})
    fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res)
  })
  let browser,ctx,p
  try {
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
    const site = 'http://127.0.0.1:'+server.address().port
    browser = await chromium.launch({channel:'chrome',headless:true,args:['--disable-webgl','--disable-background-networking']})
    r.chrome = browser.version()
    ctx = await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block',reducedMotion:'no-preference'})
    await ctx.route('**/*',route=>{
      const u = new URL(route.request().url())
      if(u.origin===site) return route.continue()
      r.blocked.push(u.origin)
      return route.abort()
    })
    p = await ctx.newPage()
    p.setDefaultTimeout(6000)
    p.on('pageerror',e=>r.errors.push({step:'page',message:e.message}))
    p.on('console',m=>{if(m.type()==='error') r.errors.push({step:'console',message:m.text()})})
    await test(p,await ctx.newCDPSession(p),site,demo,out,r)
  } catch(e) {
    r.errors.push({step:'runner',message:e.stack})
    if(p) await p.screenshot({path:path.join(out,'interrupted.png'),timeout:2000}).catch(()=>{})
  } finally {
    for (const [name,obj] of [['context',ctx],['browser',browser]]) {
      if(obj) try {await obj.close(); r.cleanup[name]=true} catch(e) {r.errors.push({step:name+' cleanup',message:e.message})}
    }
    if(server.listening) {
      const closed = once(server,'close')
      server.close()
      server.closeAllConnections()
      await closed
      r.cleanup.server=true
    }
    r.end = new Date().toISOString()
    fs.writeFileSync(path.join(out,'keys.json'),JSON.stringify(r,null,2))
    const failed = r.checks.filter(c=>!c.pass).map(c=>c.name)
    console.log(JSON.stringify({checks:r.checks.length,failed,errors:r.errors,cleanup:r.cleanup}))
    process.exitCode = r.errors.length || r.blocked.length ? 2 : failed.length ? 1 : 0
  }
}
main().catch(e=>{console.error(e);process.exitCode=2})
