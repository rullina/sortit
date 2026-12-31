import {visionService} from './vision.mjs'
import {passport} from './passport.mjs'
import { randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { existsSync, readFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { backup } from 'node:sqlite'
import { join, extname } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { weatherReader } from './conditions.mjs'
import { openLedger } from './store.mjs'
import { check } from './core.mjs'

const mime = { '.js':'text/javascript', '.css':'text/css', '.woff2':'font/woff2', '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp', '.glb':'model/gltf-binary' }
export function service(path, { site, base, layout, sun, outside, interior, weather, yard } = {}) {
  const ledger = openLedger(path, base)
  const book=passport(ledger.db,layout)
  const vision=visionService(ledger.db)
  const server = createServer(async (req, res) => {
    const origin = 'http://127.0.0.1:' + server.address().port
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader('Referrer-Policy', 'no-referrer')
    const respond = (value, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(value))
    }
    try {
      check(req.headers.host === new URL(origin).host && (!req.headers.origin || req.headers.origin === origin) &&
        (req.url === '/' || [undefined, 'none', 'same-origin'].includes(req.headers['sec-fetch-site'])), 'Доступ закрыт.', 403)
      const route = req.url
      if (req.method === 'GET' && route === '/favicon.ico') return res.writeHead(204).end()
      if (site && req.method === 'GET' && route === '/') {
        const nonce = randomBytes(16).toString('base64')
        res.setHeader('Content-Type','text/html; charset=utf-8')
        res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'nonce-" + nonce + "'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        return res.end(readFileSync(join(site,'index.html'),'utf8').replace('<html lang="ru">','<html lang="ru" data-personal>').replace('<script type="importmap">','<script nonce="' + nonce + '" type="importmap">'))
      }
      if (site && req.method === 'GET' && /^\/(web|scene|inventory|trips|capture|equipment|care|packing)\/[\w./-]+$/.test(route)
        && !route.includes('..') && !route.startsWith('/web/home/') && Object.hasOwn(mime,extname(route))) {
        res.setHeader('Content-Type', mime[extname(route)])
        return res.end(readFileSync(join(site,route)))
      }
      if (yard && req.method === 'GET' && route === '/yard.json') return respond(yard)
      if (weather && req.method === 'GET' && route === '/weather') return respond(await weather())
      if (outside && req.method === 'GET' && route.split('?')[0] === '/outside') {
        res.setHeader('Content-Type','text/html; charset=utf-8')
        res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'")
        return res.end(outside)
      }
      if (interior && req.method === 'GET' && route === '/interior.js') {
        res.setHeader('Content-Type','text/javascript; charset=utf-8')
        return res.end(interior)
      }
      if (layout && req.method === 'GET' && route === '/layout') return respond(layout)
      if (sun && req.method === 'GET' && route === '/sun.mjs') {
        res.setHeader('Content-Type','text/javascript; charset=utf-8')
        return res.end(sun)
      }
      if(req.method==='GET'){
        if(route==='/signals')return respond(book.signals())
        if(route==='/passport')return respond(book.snapshot())
        if(route==='/photo-list')return respond(book.photoList())
        if(route.startsWith('/history/'))return respond(book.history(route.slice(9)))
        if(route.startsWith('/document/')||route.startsWith('/photo/')){
          const image=route.startsWith('/photo/')
          const entry=image?book.photo(decodeURIComponent(route.slice(7))):book.doc(route.slice(10))
          check(entry,'Файл не найден.',404)
          res.setHeader('Content-Type',image?entry.mime:'application/octet-stream')
          if(!image)res.setHeader('Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(entry.name))
          return res.end(entry.body)
        }
      }
      if (req.method === 'GET' && route === '/events') return respond({events: ledger.log()})
      if (req.method === 'GET' && route === '/health') return respond({ app: 'sortit-personal', ui:'home' })
      if (req.method === 'GET' && route === '/api') return respond(ledger.read())
      if (req.method === 'GET' && route === '/backup') {
        const dir = mkdtempSync(join(tmpdir(), 'sortit-'))
        try {
          const dest = join(dir, 'inventory.sqlite')
          await backup(ledger.db, dest)
          const bytes = readFileSync(dest)
          res.setHeader('Content-Type', 'application/octet-stream')
          res.setHeader('Content-Disposition', 'attachment; filename="Sortit-' + new Date().toISOString().slice(0,10) + '.sqlite"')
          return res.end(bytes)
        } finally { rmSync(dir, { recursive: true, force: true }) }
      }
      check(req.method === 'POST' && ['/api','/passport','/vision'].includes(route), 'Страница не найдена.', 404)
      check(req.headers['content-type'] === 'application/json', 'Ожидается JSON.', 415)
      const parts = []
      let length = 0
      for await (const chunk of req) {
        length += chunk.length
        check(length <= (route==='/passport'?17:3)*1024*1024, 'Слишком большая запись.', 413)
        parts.push(chunk)
      }
      let cmd
      try { cmd = JSON.parse(Buffer.concat(parts).toString()) } catch { check(false, 'Не удалось прочитать данные.') }
      if(route==='/vision'){
        check(req.headers.origin===origin&&req.headers['sec-fetch-site']==='same-origin','Открой фоторазбор в Sortit.',403)
        const abort=new AbortController()
        res.on('close',()=>{if(!res.writableEnded)abort.abort()})
        const answer=await vision(cmd,abort.signal)
        if(!res.destroyed)respond(answer)
        return
      }
      return respond(route==='/passport'?book.write(cmd):ledger.write(cmd))
    } catch (e) {
      if (!res.headersSent) respond({ error: e.status ? e.message : 'Сбой хранилища. Проверьте записи перед повтором.' }, e.status || 500)
    }
  })
  server.once('close', () => ledger.close())
  return server
}

export async function installed(site, path) {
  const { bareSeed } = await import(pathToFileURL(join(site,'web/home.js')))
  const { seedEvents } = await import(pathToFileURL(join(site,'web/seed.js')))
  const profile = join(site,'..','profile')
  const file = join(profile,'layout.json')
  const layout = JSON.parse(readFileSync(existsSync(file) ? file : join(site,'scene/layouts/demo.json'),'utf8'))
  const sun = layout.daylight && readFileSync(join(profile,'sun.mjs'))
  const optional = name => existsSync(join(profile,name)) ? readFileSync(join(profile,name)) : null
  const outside = optional('outside.html'), interior = optional('interior.js')
  const yard = JSON.parse(optional('yard.json') || 'null')
  const city = JSON.parse(optional('weather.json') || 'null')
  const weather = weatherReader(city)
  Object.assign(layout,{yard:!!yard,outside:!!outside,interior:!!interior,weather:!!weather,utcOffset:city?.utcOffset ?? 0})
  const origin = Date.UTC(2000,0,1)
  // Preserve IDs of pre-furniture room events. New shelves keep stable IDs across reordering.
  const base = seedEvents(bareSeed({...layout,furniture:[]}),origin)
  const previous = new Set(base.map(e=>e.place))
  for (const e of seedEvents(bareSeed(layout),origin)) {
    if (!previous.has(e.place)) base.push({...e,id:'fixture:'+e.place})
  }
  if (new Set(base.map(e=>e.place)).size !== base.length) throw Error('Duplicate place in profile')
  return service(path, { site, base, layout, sun, outside, interior, weather, yard })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = join(process.env.LOCALAPPDATA || join(process.env.HOME, '.local', 'share'), 'Sortit')
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const server = await installed(fileURLToPath(new URL('../site/', import.meta.url)), join(dir,'personal.sqlite'))
  const url = 'http://127.0.0.1:18741/'
  function launch() {
    console.log(url)
    if (!process.argv.includes('--open') || process.platform !== 'win32') return
    const edge = join(process.env['ProgramFiles(x86)'] || 'C:/Program Files (x86)', 'Microsoft/Edge/Application/msedge.exe')
    const browser = existsSync(edge) ? spawn(edge, ['--app=' + url], {stdio:'ignore'}) : spawn('explorer.exe',[url],{stdio:'ignore'})
    browser.unref()
  }
  server.on('error', async err => {
    if (err.code !== 'EADDRINUSE') throw err
    const info = await (await fetch(url+'health',{redirect:'error',signal:AbortSignal.timeout(3000)})).json()
    if (info.app !== 'sortit-personal' || info.ui !== 'home') throw err
    launch()
  })
  server.listen(18741, '127.0.0.1', launch)
}
