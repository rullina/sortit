'use strict';

// Static displacement demonstration. Dimensions in cm, normal forces in N,
// pressures in kPa. The constitutive curves below are uncalibrated examples.
function solvePressure({kg=10,mode='flat',offset=0,protection='wrapped'}={}){
  if(!Number.isFinite(kg)||kg<0||!Number.isFinite(offset)||Math.abs(offset)>12)
    throw new RangeError('Expected nonnegative mass and offset within ±12 cm');
  if(!['flat','wheel'].includes(mode)||!['wrapped','case','none'].includes(protection))
    throw new RangeError('Unknown contact or protection mode');

  const wheel=mode==='wheel',wrap=protection==='wrapped',lid=protection!=='none';
  const force=kg*9.81,base=wrap?2:0,roof=base+(lid?12:10),height=19;
  const radius=wheel?2.5:18,depth=wheel?2:12;
  const left=Math.max(-24,offset-radius),right=Math.min(24,offset+radius);
  const area=(right-left)*depth*2,pressure=10*force/area;
  // This rectangular column includes padded voids around the loose gear.
  const x0=Math.max(-9,left),x1=Math.min(9,right),z1=Math.min(7.5,depth);
  const directArea=2*z1*Math.max(0,x1-x0),otherArea=area-directArea;
  // Illustrative 1:1 lateral spread through the top wrap. Preserve force,
  // clip the spread to the footprint and do not create a new load path.
  const spread=wrap?2:0;
  const loadedArea=directArea>0?(Math.min(9,x1+spread)-Math.max(-9,x0-spread))*
    (2*Math.min(7.5,z1+spread)):0;
  const center=Math.max(x0,Math.min(x1,0));
  const edgeFactor=directArea?Math.max(0,1-(center/9)**2)**2:0;
  const strain=p=>.78*p/(p+3.6);
  const bend=p=>lid?edgeFactor*1.05*p/(p+24):0;
  // Two parallel stacks under one rigid platen. The case stack's top textile,
  // flexible lid and bottom wrap act in series. The base remains level.
  const cameraStroke=f=>(height-roof)*strain(10*f/directArea)+
    bend(10*f/loadedArea)+base*strain(10*f/270);
  const otherStroke=f=>height*strain(10*f/otherArea);
  let caseForce=0;
  if(directArea&&force){
    if(!otherArea)caseForce=force;
    else{
      // Equal stroke at both branches, reaction sum constrained to mg.
      let lo=0,hi=force;
      for(let i=0;i<54;i++){
        const mid=(lo+hi)*.5;
        if(cameraStroke(mid)<otherStroke(force-mid))lo=mid;
        else hi=mid;
      }
      caseForce=(lo+hi)*.5;
    }
  }
  const otherForce=force-caseForce;
  const casePressure=loadedArea?10*caseForce/loadedArea:0;
  const deflection=bend(casePressure),clearance=(lid?.6:0)-deflection;
  const bottomDrop=base*strain(10*caseForce/270),topDrop=bottomDrop+deflection;
  const drop=directArea?cameraStroke(caseForce):otherStroke(otherForce);
  const topCompression=directArea?drop-topDrop:0;
  const residual=directArea&&otherArea?drop-otherStroke(otherForce):0;

  // Smooth shape functions interpolate the solved displacement for rendering.
  // The lid is clamped at its rim. Signed clearance is a geometric warning,
  // not a contact force on internal components or a fracture criterion.
  function smooth(u){return u<=0?0:u>=1?1:u*u*(3-2*u)}
  function roofDrop(x,z){
    if(!deflection)return bottomDrop;
    const rx=(x-center)/(x<center?9+center:9-center);
    const a=Math.max(0,1-rx*rx),b=Math.max(0,1-z*z/56.25);
    return bottomDrop+deflection*a*a*b*b;
  }
  const fade=wheel?5:4;
  const margin=directArea?2:Math.max(.001,Math.abs(offset)-radius-9);
  function at(x,z,y){
    if(!force||y<=0)return y;
    const az=Math.abs(z),ax=Math.abs(x);
    const cover=smooth(1-Math.max(0,left-x,x-right)/fade)*
      smooth(1-Math.max(0,az-depth)/fade);
    const cloth=y*(1-cover*drop/height);
    // Interpolate in the soft annulus surrounding the rigid footprint.
    if(ax>=9+margin||az>=9.5)return cloth;
    const k=smooth((9+margin-ax)/margin)*smooth((9.5-az)*.5);
    let core;
    if(y<=base)core=y*(1-bottomDrop/base);
    else{
      const cap=roofDrop(x,z);
      if(y<roof)core=y-bottomDrop-(cap-bottomDrop)*(y-base)/(roof-base);
      else{
        const stroke=Math.min(drop-cap,(height-roof)*.995);
        core=y-cap-stroke*cover*(y-roof)/(height-roof);
      }
    }
    return cloth+k*(core-cloth);
  }
  return {drop,force,area,pressure,caseForce,casePressure,bottomDrop,topDrop,
    deflection,clearance,at,roofDrop,otherForce,loadedArea,directArea,
    topCompression,residual};
}
// Stop before the body creates a second support outside the wheel patch.
function solveBench(options){
  const r=solvePressure(options);
  if(options.mode!=='wheel'||r.drop<=9.6)return r;
  let lo=0,hi=options.kg;
  for(let i=0;i<42;i++){
    const kg=(lo+hi)/2;
    if(solvePressure({...options,kg}).drop>9.6)hi=kg;else lo=kg;
  }
  return {...solvePressure({...options,kg:lo}),stopped:true}
}
if(typeof module!=='undefined')module.exports={solvePressure,solveBench};
