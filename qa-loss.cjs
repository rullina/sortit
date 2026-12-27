// Desktop-only synthetic loss probes. Pass repository root and a private evidence folder.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http')
const { chromium } = require('playwright')
const root = path.resolve(process.argv[2]), out = path.resolve(process.argv[3])
const fixture = JSON.parse(fs.readFileSync(path.join(root,'contracts/v1/room-trip.json'))).events[1]
const types = {'.js':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.html':'text/html'}
const server = http.createServer((req,res)=>{
  const url = new URL(req.url,'http://127.0.0.1')
  const file = path.resolve(root,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''))
  if (!file.startsWith(root+path.sep)||!types[path.extname(file)]||!fs.existsSync(file)) {res.writeHead(404);return res.end()}
  res.writeHead(200,{'content-type':types[path.extname(file)]});fs.createReadStream(file).pipe(res)
})
const notes = (name,x)=>{console.log(name,JSON.stringify(x));fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(x,null,2))}
const shot = (p,name)=>p.screenshot({path:path.join(out,name+'.png')})
const ready = p=>p.waitForSelector('.tabs')
const refresh = async p=>{await p.reload();await ready(p)}
const data = async p=>{await p.click('header button.iconbtn.glass');await p.locator('.modal button.row').last().click();await p.waitForSelector('.modal input[type=file]',{state:'attached'})}
const phrase = async p=>{await p.fill('#command',fixture.utterance);await p.waitForSelector('.answers');await p.press('#command','Enter');await p.waitForSelector('.toast')}
const inspect = p=>p.evaluate(async()=>{
  const {locate}=await import('../inventory/index.js')
  const summary = a=>a.filter(e=>!e.id.startsWith('seed-')).map(e=>[e.id,e.kind,e.item,e.place])
  const state={live:summary(sortit.log),gen:sortit.gen,head:locate(sortit.view.inv,'head')?.place??null,trouble:sortit.trouble,toast:document.querySelector('.toast')?.innerText,css:document.querySelector('.toast')?.className}
  try {
    const key=Object.keys(localStorage).find(k=>k.startsWith('sortit.log.v1')&&!k.endsWith('.here'))
    const saved=JSON.parse(localStorage.getItem(key))
    state.durable=summary(saved.events);state.durableGen=saved.gen;state.keys=Object.keys(localStorage)
  } catch(e){state.storageError=e.name}
  return state
})
const fillQuota = p=>p.evaluate(()=>{
  let left=0,right=6*1024*1024,error
  while(right-left>1){let n=(left+right)>>1;try{localStorage.setItem('qa-fill','a'.repeat(n));left=n}catch(e){if(e.name!=='QuotaExceededError')throw e;error=e.name;right=n}}
  return {paddingChars:left,error}
})
async function probe(){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const url='http://127.0.0.1:'+server.address().port+'/web/?flat'
  const browser=await chromium.launch({channel:'chrome',headless:true})
  const open=async ctx=>{const p=await ctx.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>console.warn(e.message));await p.goto(url);await ready(p);return p}
  const context=async()=>{const ctx=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});await ctx.route('**/*',r=>r.request().url().startsWith(new URL(url).origin+'/')?r.continue():r.abort());return ctx}
  try{
    const c=await context(), p=await open(c)
    notes('env',{url,chrome:browser.version(),node:process.version,playwright:require('playwright/package.json').version,utc:new Date().toISOString(),path:'flat',rendererProbe:await p.evaluate(()=>{const gl=document.createElement('canvas').getContext('webgl'),ext=gl?.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null})})
    await phrase(p)
    const before=await inspect(p)
    const backup=await p.evaluate(()=>sortit.export())
    const quota=await fillQuota(p)
    await data(p)
    await p.locator('.modal button.row').nth(-4).click()
    await p.click('.modal button.main');await p.waitForSelector('.toast')
    const cleaned=await inspect(p)
    await shot(p,'quota-clean');await refresh(p)
    notes('quota-clean',{before,quota,cleaned,reopened:await inspect(p)})
    await data(p);await shot(p,'quota-recovery-menu');await c.close()
    const d=await context(), q=await open(d)
    const full=await fillQuota(q);await phrase(q)
    const ordinary=await inspect(q);await shot(q,'quota-ordinary')
    await refresh(q)
    const original=await inspect(q)
    await data(q)
    await q.locator('.modal input[type=file]').first().setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(backup)})
    await q.click('.modal button.main');await q.waitForSelector('.toast')
    const imported=await inspect(q);await shot(q,'quota-import');await refresh(q)
    notes('quota-import',{full,ordinary,original,imported,reopened:await inspect(q)})
    await d.close()
    const e=await context()
    await e.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('QA storage denied','SecurityError')}}))
    const r=await open(e);await phrase(r);const denied=await inspect(r);await shot(r,'blocked');await refresh(r)
    notes('blocked',{denied,reopened:await inspect(r)});await e.close()
    for (const mode of ['sequential','concurrent']) {
      const f=await context(),a=await open(f),b=await open(f)
      const send=(p,item,place)=>p.evaluate(({item,place})=>{const x=sortit.send({kind:'seen',item,place});return {saved:x.saved,id:x.ids?.[0],ok:x.ok}}, {item,place})
      const attempts=[]
      for(let i=0;i<(mode==='sequential'?1:15);i++){
        const pair=mode==='sequential'?[await send(a,'head','cab'),await send(b,'cam','desk')]:await Promise.all([send(a,'head','cab'),send(b,'cam','desk')])
        attempts.push(...pair)
        await a.waitForTimeout(80)
        const disk=(await inspect(a)).durable.map(x=>x[0])
        if(attempts.some(x=>!disk.includes(x.id)))break
      }
      await a.waitForTimeout(500)
      const first=await inspect(a),second=await inspect(b)
      await a.close();await b.close();const fresh=await open(f),reopened=await inspect(fresh)
      notes(mode,{attempts,first,second,reopened,lost:attempts.filter(x=>x.saved&&!reopened.live.some(y=>x.id===y[0]))})
      await f.close()
    }
    const secondText=fs.readFileSync(path.join(root,'web/store.test.js'),'utf8').match(/\['([^']+)', 'cam', 'desk'\]/)[1]
    for(let i=1;i<=8;i++){
      const ctx=await context(),a=await open(ctx),b=await open(ctx)
      await Promise.all([a.fill('#command',fixture.utterance),b.fill('#command',secondText)])
      await Promise.all([a.waitForSelector('.answers'),b.waitForSelector('.answers')])
      await Promise.all([a.evaluate(()=>document.querySelector('#command').form.requestSubmit()),b.evaluate(()=>document.querySelector('#command').form.requestSubmit())])
      await Promise.all([a.waitForSelector('.toast'),b.waitForSelector('.toast')])
      await a.waitForTimeout(350)
      const first=await inspect(a),second=await inspect(b)
      if(first.durable.length!==2){
        await shot(a,'tab-a');await shot(b,'tab-b')
      }
      await a.close();await b.close()
      const fresh=await open(ctx),reopened=await inspect(fresh)
      const lost=reopened.live.length!==2
      notes('ui-tabs-'+i,{first,second,reopened,lost})
      if(lost)await shot(fresh,'fresh-tab')
      await ctx.close()
      if(lost)break
    }
  } finally {await browser.close()}
}
probe().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())

