'use strict';
// Run with Node 18+. Optional argument: path to the trusted Sortit solver.js.
const cases = require('./cases.json');
const path = require('node:path');
const solver = process.argv[2] ? require(path.resolve(process.argv[2])) : null;
// Frozen subset: form index, width, depth, height (cm), grams.
const forms = { book:[0,20,14,2,235], jeans:[0,25,18,7,720],
                cam:[0,16,13,11,925], tee:[2,15,13,7,184] };

function placement([id,x,y,z,turn=0]) {
  const [fi,a,b,h,g] = forms[id];
  return {id,x,y,z,turn,fi,w:turn?b:a,d:turn?a:b,h,g,topOnly:id==='cam'};
}
function config(test) {
  const [opening,mouth] = test.opening || [36,24];
  const active = test.list.map(row => row[0]);
  const locks = Object.fromEntries(active.map(id => [id,forms[id][0]]));
  return {W:36,D:24,H:22,opening,mouth,limit:6,goal:'low',first:'cam',active,locks};
}

// Coordinates in hundredths of a cm. All fixtures have at most two items.
function box(v) {
  function units(n) {
    const u = Math.round(n*100);
    if (!Number.isSafeInteger(u) || Math.abs(n*100-u)>1e-7) throw Error('Off grid');
    return u;
  }
  const [x,y,z,w,h,d] = [v.x,v.y,v.z,v.w,v.h,v.d].map(units);
  return {id:v.id,x,y,z,w,d,right:x+w,back:z+d,top:y+h};
}
const dx = (a,b) => Math.min(a.right,b.right)-Math.max(a.x,b.x);
const dz = (a,b) => Math.min(a.back,b.back)-Math.max(a.z,b.z);
const crosses = (a,b) => dx(a,b)>0 && dz(a,b)>0;

// Fixed baseline: interior, lid clearance and final collision only.
function baseline(boxes,c) {
  for (const a of boxes) {
    if (Math.min(a.x,a.y,a.z)<0 || a.right>100*c.W || a.back>100*c.D ||
        a.top>100*c.H-150) return 'bounds';
  }
  const [a,b] = boxes;
  if (b && crosses(a,b) && a.top>b.y && b.top>a.y) return 'collision';
  return 'ok';
}
function check(boxes,c) {
  const basic = baseline(boxes,c);
  if (basic !== 'ok') return basic;
  const w = Math.round(c.opening*100), d = Math.round(c.mouth*100);
  const left = (100*c.W-w)/2, front = (100*c.D-d)/2;
  for (const [i,v] of boxes.entries()) {
    if (v.w>w || v.d>d) return 'opening-size';
    if (v.x<left || v.right>left+w || v.z<front || v.back>front+d) return 'opening-path';
    const p = boxes[i-1];
    if (p && crosses(p,v) && p.top>v.y) return 'blocked';
    if (!v.y) continue;
    if (!p || !crosses(p,v) || p.top!==v.y) return 'floating';
    if (p.id==='cam') return 'fragile';
    if (['cam','jeans'].includes(v.id) && p.id==='tee') return 'soft-base';
    if (v.id==='jeans' && v.y>800) return 'jeans-height';
    const x = v.x+v.w/2, z = v.z+v.d/2;
    if (x<p.x || x>p.right || z<p.z || z>p.back) return 'center';
    const percent = {cam:94,jeans:81,book:71,tee:71}[v.id];
    if (100*dx(p,v)*dz(p,v)<percent*v.w*v.d) return 'support';
    if (1000*Math.max(p.x-v.x,v.right-p.right)>255*v.w ||
        1000*Math.max(p.z-v.z,v.back-p.back)>255*v.d) return 'overhang';
  }
  return 'ok';
}

function inspectPlan(test,c) {
  const {list,miss} = solver.plan(structuredClone(c));
  const ids = [...list.map(v=>v.id),...miss].sort();
  if (ids.join()!==[...c.active].sort().join()) return 'inventory';
  for (const v of list) {
    if (![0,1].includes(v.turn)) return 'rotation';
    const ref = placement([v.id,v.x,v.y,v.z,v.turn]);
    if (['fi','w','d','h','g'].some(k=>v[k]!==ref[k])) return 'form';
  }
  const verdict = check(list.map(box),c);
  if (verdict!=='ok') return verdict;
  return list.length===test.packed ? 'ok '+list.length+'/'+c.active.length :
    'FAIL packed '+list.length+', expected '+test.packed;
}

let baselineMiss=0, errors=0, validatorMiss=0, plannerMiss=0;
console.log('Case                 Expected       Baseline  Checker       '+(solver?'checkPlan   plan':''));
for (const t of cases) {
  const c = config(t), list = t.list.map(placement);
  if ('overrideCameraFlag' in t) list.find(v=>v.id==='cam').topOnly=t.overrideCameraFlag;
  const boxes = list.map(box), base = baseline(boxes,c), actual = check(boxes,c);
  const accept = t.expect==='ok';
  baselineMiss += (base==='ok')!==accept;
  errors += actual!==t.expect;
  let observed='', generated='', detail='';
  if (solver) {
    try {
      observed = solver.checkPlan({list,miss:[]},structuredClone(c))===true ? 'accept' : 'reject';
    } catch (e) {
      observed = ['Outside bag or opening','Support check failed','Obstructed placement'].includes(e.message)
        ? 'reject' : 'error';
      detail=e.message;
    }
    if (observed!==(accept?'accept':'reject')) {
      validatorMiss++;
      observed+=' FAIL';
    } else detail='';
    try { generated=inspectPlan(t,c); } catch(e) { generated='error '+e.message; }
    plannerMiss += !generated.startsWith('ok ');
  }
  console.log([t.id.padEnd(20),t.expect.padEnd(14),base.padEnd(9),actual.padEnd(13),
    observed.padEnd(11),generated,detail].join(' ').trimEnd());
}
console.log('Cases '+cases.length+' | mismatches: baseline '+baselineMiss+', checker '+errors+
  (solver?', checkPlan '+validatorMiss+', plan '+plannerMiss:''));
process.exitCode = errors || validatorMiss || plannerMiss ? 1 : 0;
