// Original synthetic room. Metres, y up. Baked display RGB, no runtime lights.
const unit = v=>v.map(x=>x/Math.hypot(...v));
const dot = (a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const sub = (a,b)=>a.map((x,i)=>x-b[i]);
const cross = ([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
const mix = (a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
export const views = {
  room:[[3.3,4.1,6.1],[0,.83,-.23]],
  cab:[[-.69,1.83,2.6],[-1.22,1.15,-1.27]],
  s03:[[-.99,1.56,.19],[-1.22,1.27,-1.25]],
  front:[[.49,1.076,-.25],[.35,.926,-.732]],
  bag:[[.79,1.29,.1],[.35,1,-.873]]
};
export function vp([eye,at]) {
  const z=unit(sub(eye,at)), x=unit(cross([0,1,0],z)), y=cross(z,x);
  const f=1/Math.tan(Math.PI*37/360), n=.012, far=40;
  const rows=[x,y,z].map((axis,i)=>[...axis,-dot(eye,axis)].map(v=>v*[f*9/16,f,(far+n)/(n-far)][i]));
  rows[2][3]+=2*far*n/(n-far);
  rows.push([...z.map(x=>-x),dot(eye,z)]);
  return Float32Array.from({length:16},(_,i)=>rows[i%4][i>>2]);
}
export const path = Array.from({length:120},(_,i)=>{
  const [a,b,t]=i<60?['room','s03',i/59]:['s03','front',(i-59)/60];
  return vp(views[a].map((v,j)=>mix(v,views[b][j],t*t*(3-2*t))));
});
// Only the pinned synthetic replay is supported. Check the event sequence
// independently so conflicting events and checks cannot corroborate each other.
const steps=[
  ['seen','head','s03'], ['seen','head','cab'],
  ['packed','stand','bag','out'], ['packed','head','front','out'],
  ['packed','stand','bag','back'], ['packed','head','front','back']
];
const same=(a,b)=>Array.isArray(a) && a.length===b.length && b.every((v,i)=>v===a[i]);
// Match the decoded catalog to the fixed scene by typed ID, independent of row order.
function checkCatalog({items,places,asset}) {
  const invalid=()=>{throw new RangeError('Invalid synthetic replay catalog');};
  function index(rows,count) {
    if(!Array.isArray(rows) || rows.length!==count) invalid();
    const byId=new Map();
    for(const row of rows){
      if(typeof row?.id!=='string' || byId.has(row.id)) invalid();
      byId.set(row.id,row);
    }
    return byId;
  }
  const parents=[['room',null],['cab','room'],['s03','cab'],['bag','room'],['front','bag']];
  const locations=index(places,parents.length);
  for(const [id,parent] of parents)if(locations.get(id)?.parent!==parent)invalid();
  const inventory=index(items,2), head=inventory.get('head'), stand=inventory.get('stand');
  if(head?.home!=='s03' || stand?.home!=='s03' || head.fits!==stand.id ||
     head.critical!==true || stand.fits!==undefined) invalid();
  // Pin the three positive millimetre values used for matched geometry.
  if(asset?.item!==head.id || asset.proxy!=='box' || asset.visualOnly!==true ||
     !same(asset.sizeMm,[55,65,55])) invalid();
}
function replayState({events,trip},obs) {
  const invalid=()=>{throw new RangeError('Invalid replay observation or check');};
  if(!Array.isArray(events) || events.length!==steps.length ||
     !Array.isArray(trip?.checks) || trip.checks.length!==steps.length-1 ||
     !same(trip.required,['stand','head']) || !same(trip.outboundSnapshot,trip.required)) invalid();
  let state,focus;
  const packed={out:new Set(),back:new Set()};
  for(const [i,[kind,item,at,leg]] of steps.entries()){
    const id='obs'+(i+1), event=events[i];
    if(event?.id!==id || event.kind!==kind || event.item!==item ||
       event.at!==at || event.leg!==leg) invalid();
    if(item==='head')focus=at;
    if(leg)packed[leg].add(item);
    const missing=trip.required.filter(key=>!packed[leg??'out'].has(key));
    if(i>0){
      const check=trip.checks[i-1];
      if(check?.after!==id || check.focus!==focus || !same(check.missing,missing))invalid();
    }
    if(id===obs)state=Object.freeze({...(i?{after:id}:{}),focus,missing:Object.freeze(missing)});
  }
  if(!state)invalid();
  return state;
}
export function build(fixture,obs='obs4') {
  if (fixture?.synthetic!==true || fixture.version!==1) throw Error('Expected synthetic v1');
  checkCatalog(fixture);
  const state = replayState(fixture,obs);
  const batches=[false,true].map(transparent=>({transparent,position:[],color:[]}));
  const light=[-1.2,1.45,-.95], desk=[.29,1.2,-.62];
  function face(a,b,c,d,hex,alpha=1,glow=false) {
    const batch=batches[+(alpha<1)];
    const rgb=[hex>>16,(hex>>8)&255,hex&255];
    const normal=unit(cross(sub(b,a),sub(c,a)));
    const key=Math.max(0,dot(normal,[.28,.84,.46]));
    for (const p of [a,b,c,a,c,d]) {
      batch.position.push(...p);
      const l=sub(p,light), r=sub(p,desk);
      const warm=1.13/(1+3*dot(l,l))+.67/(1+3*dot(r,r));
      for(let i=0;i<3;i++){
        const factor=glow?1:[.33,.42,.58][i]+.35*key+warm*[1,.61,.24][i];
        batch.color.push(Math.min(1,rgb[i]*factor/255));
      }
      batch.color.push(alpha);
    }
  }
  function box(x,y,z,w,h,d,...style) {
    const p=Array.from({length:8},(_,i)=>[x+w*(i&1?.5:-.5),y+h*(i&2?.5:-.5),z+d*(i&4?.5:-.5)]);
    for(const indices of ['0231','4576','1375','0462','2673','0154'])
      face(...Array.from(indices,i=>p[i]),...style);
  }
  const lit=(...args)=>box(...args,1,true);
  function drum(x,y,z,r0,r1,h,color,steps=24) {
    const p=(i,r,dy)=>[x+r*Math.cos(i*2*Math.PI/steps),y+dy,z+r*Math.sin(i*2*Math.PI/steps)];
    for(let i=0;i<steps;i++){
      const a=p(i,r1,h), b=p(i+1,r1,h);
      face(p(i,r0,0),a,b,p(i+1,r0,0),color);
      face(a,[x,y+h,z],b,b,color);
    }
  }
  // Cool plaster, oak planks, rug, window and distant skyline.
  box(0,-.105,0,4.7,.2,3.6,0x283349);
  for(let i=0;i<24;i++) box(0,0,i*.15-1.725,4.69,.015,.148,[0xb18e78,0xb99780,0xb89175][i%3]);
  for(let i=0;i<12;i++) box(-2.2+i*.4,1.28,-1.77,.4,2.56,.09,0x8898ad);
  box(-2.36,1.28,0,.1,2.56,3.6,0x8a9bb0);
  box(-2.29,.065,0,.04,.13,3.6,0xc9c6c5);
  box(0,.065,-1.69,4.65,.13,.06,0xc9c6c5);
  box(.04,.019,.46,2.9,.022,1.86,0x385466);
  for(let i=0;i<15;i++) box(.04,.031,.46+.115*(i-7),2.83,.003,.014,i%7?0x496675:0xe6b880);
  box(-2.28,1.54,.29,.07,1.54,2.16,0x243648);
  lit(-2.24,1.54,.29,.02,1.4,2.03,0x6885ac);
  for(let i=0;i<14;i++){
    const h=.17+(i*7%11)*.039, z=-.63+i*.142;
    lit(-2.22,.84+h/2,z,.02,h,.142,0x334769);
    for(let j=0;j<3;j++) if ((i+j)%3 && h>.12*j+.07) lit(-2.207,.89+.12*j,z,.01,.038,.034,0xffcd95);
  }
  for(const z of [-.08,.66]) box(-2.196,1.54,z,.044,1.44,.043,0x26344e);
  box(-2.2,.825,.29,.26,.052,2.22,0xeacdb2);
  // Open timber cabinet and work light.
  box(-1.22,.045,-1.34,1.56,.08,.72,0x353144);
  box(-1.22,1.19,-1.63,1.42,2.23,.07,0x7e4736);
  for(const x of [-1.945,-.495]) box(x,1.19,-1.335,.065,2.23,.61,0xc28457);
  for(const y of [.11,.63,1.13,1.69,2.28]) box(-1.22,y,-1.33,1.44,.064,.61,0xe6ad78);
  lit(-1.22,1.65,-1.068,1.36,.016,.027,0xffdf92);
  for(const x of [-1.57,-.87]) {
    box(x,.365,-1.34,.67,.438,.59,0xad6846);
    box(x,.49,-1.03,.153,.029,.035,0xf6bf6e);
    box(x,.858,-1.35,.58,.38,.456,0x768188);
    box(x,.887,-1.117,.222,.071,.01,0xeaddbd);
  }
  box(-1.22,1.168,-1.29,.447,.012,.367,0x51383b);
  for(let i=0;i<6;i++){
    const h=.289+i%3*.055;
    box(-1.86+i*.067,1.162+h/2,-1.302,.062,h,.33,[0x448079,0xfeca78,0xa04937][i%3]);
    box(-1.86+i*.067,1.218,-1.135,.062,.017,.005,0xf1d9bc);
  }
  for(let i=0;i<3;i++) box(-.76,1.204+i*.084,-1.295,.304,.08,.333,[0x738590,0x427776,0xba5b3d][i]);
  for(let i=0;i<3;i++) {
    box(-1.66+.432*i,1.897,-1.3,.39,.342,.41,0x3e5060);
    box(-1.66+.432*i,1.925,-1.091,.147,.05,.012,0xf2c99c);
  }
  // Writing desk, display, keyboard, task lamp and looped cable.
  for(const x of [.022,1.976]) for(const z of [-1.43,-.69]) box(x,.371,z,.079,.737,.079,0x25394a);
  box(1,.75,-1.06,2.2,.08,1.036,0xdeb491);
  box(1.25,.794,-.935,1.03,.008,.564,0x34515d);
  box(1.26,1.061,-1.379,.077,.532,.062,0x172733);
  box(1.26,1.36,-1.37,1.1,.655,.06,0x1c2832);
  lit(1.26,1.36,-1.338,1.049,.602,.006,0x416580);
  for(let i=0;i<8;i++) lit(.934+i*.087,1.354+Math.sin(i)*.076,-1.33,.045,.183,.007,0x80c9c7);
  box(1.21,.824,-.903,.551,.044,.187,0x192737);
  for(let i=0;i<14;i++) for(let j=0;j<4;j++) box(.966+i*.037,.853,-.966+j*.04,.033,.014,.035,0xb4c8cc);
  drum(1.84,.79,-1.278,.128,.12,.035,0x233846);
  drum(1.84,.825,-1.278,.016,.016,.6,0xecaa6a);
  drum(1.84,1.317,-1.278,.19,.092,.193,0xda7443);
  lit(1.84,1.314,-1.278,.247,.018,.247,0xffce72);
  for(let i=0;i<50;i++) box(.851+.164*Math.cos(.15*i),.812,-1.15+.115*Math.sin(.15*i),.028,.015,.018,0x141d2e);
  // Bag shell and seams. The front pocket has a 150 × 140 × 100 mm interior.
  box(.35,.797,-.925,.403,.014,.372,0x383449);
  for(const x of [.184,.516]) box(x,1.031,-.803,.022,.46,.027,0x2d6669);
  box(.35,1.255,-.944,.356,.034,.263,0x338482);
  for(const x of [.281,.419]) box(x,1.31,-.937,.02,.076,.028,0x203944);
  box(.35,1.354,-.937,.158,.019,.028,0x203944);
  for(const y of [.852,.998]) box(.35,y,-.693,.162,.006,.009,0x90e7cd);
  for(const x of [.272,.428]) box(x,.925,-.693,.006,.14,.009,0x90e7cd);
  box(.408,.982,-.684,.013,.036,.009,0xffbd60);
  const packed=['obs3','obs4','obs5','obs6'].includes(obs);
  for(let i=-1;i<=1;i++){
    const x=(packed?.36:-1.675)+.038*i,z=packed?-.931:.285,y=packed?.805:.01;
    drum(x,y,z,.017,.015,.407,0x293742);
    for(const dy of [.018,.252,.366]) drum(x,y+dy,z,.018,.018,.025,0xbacecc);
  }
  if(state.focus!=='cab'){
    const [w,h,d]=fixture.asset.sizeMm.map(mm=>mm/1000);
    const [x,y,z]=state.focus==='front'?[.35,.855,-.74]:[-1.22,1.174,-1.214];
    box(x,y+h/2,z,w,h,d,0xff8732);
    box(x,y+h*.67,z+d*.5+.0001,.041,.009,.0002,0xffda7d);
    drum(x,y+.001,z,.033,.032,.003,0x563736);
  }
  box(.35,1.021,-.937,.329,.43,.27,0x4bbcb8,.29);
  box(.35,.925,-.744,.15,.14,.1,0x78e8cf,.19);
  return {state,clear:[.062,.091,.147],batches:batches.map(b=>({...b,position:new Float32Array(b.position),color:new Float32Array(b.color)}))};
}
