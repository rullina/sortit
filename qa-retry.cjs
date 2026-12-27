'use strict'
// node qa-retry.cjs guarded|pair NEW_EVIDENCE_DIR [--preflight]
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const [mode,dest,flag]=process.argv.slice(2)
assert.ok(['guarded','pair'].includes(mode)&&dest&&(!flag||flag==='--preflight'))
const guarded=mode==='guarded',app=guarded?'9b44f733c1337af904db58b5cff1b248852cbe84':'69495853a0d0097aa3549ec0dc2ec31b4a6a89bc'
const store=guarded?app:'148145fa0f41bc5b5cdd41a82f169f6ccd8e9135'
const git=(args,input)=>execFileSync('git',['--no-optional-locks','-C','D:/Sortit-Astra-1227/base',...args],{input,maxBuffer:32*1024*1024})
const mime={js:'text/javascript',css:'text/css',html:'text/html',json:'application/json',woff2:'font/woff2',png:'image/png',svg:'image/svg+xml'}
const files=new Map(),blobs=new Map()
for(const pin of new Set([app,store])){
 const rows=git(['ls-tree','-r',pin,'web','scene','inventory','care','capture','equipment','trips','packing']).toString().trim().split('\n')
 for(const row of rows){
  const [,sha,file]=row.match(/^\d+ blob ([a-f0-9]+)\t(.+)$/)||[]
  if(!file||!mime[file.split('.').pop()]||file.endsWith('.test.js'))continue
  if(pin===app||file==='web/store.js'||file==='web/views/dialogs.js')files.set('/'+file,sha)
 }
}
const keys=[...new Set(files.values())],bytes=git(['cat-file','--batch'],keys.join('\n')+'\n')
let pos=0
for(const sha of keys){
 const line=bytes.indexOf(10,pos),[id,type,n]=bytes.toString('utf8',pos,line).split(' ')
 assert.equal(id,sha);assert.equal(type,'blob')
 blobs.set(sha,bytes.subarray(line+1,line+1+Number(n)));pos=line+2+Number(n)
}
const source=file=>blobs.get(files.get(file)).toString()
const editText=source('/web/views/cards.js').match(/app\.editItem\(id\)\}>([^<]+)/)[1]
const layout=JSON.parse(source('/scene/layouts/demo.json'));assert.equal(layout.synthetic,true)
const key='sortit.log.v1'+(layout.id?'.'+layout.id:'')
const pw=require.resolve('playwright/package.json',{paths:[__dirname,path.join(path.dirname(process.execPath),'node_modules/@playwright/cli')]})
const report={mode,app,store,when:new Date().toISOString(),node:process.version,playwright:require(pw).version,flat:true,files:Object.fromEntries(files),cases:[]}
if(flag==='--preflight'){console.log({mode,app,store,key,files:files.size,playwright:report.playwright});process.exit(0)}
const out=path.resolve(dest);fs.mkdirSync(out)
const save=()=>fs.writeFileSync(path.join(out,'retry.json'),JSON.stringify(report,null,2))
const origin='http://127.0.0.1:8208'
function provider(){
 const listeners=new Map(),writes=[]
 const ref=p=>({onSnapshot(fn){listeners.set(p,fn);return ()=>listeners.delete(p)},async set(data){writes.push({p,gen:data.gen,edits:data.events?.filter(e=>e.kind==='item.edit')})}})
 const db={doc:ref,collection:p=>({...ref(p),doc:id=>ref(p+'/'+id)})}
 window.claude={use:async k=>{if(k!=='db')throw Error('Unexpected service');return db}}
 let original,initial,seed
 window.qa={ready:()=>listeners.has('head/current'),writes,emit(mode){
  const first=mode==='initial',replace=mode==='replace'
  if(first){original=sortit.gen;seed=structuredClone(sortit.log);initial=[...seed,{id:'qa-camera',kind:'item.add',item:'qa-reused',label:'QA Camera',note:'Camera note'}]}
  const gen=replace?'qa-new':original,metadata={fromCache:false}
  const events=first?initial:replace?[...seed,{id:'qa-umbrella',kind:'item.add',item:'qa-reused',label:'QA Umbrella',note:'Umbrella note'}]:[...initial,{id:'qa-other',kind:'item.add',item:'qa-other',label:'QA Spare'}]
  if(first||replace)listeners.get('head/current')({exists:true,metadata,data:()=>({gen})})
  listeners.get('gens/'+gen+'/parts')({metadata,docs:[{id:'base-0000',data:()=>({events:structuredClone(events)})}]})
 }}
}
async function inspect(page){
 return page.evaluate(async key=>{
  const {project}=await import('../inventory/index.js')
  const disk=JSON.parse(localStorage.getItem(key)),prior=JSON.parse(JSON.parse(localStorage.getItem(key+'.here')))
  const summary=events=>{
   const i=project(events).items.get('qa-reused')
   return {label:i?.label,note:i?.note,other:events.some(e=>e.id==='qa-other'),edits:events.filter(e=>e.item==='qa-reused'&&e.kind==='item.edit').map(e=>[e.id,e.label])}
  }
  const modal=document.querySelector('[role=dialog] form'),field=modal?.querySelector('input')
  return {generation:sortit.gen,diskGen:disk.gen,writer:!sortit.readOnly,guarded:typeof sortit.readOnly==='boolean',live:summary(sortit.log),disk:summary(disk.events),prior:prior&&summary(prior.events),trouble:sortit.trouble,draft:field?.value,open:!!modal,submit:!!modal?.querySelector('button[type=submit]:enabled'),toast:document.querySelector('[role=status]')?.innerText,writes:qa.writes}
 },key)
}
async function run(browser,name){
 const replaced=name==='replace',r={name,errors:[],blocked:[],clicks:0};report.cases.push(r)
 const ctx=await browser.newContext({viewport:{width:1440,height:970},serviceWorkers:'block',reducedMotion:'reduce'})
 try{
  await ctx.route('**/*',route=>{
   const u=new URL(route.request().url()),file=u.pathname==='/web/'?'/web/index.html':u.pathname
   if(u.origin!==origin||!files.has(file)){r.blocked.push(u.origin===origin?file:u.origin+file);return route.abort()}
   return route.fulfill({body:blobs.get(files.get(file)),contentType:mime[file.split('.').pop()]})
  })
  await ctx.addInitScript(provider)
  const p=await ctx.newPage();p.setDefaultTimeout(8000)
  p.on('pageerror',e=>r.errors.push(e.message))
  const shot=stage=>p.screenshot({path:path.join(out,name+'-'+stage+'.png')})
  const painted=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  await p.goto(origin+'/web/?flat#things')
  await p.waitForFunction(()=>window.sortit&&window.qa?.ready())
  await p.evaluate(()=>qa.emit('initial'))
  await p.locator('.table .named b').filter({hasText:/^QA Camera$/}).click()
  await p.locator('aside.panel.r').getByRole('button',{name:editText,exact:true}).click()
  const form=p.locator('[role=dialog] form'),field=form.locator('input').first(),submit=form.locator('button[type=submit]')
  assert.equal(await field.inputValue(),'QA Camera')
  await field.fill('QA Camera draft');await painted()
  r.before=await inspect(p);assert.equal(r.before.guarded,guarded);assert.ok(r.before.writer)
  assert.equal(r.before.draft,'QA Camera draft');await shot('draft')
  await p.evaluate(mode=>qa.emit(mode),name);await painted()
  r.received=await inspect(p);await shot('received')
  assert.equal(r.received.diskGen,replaced?'qa-new':r.before.diskGen)
  assert.equal(r.received.disk.label,replaced?'QA Umbrella':'QA Camera')
  assert.equal(r.received.disk.other,!replaced)
  for(let i=0;i<2;i++){
   const s=i?r.first:r.received
   if(!s.open||s.draft!=='QA Camera draft'||!s.submit||!await submit.isVisible())break
   await submit.click();r.clicks++;await painted()
   r[i?'retry':'first']=await inspect(p);await shot(i?'retry':'first')
   if(!replaced||r.first.disk.edits.length)break
  }
  const last=r.retry||r.first||r.received
  await p.reload();await p.waitForFunction(()=>!!window.sortit);await painted()
  r.reloaded=await inspect(p);await shot('reloaded')
  const good=x=>replaced?x.label==='QA Umbrella'&&x.note==='Umbrella note'&&!x.edits.length:x.label==='QA Camera draft'&&x.other&&x.edits.length===1
  const sent=last.writes.flatMap(w=>w.edits||[]).filter(e=>e.item==='qa-reused')
  r.checks={clean:!r.errors.length,noBlockedRequests:r.blocked.length===0,live:good(last.live),disk:good(last.disk),reload:good(r.reloaded.disk)&&good(r.reloaded.live),generation:last.diskGen===r.received.diskGen&&r.reloaded.diskGen===r.received.diskGen,remote:sent.length===(replaced?0:1),backup:!replaced||last.prior?.label==='QA Camera',control:replaced||r.clicks===1,healthy:!last.trouble}
  r.pass=Object.values(r.checks).every(Boolean)
 } catch(e){r.error=e.stack;r.pass=false}
 finally{await ctx.close();save()}
}
async function main(){
 const browser=await require(path.dirname(pw)).chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true})
 try{report.chrome=browser.version();for(const name of ['control','replace'])await run(browser,name)}
 finally{await browser.close()}
 console.log(report.cases.map(({name,clicks,checks,error})=>({name,clicks,checks,error})))
 process.exitCode=report.cases.some(r=>r.error)?2:report.cases.every(r=>r.pass)?0:1
}
main().catch(e=>{report.error=e.stack;console.error(e);process.exitCode=2}).finally(save)

