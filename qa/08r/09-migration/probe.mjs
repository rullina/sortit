// Run from a clean baseline tree with Node 24. Only the app and store pins vary.
// Write JSON to stdout. Exit 1 means a failed preservation or replay check.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { registerHooks } from 'node:module'
import { seedEvents } from '../../../web/seed.js'
import { variantsOf, freeName } from '../../../scene/variants.js'

const base = 'b02ad84e156ed08c2378ecfe03654754c925d2fa'
const git = (...args) => execFileSync('git', args, {encoding:'utf8'}).trimEnd()
git('diff','--exit-code',base,'--','web','scene','inventory','trips','care','equipment')
const appPin = git('rev-parse', process.argv[2] || '6395500')
const storePin = git('rev-parse', process.argv[3] || 'f0278e3')
const report = {utc:new Date().toISOString(), node:process.version, base, runs:[]}
const main = 'sortit.log.v1.test', variant = 'sortit.variant.v1.test', finish = 'sortit.finish.v1.test'
const showing = 'sortit.showing.test'
const item = {kind:'item.add',id:'a',item:'a',label:'Lamp'}
const moves = {desk:{at:[1,2],rot:90}}, looks = {studio:{wall:'blue',floor:'parquet'}}
const original = new Map([[main, JSON.stringify({gen:'old',format:'sortit-log',version:1,events:[item]})],
  [variant,JSON.stringify(moves)], [finish,JSON.stringify(looks)]])
const home = {layout:{id:'test'},seed:{places:[],items:[]}}
const modules = new Map()
registerHooks({load(url,ctx,next) {
  return modules.has(url) ? {format:'module',shortCircuit:true,source:modules.get(url)} : next(url,ctx)
}})

for (const [app, store] of [[base,base],[appPin,storePin]]) {
  const source = git('show', app+':web/app.js')
  const url = new URL('../../../web/store.js?'+store, import.meta.url).href
  modules.set(url,git('show', store+':web/store.js'))
  const {createStore,newId,KEY} = await import(url)
  assert.equal(KEY+'.test',main)
  const extract = (a,b) => {
    const i = source.indexOf(a), j = source.indexOf(b,i)
    assert(i >= 0 && j > i, 'Review startup extraction for '+app)
    return source.slice(i,j)
  }
  const boot = new Function('createStore','newId','KEY','localStorage','home','seedEvents','variantsOf',
    'freeName','openPhotos','window','status',extract('const local =','const status =')+
    "const suffix='.test';"+extract(app===base?'const store = createStore':'const key = KEY + suffix',
    'const root = document')+';return store')
  function open(data, capture = () => {}) {
    const writes = [], notices = []
    function change(k,v) {
      if (v == null) data.delete(k)
      else data.set(k,v)
      writes.push((v == null ? 'delete ' : 'set ')+k)
      capture(k,new Map(data))
    }
    const storage = {getItem:k=>data.get(k)??null,setItem:change,removeItem:k=>change(k,null)}
    const current = boot(createStore,newId,KEY,storage,home,seedEvents,variantsOf,freeName,
      ()=>{},{},{tell:(_,kind)=>notices.push(kind)})
    const saved = JSON.parse(data.get(main))
    assert.deepEqual(current.log,saved.events)
    const options = [...variantsOf(saved.events).values()]
    const selected = options.findIndex(o=>o.id===JSON.parse(data.get(showing)??'null'))
    const views = options.map(o=>({moves:o.moves,looks:o.looks}))
    const priorIntact = saved.gen==='old' && JSON.stringify(saved.events[0])===JSON.stringify(item)
    const complete = o=>JSON.stringify(o)===JSON.stringify({moves,looks})
    const once = saved.events.length===2 && options.length===1 && views.every(complete) && selected===0
      && !data.has(variant) && !data.has(finish)
    return {writes, notices, trouble:current.trouble, priorIntact, views, selected, once}
  }
  const cases = []
  report.runs.push({app,store,cases})
  const snapshots = new Map(), fresh = new Map(original)
  const first = open(fresh,(k,data)=>snapshots.set(k,data))
  assert(first.once && first.priorIntact,'Valid control failed')
  for (const [name,state] of [['normal',fresh],['after log',snapshots.get(main)],
    ['after selection',snapshots.get(showing)],['after first deletion',snapshots.get(variant)]]) {
    assert(state,name)
    const data = new Map(state), before = data.get(main)
    const next = open(data), unchanged = before===data.get(main)
    const again = open(data)
    const stable = !again.writes.length && again.priorIntact && next.selected===again.selected
      && JSON.stringify(next.views)===JSON.stringify(again.views)
    const originalEventRetained = JSON.stringify(JSON.parse(before).events[1])===
      JSON.stringify(JSON.parse(data.get(main)).events[1])
    cases.push({name,originalEventRetained,pass:unchanged && next.priorIntact && next.once && stable && again.once,
      legacyBefore:[variant,finish].filter(k=>state.has(k)),unchanged,next,stable})
  }
  for (const key of [variant,finish]) {
    const data = new Map(original).set(key,'{'), before = [...data]
    const next = open(data), again = open(data)
    const intact = JSON.stringify([...data])===JSON.stringify(before)
    const repairable = data.has(key)
    let repaired
    if (repairable) {
      data.set(key,original.get(key))
      repaired = open(data)
    }
    cases.push({name:'malformed '+key, pass:intact && !!repaired?.once && repaired.priorIntact,
      intact,next,reopenWrites:again.writes,reopenNotices:again.notices,repaired})
  }
  report.runs.at(-1).control = first
}
console.log(JSON.stringify(report,null,2))
if (report.runs.some(r=>r.cases.some(c=>!c.pass))) process.exitCode=1
