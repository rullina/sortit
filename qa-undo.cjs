// node undo.cjs SNAPSHOT EVIDENCE_DIRECTORY
'use strict'
const fs = require('node:fs'), path = require('node:path'), http = require('node:http')
const { createHash } = require('node:crypto')
const root = fs.realpathSync(process.argv[2]), out = path.resolve(process.argv[3])
if (fs.existsSync(path.join(root,'.git'))) throw Error('Use a static snapshot')
const pw = require.resolve('playwright/package.json',{paths:[__dirname,path.join(path.dirname(process.execPath),'node_modules/@playwright/cli')]})
const {chromium} = require(path.dirname(pw))
const fixture = JSON.parse(fs.readFileSync(path.join(root,'contracts/v1/room-trip.json')))
const phrase = fixture.events.find(e=>e.id==='obs2').utterance
if(!fixture.synthetic || !phrase) throw Error('Expected synthetic v1 fixture')
fs.mkdirSync(out,{recursive:true})
const report = {utc:new Date().toISOString(),root,node:process.version,playwright:require(pw).version,mode:'flat',cases:[],sha256:{}}
for(const file of ['web/app.js','web/store.js','web/cloud.js']) report.sha256[file]=createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex')
const record = ()=>fs.writeFileSync(path.join(out,'undo.json'),JSON.stringify(report,null,2))
const mime = {'.js':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.html':'text/html','.svg':'image/svg+xml','.png':'image/png'}
const server = http.createServer((req,res)=>{
  const rel = new URL(req.url,'http://127.0.0.1').pathname
  const file = path.resolve(root,'.'+rel+(rel.endsWith('/')?'index.html':''))
  if(req.method!=='GET'||!/^\/(web|scene|inventory|capture|care|equipment|packing|trips)\//.test(rel)||!mime[path.extname(file)]||!fs.existsSync(file)||!fs.realpathSync(file).startsWith(root+path.sep)){
    res.writeHead(404);return res.end()
  }
  res.writeHead(200,{'Content-Type':mime[path.extname(file)],'Cache-Control':'no-store'})
  fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res)
})
const inspect = p=>p.evaluate(async()=>{
  const {project,locate}=await import('../inventory/index.js')
  const key=Object.keys(localStorage).find(k=>k.startsWith('sortit.log.v1')&&!k.endsWith('.here'))
  const saved=key&&JSON.parse(localStorage.getItem(key))
  const summary=(events,inv)=>({place:locate(inv,'head')?.place,events:events.filter(e=>!e.id.startsWith('seed-')).map(({id,kind,item,place,of})=>({id,kind,item,place,of}))})
  const toast=document.querySelector('.toast')
  return {live:summary(sortit.log,sortit.view.inv),disk:saved&&summary(saved.events,project(saved.events)),gen:sortit.gen,diskGen:saved?.gen,trouble:sortit.trouble,toast:toast?.innerText,css:toast?.className,warning:!!toast?.classList.contains('bad')}
})
async function run(browser,quota){
  const name=quota?'quota':'control', r={name,errors:[]}
  report.cases.push(r)
  const ctx=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce',serviceWorkers:'block'})
  const p=await ctx.newPage()
  p.setDefaultTimeout(8000)
  p.on('pageerror',e=>r.errors.push(e.message))
  const shot=stage=>p.screenshot({path:path.join(out,name+'-'+stage+'.png')})
  try{
    await ctx.route('**/*',route=>route.request().url().startsWith(report.origin+'/')?route.continue():route.abort())
    await p.goto(report.origin+'/web/?flat')
    await p.waitForSelector('.tabs')
    r.initial=await inspect(p)
    await p.fill('#command',phrase)
    await p.waitForSelector('.answers')
    await p.press('#command','Enter')
    const undo=p.locator('.toast button:not(.mini)')
    await undo.waitFor()
    r.moved=await inspect(p)
    if(quota) r.quota=await p.evaluate(()=>{
      let lo=0,hi=8*1024*1024,errors=0
      while(hi-lo>1){
        const n=(lo+hi)>>1
        try{localStorage.setItem('qa-fill','a'.repeat(n));lo=n}
        catch(e){if(e.name!=='QuotaExceededError')throw e;errors++;hi=n}
      }
      return {padding:lo,errors}
    })
    await undo.click()
    await undo.waitFor({state:'detached'})
    r.undo=await inspect(p)
    await shot('undo')
    await p.reload()
    await p.waitForSelector('.tabs')
    r.reopened=await inspect(p)
    await shot('reload')
    const {initial:i,moved:m,undo:u,reopened:v}=r
    const move=m.disk?.events.find(e=>e.kind==='seen'&&e.item==='head'&&e.place==='cab')
    const reverted=x=>x?.place==='s03'&&x.events.some(e=>e.kind==='void'&&e.of===move?.id)
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
    r.checks={
      initial:i.live.place==='s03',
      saved:!!move&&m.live.place==='cab'&&!m.trouble&&same(m.live,m.disk)&&m.gen===m.diskGen,
      quotaReached:!quota||r.quota.errors>0,
      undoLive:reverted(u.live),
      receipt:quota?u.trouble==='write'&&u.warning&&!!u.toast:!u.trouble&&!u.warning&&!!u.toast,
      durable:quota?same(u.disk,m.disk):reverted(u.disk)&&same(u.live,u.disk),
      reload:same(v.disk,u.disk)&&same(v.live,u.disk)&&v.gen===m.gen&&v.diskGen===m.gen,
      clean:r.errors.length===0
    }
    r.pass=Object.values(r.checks).every(Boolean)
  }catch(e){r.harnessError=String(e.stack);await shot('error').catch(()=>{})}
  finally{record();await ctx.close()}
}
async function main(){
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
  report.origin='http://127.0.0.1:'+server.address().port
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    report.chrome=browser.version()
    for(const quota of [false,true]) await run(browser,quota)
    report.passed=report.cases.filter(c=>c.pass).length
    console.log(JSON.stringify(report.cases.map(({name,checks,harnessError})=>({name,checks,harnessError}))))
    process.exitCode=report.cases.some(c=>c.harnessError)?2:report.passed===2?0:1
  }finally{await browser.close()}
}
main().catch(e=>{report.error=String(e.stack);console.error(e);process.exitCode=2}).finally(()=>{server.close();record()})

