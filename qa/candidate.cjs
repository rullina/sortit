// node candidate.cjs CHECKOUT FRESH_EVIDENCE_DIR [flat|3d|no-webgl] [unchecked|clean|both]
// Only UI actions write records. Read the public projections and the event log for evidence.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http')
const { execFileSync } = require('node:child_process')
const { chromium } = require('playwright')
const [src, dest, mode = 'flat', selection = 'both'] = process.argv.slice(2)
if (!src || !dest || !['flat','3d','no-webgl'].includes(mode) || !['unchecked','clean','both'].includes(selection))
  throw Error('Expected checkout, fresh evidence path, optional mode and case')
const root = path.resolve(src), dir = path.resolve(dest)
const git = (...args) => execFileSync('git', ['-C',root,...args], { encoding:'utf8' }).trim()
const parts = ['web','scene','inventory','capture','packing','trips','equipment','care']
const files = new Set(git('ls-files','-z','--',...parts).split('\0'))
const types = {html:'text/html',css:'text/css',js:'text/javascript',json:'application/json',woff2:'font/woff2',svg:'image/svg+xml'}
const server = http.createServer((req,res) => {
  let file = req.url.split('?')[0].slice(1)
  if (file === 'web/') file += 'index.html'
  const type = types[path.extname(file).slice(1)]
  if (!type || !files.has(file)) return res.writeHead(404).end()
  res.writeHead(200, {'Content-Type':type})
  fs.createReadStream(path.join(root,file)).on('error', () => res.destroy()).pipe(res)
})
fs.mkdirSync(path.dirname(dir), {recursive:true})
fs.mkdirSync(dir)
const report = {
  utc:new Date().toISOString(),root,mode,selection,commit:git('rev-parse','HEAD'),branch:git('branch','--show-current'),
  status:git('status','--porcelain','--',...parts), node:process.version,
  playwright:require('playwright/package.json').version, cases:{}
}
report.expected = process.env.SORTIT_QA_EXPECT || '61364c3942dd5edb49f8110a22e1581240abc33c'
report.harness = require('node:crypto').createHash('sha256').update(fs.readFileSync(__filename)).digest('hex')
const save = () => fs.writeFileSync(path.join(dir,'return.json'), JSON.stringify(report,null,2)+'\n')
const eq = (a,b) => JSON.stringify(a) === JSON.stringify(b)
const sameIds = (a,b) => Array.isArray(a) && eq([...a].sort(),[...b].sort())
const units = ['stand','cam','mic','recv','light2','batt','lap','tee','brush','keys','bank','head']
const others = units.slice(0,-1)
async function readProjection() {
  const {check,stage,openEnds,unpacking} = await import('../trips/index.js')
  const {locate} = await import('../inventory/index.js')
  const {inv,trips} = window.sortit.view, t = trips.get('demo-trip')
  const ids = x => x.map(m=>m.item)
  const back = check(inv,t,'back'), active = check(inv,t)
  const summarize = c => ({leg:c.leg,ready:c.ready,packed:c.packed,missing:ids(c.missing),settled:c.settled})
  return {
    stage:stage(t),trouble:window.sortit.trouble,active:summarize(active),back:summarize(back),
    out:t.departed.get('out'),inbound:t.departed.get('back'),home:t.home,closed:t.closed,
    ends:openEnds(inv,t),unchecked:[...t.unchecked],
    obligations:[...document.querySelectorAll('.panel.l [data-obligation]')].map(row=>({
      item:row.dataset.obligation,pending:row.dataset.pending,text:row.innerText,
      button:row.querySelector('button')?.getAttribute('aria-label')
    })),
    unpack:unpacking(inv,t),head:locate(inv,'head'),
    places:Object.fromEntries(t.need.map(id=>[id,locate(inv,id)?.place])),
    expected:Object.fromEntries(t.need.map(id=>[id,inv.items.get(id).home])),
    labels:Object.fromEntries(t.need.map(id=>[id,inv.items.get(id).label])),
    ui:document.querySelector('.panel.l')?.innerText,
    modal:document.querySelector('.modal')?.innerText,
    log:window.sortit.log
  }
}
async function run(browser,name) {
  const clean = name === 'clean'
  const r = report.cases[name] = {steps:{},failures:[],errors:[],blocked:[]}
  const context = await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce',serviceWorkers:'block'})
  let page, last = [], frozen, returning, expected, labels
  const test = (ok,message) => { if (!ok) r.failures.push(message) }
  const button = text => page.getByRole('button',{name:text,exact:true})
  const modal = () => page.locator('.modal')
  const shot = tag => page.screenshot({path:path.join(dir,name+'-'+tag+'.png'),animations:'disabled',timeout:18000})
  async function capture(tag, screenshot=false) {
    const {log,...s} = await page.evaluate(readProjection)
    s.length = log.length
    test(eq(last,log.slice(0,last.length)),tag+' changed an earlier log entry')
    if (last.length) s.delta = log.slice(last.length)
    last = log
    test(!s.trouble,tag+' storage trouble')
    if (frozen) test(eq(s.out,frozen),tag+' changed outbound snapshot')
    if (returning) test(eq(s.inbound,returning),tag+' changed return snapshot')
    r.steps[tag] = s
    save()
    console.log(name,tag,JSON.stringify({stage:s.stage,count:s.length,ready:s.back.ready,missing:s.back.missing,ends:s.ends,events:s.delta?.map(e=>e.kind)}))
    if (screenshot) await shot(tag)
    return s
  }
  const pack = async id => {
    await button('Уложить: '+labels[id]).click()
    if (id === 'recv' || id === 'head') await modal().getByText('Лежит в рюкзаке отдельно',{exact:true}).click()
  }
  const reload = async tag => {
    const before = last
    await page.reload()
    await page.waitForSelector('.tabs')
    const trips = page.getByRole('tab',{name:/Сборы/})
    if (await trips.getAttribute('aria-selected') !== 'true') await trips.click()
    await page.waitForSelector('.panel.l')
    const s = await capture(tag,true)
    test(eq(last,before),tag+' changed the log on reload')
    return s
  }
  function verifyUnchecked(s,tag) {
    test(!s.back.ready,tag+' unchecked return marked ready')
    test(!s.back.packed.includes('head') && !s.unpack.some(u=>u.item==='head'),tag+' counted G01 in bag')
    test(!s.back.settled.some(e=>e.item==='head'),tag+' treated G01 as settled')
    test(s.ends.length===1 && s.ends[0].item==='head' && !['lost','left','lent','gave','used'].includes(s.ends[0].as),
      tag+' requires one distinct open unchecked G01 obligation')
    test(s.ends[0]?.pending===true && s.ends[0].origin===s.inbound.id && !s.ends[0].as,
      tag+' expected unresolved origin at return departure')
    test(s.obligations.length===1 && s.obligations[0].pending==='head' &&
      s.obligations[0].text.includes(labels.head) && s.obligations[0].text.includes('Не проверено') &&
      s.obligations[0].button==='Уточнить: '+labels.head,tag+' missing localized pending control')
    test(sameIds(s.unpack.map(u=>u.item),others),tag+' bag list must retain exactly 11 verified units')
    test(!/Рюкзак проверен|Всё с вами|Список разобран/.test(s.ui),tag+' false all-clear')
    if (s.stage === 'unpack') test(s.ui.includes(labels.head),tag+' hidden G01 obligation')
  }
  const refine = () => page.locator('.panel.l [data-pending="head"]').getByRole('button',{name:'Уточнить: '+labels.head,exact:true})
  async function resolveAndUndo(action,prior) {
    const found = action==='found'
    await refine().click()
    await modal().getByRole('button',{name:found?'Нашлась, указать место':'Не нашлось',exact:true}).click()
    if (found) await modal().getByRole('button',{name:/^На своё место: .*Полка 03/}).click()
    await modal().waitFor({state:'hidden'})
    const result = await capture(action,true)
    const e = result.delta[0]
    test(result.delta.length===1 && e.item==='head' && e.trip==='demo-trip' &&
      e.origin===prior.inbound.id,action+' must reference only the original G01 omission')
    if (found) {
      test(e?.kind==='seen' && e.place===expected.head && result.head.event===e.id &&
        result.places.head===expected.head && !result.ends.length && !result.obligations.length,
        'explicit G01 home sighting must resolve the original pending obligation')
    } else {
      test(e?.kind==='trip.settle' && e.as==='lost' && e.leg==='back' &&
        result.ends.length===1 && result.ends[0].item==='head' && result.ends[0].as==='lost' &&
        result.ends[0].origin===e.id && !result.ends[0].pending && !result.ends[0].legacy &&
        result.obligations.length===1 && !result.obligations[0].pending &&
        result.obligations[0].text.includes('Не нашлось') && !result.back.ready &&
        result.back.settled.some(x=>x.item==='head' && x.as==='lost' && x.open),
        'explicit loss must stay an open loss distinct from a pending check')
    }
    test(!result.unpack.some(u=>u.item==='head') && !result.back.packed.includes('head'),
      action+' must not alter what travelled')
    if (!e || result.delta.length!==1) throw Error('No single safe resolution to undo')
    // Menu undo stays accessible even after the toast expires during a slow screenshot.
    await button('Меню').click()
    await modal().getByRole('button',{name:/^Отменить последнее/}).click()
    await modal().waitFor({state:'hidden'})
    await refine().waitFor()
    const undone = await capture(action+'-undone')
    test(undone.delta.length===1 && undone.delta[0].kind==='void' && undone.delta[0].of===e.id,
      action+' undo must void only the selected resolution')
    for (const [when,state] of [['immediate',undone],['reloaded',await reload(action+'-undone-reloaded')]]) {
      test(state.stage==='unpack' && eq(state.home,prior.home) && eq(state.ends,prior.ends) &&
        eq(state.head,prior.head) && eq(state.back,prior.back) && eq(state.places,prior.places),
        action+' undo must restore the previous home state')
      verifyUnchecked(state,action+' undo '+when)
    }
  }
  function verifyPut(s,tag) {
    test(s.unpack.length===12 && s.unpack.every(u=>u.put),tag+' not all 12 put away')
    test(units.every(id=>expected[id] && s.places[id]===expected[id]),tag+' wrong home')
    test(!s.ends.length,tag+' open obligations')
  }
  try {
    const origin = 'http://127.0.0.1:'+server.address().port
    await context.route('**/*',route=>{
      const url = new URL(route.request().url())
      if (url.origin === origin) return route.continue()
      r.blocked.push(url.origin)
      return route.abort()
    })
    page = await context.newPage()
    page.setDefaultTimeout(15000)
    page.on('pageerror',e=>r.errors.push(e.message))
    page.on('console',m=>{ if(m.type()==='error') r.errors.push(m.text()) })
    page.on('response',v=>{ if(v.status()>=400) r.errors.push(v.status()+' '+v.url()) })
    await page.goto(origin+'/web/'+(mode==='flat'?'?flat':''))
    await page.waitForSelector(mode==='3d'?'.stage canvas':'.plan2d')
    r.renderer = await page.evaluate(()=>{
      const canvas = window.v?.canvas || document.createElement('canvas')
      const gl = canvas.getContext('webgl2'), ext = gl?.getExtension('WEBGL_debug_renderer_info')
      return {source:window.v?.canvas?'scene':'capability only',webgl2:!!gl,
        renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null}
    })
    if (mode==='no-webgl') test(!r.renderer.webgl2,'WebGL2 still available')
    await page.getByRole('tab',{name:/Сборы/}).click()
    const start = await capture('start')
    if (start.stage!=='pack' || !sameIds(start.active.missing,units)) throw Error('Expected a fresh 12-unit demo')
    expected = start.expected
    labels = start.labels
    for (const id of units) await pack(id)
    await button('Выезжаем').click()
    await page.locator('.steps .now:has-text("Обратно")').waitFor()
    const out = await capture('out')
    frozen = out.out
    test(sameIds(frozen?.took,units) && !frozen.without.length,'outbound must freeze 12')
    test(!out.back.ready && sameIds(out.back.missing,units),'return reused outbound checks')
    for (const id of others) await pack(id)
    const pending = await capture('pending')
    test(!pending.back.ready && sameIds(pending.back.missing,['head']),'stand should leave G01 unchecked')
    if (!clean) {
      const warning = button('Не проверено: 1. Уехать без них…')
      await warning.click()
      await modal().waitFor()
      const open = await capture('warning',true)
      test(open.modal.includes(labels.head) && /нельзя забыть/i.test(open.modal),'G01 critical warning missing')
      test(open.modal.includes('Непроверенные вещи останутся в списке до уточнения.'),'missing uncertainty explanation')
      const beforeCancel = last
      await modal().getByText('Вернуться к сборам',{exact:true}).click()
      await modal().waitFor({state:'hidden'})
      const cancel = await capture('cancel')
      test(!open.delta.length && eq(beforeCancel,last) && eq(cancel.back,pending.back),'warning or cancellation changed records')
      await warning.click()
      await modal().getByRole('button',{name:'Выехать',exact:true}).click()
    } else {
      await pack('head')
      const full = await capture('checked')
      test(full.back.ready && sameIds(full.back.packed,units),'all 12 must be checked')
      await button('Едем домой').click()
    }
    await button('Я дома').waitFor()
    const road = await capture('road',true)
    test(road.stage==='road' && sameIds(road.inbound?.took,clean?units:others) &&
      sameIds(road.inbound?.without,clean?[]:['head']),'incorrect return snapshot')
    test(road.delta.filter(e=>e.kind==='trip.depart' && e.leg==='back').length===1,'expected one return departure')
    test(!road.delta.some(e=>e.kind==='trip.settle'),'automatic settlement on departure')
    returning = road.inbound
    test(road.delta.length===1 && road.delta[0].id===returning?.id &&
      road.delta[0].pendingVersion===1 && returning?.pendingVersion===1,
      'expected one versioned return event')
    if (!clean) verifyUnchecked(road,'road')
    await button('Я дома').click()
    await page.locator('.steps .now:has-text("Разобрать")').waitFor()
    const home = await capture('home',true)
    test(home.stage==='unpack' && home.home && !home.closed,'home event missing or closed early')
    const again = await reload('home-reloaded')
    test(again.stage==='unpack' && eq(home.home,again.home) && eq(home.inbound,again.inbound),'return changed on reload')
    if (!clean) {
      verifyUnchecked(home,'home')
      verifyUnchecked(again,'home-reloaded')
      await refine().scrollIntoViewIfNeeded()
      await shot('obligation')
      await refine().click()
      await modal().getByRole('button',{name:'Отмена',exact:true}).click()
      await modal().waitFor({state:'hidden'})
      const untouched = await capture('resolve-cancel')
      test(!untouched.delta.length && eq(untouched.ends,again.ends),'cancelled resolution changed obligation')
      await resolveAndUndo('found',again)
      await resolveAndUndo('lost',again)
    } else {
      test(sameIds(again.unpack.filter(u=>!u.put).map(u=>u.item),units),'unpack must start with all 12')
      for (const id of units) {
        const row = page.locator('.panel.l button.row').filter({has:page.getByText(labels[id],{exact:true})})
        await row.click()
        await row.waitFor({state:'detached'})
      }
      await button('Закрыть поездку').waitFor()
      const empty = await capture('empty',true)
      verifyPut(empty,'empty')
      test(sameIds(empty.delta.filter(e=>e.kind==='seen' && e.place===expected[e.item]).map(e=>e.item),units),'expected 12 explicit home reports')
      await button('Закрыть поездку').click()
      await page.locator('.panel.l').getByText('Поездок пока нет',{exact:true}).waitFor()
      const done = await capture('closed')
      const closed = await reload('closed-reloaded')
      test(done.stage==='closed' && done.closed && done.delta.filter(e=>e.kind==='trip.close').length===1,'close failed')
      test(closed.stage==='closed' && eq(done.closed,closed.closed) && eq(home.home,closed.home) &&
        eq(road.inbound,closed.inbound),'home or closure changed on reload')
      verifyPut(closed,'closed-reloaded')
    }
  } catch (error) {
    r.interrupted = {kind:error.name,message:error.stack}
    if (page) await shot('interrupted').catch(()=>{})
  } finally {
    await context.close()
    r.result = r.interrupted?'INCOMPLETE':r.failures.length?'FAIL':r.errors.length || r.blocked.length?'CONSOLE_OR_NETWORK':'PASS'
    if (r.result!=='PASS') process.exitCode=1
    save()
    console.log(name,r.result,r.failures,r.errors.length,r.interrupted?.message || '')
  }
}
async function main() {
  save()
  if (report.commit!==report.expected || report.status) throw Error('Expected clean product pin '+report.expected)
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
  const browser = await chromium.launch({headless:true,channel:'chrome',args:mode==='no-webgl'?['--disable-webgl']:[]})
  try {
    report.chrome = browser.version()
    for (const name of selection==='both'?['unchecked','clean']:[selection]) await run(browser,name)
  } finally { await browser.close() }
}
main().catch(error=>{report.fatal=error.stack; console.error(error); process.exitCode=1}).finally(()=>{
  server.close()
  server.closeAllConnections()
  report.finished = new Date().toISOString()
  save()
})
