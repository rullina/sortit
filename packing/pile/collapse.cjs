'use strict';
// W07 local probe v1. Bag-local cm, bottom -> right (+X). No solver dependency.
const bag = [54, 24, 34], radius = 2, step = (23-2*radius)/8;
const grid = (n, f) => Array.from({length:n}, (_, i) => f(i));
const distance = (a,b) => Math.hypot(...a.map((x,i) => x-b[i]));
const start = () => ({
  tee: grid(63, k => [23 + step*Math.floor(k/7), 2, 10.5 + 13*(k%7)/6]),
  cam: grid(8, k => [18*(k&1), 15*((k>>1)&1), 12*(k>>2)])
});

function check(frames) {
  const ref = start(), failures = new Set();
  if (!Array.isArray(frames) || frames.length < 2) throw Error('Need release and settled frames');
  let escape = 0, drift = 0;
  for (const frame of frames) for (const id of ['tee','cam']) {
    const points = frame?.[id];
    if (!Array.isArray(points) || points.length !== ref[id].length) throw Error('Missing markers');
    for (const [k,p] of points.entries()) {
      if (!Array.isArray(p) || p.length !== 3 || ![...p].every(Number.isFinite)) throw Error('Invalid XYZ');
      const delta = distance(p,ref[id][k]);
      if (frame === frames[0] && delta > 0.01) failures.add('release');
      if (id === 'cam') drift = Math.max(drift,delta);
      const r = id === 'tee' ? radius : 0;
      p.forEach((v,i) => { escape = Math.max(escape,r-v,v+r-bag[i]); });
      if (r && p.every((v,i) => v < ref.cam[7][i]+r-0.01)) failures.add('case overlap');
    }
  }
  const P = frames.at(-1).tee;
  const gap = P.map(p => bag[0]-radius-p[0]), y = P.map(p => p[1]);
  const height = Math.max(...gap)-Math.min(...gap)+2*radius;
  const drop = P.reduce((sum,p) => sum+p[0],0)/P.length - 32.5;
  const spread = Math.max(...y)-Math.min(...y);
  const contacts = gap.filter(g => g <= 0.5).length;
  // Offset of each quarter-length row from the straight interpolation of its ends.
  const bend = Math.max(...[2,4,6].map(i => grid(7,j =>
    distance(P[7*i+j],P[j].map((v,a) => v+(P[56+j][a]-v)*i/8))
  ).reduce((a,b) => a+b)/7));
  let strain = 0;
  for (let k=0; k<P.length; k++) for (const d of [1,7]) {
    if (k+d >= P.length || (d===1 && k%7===6)) continue;
    strain = Math.max(strain,Math.abs(distance(P[k],P[k+d])/distance(ref.tee[k],ref.tee[k+d])-1));
  }
  if (escape > 0.01) failures.add('escape');
  if (drift > 0.01) failures.add('restraint');
  if (height > 13 || drop < 8) failures.add('insufficient collapse');
  if (contacts < 7) failures.add('unsupported');
  if (spread < 9 || bend < 2) failures.add('no pile');
  if (strain > 0.25) failures.add('distortion');
  return {failures:[...failures],height,drop,spread,bend,contacts,strain,escape,drift};
}
module.exports = {start,check};

if (require.main === module) {
  const assert = require('node:assert/strict');
  // Construct an arch from eight equal segments. Intermediate samples are geometric only.
  function sample(t) {
    const frame = start();
    let x = 0, y = 2;
    const depth = i => 2.5*(1-Math.cos(i*Math.PI/4));
    for (let i=0; i<=8; i++) {
      for (let j=0; j<7; j++) frame.tee[7*i+j].splice(0,2,x,y);
      if (i===8) break;
      const angle = t*Math.acos((depth(i)-depth(i+1))/step);
      x += step*Math.cos(angle);
      y += step*Math.sin(angle);
    }
    // The leading edge travels 10 cm to the wall, then stays in contact.
    for (const p of frame.tee) p[0] += 42+10*Math.min(2*t,1)-x;
    return frame;
  }
  function test(name,edit,expected) {
    const frames = grid(21,i => sample(i/20));
    edit(frames.at(-1),frames[10],frames);
    const result = check(frames);
    console.log(name,JSON.stringify(result,(_,v) => typeof v==='number' ? +v.toFixed(3) : v));
    assert.deepEqual(result.failures,expected);
  }
  test('arch',()=>{},[]);
  test('standing',(_,__,frames)=>frames.forEach((f,i)=>{
    f.tee=start().tee.map(([x,y,z])=>[x+10*i/20,y,z]);
  }),['insufficient collapse','no pile']);
  test('flat',f=>f.tee.forEach((p,k)=>{p[0]=52;p[1]=2+19*Math.floor(k/7)/8}),['no pile']);
  test('crushed',f=>f.tee.forEach(p=>p[2]=17),['distortion']);
  test('floating',f=>f.tee.forEach(p=>p[0]-=1),['unsupported']);
  test('escape',(_,m)=>m.tee[0][0]=52.1,['escape']);
  test('drift',(_,m)=>m.cam.forEach(p=>p[0]+=0.1),['restraint']);
  assert.throws(()=>check([start(),{...start(),tee:[]}]),/Missing/);
}
