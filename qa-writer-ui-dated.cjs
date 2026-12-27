// node dated.cjs BUNDLE NEW_OUTPUT [both|file|http] [both|denied|missing|pairs] [all|fresh|existing|malformed|prior]
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),http=require('node:http')
const {pathToFileURL}=require('node:url'),{createHash}=require('node:crypto')
const pw=require.resolve('playwright/package.json',{paths:[__dirname,path.join(path.dirname(process.execPath),'node_modules/@playwright/cli')]})
const {chromium}=require(path.dirname(pw))
const [folder,outDir,protocol='both',failure='both',state='all']=process.argv.slice(2)
const matrix=(s,all,choices)=>{assert(s===all||choices.includes(s),s);return s===all?choices:[s]}
const modes=matrix(protocol,'both',['file','http'])
const pairs=failure==='pairs'
const locks=pairs?[]:matrix(failure,'both',['denied','missing'])
const cases=matrix(state,'all',['fresh','existing','malformed','prior'])
const root=fs.realpathSync(folder),out=path.resolve(outDir)
const at=f=>path.join(root,f),read=f=>fs.readFileSync(at(f),'utf8')
const local=f=>pathToFileURL(at(f)).href
const digest=b=>createHash('sha256').update(b).digest('hex')
const fixture=JSON.parse(read('src/contracts/v1/room-trip.json'))
const layout=JSON.parse(read('src/scene/layouts/demo.json'))
assert(fixture.synthetic&&layout.synthetic&&!fs.existsSync(at('served/home/home.js')))
const key='sortit.log.v1'+(layout.id?'.'+layout.id:'')
const phrase=fixture.events.find(e=>e.id==='obs2').utterance
const app=read('src/web/app.js')
const match=re=>{const hit=app.match(re);assert.ok(hit,'Review changed localized selector '+re);return hit[1]}
const warning=match(/'writer-unavailable':\s*'([^']+)'/)
const starter=match(/<p role="alert">([^<]+)<\/p>/)
const snapshot=match(/<p>([^<]+)<\/p>\s*<textarea rows="8" readOnly/).split('} ').at(-1)
const fallbackText=match(/: `[^\n]*?\$\{stamp\}\. ([^`]+)`/)
const rawDisclosure=match(/<p>[^<]*?\$\{snapshot\.stamp\} ([^<]+)<\/p>/)
const report={utc:new Date().toISOString(),pins:read('pins.log').trim().split(/\s+/),root,
  node:process.version,playwright:require(pw).version,flat:true,hashes:{},expected:pairs?modes.length+Number(modes.includes('file')):modes.length*locks.length*cases.length,rows:[]}
for(const f of ['Sortit.html','served/index.html','served/web/app.js','served/web/store.js','src/web/app.js','src/web/store.js']){
  report.hashes[f]=digest(fs.readFileSync(at(f)))
}
for(const f of ['web/app.js','web/store.js']) assert.equal(report.hashes['served/'+f],report.hashes['src/'+f])
assert(!fs.existsSync(out),'Use a new output directory')
fs.mkdirSync(out,{recursive:true})
function save(){fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2))}
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png'}
const served=fs.realpathSync(at('served'))
let origin
const server=http.createServer((req,res)=>{
  try{
    const rel=new URL(req.url,origin).pathname,file=path.resolve(served,'.'+rel)
    const type=mime[path.extname(file)]
    if(req.method!=='GET'||!type||!/^\/(?:index\.html|(?:web|scene|inventory|capture|care|equipment|trips|packing)\/[\w./-]+)$/.test(rel)
       ||!fs.realpathSync(file).startsWith(served+path.sep)) throw Error()
    res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'})
    fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res)
  }catch{res.writeHead(404);res.end()}
})
const short=e=>String(e).replace(/(?:file|data|blob):\S+/g,'[local]').slice(0,500)

// Only the first document injects data and lock failure. Native Web Locks handle the explicit reader-menu reload.
function init({entries,mode,key}){
  if(!['file:','http:'].includes(location.protocol)||window!==top)return
  const writer=sessionStorage.getItem('qa-next')==='native'
  const q=window.__qa={writer,secure:isSecureContext,native:typeof navigator.locks?.request==='function',
    requests:[],writes:[],photo:[],provider:[],notices:[]}
  if(!writer){
    for(const [k,v] of Object.entries(entries)) localStorage.setItem(k,v)
    Object.defineProperty(navigator,'locks',{configurable:true,value:mode==='missing'?undefined:{
      request(key){q.requests.push(key);return Promise.reject(new DOMException('Synthetic lock denial','SecurityError'))}
    }})
  }
  const get=Storage.prototype.getItem
  Storage.prototype.getItem=function(k){
    if(this===localStorage&&k===key)q.firstRead??=Date.now()
    return get.call(this,k)
  }
  q.available=typeof navigator.locks?.request==='function'
  for(const method of ['setItem','removeItem','clear']){
    const original=Storage.prototype[method]
    Storage.prototype[method]=function(...args){
      if(this===localStorage)q.writes.push([method,args[0]])
      return original.apply(this,args)
    }
  }
  const original=IDBFactory.prototype.open
  IDBFactory.prototype.open=function(...args){q.photo.push(args[0]);return original.apply(this,args)}
  // Keep downloads native on writer reload after recording the simulated provider startup.
  window.claude={use:async name=>{q.provider.push(name);return null}}
  let lastToast=null
  const track=()=>{
    const toast=document.querySelector('.toast')
    if(toast&&toast!==lastToast)q.notices.push({text:toast.textContent,bad:toast.classList.contains('bad')})
    lastToast=toast
  }
  new MutationObserver(track).observe(document,{childList:true,subtree:true,characterData:true})
}
// Compare independently observed read time and the displayed full and short times.
// A single request can cross a second boundary. The copy timestamp, when present, is exact.
function visibleDate(iso){
  const q=window.__qa
  const badge=document.querySelector('header.top .btn.soft.small')
  const small=badge?.querySelector('small')
  const modal=document.querySelector('.modal')
  const clean=s=>s?.replace(/\s+/g,' ').trim()??''
  const text=clean(modal?.innerText), title=clean(badge?.title), short=clean(small?.innerText)
  const epoch=iso?Date.parse(iso):q?.firstRead
  const timely=Number.isFinite(epoch)&&(!q||Math.abs(q.firstRead-epoch)<1000)
  const stamps=timely?(iso?[epoch]:[epoch,epoch-999]).map(t=>{
    const format=timeStyle=>clean(new Date(t).toLocaleString('ru-RU',{dateStyle:'short',timeStyle}))
    return {short:format('short'),long:format('long')}
  }):[]
  const visible=!!small?.getClientRects().length&&getComputedStyle(small).visibility!=='hidden'
  const matches=visible&&stamps.some(stamp=>stamp.short===short&&text.includes(stamp.long)&&title.includes(stamp.long))
  return {short,title,iso,timely,visible,matches}
}
async function rawCheck(page,menu,invalid){
  const anchor=menu.locator('a[href="#"]')
  if(await anchor.count()!==1)return {matches:false}
  const disclosure=(await menu.innerText()).includes(rawDisclosure)
  const [d]=await Promise.all([page.waitForEvent('download'),anchor.click()])
  const bytes=fs.readFileSync(await d.path())
  const filename=d.suggestedFilename()
  await d.delete()
  const fileTime=filename.match(/^sortit-raw-(\d{4}-\d\d-\d\dT\d\d)-(\d\d)-(\d\d\.\d{3}Z)\.txt$/)
  const iso=fileTime&&fileTime.slice(1).join(':')
  const date=await page.evaluate(visibleDate,iso)
  return {filename,sha256:digest(bytes),length:bytes.length,disclosure,date,
    matches:!!iso&&date.matches&&disclosure&&bytes.equals(Buffer.from(invalid,'utf8'))}
}
function inspect(){
  const s=window.sortit
  return {trace:window.__qa,reason:s.lockReason,reader:s.readOnly,fresh:s.fresh,trouble:s.trouble,
    events:s.log,gen:s.gen,storage:Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)]))}
}
function summary(x){
  const {storage,events,...rest}=x
  return {...rest,count:events.length,syntheticMarker:events.some(e=>e.id==='qa-existing'),
    hashes:Object.fromEntries(Object.entries(storage).map(([k,v])=>[k,digest(v)]))}
}
async function probe(browser,proto,mode,kind,valid){
  const name=[proto,mode,kind].join('-'),timing=Date.now()
  const r={name,utc:new Date().toISOString(),checks:{},errors:[],console:[],blocked:[],requestsFailed:[]}
  report.rows.push(r)
  const expect=(title,value)=>{r.checks[title]=!!value}
  const malformed=['malformed','prior'].includes(kind),existing=kind==='existing'
  const invalid=' \r\n{"format":"sortit-log","version":1,"events":[{"id":"qa-raw-sentinel"\r\n \t'
  const entries={}
  if(kind!=='fresh'){
    entries[key]=existing?JSON.stringify(valid):invalid
    entries[key+'.here']=JSON.stringify(JSON.stringify({...valid,gen:'qa-previous',events:[...valid.events.slice(0,-1),{id:'qa-previous',kind:'item.add',item:'qa-previous',label:'Prior marker'}]}))
    entries[key.replace('log','variant')]='{}'
    entries[key.replace('log','finish')]='{}'
    if(kind==='prior') entries[key+'.broken']='prior untouched bytes'
  }
  r.input=Object.fromEntries(Object.entries(entries).map(([k,v])=>[k,digest(v)]))
  const target=proto==='file'?local('Sortit.html'):origin+'/index.html'
  const ctx=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce',serviceWorkers:'block',acceptDownloads:true,offline:proto==='file'})
  const p=await ctx.newPage()
  p.setDefaultTimeout(13000)
  const shot=stage=>p.screenshot({path:path.join(out,name+'-'+stage+'.png')})
  const ready=async()=>{await p.locator('.tabs').waitFor();await p.waitForFunction(()=>!!window.sortit&&!!window.__qa)}
  const menu=p.locator('.modal')
  const header=p.locator('header.top .btn.soft.small').first()
  try{
    await ctx.route('**/*',route=>{
      const url=route.request().url()
      if((proto==='http'&&url.startsWith(origin+'/'))||(proto==='file'&&url.split('?')[0]===target)||/^(blob|data):/.test(url))return route.continue()
      r.blocked.push(route.request().resourceType());return route.abort()
    })
    p.on('pageerror',e=>r.errors.push(short(e.message)))
    p.on('console',msg=>{if(msg.type()==='error')r.console.push(short(msg.text()))})
    p.on('requestfailed',req=>r.requestsFailed.push([req.resourceType(),short(req.url()),req.failure()?.errorText]))
    await p.addInitScript(init,{entries,mode,key})
    r.stage='denied startup'
    await p.goto(target+'?flat',{waitUntil:'domcontentloaded'})
    await ready()
    const before=await p.evaluate(inspect)
    r.reader=summary(before)
    expect('readerUnavailable',before.reader&&before.reason==='writer-unavailable'&&!before.trace.writer)
    expect('denialInjected',mode==='missing'?!before.trace.available&&before.trace.requests.length===0:before.trace.requests.includes(key))
    expect('correctData',existing?(!before.fresh&&JSON.stringify(before.events)===JSON.stringify(valid.events)):
      before.fresh&&before.events.length&&before.events.every(e=>e.id.startsWith('seed-')))
    expect('badge',await header.isVisible()&&(await header.getAttribute('title'))?.includes(warning))
    r.stage='reader refusal'
    await p.waitForFunction(()=>window.__qa.notices.length>0)
    await p.locator('.toast button.mini').click()
    await p.locator('#command').fill(phrase)
    await p.locator('.answers').waitFor()
    await p.locator('#command').press('Enter')
    await p.locator('.toast').waitFor()
    const b=await p.evaluate(inspect)
    r.refusal=b.trace.notices
    expect('startupSignal',b.trace.notices.some(n=>n.bad&&n.text.includes(warning)&&(existing||n.text.includes(fallbackText))))
    expect('commandRefused',b.trace.notices.length>=2&&b.trace.notices.at(-1).bad&&b.trace.notices.at(-1).text.includes(warning))
    await shot('refusal')
    r.stage='reader snapshot'
    await header.click()
    await menu.waitFor()
    r.readerMenu=await menu.innerText()
    expect('menuExplanation',r.readerMenu.includes(warning))
    const text=menu.locator('textarea')
    const value=await text.count()?await text.first().inputValue():null
    let exported
    if(value)try{exported=JSON.parse(value)}catch{}
    r.datedSnapshot=await p.evaluate(visibleDate,exported?.exported??null)
    expect('snapshotDate',r.datedSnapshot.matches&&(!existing||!!exported?.exported))
    expect('snapshotOrStarter',existing?
      r.readerMenu.includes(snapshot)&&await text.first().getAttribute('readonly')!==null&&exported?.format==='sortit-log'&&exported.version===1&&
      !exported.photos&&JSON.stringify(exported.events)===JSON.stringify(valid.events)
      :r.readerMenu.includes(starter)&&value===null)
    expect('menuNoFiles',await menu.locator('input[type=file]').count()===0)
    await shot('snapshot')
    if(malformed){
      r.stage='opening raw download'
      r.openingRaw=await rawCheck(p,menu,invalid)
      expect('rawAtOpen',r.openingRaw.matches)
    }else expect('noSpuriousRaw',await menu.locator('a[href="#"]').count()===0)
    const after=await p.evaluate(inspect)
    r.after=summary(after)
    expect('noReaderWrites',!after.trace.writes.length&&Object.keys(after.storage).length===Object.keys(entries).length&&
      Object.entries(entries).every(([k,v])=>after.storage[k]===v)&&JSON.stringify(after.events)===JSON.stringify(before.events))
    expect('readerNoPhotoOrProvider',!after.trace.photo.length&&!after.trace.provider.length)
    save()
    r.stage='native writer reload'
    await p.evaluate(()=>sessionStorage.setItem('qa-next','native'))
    await Promise.all([p.waitForEvent('domcontentloaded'),menu.locator('button').last().click()])
    await ready()
    await p.waitForFunction(()=>window.__qa?.writer)
    const writer=await p.evaluate(inspect)
    r.writer=summary(writer)
    expect('nativeOwnership',writer.trace.secure&&writer.trace.native&&(malformed?
      writer.reader&&writer.reason==='writer-unavailable':!writer.reader&&!writer.reason))
    expect('previousRecoveryIntact',writer.storage[key+'.here']===entries[key+'.here'])
    if(malformed){
      r.stage='damaged primary'
      expect('malformedIsolated',writer.storage[key]===invalid&&writer.storage[key+'.broken']===(entries[key+'.broken']??invalid)&&
        writer.trouble==='read'&&writer.trace.writes.every(([op,k])=>op==='setItem'&&k===key+'.broken'))
      expect('fallbackNoPhotoOrProvider',!writer.trace.photo.length&&!writer.trace.provider.length)
      await p.waitForFunction(()=>window.__qa.notices.length>0)
      const notices=await p.evaluate(()=>window.__qa.notices)
      r.writerWarnings=notices
      expect('fallbackWarning',notices.some(n=>n.bad&&n.text.includes(fallbackText)))
      if(writer.reader){
        const released=await p.evaluate(key=>navigator.locks?.request(key,{mode:'exclusive',ifAvailable:true},lock=>!!lock),key)
        expect('damagedWriterReleased',released)
        await header.click()
        await menu.waitFor()
        r.reloadMenu=await menu.innerText()
        expect('noFallbackExport',r.reloadMenu.includes(starter)&&await menu.locator('textarea,input[type=file]').count()===0)
        r.stage='reloaded raw download'
        r.reloadedRaw=await rawCheck(p,menu,invalid)
        expect('rawAtReload',r.reloadedRaw.matches)
        const again=await p.evaluate(inspect)
        expect('noDownloadWrites',JSON.stringify(writer.storage)===JSON.stringify(again.storage)&&
          !again.trace.photo.length&&!again.trace.provider.length&&again.trace.writes.length===writer.trace.writes.length)
      }
      await shot('native-fallback')
    }else{
      const live=JSON.parse(writer.storage[key]||'null')
      expect('storedOnReload',!writer.trouble&&live?.gen===writer.gen&&live.events.length&&
        JSON.stringify(live.events)===JSON.stringify(writer.events)&&(!existing||live.events.some(e=>e.id==='qa-existing')))
      expect('positiveInstrumentation',writer.trace.provider.includes('db')&&writer.trace.photo.includes('sortit-photos'))
      if(existing)expect('legacyMigratedOnlyByWriter',live?.events.some(e=>e.kind==='variant.save')&&
        !Object.hasOwn(writer.storage,key.replace('log','variant'))&&!Object.hasOwn(writer.storage,key.replace('log','finish')))
      r.stage='native edit'
      await p.fill('#command',phrase)
      await p.locator('.answers').waitFor()
      await p.locator('#command').press('Enter')
      await p.locator('.toast').waitFor()
      const changed=await p.evaluate(inspect)
      r.changed=summary(changed)
      const last=changed.events.at(-1)
      expect('writerSaved',last.kind==='seen'&&last.item==='head'&&last.place==='cab'&&changed.events.length===writer.events.length+1&&
        JSON.stringify(JSON.parse(changed.storage[key]||'{}').events)===JSON.stringify(changed.events)&&!changed.trouble)
      await shot('native-edit')
    }
    if(!writer.reader){
      r.stage='local backup'
      await p.evaluate(()=>{delete window.claude})
      await p.locator('header.top button.iconbtn.glass').click()
      await menu.locator('button.row').last().click()
      await menu.locator('input[type=file]').first().waitFor({state:'attached'})
      r.dataMenu=await menu.innerText()
      const downloadButton=menu.locator('button.row').first()
      r.downloadLabel=await downloadButton.innerText()
      const [download]=await Promise.all([p.waitForEvent('download'),downloadButton.click()])
      const bytes=fs.readFileSync(await download.path())
      const raw=bytes.toString('utf8')
      let backup
      try{backup=JSON.parse(raw)}catch{}
      const entriesOut=backup?.events
      const starterOnly=!!entriesOut?.length&&entriesOut.every(e=>e.id.startsWith('seed-'))
      r.download={sha256:digest(bytes),eventCount:entriesOut?.length,starterOnly,
        containsRaw:raw.includes('qa-raw-sentinel'),containsExisting:entriesOut?.some(e=>e.id==='qa-existing')}
      await download.delete()
      const final=await p.evaluate(inspect)
      if(malformed){
        expect('rawStillRecoverable',final.storage[key]===invalid&&final.storage[key+'.broken']===(entries[key+'.broken']??invalid)&&final.storage[key+'.here']===entries[key+'.here'])
        expect('backupAvoidsUnlabeledStarter',!starterOnly||r.download.containsRaw||r.dataMenu.includes(starter))
      }else expect('backupMatchesLog',JSON.stringify(entriesOut)===JSON.stringify(final.events))
      if(malformed)await shot('backup')
    }
    r.stage='complete'
  }catch(e){r.executionError=short(e.stack);await shot('error').catch(()=>{})}
  finally{
    await ctx.close()
    expect('cleanRun',!r.errors.length&&!r.console.length&&!r.blocked.length&&!r.requestsFailed.length)
    finish(r,timing)
  }
}
function finish(r,start){
  r.elapsedMs=Date.now()-start
  r.failed=Object.keys(r.checks).filter(k=>!r.checks[k])
  r.status=r.executionError?'incomplete':r.failed.length?'fail':'pass'
  console.log(JSON.stringify({name:r.name,status:r.status,failed:r.failed,stage:r.stage,error:r.executionError}))
  save()
}
// Cooperative writers use the real browser API, without a lock or provider shim.
async function paired(browser,proto,copy){
  const name=proto+(copy?'-two-paths':'-same-path'),start=Date.now()
  const r={name,checks:{},errors:[],blocked:[],reopen:[]}
  report.rows.push(r)
  const check=(k,v)=>r.checks[k]=!!v
  const target=proto==='file'?local('Sortit.html'):origin+'/index.html'
  const duplicate=path.join(out,'second-path.html')
  if(copy){
    fs.copyFileSync(at('Sortit.html'),duplicate,fs.constants.COPYFILE_EXCL)
    r.duplicateDigest=digest(fs.readFileSync(duplicate))
    assert.equal(r.duplicateDigest,report.hashes['Sortit.html'])
  }
  const second=copy?pathToFileURL(duplicate).href:target
  const ctx=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce',serviceWorkers:'block',offline:proto==='file'})
  ctx.setDefaultTimeout(12000)
  const ready=async p=>{await p.locator('.tabs').waitFor();await p.waitForFunction(()=>!!window.sortit)}
  const open=async url=>{
    const p=await ctx.newPage()
    p.on('pageerror',e=>r.errors.push(short(e.message)))
    p.on('console',m=>{if(m.type()==='error')r.errors.push(short(m.text()))})
    await p.goto(url+'?flat',{waitUntil:'domcontentloaded'});await ready(p);return p
  }
  const read=p=>p.evaluate(key=>{
    const s=sortit,ids=log=>log.filter(e=>!e.id.startsWith('seed-')).map(e=>e.id)
    const saved=JSON.parse(localStorage.getItem(key)||'null')
    return {reader:s.readOnly,reason:s.lockReason,gen:s.gen,native:typeof navigator.locks?.request==='function',
      seen:ids(s.log),stored:saved&&ids(saved.events),suppressed:window.qaSuppressed}
  },key)
  const submit=(page,id)=>page.evaluate(id=>{
    const {ok,saved,reason}=sortit.send({kind:'item.add',id,item:id,label:id})
    return {ok,saved,reason}
  },id)
  const header=p=>p.locator('header.top .btn.soft.small').first()
  try{
    await ctx.route('**/*',route=>{
      const url=route.request().url()
      if((proto==='http'&&url.startsWith(origin+'/'))||(proto==='file'&&[target,second].includes(url.split('?')[0]))||/^(blob|data):/.test(url))return route.continue()
      r.blocked.push(route.request().resourceType());return route.abort()
    })
    await ctx.addInitScript(()=>{
      window.qaSuppressed=0
      addEventListener('storage',e=>{window.qaSuppressed++;e.stopImmediatePropagation()},true)
    })
    r.stage='prime A'
    const a=await open(target)
    r.first=await submit(a,'qa-before')
    r.a=await read(a)
    check('firstWriter',r.a.native&&!r.a.reader&&r.first.saved&&r.a.stored.includes('qa-before'))
    r.stage='open B'
    const b=await open(second)
    r.b=await read(b)
    const shared=r.b.stored?.includes('qa-before')
    r.scope={sharedLog:!!shared,sharedLock:r.b.reason==='writer-busy'}
    if(!copy)check('samePathShared',shared&&r.b.reader&&r.b.reason==='writer-busy')
    if(shared)check('sharedLogHasOneWriter',r.b.reader&&r.b.reason==='writer-busy'&&r.b.seen.includes('qa-before'))
    if(r.b.reader){
      await header(b).click()
      await b.locator('.modal').waitFor()
      const text=b.locator('.modal textarea[readonly]')
      if(shared){
        const snapshot=JSON.parse(await text.inputValue())
        r.datedSnapshot=await b.evaluate(visibleDate,snapshot.exported)
        check('snapshotDate',!!snapshot.exported&&r.datedSnapshot.matches)
        check('snapshot',snapshot.events.some(e=>e.id==='qa-before')&&!snapshot.photos)
      }
      await b.screenshot({path:path.join(out,name+'-reader.png')})
      await b.locator('.modal .close').click()
      await b.locator('.modal').waitFor({state:'detached'})
      await b.locator('.toast .mini').click({timeout:1200}).catch(()=>{})
      await b.fill('#command',phrase)
      await b.locator('.answers').waitFor()
      await b.locator('#command').press('Enter')
      await b.locator('.toast.bad').waitFor()
      r.afterRefusal=await read(b)
      check('readerUnaffected',JSON.stringify(r.b.seen)===JSON.stringify(r.afterRefusal.seen)&&JSON.stringify(r.b.stored)===JSON.stringify(r.afterRefusal.stored))
    }else await b.screenshot({path:path.join(out,name+'-other-writer.png')})
    r.stage='close before storage delivery'
    r.last=await Promise.all([submit(a,'qa-first-end'),submit(b,'qa-second-end')])
    await Promise.all([a.close(),b.close()])
    check('writerReceipt',r.last[0].ok&&r.last[0].saved)
    if(r.b.reader)check('readerReceipt',!r.last[1].ok&&!r.last[1].saved&&r.last[1].reason==='writer-busy')
    else check('independentWriter',!shared&&copy&&r.last[1].ok&&r.last[1].saved)
    const reopen=async(url,tag)=>{
      const began=Date.now(),p=await open(url)
      let x=await read(p)
      for(let i=0;;i++){
        r.reopen.push({tag,attempt:i,elapsed:Date.now()-began,...x})
        if(!x.reader||x.reason!=='writer-busy'||i>=3||Date.now()-began>12000)break
        await header(p).click()
        await Promise.all([p.waitForEvent('domcontentloaded'),p.locator('.modal button').last().click()])
        await ready(p);x=await read(p)
      }
      return {p,x}
    }
    r.stage='reopen A'
    const {p,x}=await reopen(target,'A')
    check('writerReturns',!x.reader&&!x.reason)
    check('bothAReceipts',x.seen.includes('qa-before')&&x.seen.includes('qa-first-end')&&(!r.b.reader||!x.seen.includes('qa-second-end')))
    r.retry=await submit(p,'qa-after')
    r.final=await read(p)
    check('newWrite',r.retry.saved&&r.final.stored?.includes('qa-after'))
    await p.screenshot({path:path.join(out,name+'-reopen.png')})
    await p.close()
    if(copy){
      r.stage='reopen second file'
      const other=await reopen(second,'B')
      check('copyScopeStable',shared?other.x.seen.includes('qa-after'):!other.x.seen.includes('qa-after'))
      if(r.last[1].saved)check('secondReceipt',other.x.seen.includes('qa-second-end'))
      await other.p.close()
    }
    r.stage='complete'
  }catch(e){r.executionError=short(e.stack)}
  finally{await ctx.close();check('cleanRun',!r.errors.length&&!r.blocked.length);finish(r,start)}
}
async function main(){
  const {seedEvents}=await import(local('served/web/seed.js'))
  const {default:demo}=await import(local('served/web/demo.js'))
  const valid={format:'sortit-log',version:1,gen:'qa-active',events:[...seedEvents(demo),{id:'qa-existing',kind:'item.add',item:'qa-existing',label:'QA marker'}]}
  if(modes.includes('http')){
    await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
    origin='http://127.0.0.1:'+server.address().port
    report.origin=origin
  }
  const browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true})
  try{
    report.browser=browser.version()
    for(const proto of modes){
      if(pairs){
        await paired(browser,proto,false)
        if(proto==='file')await paired(browser,proto,true)
      }else for(const mode of locks)for(const kind of cases) await probe(browser,proto,mode,kind,valid)
    }
  }finally{await browser.close()}
  const count=status=>report.rows.filter(r=>r.status===status).length
  report.counts={passed:count('pass'),failed:count('fail'),incomplete:count('incomplete')}
  console.log(JSON.stringify(report.counts))
  process.exitCode=report.rows.length!==report.expected||report.counts.incomplete?2:report.counts.failed?1:0
}
main().catch(e=>{report.error=short(e.stack);console.error(report.error);process.exitCode=2}).finally(()=>{
  if(server.listening)server.close()
  report.end=new Date().toISOString()
  save()
})
