const assert=require('node:assert/strict')
const {solve}=require('./packing.js')
let tested=0
for(let type of [0,1,2])for(let head of [false,true])for(let extra of [false,true]){
 const p=solve(type,head,extra)
 const all=p.items
 assert.equal(all.length+p.missing.length,5+Number(head)+Number(extra))
 assert.equal(new Set(all.map(a=>a[0])).size,all.length)
 assert.equal(p.num,[[6,0],[0,0],[120,240]][type][+extra])
 if(type===0&&extra)assert.deepEqual(p.missing,["Второй свет"])
 if(type===1)assert.deepEqual(p.missing,["Камера в защите"])
 assert.equal(p.num===0,p.missing.length>0)
 assert.ok(p.mass<=p.limit)
 assert.equal(all.some(a=>a[0]==='Головка'),head)
 for(const a of all){
  const [n,w,h,d,m,c,t,x,y,z]=a
  if(x===0&&z<=11){
   assert.ok(w<=p.entry&&Math.abs(x)+w/2<=12&&Math.abs(z)+d/2<=11&&y-h/2>=0&&y+h/2<=p.H)
   if(n==='Камера в защите')assert.ok(z<0&&y>18)
  }else if(n==='Стойка'){assert.ok(w<=7.8&&h<=34.5&&d<=8)}
  else{assert.equal(n,'Головка');assert.ok(w<=15&&h<=14&&d<=7)}
  for(let b of all)if(b!==a)assert.ok([0,1,2].some(i=>Math.abs(a[7+i]-b[7+i])>=(a[i+1]+b[i+1])/2))
 }
 const slots=Array.from({length:type===2?6:4},(_,i)=>[Math.floor(i/2)*18+9,i%2?5.5:-5.5])
 const masses=[1.85,1.1,.60,.42,...(extra?[1.1]:[])]
 let count=0,best=[Infinity,Infinity]
 function evaluate(left,Y,Z,index=0){
  if(type===1)return
  if(index===masses.length){
   count++
   const cost=[Math.round((Z+p.mass*11)*1000),Math.round(Math.abs(Y-p.mass*p.H/2)*1000)]
   if(cost[0]<best[0]||cost[0]===best[0]&&cost[1]<best[1])best=cost
   return
  }
  for(const pos of left){
   if(!index&&(pos[0]<18||pos[1]>0))continue
   evaluate(left.filter(v=>v!==pos),Y+masses[index]*pos[0],Z+masses[index]*pos[1],index+1)
  }
 }
 evaluate(slots,17*.78+(head?12*.23:0),-4.5*.78+(head?15*.23:0))
 assert.equal(p.num,count)
 if(count)assert.deepEqual(p.score.slice(1),best)
 tested++
}
console.log(tested,'packing profiles passed')
