'use strict';
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const {solvePressure}=require('./pressure.js');
const context={};
vm.runInNewContext(fs.readFileSync(require.resolve('./pressure.js'),'utf8'),context);
assert.equal(typeof context.solvePressure,'function');
const close=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
for(const options of [{kg:-1},{kg:Infinity},{offset:13},{offset:NaN},
  {mode:'unknown'},{protection:'unknown'}]){
  assert.throws(()=>solvePressure(options),RangeError);
}
let n=0;
for(const mode of ['flat','wheel']){
  for(const protection of ['wrapped','case','none']){
    const base=protection==='wrapped'?2:0;
    const roof=base+(protection==='none'?10:12);
    for(const offset of [0,.5,3,6,6.5,7,8,9,10,11,11.49,11.5,11.75,12]){
      let prev=null;
      for(const kg of [0,.1,1,5,10,15,20,23,30,50,100]){
        const c={mode,offset,kg,protection};
        const p=solvePressure(c),mirror=solvePressure({...c,offset:-offset});
        n++;
        close(p.force,9.81*kg);
        close(p.pressure*p.area*.1,p.force);
        close(p.casePressure*p.loadedArea*.1,p.caseForce);
        close(p.caseForce+p.otherForce,p.force);
        close(p.residual,0);
        close(p.topDrop,p.bottomDrop+p.deflection);
        close(p.clearance,protection==='none'?0:.6-p.deflection);
        assert(p.drop>=p.topDrop&&p.drop<19);
        assert(p.caseForce>=0&&p.otherForce>=0);
        assert(p.loadedArea>=p.directArea);
        if(protection!=='wrapped')close(p.bottomDrop,0);
        if(!kg||!p.directArea)close(p.caseForce,0);
        if(p.directArea===p.area)close(p.otherForce,0);
        if(prev){
          assert(p.drop>=prev.drop&&p.caseForce>=prev.caseForce);
          assert(p.clearance<=prev.clearance);
        }
        prev=p;
        close(p.drop,mirror.drop);
        close(p.casePressure,mirror.casePressure);
        close(p.roofDrop(9,0),p.bottomDrop);
        close(p.roofDrop(0,7.5),p.bottomDrop);
        close(p.roofDrop(Math.max(0,offset-(mode==='flat'?18:2.5)),0),p.topDrop);
        const half=mode==='flat'?18:2.5;
        for(const x of [-24,-9,-5,0,6,8,9,9.25,10,11,12,24,offset-half,offset+half]){
          if(x>24)continue;
          for(const z of [0,2,5,7.5,8.5,9.5,12,15]){
            close(p.at(x,z,0),0);
            // At exact rim tangency the two closed footprints meet on a
            // line of zero area, outside either loaded surface interior.
            const tangent=offset===11.5&&mode==='wheel'&&x===9;
            if(!tangent&&Math.abs(x-offset)<=half&&z<=(mode==='flat'?12:2))
              close(p.at(x,z,19),19-p.drop);
            if(Math.abs(x)<=9&&z<=7.5){
              close(p.at(x,z,base),base-p.bottomDrop);
              close(p.at(x,z,roof),roof-p.roofDrop(x,z));
            }
            let prior=0;
            for(let y=1;y<=19;y++){
              const h=p.at(x,z,y);
              assert(h>prior&&h<=y+1e-8);
              close(h,mirror.at(-x,z,y));
              if(!kg)close(h,y);
              prior=h;
            }
          }
        }
      }
    }
  }
}
const flat=solvePressure({kg:20}),wheel=solvePressure({kg:20,mode:'wheel'});
const bare=solvePressure({kg:20,mode:'wheel',protection:'case'});
close(flat.area,864);
close(wheel.area,20);
close(wheel.pressure,98.1);
assert(wheel.casePressure<bare.casePressure&&wheel.deflection<bare.deflection);
assert(wheel.clearance>0&&bare.clearance<0);
close(solvePressure({offset:-12}).area,720);
console.log('Passed',n,'static compression cases and their mirrors');

const {solveBench}=require('./pressure.js');
let count=0,stops=0;
for(const protection of ['wrapped','case','none'])for(const mode of ['flat','wheel']){
 for(let offset=-12;offset<=12;offset++)for(let kg=0;kg<=35;kg++){
   const a=solveBench({protection,mode,offset,kg});
   assert(a.drop<=9.6);assert(a.force<=kg*9.81+1e-8);
   close(a.caseForce+a.otherForce,a.force);
   if(a.stopped){
     close(a.drop,9.6);assert(a.force<kg*9.81&&mode==='wheel');stops++
   }else close(a.force,kg*9.81);
   count++
 }
}
assert(stops>0);
console.log('Bench UI combinations',count,'stopped before secondary contact',stops);
