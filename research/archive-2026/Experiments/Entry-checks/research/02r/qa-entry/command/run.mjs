import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const src = process.env.SORTIT_QA_SRC
process.env.TZ = 'UTC'
Date.now = () => Date.parse('2026-12-27T12:00:00Z')
assert(src, 'Set SORTIT_QA_SRC to the pinned snapshots')
const read = path => JSON.parse(readFileSync(join(src, path), 'utf8'))
const url = path => pathToFileURL(join(src, path)).href
const all = read('pins.json')
const pins = Object.fromEntries(['b02ad84','4a9a1fc','979b872','f621495','3c266be'].map(id => {
  assert(all[id]?.startsWith(id))
  return [id, all[id]]
}))
const demo = read('b02ad84/contracts/v1/room-trip.json')
const w = read('3c266be/research/02r/08-intent/lexicon.json')
assert(demo.synthetic)
const obs2 = demo.events.find(e => e.id === 'obs2').utterance
const bag = obs2.replace(w.cabinet, w.bag)
assert.notEqual(bag, obs2)
const cable = w.cable
const fixtures = [
  ['plain-bag', bag, 'seen head bag'],
  ['uncertain-bag', w.seems + ' ' + bag, 'hold'],
  ['plain-cab', obs2, 'seen head cab'],
  ['cancel-cab', obs2, 'cancel'],
  ['denial', obs2.replace(w.inside + ' ', w.no + ' ' + w.inside + ' '), 'hold'],
  ['shelf-exact', 'Головку положил на полку 03', 'seen head s03'],
  ['shelf-missing', 'Головку положил на полку 06', 'hold'],
  ['shelf-search', 'Полка 06', 'no target'],
  ['shelf-question', 'Где полка 06?', 'no target'],
  ['shelf-collision', 'Головку положил на полку 03', 'shelves s03 s03B'],
  ['shelf-qualified', 'Головку положил в шкаф 02 на полку 03', 'seen head s03B'],
  ['miss-search', 'Где зонт?', 'no target'],
  ['single-search', 'Где головка?', 'open head'],
  ['miss-move', 'Зонт положил в рюкзак', 'review new'],
  ['miss-quantity', '3 зонта положил в рюкзак', 'review count'],
  ['cable-search', cable, 'select c1 c2'],
  ['cable-move', cable + ' положил в рюкзак', 'choice c1 c2'],
  ['cable-negative', 'Не нашёл кабель', 'no absence'],
  ['stock-one', 'Осталось 2 салфетки', 'edit tissue 2'],
  ['buy-one', 'Купил 3 салфетки', 'edit tissue 7'],
  ['buy-negated', 'Не купил 3 салфетки', 'hold'],
  ['buy-negated-located', 'Не купил 3 салфетки', 'hold'],
  ['stock-twins', 'Осталось 2 батарейки', 'edit twins 2 2'],
  ['buy-twins', 'Купил 3 батарейки', 'edit twins 7 8'],
  ['wish-one', 'Купил мыло', 'wish soap'],
  ['wish-twins', 'Купил скотч', 'wish tape1 tape2'],
]
assert(fixtures.find(([id])=>id==='denial')[1].includes(' не '))

