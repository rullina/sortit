'use strict';
// Run with Node 24. No packages, network, or file writes.
const assert = require('node:assert/strict');
const path = require('node:path');
const source = path.resolve(process.argv[2] || require('node:path').resolve(__dirname, '../../../../../packing/transport/solver.js'));
const {initial, catalog, plan, checkPlan} = require(source);
console.log(process.version, require('node:crypto').createHash('sha256').update(require('node:fs').readFileSync(source)).digest('hex'));
const config = overrides => ({...structuredClone(initial), ...overrides});
const topOnly = p => ['cam', 'bottle', 'socks', 'pouch'].includes(p.id) || catalog[p.id].forms[p.fi][0] === 'Roll';
const sorted = a => [...a].sort();
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('PASS', name); }
  catch (e) { failed++; console.error('FAIL', name, e.message); }
}

// All fixtures have whole-cm forms and half-cm coordinates. Replay vertical
// insertion on a 5 mm grid. Each column remembers the last object above it.
function audit(c, p, totals = true) {
  const W = Math.min(c.W,c.opening), D = Math.min(c.D,c.mouth);
  const left = (c.W-W)/2, back = (c.D-D)/2;
  const columns = new Map(), blocked = new Set(), firstCells = new Set();
  let mass = 0, peak = 0, vol = 0;
  assert.deepEqual(sorted([...p.list.map(v=>v.id), ...p.miss]), sorted(c.active), 'partition');
  for (const v of p.list) {
    const {id,fi,turn,x,y,z,w,d,h,g} = v;
    const item = catalog[id], [,a,b,t] = item.forms[fi];
    assert.ok(turn === 0 || turn === 1);
    assert.deepEqual([w,d,h,g], turn ? [b,a,t,item.g] : [a,b,t,item.g]);
    if (c.locks[id] != null) assert.equal(fi,c.locks[id],'lock');
    assert.ok([x,y,z,w,d,h].every(n=>Number.isInteger(2*n)), 'grid');
    assert.ok(x>=left && x+w<=left+W && z>=back && z+d<=back+D, 'aperture');
    assert.ok(y>=0 && y+h<=c.H-1.5, 'height');
    if (id==='jeans') assert.ok(y<=8);
    const xs = [], zs = [];
    let center = false;
    for (let i=0; i<2*w; i++) for (let j=0; j<2*d; j++) {
      const cell = (2*x+i)+','+(2*z+j);
      const base = columns.get(cell);
      if (base) {
        assert.ok(base.y+base.h<=y, 'overlap or blocked insertion');
        assert.ok(!topOnly(base), 'protected base');
      }
      if (!y || (base && base.y+base.h===y)) {
        if (y && g>=700) assert.ok(['jeans','sweat','book'].includes(base.id), 'heavy base');
        xs.push(i); zs.push(j);
        if ([w-1,w].includes(i) && [d-1,d].includes(j)) center = true;
      }
      if (firstCells.has(cell)) blocked.add(id);
      if (id===c.first) firstCells.add(cell);
      columns.set(cell,v);
    }
    const support = xs.length/(4*w*d);
    assert.ok(center && support >= (id==='cam' ? .94 : g>=400 ? .81 : .71), 'support');
    for (const [cells,n] of [[xs,2*w],[zs,2*d]]) {
      assert.ok(Math.max(Math.min(...cells),n-1-Math.max(...cells))<=n*.255,'overhang');
    }
    assert.equal(v.support,support);
    assert.equal(v.topOnly,topOnly(v),'protection flag');
    mass+=g; peak=Math.max(peak,y+h); vol+=w*d*h;
  }
  assert.ok(mass<=c.limit*1000+1e-8, 'mass limit');
  if (totals) assert.deepEqual([p.mass,p.peak,p.vol,p.blockers],[mass,peak,vol,blocked.size]);
}
function solve(c, width) {
  const p = plan(c,width);
  audit(c,p);
  return p;
}
const stack = config({active:['jeans','cam'],first:'jeans',goal:'reach',opening:25,mouth:18,H:19.5});
const lock = config({active:['tee'],locks:{tee:0},opening:21,mouth:8});
const cases = [
  ['default',initial,[],3643],
  ['empty',config({active:[]}),[],0],
  ['centered half-cm margins and partial support',config({W:53,D:33,opening:46,mouth:28})],
  ['all ten',config({active:Object.keys(catalog),goal:'reach',first:'book'}),[],3878],
  ['locked forms',config({active:['tee','stripe','sweat'],goal:'smooth',locks:{tee:1,stripe:2,sweat:0}}),[],836],
  ['locked form cannot fit',lock,['tee'],0],
  ['rotated exact fit',config({active:['book'],opening:14,mouth:20,H:3.5}),[],235],
  ['exact height and one blocker',stack,[],1645],
  ['short by 0.01 cm',{...stack,H:19.49},1],
  ['equal mass',config({active:['socks'],limit:.086}),[],86],
  ['short by one gram',config({active:['socks'],limit:.085}),['socks'],0],
  ['protected items cannot stack',config({active:['socks','bottle'],opening:23,mouth:8,H:26}),1]
];
for (const [name,c,miss,mass] of cases) test(name,()=>{
  const p=solve(c);
  if (Array.isArray(miss)) { assert.deepEqual(sorted(p.miss),sorted(miss)); assert.equal(p.mass,mass); }
  if (typeof miss==='number') assert.equal(p.miss.length,miss);
  if (c===stack) assert.equal(p.blockers,1);
  if (name.startsWith('centered')) assert.ok(p.list.some(v=>v.support<1));
});
test('repeatable default',()=>assert.deepEqual(plan(initial),plan(initial)));

