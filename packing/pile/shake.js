'use strict';
// Row-major local-to-world rotation followed by centre displacement in cm.
// Deliberately synthetic drives. Each path starts and finishes at rest.
function shakePath(kind,seed=1,strength=1,base){
 if(!['carry','car','throw'].includes(kind)||!Number.isFinite(strength)||strength<.5||strength>1.5)throw Error('Invalid shake');
 const {sin,cos,PI}=Math;
 let state=seed>>>0;
 const rnd=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 const phase=Array.from({length:10},()=>rnd()*PI*2);
 const bumps=Array.from({length:4},(_,i)=>[.38+i*.55+.25*rnd(),.5+rnd(),rnd()>.5?1:-1]);
 const sign=rnd()>.5?1:-1;
 function ramp(t){const f=Math.min(1,Math.max(0,t));return f*f*(3-2*f)}
 return Array.from({length:331},(_,i)=>{
  const t=i/100;
  const wave=(f,k)=>sin(2*PI*f*t+phase[k]+.25*sin(5*t+phase[(k+2)%10]));
  const bump=(c,w)=>Math.abs(t-c)>=w?0:cos(.5*PI*(t-c)/w)**2;
  const env=ramp(t/.32)*ramp((2.65-t)/.38)*strength;
  let x=0,y=0,z=0,roll=0,pitch=0,yaw=0;
  if(kind==='carry'){
   x=env*(2.8*wave(.91,1)+.6*wave(1.28,6));
   y=env*(1.75*wave(1.82,2)+.24*wave(2.8,7));
   z=env*4.2*wave(.91,3);roll=env*.095*wave(.91,1);
   pitch=env*.12*wave(.91,4);yaw=env*.05*wave(1.1,5)
  }else if(kind==='car'){
   x=env*(2.5*wave(.75,1)+.22*wave(4.2,3));
   y=env*(.56*wave(4.7,2)+.13*wave(8.3,5));z=env*1.5*wave(.95,4);
   roll=env*.044*wave(2.1,6);pitch=env*.035*wave(2.5,4);yaw=env*.03*wave(1.1,5);
   for(const [c,a,d] of bumps){
    const kick=env*a*bump(c,.115);
    y+=2*kick;roll+=.044*kick*d;z+=kick*.52*d
   }
  }else{
   const lift=bump(.72,.32),second=bump(1.89,.27);
   const hit=bump(1.09,.085)+.75*bump(2.21,.09);
   x=env*sign*(6*lift-4*second+1.3*wave(1.4,6));
   y=env*(12*lift+9*second-2.7*hit+.6*wave(2.1,3));
   z=env*(4*wave(.98,2)+2*hit);
   roll=env*sign*(.75*lift-.64*second+.16*wave(1.6,3));
   pitch=env*(.44*wave(.92,7)+.09*hit);yaw=env*.26*wave(1.25,2)
  }
  const a=cos(roll),b=sin(roll),c=cos(pitch),d=sin(pitch),e=cos(yaw),f=sin(yaw);
  const pose=[a*e,-b*c+a*f*d,b*d+a*f*c,b*e,a*c+b*f*d,b*f*c-a*d,-f,e*d,e*c,x,y,z];
  if(!base)return pose;
  // Retain the orientation left by a manual tilt or earlier shake.
  const out=pose.slice();
  for(let k=0;k<9;k+=3)for(let j=0;j<3;j++)
   out[k+j]=pose[k]*base[j]+pose[k+1]*base[j+3]+pose[k+2]*base[j+6];
  return out
 })
}
if(typeof module!=='undefined')module.exports=shakePath;
