// Sequential functional captures only. No frame times, ranking, or persistent profiles.
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import {resolve,dirname} from 'node:path'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import os from 'node:os'
import assert from 'node:assert/strict'
import {serve,routes,receipts,tree,ids,root,verify} from './serve.mjs'
import {camera} from './model.mjs'
const require=createRequire(import.meta.url)
const path=process.env.PLAYWRIGHT_PATH||resolve(dirname(process.execPath),'node_modules/@playwright/cli/node_modules/playwright')
const {chromium}=require(path)
const {PNG}=require(resolve(path,'../playwright-core/lib/utilsBundle.js'))
const files=routes()
verify()
const sha=b=>createHash('sha256').update(b).digest('hex')
const hashes=Object.fromEntries([...files].map(([route,p])=>[route,sha(readFileSync(p))]))
const git=(id,...args)=>execFileSync('git',['-C',tree(id),...args],{encoding:'utf8'}).trim()
const revisions=Object.fromEntries(['studio',...ids].map(id=>[id,{
  head:git(id,'rev-parse','HEAD'),branch:git(id,'branch','--show-current'),dirty:git(id,'status','--porcelain','--','scene/lab11g')
}]))
if(!process.argv.includes('--coordinated')){
  console.log('Preflight only. No browser launched.',revisions, Object.keys(hashes).length,'routes')
  process.exit(0)
}
assert.ok(Date.now()>Date.parse('2026-12-27T15:10:00Z'),'Before HQ browser slot')
assert.ok(os.freemem()>2*1024**3,'Low available RAM')
assert.ok(Object.values(revisions).every(r=>!r.dirty),'Commit all candidates before capture')
const out=resolve(root,'evidence/11G/output/playwright',new Date().toISOString().replaceAll(':','-'))
mkdirSync(out,{recursive:true})
const save=(file,data)=>writeFileSync(resolve(out,file+'.json'),JSON.stringify(data,null,2)+'\n')
const {server,url}=await serve()
const results=[]
let browser
try{
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-automation']})
  const cdp=await browser.newBrowserCDPSession()
  const {gpu}=await cdp.send('SystemInfo.getInfo')
  save('environment',{utc:new Date(),revisions,hashes,os:os.version(),cpu:os.cpus()[0].model,
    logical:os.cpus().length,available:os.freemem(),browser:browser.version(),playwright:require(path+'/package.json').version,
    devices:gpu.devices,featureStatus:gpu.featureStatus,channel:'chrome',viewport:[1440,900],deviceScaleFactor:1})
  for(const id of ids){
    for(const blocked of [false,true]){
      const name=id+(blocked?'-blocked':'')
      const result={id,blocked,events:[],faults:[],warnings:[],external:[],routes:[],checks:[],images:{}}
      const ctx=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1,serviceWorkers:'block'})
      try{
        await ctx.route('**/*',r=>{
          const target=r.request().url()
          if(target.startsWith(url))return r.continue()
          result.external.push(target);return r.abort()
        })
        await ctx.addInitScript(disable=>{
          window.writes=[]
          for(const method of ['setItem','removeItem','clear']){
            const original=Storage.prototype[method]
            Storage.prototype[method]=function(...args){window.writes.push(method);return original.apply(this,args)}
          }
          if(disable){
            const original=HTMLCanvasElement.prototype.getContext
            HTMLCanvasElement.prototype.getContext=function(type,...args){
              if(type.includes('webgl'))return null
              return original.call(this,type,...args)
            }
          }
        },blocked)
        const page=await ctx.newPage()
        page.setDefaultTimeout(12000)
        page.on('response',r=>{result.routes.push([r.url().slice(url.length),r.status()])})
        page.on('pageerror',e=>result.faults.push(e.message))
        page.on('console',m=>{if(['error','warning'].includes(m.type()))result.warnings.push([m.type(),m.text().slice(0,500)])})
        const state=()=>page.evaluate(()=>trial.snapshot())
        const check=(key,ok)=>{result.checks.push([key,!!ok]);if(!ok)throw Error(key)}
        const settled=()=>page.waitForFunction(()=>window.trial&&!trial.snapshot().flying)
        const waitMode=m=>page.waitForFunction(m=>window.trial&&trial.snapshot().mode===m,m)
        const click=async selector=>{await page.locator(selector).click();await settled()}
        const shot=async (key,canvasOnly=false)=>{
          const options={path:resolve(out,name+'-'+key+'.png'),animations:'disabled'}
          const b=canvasOnly?await page.locator('canvas').screenshot(options):await page.screenshot(options)
          result.images[key]=sha(b)
          return b
        }
        const record=async key=>{
          const s=await state()
          result.events.push({key,...s})
          return s
        }
        const replay=async n=>{await click('.rail button:nth-child('+n+')');return record('obs'+n)}
        const storage=async()=>page.evaluate(async()=>({writes:window.writes,local:localStorage.length,session:sessionStorage.length,
          databases:(await indexedDB.databases()).length,cookies:document.cookie}))
        const testRay=async(key,expected,p)=>{
          const ray=await page.evaluate(p=>trial.ray(p),p)
          result.events.push({key,...ray})
          check(key+' projection',ray&&Math.hypot(...ray.actual.map((x,i)=>x-ray.expected[i]))<1)
          check(key+' ray',ray.id===expected)
          const rect=await page.locator('canvas').boundingBox()
          const {frame}=await state()
          await page.mouse.click(rect.x+ray.expected[0]*rect.width/frame.width,rect.y+ray.expected[1]*rect.height/frame.height)
          const s=await record(key+' pointer')
          check(key+' pointer',s.picked===expected)
          return ray
        }
        await page.goto(url+'?engine='+id)
        await page.waitForFunction(()=>window.trial&&trial.snapshot().mode!=='loading')
        await page.evaluate(()=>document.fonts.ready)
        const initial=await record('initial')
        check('correct startup',initial.mode===(blocked?'flat':'ready'))
        if(blocked){
          await replay(2)
          check('cabinet without shelf',(await page.locator('#flat-title').innerText())==='Cabinet 01')
          await shot('cabinet')
          await page.locator('#next').press('Enter')
          check('keyboard stand',JSON.stringify((await state()).frame.missing)==='["head"]')
          const s=await replay(5)
          check('pending return',s.frame.leg==='back'&&s.frame.missing.join()==='head')
          await click('#retry')
          check('blocked retry', (await state()).mode==='flat'&&await page.locator('#flat').isVisible())
          await shot('return')
          check('no engine downloads',result.routes.every(([r])=>!r.startsWith('vendor/')&&!r.endsWith('/adapter.mjs')))
        }else{
          await page.waitForTimeout(2400)
          result.gl=await page.evaluate(()=>{
            const gl=document.querySelector('canvas').getContext('webgl2')
            const ext=gl.getExtension('WEBGL_debug_renderer_info')
            return {renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
              attributes:gl.getContextAttributes(),size:[gl.drawingBufferWidth,gl.drawingBufferHeight],error:gl.getError()}
          })
          check('drawing buffer',result.gl.size.join()==='960,600'&&!result.gl.error)
          result.assets=receipts.filter(a=>result.routes.some(([path])=>path==='vendor/'+a.file))
          check('one engine pin',result.assets.length===(id==='current'?2:1)&&result.assets.every(a=>a.file.startsWith(id+'/')))
          await shot('room')
          await page.evaluate(()=>document.querySelector('.rail button').click())
          await page.waitForFunction(()=>trial.snapshot().flying)
          const interrupted=await page.evaluate(()=>{
            const mid=trial.snapshot()
            document.querySelectorAll('.rail button')[1].click()
            return {mid,after:trial.snapshot()}
          })
          result.events.push(interrupted)
          check('interrupt continuity',interrupted.mid.flying&&interrupted.mid.frame.eye.join()===interrupted.after.frame.eye.join())
          await settled()
          const coarse=await record('coarse')
          check('cabinet only',coarse.frame.place==='cab'&&coarse.frame.eye.join()===camera('cab').eye.join()&&await page.evaluate(()=>trial.ray()===null))
          await shot('cabinet')
          await replay(1)
          await testRay('shelf','head')
          await shot('shelf')
          await click('#edit')
          check('preview offset',(await state()).frame.offset===.2)
          await testRay('shifted','head')
          await shot('draft')
          await page.keyboard.press('Escape');await settled()
          check('cancel',(await state()).frame.offset===0)
          await testRay('cancelled','head')
          await replay(2)
          const stand=await replay(3)
          check('stand alone',stand.frame.missing.join()==='head'&&stand.frame.place==='cab')
          const front=await replay(4)
          check('outbound checked',!front.frame.missing.length)
          const hit=await testRay('through window','head')
          check('transparent first',hit.hits[0]==='window')
          await shot('pocket')
          await testRay('empty pocket','front',[.485,.885,.2765])
          await click('[data-view=rear]')
          await testRay('opaque rear','bag')
          await shot('rear')
          await click('[data-view=desk]')
          const bright=PNG.sync.read(await shot('lamp-on',true))
          await click('#lamp')
          const dark=PNG.sync.read(await shot('lamp-off',true))
          let changed=0,delta=0
          for(let y=Math.floor(bright.height*.15);y<bright.height*.84;y++)for(let x=0;x<bright.width;x++){
            const i=4*(y*bright.width+x)
            const d=bright.data[i]-dark.data[i]
            if(d>8)changed++
            delta+=d
          }
          result.light={changed,delta,width:bright.width,height:bright.height}
          check('lamp visibly affects scene',changed>bright.width*bright.height*.005&&delta>0)
          await click('#lamp')
          const pending=await replay(5)
          check('return reset',pending.frame.leg==='back'&&pending.frame.missing.join()==='head')
          await page.evaluate(()=>trial.resize(720,540))
          await testRay('resize','head')
          await shot('resized')
          await page.evaluate(()=>trial.resize(960,600))
          const lost=await page.evaluate(()=>{
            const ext=document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context')
            ext?.loseContext()
            return !!ext
          })
          check('forced loss available',lost)
          await waitMode('flat')
          await shot('loss')
          check('readable fallback',await page.locator('#flat').isVisible()&&(await state()).frame.missing.join()==='head')
          await page.locator('#retry').press('Enter')
          await waitMode('ready');await page.waitForTimeout(2400)
          const restored=await record('fresh canvas')
          check('same pending state',restored.epoch>pending.epoch&&restored.frame.missing.join()==='head'&&restored.frame.leg==='back')
          await testRay('recreated','head')
          await shot('recreated')
          check('return complete',!(await replay(6)).frame.missing.length)
          result.beforeReload=await storage()
          check('no writes before reload',!result.beforeReload.writes.length)
          await page.reload();await waitMode('ready')
          check('reload fixture defaults',(await state()).frame.n===4)
        }
        result.storage=await storage()
        check('no writes',!result.storage.writes.length&&!result.storage.local&&!result.storage.session&&!result.storage.databases&&!result.storage.cookies)
        check('local clean load',!result.external.length&&!result.faults.length&&result.routes.every(([,status])=>status===200))
      }catch(e){result.failure=e.message;process.exitCode=1}
      finally{
        save(name,result);results.push({name,failure:result.failure||null,checks:result.checks.length})
        console.log(name,result.failure||'pass')
        await ctx.close()
      }
    }
  }
}finally{
  save('summary',results)
  await browser?.close()
  server.close()
  console.log(out)
}
