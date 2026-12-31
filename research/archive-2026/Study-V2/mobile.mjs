import http from 'node:http'
import {chromium} from 'playwright-core'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
const source=process.argv[2]||'../../../inventory/index.js'
const {project,locate,append}=await import(pathToFileURL(source))
const base=['shelf','bag'].map(place=>({kind:'place.add',label:place,place,id:'p'+place})).concat({kind:'item.add',id:'ic',label:'Charger',item:'c'})
const seen=(id,place,at)=>({id,place,at,item:'c',kind:'seen'})
let record=base,uploads=[], out={}
const where=log=>locate(project(log),'c')?.place
for(let [name,t1,t2] of [['iso','2026-12-28T10:00:00.000Z','2026-12-28T09:00:00.000Z'],['mixed','2026-12-28T10:00:00.000Z','2026-12-28T12:00:00+03:00'],['same','2026-12-28T10:00:00Z','2026-12-28T10:00:00Z']]){
 let log=base;const posts=[seen('pc','bag',t1),seen('phone','shelf',t2)]
 for(let e of posts)log=append(log,e).events
 out[name]={posts,actual:where(log),normalized:where(log.map(e=>e.at?{...e,at:new Date(e.at).toISOString()}:e)),reversed:where(base.concat(posts.slice().reverse()))}
}
let page='<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><button>Capture</button><output></output><script>'+function boot(){
 const q=document.querySelector('output')
 window.push=async()=>{let body=localStorage.batch;if(!body)return;try{let res=await fetch('/save',{method:'POST',body});if(!res.ok)throw Error();q.textContent=await res.text();localStorage.removeItem('batch')}catch{q.textContent='pending'}}
 document.querySelector('button').onclick=async()=>{let c=document.createElement('canvas'),g=c.getContext('2d');g.fillRect(1,1,60,100);localStorage.batch=JSON.stringify({e:{id:'phone',kind:'seen',at:'2026-12-28T09:00:00.000Z',place:'shelf',item:'c'},photo:c.toDataURL()});await window.push()}
}.toString()+';boot()</script>'
const sv=http.createServer(async(req,res)=>{if(req.url==='/save'){let body='';for await(const b of req)body+=b;const {e,photo}=JSON.parse(body);let a=append(record,e);record=a.events;uploads.push({status:a.status,chars:photo.length,place:where(record)});if(uploads.length===1){res.writeHead(503);return res.end()}return res.end(a.status)}
if(req.url==='/pc'){record=append(record,seen('desktop','bag','2026-12-28T10:00:00.000Z')).events;return res.end(where(record))}
if(req.url==='/state')return res.end(JSON.stringify({place:where(record),sightings:record.length-base.length}));res.setHeader('Content-Type','text/html');res.end(page)})
await new Promise(done=>sv.listen(0,'127.0.0.1',done))
const url='http://127.0.0.1:'+sv.address().port,b=await chromium.launch({channel:'chrome'})
try{
 let c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}),m=await c.newPage(),pc=await b.newPage()
 await m.goto(url);await c.setOffline(true);await m.tap('button');await m.waitForFunction(()=>document.querySelector('output').value==='pending')
 await m.close();await pc.goto(url+'/pc');await c.setOffline(false);m=await c.newPage();await m.goto(url)
 out.persisted=await m.evaluate(()=>!!localStorage.batch)
 for(let n=0;n<2;n++)await m.evaluate(()=>window.push())
 out.cleared=await m.evaluate(()=>!localStorage.batch);out.attempts=uploads;out.result=await m.evaluate(()=>fetch('/state').then(r=>r.json()))
 out.browser=b.version()
}finally{sv.close();await b.close()}
fs.writeFileSync('results/mobile.json',JSON.stringify(out,null,2));console.log(out)
