import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve,dirname,extname} from 'node:path'
import {fileURLToPath} from 'node:url'
const here=dirname(fileURLToPath(import.meta.url))
export const root=resolve(here,'../../../..')
export const ids=['three','babylon','playcanvas','current']
export const tree=id=>resolve(root,'trees','11g-'+['00-studio','01-three','02-babylon','03-playcanvas','04-current'][ids.indexOf(id)+1])
export const receipts=JSON.parse(readFileSync(resolve(here,'manifest.json')))
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2'}
const babylonPath='/vendor/babylon/babylon.js'
const storageGuard=Buffer.from('// Sortit 11G modified module scope to disable storage probe\nconst localStorage=undefined;\n')
const guardedSHA256='0d0b7e4177388b0100bafb9d08ed0a8f5382c1ee64f1e403689f52f3a4637470'
export function routes(){
  const files=new Map()
  for(const f of ['index.html','studio.mjs','model.mjs','fixture.mjs','studio.css','manifest.json'])
    files.set('/'+f,resolve(here,f))
  files.set('/',files.get('/index.html'))
  for(const id of ids)files.set('/'+id+'/adapter.mjs',resolve(tree(id),'scene/lab11g/adapter.mjs'))
  files.set('/trip.json',resolve(here,'../../contracts/v1/room-trip.json'))
  files.set('/manrope.woff2',resolve(here,'../../web/fonts/manrope-latin-wght-normal.woff2'))
  files.set('/OFL.txt',resolve(here,'../../web/fonts/OFL.txt'))
  for(const {file} of receipts)files.set('/vendor/'+file,resolve(root,'evidence/11G/vendor',file))
  return files
}
export function verify(files=routes()){
  const errors=[]
  for(const {file,sha256,bytes} of receipts){
    try{
      const b=readFileSync(files.get('/vendor/'+file))
      if(b.length!==bytes||createHash('sha256').update(b).digest('base64')!==sha256)errors.push(file)
    }catch{errors.push(file)}
  }
  if(errors.length)throw Error('Missing or changed offline files: '+errors.join(', '))
}
export async function serve(){
  const files=routes()
  verify(files)
  const server=createServer((req,res)=>{
    const path=req.url.split('?')[0]
    const file=files.get(path)
    const fail=code=>{res.writeHead(code);res.end()}
    if(req.headers.host!=='127.0.0.1:'+server.address().port)return fail(403)
    if(!['GET','HEAD'].includes(req.method))return fail(405)
    if(!file)return fail(404)
    let b
    try{b=readFileSync(file)}catch{return fail(404)}
    if(path===babylonPath){
      b=Buffer.concat([storageGuard,b])
      if(createHash('sha256').update(b).digest('hex')!==guardedSHA256)return fail(500)
    }
    res.writeHead(200,{
      'Content-Type':(mime[extname(file)]||'text/plain')+(file.endsWith('.woff2')?'':'; charset=utf-8'),
      'Cache-Control':'no-store','Content-Length':b.length,'X-Content-Type-Options':'nosniff',
      'Content-Security-Policy':"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
      'Referrer-Policy':'no-referrer'
    })
    res.end(req.method==='HEAD'?undefined:b)
  })
  await new Promise((ok,no)=>server.once('error',no).listen(0,'127.0.0.1',ok))
  return {server,url:'http://127.0.0.1:'+server.address().port+'/'}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const {url}=await serve()
  console.log('Evening studio · Open '+url+' in a clean desktop browser. Press Ctrl+C to stop.')
}

