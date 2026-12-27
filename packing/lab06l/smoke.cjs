'use strict'
// From checkout root run node packing/lab06l/smoke.cjs. No browser or product state.
const assert = require('node:assert/strict')
const {run} = require('./core.cjs')
const {cases} = require('./cases.cjs')
const fixture = id => structuredClone(cases.find(c => c.id === id))
const piece = (id,x=0,y=0,z=0,w=10,d=10,h=10) => ({id,x,y,z,w,d,h})
const box = (id,flags) => ({id,sizeMm:[10,10,10],massG:100,...flags})
const load = (...items) => ({id:'test',innerMm:[20,20,20],openingMm:[20,20],limitG:300,items})
let checks = 0
function account(input,out) {
  assert.ok(['candidate','partial','timeout','unresolved','invalid'].includes(out.status))
  const actual = [...out.plan,...out.left,...out.nested].map(i => i.id).sort()
  assert.deepEqual(actual,Array.from(input.items,i => i?.id ?? null).sort())
  assert.ok(out.left.every(i => i.reason))
  if (out.status === 'candidate') assert.ok(!out.left.length && out.plan.length)
  if (out.status === 'invalid') assert.equal(out.plan.length+out.nested.length,0)
  checks++
}
function check(input,status,proposal=[],ms=500) {
  const out = run(input,{ms},typeof proposal === 'function' ? proposal : () => proposal)
  account(input,out)
  assert.equal(out.status,status,JSON.stringify({input,out}))
  return out
}

const head = piece('head',35,25,0,80,90,80)
for (const name of ['v1-clear','v1-exact']) check(fixture(name),'candidate',[head])
for (const name of ['v1-narrow','v1-minus-one']) {
  check(fixture(name),'invalid',[head])
  check(fixture(name),'partial')
}
check(fixture('v1-exact'),'invalid',[{...head,x:34}])
check(fixture('v1-clear'),'invalid',[piece('head',35,25,0,55,65,55)])
check(fixture('v1-unknown'),'unresolved')
check(fixture('no-compression'),'invalid',[piece('jumper',0,0,0,230,160,90)])
const turned = piece('rotates',5,5,0,155,100,40)
check(fixture('fixed-turn'),'partial',[turned])
check(fixture('fixed-turn'),'invalid',[{...turned,id:'fixed'}])
check(fixture('overload'),'invalid',[piece('a',0,0,0,100,100,100),piece('b',100,0,0,100,100,100)])

const a = piece('a'), b = piece('b',10), c = piece('c',0,0,10,20)
const bridge = load(box('a'),box('b'),box('c',{sizeMm:[20,10,10]}))
assert.equal(check(bridge,'candidate',[a,b,c]).massG,300)
check(bridge,'invalid',[a,c])
check(bridge,'invalid',[c,a,b])
check(bridge,'invalid',[a,{...b,x:9},c])
check(bridge,'invalid',[a,{...b,y:1},c])
check(bridge,'invalid',[a,b,{...c,z:11}])
for (const flags of [{first:true},{fragile:true,protected:true}]) {
  check(load(box('a',flags),box('b')),'invalid',[a,{...b,x:0,z:10}])
  check(load(box('a',flags),box('b')),'candidate',[a,b])
}
const only = load(box('a'))
for (const p of [null,{},[null],[a,a],[b],[{...a,w:9}],[{...a,x:0.5}],[{...a,z:-1}],
  [{...a,z:1}],[{...a,y:NaN}],[{...a,x:Infinity}],Array(1),() => { throw Error('stop') }])
  check(only,'invalid',p)
check(only,'invalid',ctx => {
  ctx.items[0].sizeMm[0] = 9
  return [{...a,w:9}]
})
assert.deepEqual(check(only,'candidate',[{...a,packed:true}]).plan,[a])
check(only,'partial')
let entered = false
check(only,'timeout',() => { entered = true; return [a] },0)
assert.equal(entered,false)
// Simulate a scheduling pause without depending on machine load or busy-waiting.
const {performance} = require('node:perf_hooks')
const previous = Object.getOwnPropertyDescriptor(performance,'now')
let now = 0
try {
  Object.defineProperty(performance,'now',{value:() => now,configurable:true})
  const late = check(only,'timeout',ctx => {
    now = 50
    assert.ok(ctx.expired())
    return [a]
  },50)
  assert.deepEqual(late.plan,[a])
} finally {
  if (previous) Object.defineProperty(performance,'now',previous)
  else delete performance.now
}
check(only,'invalid',[],Infinity)
check(only,'invalid',[],-1)
check({...only,openingMm:[19,20]},'invalid',[a])
check({...only,openingMm:[19,20]},'candidate',[{...a,x:1}])
for (const changes of [{innerMm:[null,20,20]},{openingMm:[21,20]},{openingMm:[,20]},
  {limitG:0},{limitG:null},{innerMm:[2**53,20,20]},{items:[]}])
  check({...only,...changes},'unresolved')
