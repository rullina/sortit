'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {evaluateTransport}=require('./transport.js');
const s=require('./solver.js');
const context=vm.createContext({});
for(const file of ['tumble.js','transport.js','solver.js'])vm.runInContext(fs.readFileSync(require.resolve('./'+file),'utf8'),context);
assert.equal(typeof context.plan,'function');
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const test=(p,face,type='drop')=>p.tests.find(t=>t.face===face&&t.type===type);
const c={settle:false,W:30,H:30,D:30,loadKg:20,dropCm:60};
const body={id:'book',x:10,y:10,z:10,w:10,h:10,d:10,g:1000};
const pad={...body,id:'tee',x:20,g:100},hard={...pad,id:'bottle'};
const bare=evaluateTransport([body],c),soft=evaluateTransport([body,pad],c);
const contact=evaluateTransport([body,hard],c);
close(test(bare,'right').energyJ,5.886);
close(test(bare,'right').gapCm,10);
close(test(soft,'right').padCm,10);
close(test(soft,'right').gapCm,0);
close(test(soft,'left').padCm,0);
close(test(soft,'left').score,test(bare,'left').score);
assert(test(soft,'right').forceN<test(bare,'right').forceN);
assert(test(contact,'right').items.book.score>test(bare,'right').score);
assert.equal(test(contact,'right').items.book.hardId,'bottle');
const half=evaluateTransport([body,{...pad,d:5}],c);
close(test(half,'right').padCm,5);
close(test(half,'right').gapCm,5);
close(test(half,'right').forceN,(test(soft,'right').forceN+test(bare,'right').forceN)/2);
const opposite=evaluateTransport([body,{...pad,x:0}],c);
close(test(opposite,'left').forceN,test(soft,'right').forceN);
const front=evaluateTransport([body,{...pad,x:10,z:20}],c);
close(test(front,'front').padCm,10);
close(test(front,'back').padCm,0);
const parallel=evaluateTransport([body,{...hard,x:0}],c);
for(const face of ['top','bottom','front','back']){
  const t=test(parallel,face,'press');
  close(t.items.book.forceN,98.1);
  close(t.items.book.forceN+t.items.bottle.forceN,196.2);
}
for(const face of ['left','right']){
  const t=test(parallel,face,'press');
  close(t.items.book.forceN,196.2);
  close(t.items.bottle.forceN,196.2);
}
close(evaluateTransport([body],{...c,dropCm:0,loadKg:0}).score,0);
close(evaluateTransport([],c).score,0);
close(test(evaluateTransport([body],{...c,dropCm:120}),'top').energyJ,2*test(bare,'top').energyJ);
close(test(evaluateTransport([body],{...c,loadKg:40}),'top','press').forceN,392.4);
const partial=evaluateTransport([body,{...hard,x:0,h:5}],c);
close(test(partial,'top','press').items.bottle.forceN,0);
close(test(partial,'top','press').items.book.forceN,196.2);
let count=0;
for(const changes of [{},{handling:'personal'},{handling:'personal',secured:false},
  {handling:'personal',opening:48,mouth:29},{handling:'personal',H:18},
  {goal:'reach',locks:{tee:2}},{goal:'smooth',locks:{stripe:1}},
  {loadKg:0,dropCm:0},{limit:1.2},{active:[]},{active:['cam']},
  {active:['socks']},{active:['cam','sweat'],handling:'personal'}]){
  const conf={...structuredClone(s.initial),...changes};
  const plan=s.plan(conf),{options,selected,count:tried}=plan.transport;
  s.checkPlan(plan,conf);
  assert.doesNotThrow(()=>JSON.stringify(plan));
  assert.equal(selected,0);
  assert(tried>=options.length&&tried<=72&&options.length>=1&&options.length<=3);
  assert.deepEqual(options[0].list,plan.list);
  assert.equal(options[0].index,plan.index);
  assert.equal(new Set(options.map(o=>JSON.stringify(o.list))).size,options.length);
  for(let i=0;i<options.length;i++){
    const o=options[i];count++;
    s.checkPlan(o,conf);
    assert.equal(o.wrapped,plan.wrapped);
    assert.equal(o.miss.length,plan.miss.length);
    if(i)assert(o.score>=options[i-1].score);
    assert.equal(o.tests.length,12);
    assert.equal(new Set(o.tests.map(t=>t.type+t.face)).size,12);
    const recomputed=evaluateTransport(o.list,conf);
    assert.deepEqual(recomputed.tests,o.tests);
    close(o.score,Math.max(...o.tests.map(t=>t.score)));
    for(const t of o.tests){
      if(o.wrapped)assert.equal(t.target,'cam');
      for(const item of o.list){
        const row=t.items[item.id];
        for(const key of ['energyJ','forceN','pressureKPa','padCm','gapCm','score'])
          assert(row[key]>=0&&Number.isFinite(row[key]));
      }
    }
  }
}
console.log('Transport checks passed for',count,'ranked plans across 13 configurations plus analytical fixtures');
