import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { registerHooks } from 'node:module'
import { isDeepStrictEqual as same } from 'node:util'
import { seedEvents } from '../../../web/seed.js'
import { variantsOf, freeName } from '../../../scene/variants.js'

const base = 'b02ad84e156ed08c2378ecfe03654754c925d2fa'
const app = process.argv[2] || '9919f5d473887aae21369ac5df33721b04addb76'
const store = process.argv[3] || '148145fa0f41bc5b5cdd41a82f169f6ccd8e9135'
const git = (...args) => execFileSync('git', args, {encoding:'utf8'}).trimEnd()
git('diff','--exit-code',base,'--','web','scene','inventory','trips','care','equipment')
const pins = Object.fromEntries(['web/app.js','web/cloud.js','web/store.js','web/views/dialogs.js'].map((p,i) =>
  [p,git('rev-parse',(i<2?app:store)+':'+p)]))
const source = git('show',pins['web/app.js'])
const url = new URL('../../../web/store.js?'+store,import.meta.url).href
registerHooks({load(u,ctx,next) {
  return u===url ? {format:'module',shortCircuit:true,source:git('show',pins['web/store.js'])} : next(u,ctx)
}})
const {createStore,newId,KEY} = await import(url)
const extract = (a,b) => {
  const i=source.indexOf(a), j=source.indexOf(b,i)
  assert(i>=0 && j>i,'Review startup extraction')
  return source.slice(i,j)
}
const startup = new Function('createStore','newId','KEY','localStorage','home','seedEvents','variantsOf',
  'freeName','openPhotos','window','status',extract('const local =','const status =')+
  "const suffix='.study';"+extract('const key = KEY + suffix','const root = document')+';return store')
const home = {layout:{id:'study'},seed:{places:[],items:[]}}
const main = KEY+'.study', move='sortit.variant.v1.study', finish='sortit.finish.v1.study', showing='sortit.showing.study'
const moves = {desk:{at:[2.25,1.5],rot:90},armchair:{at:[0.8,1.5],rot:270}}
const looks = {study:{wall:'sagewall',floor:'planks_oak'},hall:{wall:'#34466b'}}
const item = {id:'lamp',kind:'item.add',item:'lamp',label:'Reading lamp'}
const custom = {id:'saved',kind:'variant.save',variant:'custom',label:'Quiet',moves,looks}
const stringify = JSON.stringify
function open(data, fault, hook) {
  const trace=[], notices=[], counts={}
  function action(op,k,v) {
    const key=op+' '+k
    const point=key+' #'+(counts[key]=(counts[key]||0)+1)
    trace.push(point)
    if (point===fault) {
      if (hook) hook()
      else throw Error('Denied '+point)
    }
    if (op==='read') return data.get(k)??null
    if (op==='remove') data.delete(k)
    else data.set(k,v)
  }
  const storage={getItem:k=>action('read',k),setItem:(k,v)=>action('write',k,v),removeItem:k=>action('remove',k)}
  const live=startup(createStore,newId,KEY,storage,home,seedEvents,variantsOf,freeName,
    ()=>{},{},{tell:(_,kind)=>notices.push(kind)})
  const log=JSON.parse(data.get(main)), selected=JSON.parse(data.get(showing))
  return {trace,notices,trouble:live.trouble,inMemory:live.log.length,log,selected,view:variantsOf(log.events).get(selected),
    legacy:[move,finish].filter(k=>data.has(k))}
}
const cases=[]
for (const mode of ['both','moves','finish']) {
  const initial=new Map([[main,stringify({format:'sortit-log',version:1,gen:'g',events:[item,custom]})],
    [showing,stringify('custom')],[main+'.here',stringify('prior copy')],['sortit.showing.other',stringify('other')]])
  if (mode!=='finish') initial.set(move,stringify(moves,null,1))
  if (mode!=='moves') initial.set(finish,stringify(looks,null,1))
  const points = ['read '+move+' #1','read '+finish+' #1','read '+main+' #2','read '+main+' #3',
    'write '+main+' #1','write '+showing+' #1','read '+move+' #2','read '+finish+' #2',
    'remove '+move+' #1','remove '+finish+' #1']
  for (const fault of [null,...points,'second startup before sync']) {
    const data=new Map(initial)
    let other
    const first=fault==='second startup before sync'?
      open(data,'read '+main+' #2',()=>{other=open(data)}):open(data,fault)
    if (fault && !other) assert(first.trace.includes(fault),fault)
    const committed=first.log.events[2]
    const firstBytes=data.get(main)
    const pendingSafe=[move,finish].every(k=>!data.has(k)||data.get(k)===initial.get(k))
      && (committed || same(data,initial))
    const retry=open(data), after=new Map(data), reopen=open(data)
    const event=retry.log.events[2], id=event?.variant
    const checks={
      pendingSafe:!!pendingSafe,
      prior:retry.log.gen==='g' && same(retry.log.events.slice(0,2),[item,custom]) &&
        [main+'.here','sortit.showing.other'].every(k=>data.get(k)===initial.get(k)),
      onlyOne:retry.log.events.length===3 && event?.migration==='layout-v1' && id!=='custom',
      bytes:!committed||firstBytes===after.get(main),
      selected:id===retry.selected && (!committed||id===committed.variant),
      complete:same(retry.view?.moves,mode==='finish'?{}:moves) && same(retry.view?.looks,mode==='moves'?{}:looks),
      cleaned:!retry.legacy.length,
      stable:same(after,data) && same(retry.view,reopen.view) && !reopen.trace.some(t=>!t.startsWith('read '))
    }
    const pass=Object.values(checks).every(Boolean)
    const summary=x=>({events:x.log.events.length,selected:x.selected,legacy:x.legacy,notices:x.notices,trouble:x.trouble,inMemory:x.inMemory})
    cases.push({mode,fault,pass,checks,first:summary(first),retry:summary(retry),...(!pass && {first,other,retry,reopen})})
  }
}
console.log(stringify({utc:new Date().toISOString(),node:process.version,base,app,store,pins,cases},null,2))
if (cases.some(c=>!c.pass)) process.exitCode=1