for (const flags of [{massG:null},{massG:0},{fragile:'yes'},{turn:1},{soft:null},{first:0},
  {protected:1},{sizeMm:[10,,10]},{sizeMm:[-1,5,3]},{sizeMm:[10,10,0]},
  {fragile:true,soft:true},{inside:'ghost'},{inside:null},{inside:'a'}])
  check(load(box('a',flags)),'unresolved')
check(load(box('a'),box('a')),'invalid')
check(load(box(' ')),'invalid')
check(load(null),'invalid')
check({...only,items:Array(1)},'invalid')
check(load(box('__proto__')),'candidate',[piece('__proto__')])
check(load(box('a',{inside:'b'}),box('b',{inside:'a'}),box('c',{inside:'a'})),'unresolved')
check(load(box('a'),box('b',{inside:'a',sizeMm:[11,5,5]})),'unresolved')
check(load(box('a'),box('b',{inside:'a'}),box('c',{inside:'a'})),'unresolved')
check(load(box('a'),box('b',{inside:'a',massG:null})),'unresolved')
check(load(box('a'),box('b',{inside:'a',fragile:true,protected:true})),'unresolved')
const nested = fixture('nested')
const camera = piece('case',0,0,0,120,120,100)
const grip = piece('grip',120,0,0,60,120,90)
const full = check(nested,'candidate',[camera,grip])
assert.deepEqual(full.nested,[{id:'sensor',inside:'pouch'},{id:'pouch',inside:'case'}])
assert.equal(full.massG,650)
check({...nested,limitG:649},'invalid',[camera,grip])
check(nested,'invalid',[piece('sensor')])
assert.deepEqual(check(nested,'partial',[grip]).nested,[])
let host
check(nested,'partial',ctx => { host = ctx.items.find(n => n.id === 'case'); return [] })
assert.ok(host.first && host.fragile && host.massG === 500)
// Reproduce both containment failures in one run. Preserve every ID even on rejection.
const cube = [100,100,100], tall = [60,100,30], wide = [100,60,30]
const container = (innerMm,...items) => ({
  id:'container',innerMm,openingMm:innerMm.slice(0,2),limitG:100*items.length,items
})
const owner = (sizeMm,turn=false) => box('host',{sizeMm,turn,protected:true})
const child = (id,sizeMm,turn=false,inside='host') =>
  box(id,{sizeMm,turn,inside,protected:true,fragile:true})
const siblings = (...sizes) => container(cube,owner(cube),...sizes.map((s,i) => child('sib'+i,s)))
const rotate = (...children) => container(tall,owner(wide,true),...children)
const insideFixed = turn => container(tall,owner(tall),child('middle',wide,true),
  child('leaf',[95,55,25],turn,'middle'))
