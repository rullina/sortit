'use strict';
// Run with Node 24. The optional argument overrides the original solver path.
const assert = require('node:assert/strict');
const {plan, initial: c, checkPlan, cross} = require(require('node:path').resolve(
  process.argv[2] || require('node:path').resolve(__dirname, '../../../../../packing/transport/solver.js')
));
const base = plan(c);
const item = (p,id) => p.list.find(v => v.id === id);
const top = v => v.y + v.h;
function change(p, edits) {
  // Discard cached scores. Recompute all reported measurements.
  const q = structuredClone({list:p.list, miss:p.miss});
  for (const [id,delta] of Object.entries(edits)) Object.assign(item(q,id),delta);
  q.list.sort((a,b) => a.y-b.y || a.z-b.z || a.x-b.x);
  return q;
}
function measure(p) {
  assert(checkPlan(p,c));
  assert.deepEqual(p.miss,[]);
  const cam = item(p,'cam');
  const sum = fn => p.list.reduce((s,v) => s + v.g * fn(v),0);
  const mass = sum(() => 1);
  const x = sum(v => v.x+v.w/2)/mass, z = sum(v => v.z+v.d/2)/mass;
  const y = sum(v => v.y+v.h/2)/mass;
  const load = id => sum(v => +(v.y === top(item(p,id)) && cross(v,item(p,id))));
  const blockers = p.list.filter(v => v.y >= top(cam) && cross(v,cam)).length;
  const peak = Math.max(...p.list.map(top));
  assert.deepEqual([mass,peak,blockers,load('cam'),load('jeans'),load('sweat')],
                   [3643,16,0,0,496,624]);
  return {mass,peak,x,z,y,offset:Math.hypot(x-c.W/2,z-c.D/2),blockers};
}
// Two vertical finger paths, each 2 cm thick and 4 cm wide, centered
// on the wrapped camera sides. Descend 3 cm below its top. Tangency passes.
function grip(p) {
  const a = item(p,'cam');
  return [a.x-2,a.x+a.w].every(x => {
    const pad = {x,w:2,z:a.z+a.d/2-2,d:4};
    return x>=0 && x+pad.w<=c.W &&
      !p.list.some(v => top(v)>top(a)-3 && cross(v,pad));
  });
}
console.log('Default',measure(base));
console.table(base.list.map(({id,x,z,y,w,d,h}) => ({id,x,z,y,w,d,h})));
assert(grip(base));
const cam = item(base,'cam'), bottle = item(base,'bottle');
assert.equal(cam.z-bottle.z-bottle.d,2);
assert.equal(bottle.y+bottle.h/2,top(cam));
assert.equal(Math.min(cam.x+cam.w,bottle.x+bottle.w)-Math.max(cam.x,bottle.x),14);
assert(checkPlan(change(base,{bottle:{z:10}}),c));
assert.throws(() => checkPlan(change(base,{bottle:{z:10.1}}),c),/Obstructed/);
for (const x of [27,26.9,25]) {
  const moved = change(base,{stripe:{x}});
  measure(moved);
  assert.equal(grip(moved),x>=27);
}
const alt = change(base,{
  bottle:{x:2,z:0}, tee:{x:4,z:8},
  stripe:{x:31,z:11,turn:0,w:19,d:8}, pouch:{x:33,z:20,turn:0,w:17,d:11}
});
console.log('Rearranged',measure(alt));
assert(grip(alt));
assert.throws(() => checkPlan(change(alt,{bottle:{z:0.1}}),c),/Obstructed/);
// Move both parallel rolls together until the tee reaches the camera.
const settled = change(alt,{bottle:{z:2},tee:{z:10},stripe:{z:12}});
measure(settled);
assert(grip(settled));
assert.equal(cam.z-item(settled,'bottle').z-bottle.d,8);
console.log('PASS: default, contact boundaries, grip loss, rearrangement and settling probe');
