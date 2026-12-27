/* Run at this branch's root with Node 24. In-memory callback test only.
   Exit 1 for a durable stale change, 2 for harness/control errors. */
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'

process.exitCode = 2
const pins = {
  base: 'b02ad84e156ed08c2378ecfe03654754c925d2fa',
  loan: '1debb2c5691fccf36aace3a907f9b9845fedb0d4',
  split: 'ecf78a7419b2bc51b713f20fc70d897106006771',
  app: '69495853a0d0097aa3549ec0dc2ec31b4a6a89bc',
  dialogs: 'c8c431114201435778a2e6690cb0352f74110237',
  guard: 'ead6ca0cdf50df24015587eda8f4045d9666d797',
  rehearsal: 'b18396439d54551b83cefdb55beae73feb39137f'
}
const git = (...args) => execFileSync('git',args,{encoding:'utf8'})
assert.equal(git('diff','--name-only',pins.base,'--','.',':!qa/08r/11-loan').trim(),'')
const blob = (name,file) => git('show',pins[name]+':web/'+file+'.js')
const web = pathToFileURL(process.cwd() + '/web/')
const { imports } = JSON.parse(readFileSync(new URL('index.html',web),'utf8').match(/<script type="importmap">(.*?)<\/script>/)[1])
const overlays = new Map()
const moduleURL = path => new URL(path+'.js',web).href
const loans = blob('loan','views/loans')
assert.match(loans,/useApp, useState, useMemo, /)
overlays.set(moduleURL('views/loans'),'const {useApp,useState,useMemo}=globalThis.harness;\n'+loans.replace('useApp, useState, useMemo, ',''))
overlays.set(moduleURL('loan-history'),blob('loan','loan-history'))
overlays.set(moduleURL('views/dialogs'),blob('dialogs','views/dialogs'))
for (const name of ['split','guard','rehearsal']) overlays.set(moduleURL('store')+'?'+name,blob(name,'store'))
registerHooks({
  resolve(spec,ctx,next) {
    const url = new URL(imports[spec] || spec,imports[spec] ? web : ctx.parentURL).href
    return overlays.has(url) ? {url,shortCircuit:true} : next(imports[spec] ? url : spec,ctx)
  },
  load(url,ctx,next) { return overlays.has(url) ? {format:'module',shortCircuit:true,source:overlays.get(url)} : next(url,ctx) }
})
let app
globalThis.harness = { useApp:()=>app, useState:v=>[v,()=>{}], useMemo:f=>f() }
const view = await import(moduleURL('views/loans'))
const { loanHistory } = await import(moduleURL('loan-history'))
const { seedEvents } = await import(moduleURL('seed'))
const { locate,pathLabel } = await import(new URL('../inventory/index.js',web))
const base = await import(moduleURL('store'))
const makeSend = {}
for (const name of ['app','rehearsal']) {
  const src = blob(name,'app')
  const section = (from,to) => {
    const i=src.indexOf(from), j=src.indexOf(to,i)
    assert.ok(i>=0 && j>i)
    return src.slice(i,j)
  }
  makeSend[name] = Function('store','say',section('const REASONS =','const local =') + section('  const send = ','  // A report about a place.') + 'return send')
}
function find(n,t) {
  if (Array.isArray(n)) return n.map(x=>find(x,t)).find(Boolean)
  if (!n?.props) return
  return n.type===t || n.type?.name===t ? n.props : find(n.props.children,t)
}
function capture(control,close,opened) {
  if (control==='form') {
    const modal = view.LoanDialog({draft:{item:'a',who:'Alex'},onClose:close})
    return ()=>find(modal,'form').onSubmit({preventDefault(){}})
  }
  const more = find(view.Loans({always:true}),'More')
  const { act } = more.row(more.list.find(l=>l.item==='a')).props
  if (control!=='picker') return find(act,'Btn').onClick
  find(act,'button').onClick()
  const modal = opened().body(close)
  const picker = find(modal.type(modal.props),'Picker')
  const cab = picker.options.find(o=>o.id==='cab')
  assert.ok(cab)
  return ()=>picker.onPick(cab)
}
const cases = []
for (const name of ['base','split','guard','rehearsal']) {
  const variant = name==='base' ? base : await import(moduleURL('store')+'?'+name)
  const modes = variant.createGuardedStore ? ['cooperating','mixed'] : ['unguarded']
  for (const mode of modes) for (const control of ['form','quick','picker','given'])
    for (const timing of ['fresh','before','gap']) await run(variant,name,mode,control,timing)
}
async function run(variant,name,mode,control,timing) {
  let raw=null, held=false, reads=0, now=Date.parse('2026-12-27T15:00:00Z')
  const locks = { async request(key,opts,callback) {
    assert.equal(key,base.KEY)
    assert.deepEqual(opts,{mode:'exclusive',ifAvailable:true})
    if (held) return callback(null)
    held=true
    try { await callback({name:key}) } finally { held=false }
  } }
  const options = {locks,now:()=>new Date(++now).toISOString()}
  const db = {read:()=>raw,write:x=>raw=x}
  const aDB = {...db,read(){reads++;return raw}}
  const open = storage => variant.createGuardedStore ? variant.createGuardedStore(storage,base.KEY,options) : variant.createStore(storage,options)
  const A = await open(aDB)
  const fixture = owner => seedEvents({
    places:[{id:'home',type:'home',label:'Home',in:[{id:'desk',label:'Desk',type:'shelf'},{id:'cab',label:'Cabinet',type:'cabinet'}]}],
    items:[{id:'a',label:owner==='Sam'?'Replacement':'Cable',home:'desk',...(owner?{owner}:{seen:[['desk',1]]})}]
  },now)
  A.replace(fixture(control==='given'?'Alex':null))
  const lend = (store,who)=>store.send(view.lendEvents(store.view.inv,{item:'a',who}))
  if (['quick','picker'].includes(control)) assert.equal(lend(A,'Alex').saved,true)
  const B = mode==='mixed' ? base.createStore(db,options) : await open(db)
  assert.equal(Boolean(B.readOnly),mode==='cooperating')
  const inv=A.view.inv, notices=[], say=(_,kind)=>notices.push(kind)
  const send=makeSend[name==='rehearsal'?'rehearsal':'app'](A,say)
  const original=raw
  let afterB=raw,closed=false,dialog,atSend=null,accepted=null
  function compete() {
    if (control==='given') B.replace(fixture('Sam'))
    else lend(B,'Sam')
    afterB=raw
  }
  app={store:A,inv,now,say,path:id=>pathLabel(inv,id),setDialog:d=>dialog=d,
    send(...args) {
      atSend=reads
      if (timing==='gap') compete()
      return accepted=send(...args)
    }}
  const act=capture(control,()=>closed=true,()=>dialog)
  if (timing==='before') compete()
  reads=0
  act()
  const competing=timing!=='fresh' && mode!=='cooperating'
  assert.equal(original!==afterB,competing)
  if (timing==='gap') assert.equal(atSend,1)
  const project = bytes=>{
    const store=variant.createStore({read:()=>bytes}), item=store.view.inv.items.get('a')
    return {item:item.label, retired:!!item.retired, who:view.loans(store.view.inv,now)[0]?.who??null,
      place:locate(store.view.inv,'a')?.place,history:loanHistory(store.log,store.view.inv).map(r=>[r.action,r.who])}
  }
  const saved=project(raw), opponent=project(afterB)
  const changed=raw!==afterB
  if (competing) assert.equal(opponent.who,'Sam')
  else {
    assert.ok(changed && accepted && notices.includes('ok'))
    if (control==='form') assert.equal(saved.who,'Alex')
    else if (control==='given') assert.ok(saved.retired)
    else assert.equal(saved.place,control==='quick'?'desk':'cab')
  }
  cases.push({name,mode,control,timing,atSend,lockB:B.lockReason??null,bChanged:afterB!==original,
    aChanged:changed,accepted,closed,notices,opponent,saved,stale:competing && changed})
  await B.releaseWriter?.()
  await A.releaseWriter?.()
  assert.equal(held,false)
}
const failures=cases.filter(r=>r.stale)
console.log(JSON.stringify({utc:new Date(),node:process.version,pins,count:cases.length,stale:failures.length,cases},null,2))
process.exitCode=failures.length?1:0
