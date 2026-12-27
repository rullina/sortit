// Run after a viewer change. The two markers keep editorial content and inline stills intact.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8').trim();
function viewerSource(){
 const lib=read('three.min.js');
 const script=src=>'<script>\n'+src.replace(/<\/script/gi,'<\\/script')+'\n</script>';
 const code=['tumble','transport','solver','textiles','gear','shell','case','guide','stressview','view'].map(n=>{
  let src=read(n+'.js');
  // The report keeps controls below its canvas. Leave wheel scrolling to the page.
  if(n==='view')src=src.replace('Math.max(h*.43,h-(small?222:248))','h*.96').replace('h*.5-(small?51:45)','h*.5').replace("canvas.addEventListener('wheel',e=>{","canvas.addEventListener('wheel',e=>{if(!e.shiftKey)return;");
  return script(src)
 }).join('\n');
 return ('<!--viewer-begin-->\n'+script('void '+lib.slice(lib.indexOf('/**')))+code+'<script type="text/plain" id="credits">'+read('THREE-LICENSE.txt')+'\n'+read('OFL.txt')+'</script>\n<!--viewer-end-->').replace(/[ \t]+$/gm,'');
}
module.exports=viewerSource;
if(require.main===module){
 const s=require('./solver.js'),layout=s.plan(s.initial),{count,options}=layout.transport;
 const {motion}=options[0].tests.find(t=>t.face==='top'&&t.type==='drop');
 assert.deepEqual([layout.miss,layout.list.length,count,options[0].tests.length,s.initial.dropCm,motion.moved,motion.moves.filter(m=>m.angle).map(m=>m.id)],[['cam'],8,72,12,60,8,['pouch']],'Fixture changed. Review report text and still frames.');
 assert.equal(motion.crumpled,6);
 const tee=motion.moves.find(m=>m.id==='tee'&&m.fold).fold;
 assert.equal(tee.after[0].toFixed(1),'10.6');
 const marker=/<!--viewer-begin-->[\s\S]*?<!--viewer-end-->/;
 const report=read('report.html');
 assert(marker.test(report));
 fs.writeFileSync(path.join(__dirname,'report.html'),report.replace(marker,viewerSource)+'\n');
}
