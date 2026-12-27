'use strict';
const pileCache=new Map(PRESET_PILES);
const pileUrl='PILE_URL';
const workerSource=[pileFolds,pileRun,pileMeasure].map(fn=>fn.toString()).join('\n')+
 '\nonmessage=e=>postMessage(pileMeasure(e.data,pileRun))';
function estimatePile(input){
 const key=JSON.stringify(input);
 if(pileCache.has(key))return Promise.resolve(pileCache.get(key));
 return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}));
  let worker,timeout;
  function release(){clearTimeout(timeout);worker?.terminate();URL.revokeObjectURL(url)}
  try{
   worker=new Worker(url);
   timeout=setTimeout(()=>{release();reject(Error('Turnover timed out'))},60000);
   worker.onmessage=e=>{
    release();
    if(pileCache.size>=24)pileCache.delete(pileCache.keys().next().value);
    pileCache.set(key,e.data);resolve(e.data)
   };
   worker.onerror=e=>{release();reject(Error(e.message))};
   worker.postMessage(input)
  }catch(e){release();reject(e)}
 })
}
async function rankedPlan(c){
 const base=plan(c);
 if(!canSimulate(base))return base;
 const caption=document.querySelector('#veil span'),original=caption.textContent;
 let count=0;
 const total=base.transport.options.length;
 caption.textContent='W07 · 0 / '+total;
 try{
  const results=await Promise.allSettled(base.transport.options.map(async o=>{
   const stats=await estimatePile(pileInput(o,c));
   caption.textContent='W07 · '+(++count)+' / '+total;
   return stats
  }));
  if(results.some(r=>r.status==='rejected'))throw results.find(r=>r.status==='rejected').reason;
  return applyPiles(base,c,results.map(r=>r.value),checkPlan)
 }catch(err){
  console.warn('Pile comparison unavailable',err);
  base.transport.pileUnavailable=true;
  return base
 }finally{caption.textContent=original}
}
function showPileLink(option){
 const link=document.getElementById('pileLab');
 if(!link)return;
 const m=option?.pile;
 link.href=m?pileUrl+'#plan='+encodeURIComponent(JSON.stringify({...pileInput(option,config),degrees:m.worst.degrees})):pileUrl;
 link.textContent=m?'Replay pile ↗':'Pile lab ↗';
 link.title=m?'Replay the most exposed turn for this layout':'Open the loose clothing experiment';
}
function pileLine(tr,o){
 if(!o?.pile)return tr.pileUnavailable?'<p class="pileNote">W07 unavailable · six-face estimate only</p>':'';
 const w=o.pile.worst;
 const links=o.pile.turns.map(turn=>{
  const href=pileUrl+'#plan='+encodeURIComponent(JSON.stringify({...pileInput(o,config),degrees:turn.degrees}));
  return '<a target="_blank" rel="noopener" href="'+href+'" class="'+(turn===w?'peakTurn':'')+'">'+(turn.degrees<0?'↶ ':'↷ ')+Math.abs(turn.degrees)+'°</a>'
 }).join('');
 return '<div class="pileNote"><b>'+tr.options.length+' layouts × 4 turns</b><span>'+o.baseScore.toFixed(1)+' × '+o.pile.multiplier.toFixed(2)+' ≈ '+o.score.toFixed(1)+'</span><small>Most exposed turn '+w.degrees+'° · mean shift '+w.drift.toFixed(1)+' cm</small><div class="turns">'+links+'</div></div>'
}
