import { createServer } from 'node:http'
import { readFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { backup } from 'node:sqlite'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { openLedger } from './store.mjs'
import { check } from './core.mjs'

const files = { '/': ['index.html', 'text/html'], '/app.mjs': ['app.mjs', 'text/javascript'],
  '/core.mjs': ['core.mjs', 'text/javascript'], '/style.css': ['style.css', 'text/css'] }

export function service(path) {
  const ledger = openLedger(path)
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
      if (req.method === 'GET' && Object.hasOwn(files, route)) {
        const [name, mime] = files[route]
        res.setHeader('Content-Type', mime + '; charset=utf-8')
        return res.end(readFileSync(new URL(name, import.meta.url)))
      }
      if (req.method === 'GET' && route === '/health') return respond({ app: 'sortit-personal' })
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
      check(req.method === 'POST' && route === '/api', 'Страница не найдена.', 404)
      check(req.headers['content-type'] === 'application/json', 'Ожидается JSON.', 415)
      const parts = []
      let length = 0
      for await (const chunk of req) {
        length += chunk.length
        check(length <= 65536, 'Слишком большая запись.', 413)
        parts.push(chunk)
      }
      let cmd
      try { cmd = JSON.parse(Buffer.concat(parts).toString()) } catch { check(false, 'Не удалось прочитать данные.') }
      return respond(ledger.write(cmd))
    } catch (e) {
      if (!res.headersSent) respond({ error: e.status ? e.message : 'Сбой хранилища. Проверьте записи перед повтором.' }, e.status || 500)
    }
  })
  server.once('close', () => ledger.close())
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = join(process.env.LOCALAPPDATA || join(process.env.HOME, '.local', 'share'), 'Sortit')
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const server = service(join(dir, 'personal.sqlite'))
  server.listen(18741, '127.0.0.1', () => console.log('http://127.0.0.1:18741/'))
}