// Keep all command code intact. Mock the UI, deterministic IDs and unrelated dialogs.
const data = code => 'data:text/javascript,' + encodeURIComponent(code)
const mock = data(`
  export const {html, useState, useApp, useRef, newId} = globalThis.commandPanel
  export const useEffect=()=>{}, Btn='Btn', Icon='Icon', Modal='Modal', Section='Section'
  export const peopleOf=()=>[]
  export function plan(){throw Error('unexpected trip')}
  export function askNotes(){throw Error('unexpected notes')}
  export function askLoan(){throw Error('unexpected loan')}
`)
let app, index, serial, state, log
globalThis.commandPanel = {
  html:(parts,...args)=>({parts,args}),
  useApp:()=>app,
  newId:prefix => prefix + ++serial,
  useState(initial) {
    const i = index++
    state[i] ??= initial
    return [state[i], value=>state[i]=value]
  },
  useRef:()=>({current:{focus(){},blur(){},querySelector:selector=>({focus:()=>log.focus=selector})}})
}
registerHooks({
  resolve(spec, context, next) {
    const parent = context.parentURL || ''
    if (parent.includes('/web/') && /^\.{1,2}\/(ui|store|views\/(notes|loans|trips))\.js$/.test(spec))
      return {url:mock, shortCircuit:true}
    // Only capture/index.js differs in the parser tree. Route all its transitive consumers together.
    if (parent.endsWith('/web/command.js?overlay') && spec.startsWith('.'))
      return next(new URL(spec, url('f621495/web/command.js')).href, context)
    return next(spec, context)
  }
})
const {project,pathLabel} = await import(url('b02ad84/inventory/index.js'))
const {foldSupplies} = await import(url('b02ad84/care/supplies.js'))
const item = (item,label,extra={}) => ({kind:'item.add',item,label,...extra})
const stock = (itemId,label,count)=>item(itemId,label,{count,supply:{min:1}})
const events = [
  ...demo.places.map(({id,...p})=>({kind:'place.add',place:id,...p})),
  ...demo.items.map(({id,...i})=>({kind:'item.add',item:id,...i})),
  {kind:'seen',item:'head',place:'s03'},
  ...[1,2].flatMap(n=>[
    item('c'+n,'Кабель',{look:'cable',lengthM:n,ends:['USB-A','USB-C']}),
    {kind:'seen',item:'c'+n,place:'s03'}]),
  stock('tissue','Салфетки',4), stock('b1','Батарейки',4),stock('b2','Батарейки',5),
  ...[['soap','Мыло'],['tape1','Скотч'],['tape2','Скотч']].map(([buy,label])=>({kind:'buy.add',buy,label}))
].map((e,n)=>({...e,id:'e'+n,received:'2026-01-01T00:00:00Z'}))

