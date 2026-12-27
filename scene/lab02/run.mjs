import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import os from 'node:os';
import { serve, engines, tree } from './serve.mjs';
const {values:o}=parseArgs({options:{
  engines:{type:'string',default:engines.join(',')},rounds:{type:'string',default:'8'},
  out:{type:'string'},software:{type:'boolean'},channel:{type:'string',default:'chrome'}
}});
const ids=o.engines.split(','), n=Number(o.rounds);
if(!o.out||!Number.isInteger(n)||n<1||ids.some(id=>!engines.includes(id))||new Set(ids).size!==ids.length)
  throw Error('Use node run.mjs --out NEW_FOLDER [--rounds 8] [--engines three,babylon,playcanvas,ogl]');
const out=resolve(o.out);
await mkdir(dirname(out),{recursive:true});
await mkdir(out);
const require=createRequire(import.meta.url);
const location=process.env.PLAYWRIGHT_PATH||resolve(dirname(process.execPath),'node_modules/@playwright/cli/node_modules/playwright');
const {chromium}=require(location);
const args=o.software?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[];
args.push('--enable-automation');
const browser=await chromium.launch({channel:o.channel,headless:true,args});
const {server,url}=await serve();
const git=(id,...cmd)=>execFileSync('git',['-C',tree(id),...cmd],{encoding:'utf8'}).trim();
const write=(file,obj)=>writeFile(resolve(out,file),JSON.stringify(obj,null,2));
const metrics=values=>{
  const v=[...values].sort((a,b)=>a-b);
  return {median:(v[59]+v[60])/2,p95:v[Math.ceil(v.length*.95)-1],max:v.at(-1)};
};
const results=[];
try {
  const cdp=await browser.newBrowserCDPSession();
  const {gpu}=await cdp.send('SystemInfo.getInfo');
  const flags=await cdp.send('Browser.getBrowserCommandLine').catch(()=>({arguments:['CDP flags unavailable',...args]}));
  const env={started:new Date(),os:os.version(),release:os.release(),arch:os.arch(),cpu:os.cpus()[0].model,
    logical:os.cpus().length,memory:os.totalmem(),free:os.freemem(),browser:browser.version(),channel:o.channel,
    node:process.version,playwright:require(location+'/package.json').version,
    flags:flags.arguments.filter(a=>!a.includes('user-data-dir')),devices:gpu.devices,featureStatus:gpu.featureStatus,
    runs:n,ids,revisions:Object.fromEntries([...new Set(['three',...ids])].map(id=>[id,{head:git(id,'rev-parse','HEAD'),changes:git(id,'status','--porcelain','--','scene/lab02')}]))};
  await write('environment.json',env);
  for(let i=0;i<n;i++) {
    const order=(Math.floor(i/ids.length)%2?[...ids].reverse():ids);
    const offset=i%ids.length;
    for(const id of order.slice(offset).concat(order.slice(0,offset))) {
      const stamp=String(i+1).padStart(2,'0')+'-'+id;
      const run={stamp,id,round:i+1,started:new Date(),free:os.freemem(),errors:[],warnings:[],blocked:[],resources:[]};
      const ctx=await browser.newContext({viewport:{width:1366,height:768},deviceScaleFactor:1,serviceWorkers:'block'});
      try {
        await ctx.route('**/*',route=>{
          const u=new URL(route.request().url());
          if(u.origin===url)return route.continue();
          run.blocked.push(u.href);return route.abort();
        });
        const page=await ctx.newPage();
        page.on('pageerror',error=>run.errors.push(String(error)));
        page.on('console',msg=>{
          if(msg.type()==='error')run.errors.push(msg.text());
          if(msg.type()==='warning')run.warnings.push(msg.text());
        });
        page.on('response',r=>run.resources.push({url:r.url().slice(url.length),bytes:Number(r.headers()['content-length']),status:r.status()}));
        await page.goto(url+'/?engine='+id,{waitUntil:'domcontentloaded'});
        await page.waitForFunction(()=>!!window.lab,null,{timeout:20000});
        const info=await page.evaluate(()=>window.lab.info||{error:window.lab.error});
        if(info.error)throw Error(info.error);
        Object.assign(run,info);
        run.bytes=run.resources.reduce((n,r)=>n+r.bytes,0);
        const timing=await page.evaluate(()=>window.lab.measure());
        Object.assign(run,timing,{frameMs:metrics(timing.frames),submitMs:metrics(timing.submit)});
        // Instrument one separate frame only. No state queries in measured frames.
        run.audit=await page.evaluate(()=>{
          const gl=document.querySelector('canvas').getContext('webgl2');
          const calls=[];
          for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
            const original=gl[name];
            gl[name]=function(...args){
              calls.push({name,args,depth:gl.isEnabled(gl.DEPTH_TEST),write:gl.getParameter(gl.DEPTH_WRITEMASK),
                lequal:gl.getParameter(gl.DEPTH_FUNC)===gl.LEQUAL,cull:gl.isEnabled(gl.CULL_FACE),blend:gl.isEnabled(gl.BLEND),
                src:gl.getParameter(gl.BLEND_SRC_RGB),dst:gl.getParameter(gl.BLEND_DST_RGB),
                clear:Array.from(gl.getParameter(gl.COLOR_CLEAR_VALUE)),viewport:Array.from(gl.getParameter(gl.VIEWPORT))});
              return original.apply(gl,args);
            };
          }
          window.lab.show('room');
          return calls;
        });
        if(run.audit.length!==2||run.audit.some((c,j)=>!c.depth||!c.lequal||c.cull||c.write!==!j||c.blend!==!!j||
          (j&&(c.src!==770||c.dst!==771))||c.name!=='drawArrays'||c.args[0]!==4||c.args[2]!==run.triangles[j]*3||
          c.viewport.join()!=='0,0,960,540'))run.errors.push('Draw-state mismatch');
        const a=run.attrs;
        if(a.alpha||a.antialias||a.stencil||!a.depth||a.preserveDrawingBuffer||run.dpr!==1||run.size.join()!=='960,540'||
          run.glError||run.blocked.length||run.resources.some(r=>r.status!==200))run.errors.push('Context, GL or network mismatch');
        for(const key of ['room','s03','front']){
          await page.evaluate(key=>window.lab.show(key),key);
          await page.locator('canvas').screenshot({path:resolve(out,stamp+'-'+key+'.png')});
          if(key==='room'&&i===0)await page.screenshot({path:resolve(out,stamp+'-page.png')});
        }
        await page.evaluate(()=>window.lab.close());
      } catch(error) { run.errors.push(String(error)); }
      finally { await ctx.close(); }
      results.push(run);
      await write(stamp+'.json',run);
      await write('results.json',results);
      console.log(stamp,run.renderer,run.frameMs,run.errors);
    }
  }
  if(results.some(r=>r.errors.length||r.geometry!==results[0].geometry||r.matrices!==results[0].matrices||r.renderer!==results[0].renderer))process.exitCode=1;
} finally {
  server.close();
  await browser.close();
}
