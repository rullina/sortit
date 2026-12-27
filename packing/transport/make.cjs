const fs = require('node:fs'),path = require('node:path');
const read=(s)=>fs.readFileSync(path.join(__dirname,s),'utf8').trim();
const lib = read('three.min.js');
const files=['tumble.js','transport.js','solver.js','../pile/fold.js','../pile/pile.js','ranking.js','pile-ui.js','textiles.js','gear.js','shell.js','case.js','guide.js','stressview.js','view.js','app.js','diagnostics.js','pressure.js','labcloth.js','luggage.js','rig.js','experiment.js'];
function script(s){return '<script>\n'+s.replace(/<\/script/gi,'<\\/script')+'\n</script>'}
const seeds=require('./presets.cjs');
function source(name){
 if(name!=='pile-ui.js')return read(name);
 return read(name).replace('PRESET_PILES',()=>JSON.stringify(seeds)).replace('PILE_URL',process.argv[3]||'../pile/index.html');
}
let page=read('studio.html').replace('/*STYLES*/',()=>read('style.css')+'\n'+read('lab.css')+'\n'+read('night.css')).replace('<!--LAB-->',()=>read('lab.html')).replace('@FONT@',()=>fs.readFileSync(path.join(__dirname,'manrope.woff2')).toString('base64')).replace('<!--CODE-->',()=>script('void '+lib.slice(lib.indexOf('/**')))+files.map(f=>script(source(f))).join('\n')+'\n<script type="text/plain" id="credits">'+read('THREE-LICENSE.txt')+'\n\n'+read('OFL.txt')+'</script>');
let name=process.argv[2]||'Sortit Pack.html';
fs.writeFileSync(path.resolve(__dirname,name),page);
console.log(name,Buffer.byteLength(page),'bytes');