function flatten(node) {
  if (Array.isArray(node)) return node.map(flatten).join(' ')
  if (!node?.parts) return typeof node==='string'||typeof node==='number' ? node : ''
  return node.parts.map((part,i)=>part+flatten(node.args[i])).join('')
}
const clean = s=>s.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim()
const label = node=>clean(flatten(node))
function buttonLabel(node,i) {
  const marked=flatten({...node,args:node.args.with(i,'@target@')})
  const match=marked.match(/@target@[^>]*>(.*?)<\/(?:Btn|button)>/s)
  assert(match,'Unexpected answer control')
  return clean(match[1])
}
function handlers(node, attr, result=[]) {
  if (Array.isArray(node)) node.forEach(child=>handlers(child,attr,result))
  else if (node?.parts) node.args.forEach((arg,i)=>{
    if (node.parts[i].endsWith(attr+'=')) result.push({button:attr==='onClick'?buttonLabel(node,i):null,run:arg})
    handlers(arg,attr,result)
  })
  return result
}
function exercise(Command,id,text,click=null) {
  state=[]; serial=0; log={events:[]}
  const extra=['shelf-collision','shelf-qualified'].includes(id)?[
    {id:'p1',kind:'place.add',place:'cab2',parent:'room',label:'Шкаф 02'},
    {id:'p2',kind:'place.add',place:'s03B',parent:'cab2',label:'Полка 03'}
  ]:id==='buy-negated-located'?[{id:'t1',kind:'seen',item:'tissue',place:'s03'}]:[]
  const inv=project([...events,...extra])
  assert.equal(inv.items.size,7)
  const attempt = name=>batch=>{
    assert(Array.isArray(batch))
    log.callback=name
    log.events.push(...batch)
    return false
  }
  app={ inv, supplies:foldSupplies(events),path:p=>pathLabel(inv,p),
    report:attempt('report'),send:attempt('send'),select:s=>log.select=s,
    editItem:(_,draft)=>log.editor=draft,askPlace:id=>log.askPlace=id,
    say:msg=>log.message=msg,setDialog:d=>log.dialog=d.type }
  const draw=()=>{index=0;return Command()}
  handlers(draw(),'onInput')[0].run({target:{value:text}})
  const root=draw(), answers=root.args.find(x=>x?.parts?.[0].includes('class="answers '))
  assert(answers,'Missing answer template')
  const buttons=handlers(answers,'onClick')
  if (click==='cancel') {
    const keys=handlers(root,'onKeyDown')
    assert.equal(keys.length,1)
    keys[0].run({key:'Escape',stopPropagation(){}})
    return {...log,cleared:state[0]===''&&state[1]===false}
  }
  if (click===null) {
    let prevented=false
    handlers(root,'onSubmit')[0].run({preventDefault(){prevented=true}})
    assert(prevented)
    return {proposal:label(answers),enter:log,buttons:buttons.map(x=>x.button)}
  }
  buttons[click].run({})
  return {button:buttons[click].button,...log}
}
function check(expected,{enter,clicks,cancel}) {
  const all=[enter,...clicks], safe=entry=>entry.events.length===0
  const only=(a,kind,item,place,count)=>a.events.length===1 && a.events[0].kind===kind &&
    (a.events[0].item??a.events[0].buy)===item && a.events[0].place===place && a.events[0].count===count
  const [action,id,x,y]=expected.split(' ')
  const choices=predicate=>safe(enter)&&!enter.select&&clicks.length>=2&&clicks[0].button!==clicks[1].button&&predicate(clicks[0],0)&&predicate(clicks[1],1)
  if(action==='seen') return clicks.length===1&&all.every(a=>only(a,'seen',id,x))
  if(action==='cancel') return safe(cancel)&&cancel.cleared&&!cancel.select
  if(action==='open') return clicks.length===1&&all.every(a=>safe(a)&&a.select?.item===id)
  if(action==='select') return choices((a,n)=>a.select?.item==='c'+(n+1))&&all.every(safe)
  if(action==='choice') return choices((a,n)=>only(a,'seen','c'+(n+1),'bag')) &&
    clicks.slice(2).every(a=>safe(a)||a.button==='Все сразу'&&a.events.length===2&&
      a.events.every((e,i)=>e.kind==='seen'&&e.place==='bag'&&e.item==='c'+(i+1)))
  if(action==='shelves') return choices((a,n)=>only(a,'seen','head',[id,x][n]))
  if(action==='edit') return id==='twins'?choices((a,n)=>only(a,'item.edit','b'+(n+1),undefined,+[x,y][n])):only(enter,'item.edit',id,undefined,+x)
  if(action==='wish') return x?choices((a,n)=>only(a,'buy.done',[id,x][n])):only(enter,'buy.done',id)
  if(action==='review') return safe(enter) && clicks.every(a=>safe(a)||a.events.length===2&&a.events[0].kind==='item.add'&&(id==='new'?a.events[0].label==='Зонт':a.events[0].count===3)&&a.events[1].kind==='seen'&&a.events[1].place==='bag'&&a.events[1].item===a.events[0].item)
  return all.every(safe) && (expected!=='no target'||all.every(a=>!a.select))
}
const variants = {}
for(const pin of ['b02ad84','4a9a1fc','979b872']) {
  const command=url(pin+'/web/command.js')
  variants[pin]=(await import(command)).Command
  if(pin!=='b02ad84') variants[pin+'+f621495']=(await import(command+'?overlay')).Command
}
const cases=fixtures.map(([id,text,expected])=>{
  const observations={},verdict={}
  for(const [variant,Command] of Object.entries(variants)) {
    const {proposal,enter,buttons}=exercise(Command,id,text)
    const clicks=buttons.map((_,i)=>exercise(Command,id,text,i))
    observations[variant]={proposal,enter,clicks}
    if(expected==='cancel') observations[variant].cancel=exercise(Command,id,text,'cancel')
    verdict[variant]=check(expected,observations[variant])?'pass':'miss'
  }
  return {id,text,expected,observations,verdict}
})
for(const variant of Object.keys(variants)) {
  const get=id=>cases.find(c=>c.id===id).observations[variant]
  assert.equal(get('plain-bag').enter.callback,'report')
  assert.equal(get('plain-bag').clicks[0].callback,'report')
  assert.equal(get('stock-one').enter.callback,'send')
}
console.log(JSON.stringify({panel:'command',pins,cases,limits:[
  'Synthetic Node hooks. Proposal text approximates template content. Enter invokes form submit. Each answer click is independent.',
  'All send/report callbacks return false. Events are attempted payloads only. No acceptance, persistence, actual focus or browser dispatch tested.',
  'Plus denotes an isolated parser overlay. No combined search and purchase build.'
]}))