// A concrete feasible placement is a lower bound on the number packable.
function witness(c, rows, miss, width) {
  const list=rows.map(([id,x,y,z])=>{
    const {g,forms:[[label,w,d,h,fold]]}=catalog[id];
    return {id,x,y,z,g,label,w,d,h,fold,fi:0,turn:0,topOnly:topOnly({id,fi:0}),support:1};
  });
  audit(c,{list,miss},false);
  assert.equal(checkPlan({list,miss},c),true);
  const p=solve(c,width);
  assert.ok(p.list.length>=list.length, 'packed '+p.list.map(v=>v.id)+' but can pack '+list.map(v=>v.id));
}
for (const width of [21,100]) test('feasible stack, width '+width,()=>witness(
  config({active:['book','stripe','cam'],opening:24,mouth:18}),
  [['stripe',14,0,7.5],['book',15,4,8.5],['cam',17,6,9]],[],width));
test('three items under 1 kg',()=>witness(
  config({active:['cam','bottle','pouch','socks'],limit:1,first:'bottle'}),
  [['bottle',0,0,0],['pouch',0,0,8],['socks',0,0,19]],['cam']));

// Negative controls separate validator gaps from invalid generated output.
function reject(reason,c,p) {
  assert.throws(()=>audit(c,p,false),reason);
  assert.throws(()=>checkPlan(p,c),'checkPlan accepted '+reason.source);
}
test('reversed insertion',()=>{
  const p=solve(stack); p.list.reverse(); reject(/support/,stack,p);
});
test('overlap',()=>{
  const p=solve(stack); p.list[1].y=0; reject(/overlap/,stack,p);
});
test('overweight',()=>reject(/mass limit/,{...stack,limit:1},solve(stack)));
test('off-center footprint',()=>{
  const p=solve(stack); p.list.forEach(v=>v.x-=1); reject(/aperture/,stack,p);
});
test('wrong form',()=>reject(/lock/,lock,solve({...lock,locks:{}})));
test('wrong missing ID',()=>{
  const p=solve(lock); p.miss=['book']; reject(/partition/,lock,p);
});
test('forged support surface',()=>{
  const c=config({active:['cam','socks']});
  const p=solve(c); p.list.sort((a,b)=>b.g-a.g);
  const [cam,socks]=p.list;
  Object.assign(cam,{x:0,z:0});
  Object.assign(socks,{x:0,z:0,y:cam.h});
  reject(/protected base/,c,p);
  cam.topOnly=false;
  reject(/protection flag/,c,p);
});
console.log({passed,failed});
if (failed) process.exitCode=1;