const middle = child('middle',[95,55,25],true)
const leaf = turn => child('leaf',[90,50,20],turn,'middle')
const inCube = [piece('host',0,0,0,...cube)], inTall = [piece('host',0,0,0,...tall)]
const fixed = rotate(child('fixed',[95,55,25]))
const probes = [
  ['siblings +1 mm',siblings([50,100,100],[51,99,99]),inCube,'unresolved'],
  ['siblings exact X',siblings([50,100,100],[50,99,99]),inCube,'candidate'],
  ['siblings exact Y',siblings([100,45,100],[99,55,99]),inCube,'candidate'],
  ['siblings exact Z',siblings([100,100,40],[99,99,60]),inCube,'candidate'],
  ['three pairwise fits',siblings(...Array(3).fill([34,52,52])),inCube,'unresolved'],
  ['three in one row',siblings(...Array(3).fill([33,52,52])),inCube,'candidate'],
  ['valid grid outside row model',siblings(...Array(4).fill([50,50,100])),inCube,'unresolved'],
  ['row needs individual swap',container(tall,owner(tall),child('x',[100,60,15],true),
    child('y',[60,100,15])),inTall,'unresolved'],
  ['forced host swap with fixed child',fixed,inTall,'invalid'],
  ['no permitted swap',fixed,ctx => ctx.orientations(ctx.items[0]).length ? inTall : [],'partial'],
  ['both turn',rotate(child('allowed',[95,55,25],true)),inTall,'candidate'],
  ['fixed grandchild blocks root swap',rotate(middle,leaf(false)),inTall,'invalid'],
  ['all descendants turn',rotate(middle,leaf(true)),inTall,'candidate'],
  ['fixed grandchild blocks middle swap',insideFixed(false),inTall,'unresolved'],
  ['single child can swap',insideFixed(true),inTall,'candidate'],
  ['fixed child fits without swap',container(wide,...fixed.items),[piece('host',0,0,0,...wide)],'candidate']
]
const failures = []
for (const [name,input,proposal,expected] of probes) {
  const out = run(input,{ms:500},typeof proposal === 'function' ? proposal : () => proposal)
  account(input,out)
  if (out.status !== expected) failures.push({name,expected,actual:out.status,massG:out.massG})
  else if (expected === 'candidate') assert.equal(out.massG,input.limitG)
  else assert.equal(out.left.length,input.items.length)
}
assert.deepEqual(failures,[])
console.log('Containment probes passed:',probes.length)
const unknown = check(fixture('unknown'),'unresolved',[piece('cell',10,10,0,50,40,20)])
assert.equal(unknown.left.length,5)
assert.ok(unknown.left.some(n => n.id === 'host'))
// Hand-constructed witnesses prevent impossible fixtures from biasing comparisons.
check(fixture('adversarial'),'candidate',[
  piece('left',10,10,0,120,120,70),piece('right',130,10,0,120,120,70),
  piece('retrieve',10,10,70,240,120,40)
])
check(fixture('novel'),'candidate',[
  piece('fin',8,11,0,69,211,97),piece('plate',77,11,0,173,89,64),
  piece('cube',250,11,0,65,89,64),piece('rod',77,100,0,238,122,31),
  piece('gauge',77,100,31,238,122,100),piece('cap',77,11,64,238,89,67)
])
check(fixture('photo'),'candidate',[
  piece('camera-case',10,10,0,200,150,130),piece('lens-case',210,10,0,120,150,130),
  piece('head',10,160,0,80,90,80),piece('charger',90,160,0,130,80,60),
  piece('power-bank',90,160,60,130,80,30),piece('filter-tin',220,160,0,90,90,30),
  piece('cables',310,160,0,100,80,40),piece('card-wallet',310,160,40,80,50,15)
])
check(fixture('clothing'),'candidate',[
  piece('jeans',10,10,0,230,300,55),piece('hoodie',240,10,0,230,300,85),
  piece('tee-a',10,10,55,230,150,35),piece('tee-b',10,160,55,230,150,35),
  piece('towel',240,10,85,230,150,50),piece('socks-a',240,160,85,110,90,55),
  piece('socks-b',350,160,85,110,90,55),piece('rain-shell',10,10,90,210,140,60)
])
console.log('Core checks passed:',checks)

if (require('node:fs').existsSync(require('node:path').join(__dirname,'solver.cjs'))) {
  const {solve} = require('./solver.cjs')
  const before = checks
  for (const input of cases) {
    const original = structuredClone(input)
    const out = solve(input,{ms:50,seed:7})
    assert.deepEqual(input,original)
    account(input,out)
    assert.notEqual(out.status,'invalid',input.id)
    const replay = run(input,{ms:500},() => out.plan)
    assert.notEqual(replay.status,'invalid')
    for (const key of ['plan','left','nested','massG']) assert.deepEqual(out[key],replay[key])
    if (out.status !== 'timeout') assert.equal(out.status,replay.status)
    if (['v1-clear','v1-exact'].includes(input.id)) assert.equal(out.status,'candidate')
    const zero = solve(input,{ms:0,seed:7})
    account(input,zero)
    assert.equal(zero.status,'timeout')
    console.log(input.id,out.status,out.plan.length,'placed,',out.nested.length,'nested,',out.left.length,'left')
  }
  console.log('Solver outputs checked:',checks-before)
}
