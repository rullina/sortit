'use strict';
const {plan,initial}=require('./solver.js'),{pileMeasure,pileInput}=require('./ranking.js');
const simulate=require('../pile/pile.js');
const inputs=new Map();
for(const handling of ['unknown','personal']){
 const c={...initial,handling};
 for(const o of plan(c).transport.options){
  const input=pileInput(o,c),key=JSON.stringify(input);
  if(!inputs.has(key))inputs.set(key,pileMeasure(input,simulate))
 }
}
module.exports=Array.from(inputs);
