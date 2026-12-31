// No checkout mutation. Generate a portable, line-addressable index from Git blobs.
import { execFileSync } from 'node:child_process'
import { posix } from 'node:path'
import { writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const sha='b02ad84e156ed08c2378ecfe03654754c925d2fa'
const git=(...args)=>execFileSync('git',['-C',process.argv[2],...args],{encoding:'utf8',maxBuffer:12e6})
const paths=git('ls-tree','-r','--name-only',sha,'scene','packing','web').trim().split('\n').filter(x=>/^(scene\/(vendor\/MapControls|[^/]+)|web\/(views\/)?[^/]+|packing\/(app|view))\.js$/.test(x)&&!x.endsWith('.test.js'))
paths.push('web/index.html','web/pack.mjs','packing/index.html','scene/demo.html')
const all={},raw={},imports={},matched={},calls={},symbols={}
for(const p of paths){
  const text=git('show',sha+':'+p)
  raw[p]=createHash('sha256').update(text).digest('hex')
  const a=all[p]=text.replace(/\n$/,'').split('\n')
  const refs=imports[p]=[]
  for(const [n,l] of a.entries()){
    const m=l.match(/^\s*(?:import|export)\b.*?\bfrom\s*['"]([^'"]+)/)
    if(m)refs.push({line:n+1,to:m[1].startsWith('.')?posix.normalize(posix.join(posix.dirname(p),m[1])):m[1]})
  }
  if(!p.endsWith('.js')||p.includes('vendor/')||p==='packing/app.js')continue
  const hit=a.flatMap((l,i)=>/\bTHREE\b|\bT\.[A-Z]|\b(MapControls|mergeGeometries|RoundedBoxGeometry)\b/.test(l)?[i+1]:[])
  if(hit.length)matched[p]=hit
  const host=a.flatMap((l,i)=>/\bviewer\b|window\.View\b|scene\/viewer|scene\/kit|scene\/things/.test(l)?[i+1]:[])
  if(host.length)calls[p]=host
  if(hit.length)symbols[p]=a.flatMap((l,i)=>{
    const m=l.match(/^\s*(?:export )?(?:(?:async )?function\s+(\w+)|class\s+(\w+)|const\s+(\w+)\s*=\s*(?:async )?(?:\([^)]*\)|\w+)\s*=>)/)
    return m?[{line:i+1,name:m[1]||m[2]||m[3]}]:[]
  })
}
const routes=[]
const seen=new Set()
const q=[['web/app.js']]
while(q.length){
  const r=q.shift(),p=r.at(-1)
  if(seen.has(p))continue
  seen.add(p)
  for(const e of imports[p]||[]){
    if(e.to==='three')routes.push([...r,'three'])
    else if(imports[e.to])q.push([...r,e.to])
  }
}
const rows=Object.entries(matched).map(([file,lines])=>({file,lines:all[file].length,hits:lines.length}))
const linked=[...new Set([...Object.keys(matched),...Object.keys(calls),'scene/plan.js','scene/shoot.js','scene/arrange.js','scene/furniture.js','scene/things.js','scene/vendor/MapControls.js','web/index.html','web/pack.mjs','packing/index.html','packing/app.js','scene/demo.html'])].sort()
const ledger={commit:sha,rows,routes,matched,calls,symbols,imports:Object.fromEntries(linked.map(k=>[k,imports[k]])),sha256:Object.fromEntries(linked.map(k=>[k,raw[k]]))}
const out=(name,data)=>writeFileSync(new URL('./'+name,import.meta.url),data)
out('Inventory.json',JSON.stringify(ledger,null,2)+'\n')
const id=p=>p.replace(/[^\w]/g,'-')
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const a=(p,n,txt)=>'<a href="#'+id(p)+(n?'-'+n:'')+'">'+esc(txt)+'</a>'
let html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sortit | Source ledger</title><style>body{font:16px/1.5 system-ui;background:#f5f3ee;color:#172e36;margin:auto;padding:3vw;max-width:1150px}h1{font-size:2.3em}h2{padding-top:1em;border-top:2px solid #b7c2bf}a{color:#125864;text-decoration-thickness:1px;text-underline-offset:3px}table{border-collapse:collapse}td,th{padding:5px 20px 5px 0;text-align:left;border-bottom:1px solid #becfc8}.line{display:grid;grid-template-columns:55px minmax(0,1fr);background:white;padding:4px 12px;font:13px/1.55 Consolas,monospace;overflow-wrap:anywhere;white-space:pre-wrap}.hit{border-left:4px solid #c67a37;padding-left:8px}.line:target{background:#ffe5a5;outline:1px solid #b57b00}section{margin:36px 0}nav a{display:inline-block;margin:0 14px 5px 0}small{color:#496267}code{overflow-wrap:anywhere}</style><body id="top"><small>SORTIT &nbsp; / &nbsp; ENGINE REVIEW &nbsp; / &nbsp; 27 DEC 2026</small><h1>Two viewers, one package</h1><p>Source index at <code>'+sha+'</code>. Select a number to pin a line. Copper edges mark matches in the renderer scan. Source lines are shown up to 510 characters. Localized text is elided. Use the exact Git blob for full context.</p><table><tr><th>Direct exposure</th><th>File lines</th><th>Matching lines</th></tr>'
for(const r of rows)html+='<tr><td>'+a(r.file,null,r.file)+'</td><td>'+r.lines+'</td><td>'+r.hits+'</td></tr>'
html+='</table><h2>One static path per Three importer</h2>'
for(const r of routes)html+='<p>'+r.map(p=>linked.includes(p)?a(p,null,p):p).join(' → ')+'</p>'
html+='<h2>Source files</h2><nav>'+linked.map(p=>a(p,null,p)).join(' ')+'</nav>'
for(const p of linked){
  html+='<section><h2 id="'+id(p)+'">'+esc(p)+'</h2><p><a href="#top">Index</a> · '+all[p].length+' lines · <code>'+raw[p]+'</code></p>'
  if(symbols[p])html+='<nav>'+symbols[p].map(s=>a(p,s.line,s.name)).join(' ')+'</nav>'
  for(const [i,l] of all[p].entries()){
    const n=i+1
    const snippet=l.replace(/[\u0400-\u04ff][\u0400-\u04ff \t]*/g,'…')
    html+='<div class="line'+(matched[p]?.includes(n)?' hit':'')+'" id="'+id(p)+'-'+n+'">'+a(p,n,String(n))+'<span>'+esc(snippet.slice(0,510))+(snippet.length>510?' …':'')+'</span></div>'
  }
  html+='</section>'
}
out('Source.html',html+'</body></html>\n')
console.log(JSON.stringify({rows,routes,linked:linked.length,calls:Object.keys(calls)}))

