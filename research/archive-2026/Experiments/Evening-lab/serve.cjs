'use strict'
const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')
const os = require('node:os')
const { spawn } = require('node:child_process')
const { createHash } = require('node:crypto')

const mime = new Map(Object.entries({
  '.html':'text/html', '.css':'text/css', '.js':'text/javascript',
  '.mjs':'text/javascript', '.woff2':'font/woff2', '.json':'application/json'
}))
const files = new Map()
const root = fs.realpathSync(__dirname)
const { sha256 } = require('./manifest.json')
for (const [name, digest] of Object.entries(sha256)) {
  if (!/^[A-Za-z0-9._/-]+$/.test(name) || name.startsWith('/') || name.includes('..')) {
    throw Error('Unexpected manifest path')
  }
  const file = fs.realpathSync(path.join(root, name))
  if (!file.startsWith(root + path.sep) || fs.statSync(file).size > 3000000) throw Error('Invalid file ' + name)
  const body = fs.readFileSync(file)
  if (createHash('sha256').update(body).digest('hex') !== digest) throw Error('Changed file ' + name)
  const type = mime.get(path.extname(name))
  if (!type) continue
  const asset = { body, type: type + (type.startsWith('font/') ? '' : '; charset=utf-8') }
  files.set('/' + name, asset)
  if (name.endsWith('index.html')) files.set('/' + name.slice(0,-10), asset)
}

let host
const server = http.createServer({ requestTimeout: 5000, headersTimeout: 5000 }, (req,res) => {
  const asset = req.method === 'GET' && req.headers.host === host &&
    ['none','same-origin',undefined].includes(req.headers['sec-fetch-site']) && files.get(req.url)
  if (!asset) {
    res.writeHead(404, { Connection:'close' })
    return res.end()
  }
  // Chrome checks connect-src on JSON module imports. Only Phrase desk needs them.
  const connect = req.url.startsWith('/research/02r/08-intent/') ?
    'http://' + host + '/contracts/v1/room-trip.json http://' + host + '/research/02r/08-intent/lexicon.json' : "'none'"
  res.writeHead(200, {
    'Content-Type': asset.type, 'Content-Length': asset.body.length, 'Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer',
    'Cross-Origin-Resource-Policy':'same-origin',
    'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy':"default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; img-src data:; font-src 'self'; connect-src " + connect + "; frame-ancestors 'none'; form-action 'none'; base-uri 'none'"
  })
  res.end(asset.body)
})
server.maxConnections = 20
server.listen(0, '127.0.0.1', () => {
  host = '127.0.0.1:' + server.address().port
  const url = 'http://' + host + '/'
  console.log('Sortit offline lab  ' + url + '\nPress Ctrl+C to stop.')
  if (!process.argv.includes('--open')) return
  const browsers = ['Google/Chrome/Application/chrome.exe','Microsoft/Edge/Application/msedge.exe']
  const browser = [process.env.ProgramFiles,process.env['ProgramFiles(x86)']].filter(Boolean)
    .flatMap(base => browsers.map(name => path.join(base,name))).find(file => fs.existsSync(file))
  if (!browser) {
    console.log('Open the URL above in a temporary browser profile.')
    return
  }
  const tempRoot = fs.realpathSync(os.tmpdir())
  const profile = fs.mkdtempSync(path.join(tempRoot, 'SortitLab-'))
  const child = spawn(browser, [
    '--user-data-dir=' + profile,'--no-first-run','--no-default-browser-check','--disable-extensions',
    '--disable-sync','--disable-background-networking','--disable-component-update',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',url
  ], { stdio:'ignore' })
  child.on('error', () => console.log('Open the URL above in a temporary browser profile.'))
  child.once('close', code => {
    try {
      if (path.dirname(profile) === tempRoot && fs.realpathSync(profile) === profile &&
          /^SortitLab-[a-zA-Z0-9]{6}$/.test(path.basename(profile))) {
        fs.rmSync(profile, { recursive:true, maxRetries:3, retryDelay:300 })
      }
    } catch {
      console.warn('Temporary browser files may remain after exit.')
    }
    if (code === 0) {
      server.close()
      server.closeAllConnections()
    }
  })
})
