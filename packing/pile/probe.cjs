const run=require('./pile.js'),{check}=require('./collapse.cjs');
const list=require('./fixtures.js').probe;
function test(spec={}){
 const result=run({list,...spec}),[b,c]=result.bodies;
 const frames=result.frames.map(P=>({
   tee:Array.from({length:63},(_,i)=>{let k=3*(Math.floor(i/7)+9*(i%7));return [...P.slice(k,k+3)]}),
   cam:Array.from({length:8},(_,k)=>c.size.map((w,i)=>c.p[i]+w*((k>>i&1)-.5)))
 }));
 return check(frames)
}
if(require.main===module)for(const seconds of [.6,1.2,1.8])console.log(seconds,test({seconds}));
module.exports=test;
