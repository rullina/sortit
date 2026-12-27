'use strict';
const assert=require('node:assert/strict');
const {initial,plan,checkPlan}=require('./solver');
const {planWithPile,pileInput,applyPiles,pileMeasure}=require('./ranking');
const simulate=require('../pile/pile');
let changed=false;
for(const handling of ['unknown','personal']){
 const c={...initial,handling},old=plan(c),p=planWithPile(c);
 assert(checkPlan(p,c));assert.deepEqual(p.miss,old.miss);
 assert.equal(p.wrapped,old.wrapped);
 const tr=p.transport;
 assert.equal(tr.pileCount,12);
 assert.deepEqual(p.list,tr.options[0].list);
 let score=0;
 for(const o of tr.options){
  assert(checkPlan(o,c));
  assert.equal(o.baseScore,Math.max(...o.tests.map(t=>t.score)));
  assert(o.score>=score);score=o.score;
  assert.equal(o.pile.turns.length,4);
  assert(o.pile.turns.every(t=>t.contactError<.001&&t.penalty>=0&&t.penalty<=1));
  const reference=pileMeasure(pileInput(o,c),input=>simulate({...input,finalOnly:false}));
  assert.deepEqual(reference,o.pile.turns);
 }
 const m=tr.options[0];
 console.log(handling,'turns',tr.pileCount,'winner',m.pile.original+1,'index',m.score.toFixed(3),'max residual',Math.max(...tr.options.flatMap(o=>o.pile.turns.map(t=>t.contactError))));
 changed||=tr.changed;
 assert.throws(()=>applyPiles(old,c,[],checkPlan),/Incomplete/);
}
assert(changed,'Expected the gravity pass to change at least one example');
assert.throws(()=>pileMeasure({list:[],dims:[1,1,1]},()=>({frames:[new Float32Array(3)],contactError:2})),/Unresolved/);
assert.deepEqual(planWithPile({...initial,active:[]}),plan({...initial,active:[]}));
console.log('Ranked replays and fail-closed checks passed')
