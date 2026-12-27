import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const here = fileURLToPath(new URL('.', import.meta.url));
export const lab = resolve(here, '../../../..');
export const engines = ['three','babylon','playcanvas','ogl'];
export const tree = id => resolve(lab, 'trees', '02-0'+(engines.indexOf(id)+1)+'-'+id);
const paths = new Map([['three-vendor',resolve(lab,'base/scene/vendor')]]);
for (const id of engines) {
  paths.set(id,resolve(tree(id),'scene/lab02'));
  paths.set('vendor/'+id,resolve(lab,'evidence/02/vendor',id));
}
function target(path) {
  if (path === '/') return resolve(here,'index.html');
  if (path === '/room-trip.json') return resolve(lab,'base/contracts/v1/room-trip.json');
  if (['/common.js','/host.js','/recovery.js','/adapter-loader.js'].includes(path)) return resolve(here,path.slice(1));
  const parts = path.slice(1).split('/');
  if (!parts.every(p=>/^[a-zA-Z0-9_@-][a-zA-Z0-9_@.-]*$/.test(p))) return;
  const prefix = parts.splice(0,parts[0]==='vendor'?2:1).join('/');
  if (paths.has(prefix) && parts.length) return resolve(paths.get(prefix),...parts);
}
export async function serve() {
  const server = createServer(async (req,res)=>{
    try {
      if (req.method!=='GET' || req.headers.host!=='127.0.0.1:'+server.address().port) throw Error();
      const path = target(new URL(req.url,'http://127.0.0.1').pathname);
      if (!path) throw Error();
      const body = await readFile(path);
      const mime = {'.html':'text/html','.json':'application/json','.js':'text/javascript','.mjs':'text/javascript'};
      res.writeHead(200, {'Content-Type':(mime[extname(path)]||'application/octet-stream')+'; charset=utf-8',
        'Content-Length':body.length,'Cache-Control':'no-store',
        'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'"});
      res.end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok));
  return {server,url:'http://127.0.0.1:'+server.address().port};
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {url}=await serve();
  console.log(engines.map(id=>url+'/?engine='+id).join('\n'));
}
