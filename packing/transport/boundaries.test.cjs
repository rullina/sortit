'use strict';
const assert=require('node:assert/strict'),s=require('./solver.js');
const c={...s.initial,W:36,D:24,H:22,opening:20,mouth:14,active:['book']};
const p=s.plan(c);
assert.equal(p.list.length,1);
assert.equal(p.list[0].x,8);
assert.equal(s.plan({...c,opening:19.99}).list.length,0);
p.list[0].x=7.99;
assert.throws(()=>s.checkPlan(p,c),/centered opening/);
const q={...c,opening:36,mouth:24,active:['jeans','book'],locks:{jeans:0}};
const item=(id,x,y,support)=>({...s.optionsFor(q,id)[0],x,y,z:0,support});
function stack(x){return {list:[item('jeans',0,0,1),item('book',x,7,(25-x)/20)],miss:[]}}
assert.equal(s.checkPlan(stack(10.10),q),true);
assert.throws(()=>s.checkPlan(stack(10.11),q),/Support/);
assert.throws(()=>s.checkPlan(stack(10.1),{...q,locks:{jeans:1}}),/shape/);
assert.throws(()=>s.checkPlan({...stack(10.1),miss:['fake']},q),/list/);
const personal={...s.initial,handling:'personal'},cam=s.plan(personal);
cam.list.find(o=>o.id==='cam').topOnly=false;
assert.throws(()=>s.checkPlan(cam,personal),/shape|protection/);
// W07 fixed-orientation synthetic protected module. No household inventory.
const part={envelopeMm:[80,90,80],innerMm:[150,140,100]};
function checkModule(open){
 const {envelopeMm:size,innerMm:bounds}=part;
 return size.every((n,i)=>n<=bounds[i]&&(i===2||n<=open[i]))?'candidate':'blocked'
}
assert.equal(checkModule([100,100]),'candidate');
assert.equal(checkModule([70,100]),'blocked');
console.log('Passed insertion, support, lock, identity, camera flag and fixed-opening examples');
