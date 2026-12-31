const fs=require('fs'),P=require('pngjs').PNG
let pix=[]
for(let f of ['','warm/','steady/'])for(let mode of ['three','babylon','playcanvas']){let [a,b]=['start','undo'].map(k=>P.sync.read(fs.readFileSync('results/'+f+mode+'-'+k+'.png')).data), c=0,max=0;for(let i=0;i<a.length;i+=4){let d=Math.max(...[0,1,2].map(j=>Math.abs(a[i+j]-b[i+j])));if(d)c++;max=Math.max(max,d)}pix.push({f,mode,c,max})}
const synth={}
// Ambiguous observation pairs: two identical appearances, two histories per observation
const cases=[]
for(let l=0;l<10;l++)for(let swapped of [false,true])for(let hidden of ['behind','removed']){
const visible={left:'charger',right:'charger',newObject:'book',occluder:'box',light:l},labels={left:swapped?'B':'A',right:swapped?'A':'B',lens:hidden}
cases.push({visible,labels})}
synth.events={cases,forcedCorrect:cases.filter(t=>t.labels.left=='A'&&t.labels.lens=='removed').length,unchangedIDCorrect:cases.filter(t=>t.labels.left=='A').length,distinctInputs:new Set(cases.map(t=>JSON.stringify(t.visible))).size}
let measurements=[]
// Orthographic image formation. Known yaw in second view; first view provides metric scale.
for(let width of [800,1000,1200,1400])for(let depth of [400,500,600,700])for(let scale of [0.5,1])for(let yaw of [15,45,75])for(let err of [-1,1]){
let a=yaw*Math.PI/180,front=width*scale,side=(width*Math.cos(a)+depth*Math.sin(a))*scale+err
let depthFromSide=(side/scale-width*Math.cos(a))/Math.sin(a)
measurements.push({width,depth,scale,yaw,err,front,side,guessError:Math.abs(550-depth),sideError:Math.abs(depthFromSide-depth),directError:1/scale})}
synth.cabinet={measurements}
let md=x=>x.sort((a,b)=>a-b)[x.length/2|0],summary=[]
for(let run of ['drop','edges'])for(let engine of ['jolt','rapier'])for(let hz of [120,240]){
let a=require('./results/'+run+'.json').filter(t=>t.engine===engine&&t.hz===hz)
summary.push({run,engine,hz,n:a.length,ms:md(a.map(t=>t.ms)),moved:a.filter(t=>!t.rep).map(t=>+t.peak.toFixed(3)),maxRestoreError:Math.max(...a.flatMap(t=>[t.undo,t.redo])),uniqueOutcomes:new Set(a.map(t=>JSON.stringify(t.end))).size})}
let geometry=[0,30,45,60].map(deg=>[deg,Math.max(0,40*Math.tan(deg*Math.PI/180)-20)])
let niches=[8,12].map(mm=>[mm,30-2*mm-9,30-2*mm+9])
let data={pix,summary,geometry,niches}
fs.writeFileSync('results/synthetic.json',JSON.stringify(synth,null,1));fs.writeFileSync('results/analysis.json',JSON.stringify(data,null,2));console.log(JSON.stringify(data))
