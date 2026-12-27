// Node 24.4+ with --experimental-vm-modules. No network or package install.
import { readFileSync, writeFileSync, realpathSync } from 'node:fs'
import { posix, dirname, relative, isAbsolute, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { SourceTextModule } from 'node:vm'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)))
const read = file => readFileSync(resolve(root, file))
const text = file => read(file).toString('utf8').replaceAll('\r\n', '\n')
const json = data => JSON.stringify(data).replaceAll('<', '\\u003c')
const digest = body => "'sha256-" + createHash('sha256').update(body).digest('base64') + "'"

export async function build() {
  const page = text('web/index.html')
  const mapTag = page.match(/<script type="importmap">(.+?)<\/script>/)
  const aliases = JSON.parse(mapTag[1]).imports
  const modules = new Map(), imports = {}
  // A data URL cannot resolve ./ or ../. Give every module one bare key, including vendor aliases.
  function visit(id) {
    if (modules.has(id)) return
    assert.match(id, /^(?:web|scene|capture|care|inventory|trips|equipment)\/(?:[\w-]+\/)*[\w.-]+\.js$/)
    assert(!id.startsWith('web/home/') && !id.endsWith('.test.js'), 'Unexpected private or test dependency')
    const raw = text(id), expected = []
    const spec = name => {
      if (name.startsWith('.')) return posix.join(posix.dirname(id), name)
      assert(Object.hasOwn(aliases, name), 'Unmapped dependency ' + name)
      return posix.join('web', aliases[name])
    }
    for (const { specifier } of new SourceTextModule(raw).moduleRequests) expected.push(spec(specifier))
    const src = raw.replace(/\bfrom\s*(['"])([\w.\/-]+)\1/g, (match, quote, name) =>
      name.startsWith('.') || Object.hasOwn(aliases, name) ? 'from ' + JSON.stringify(spec(name)) : match)
    const mod = new SourceTextModule(src, { identifier: id })
    assert.deepEqual(mod.moduleRequests.map(r => r.specifier), expected, 'Unsupported import in ' + id)
    modules.set(id, mod)
    imports[id] = 'data:text/javascript;base64,' + Buffer.from(src).toString('base64')
    expected.forEach(visit)
  }
  visit('web/app.js')
  await modules.get('web/app.js').link(id => modules.get(id))

  const css = text('web/style.css').replace(/url\((fonts\/[\w-]+\.woff2)\)/g, (_, file) =>
    'url(data:font/woff2;base64,' + read('web/' + file).toString('base64') + ')')
  assert(!/@import|url\((?!data:)|<\/style/i.test(css), 'Unsupported CSS dependency')
  const packing = Object.fromEntries(['things.js', 'solver.js', 'view.js'].map(file => [file, text('packing/' + file)]))
  const layout = JSON.parse(text('scene/layouts/demo.json'))
  const setup = 'window.SORTIT_FILES = { layout: ' + json(layout) + ' };\n' +
    'for (const [file, code] of Object.entries(' + json(packing) + ')) ' +
    'window.SORTIT_FILES[file] = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));'
  const map = json({ imports }), entry = 'import "web/app.js"'
  const csp = "default-src 'none'; base-uri 'none'; form-action 'none'; connect-src 'none'; " +
    "font-src data:; style-src 'unsafe-inline'; img-src data: blob:; worker-src blob:; " +
    'script-src data: blob: ' + [setup, map, entry].map(digest).join(' ')
  const notices = ['web/vendor/LICENSES.txt', 'scene/vendor/THREE-LICENSE.txt', 'web/fonts/OFL.txt', 'scene/props/LICENSE.txt']
    .map(file => text(file).replaceAll('&', '&amp;').replaceAll('<', '&lt;')).join('\n')
  const html = page.replace('<meta charset="utf-8">', tag => tag + '\n<meta http-equiv="Content-Security-Policy" content="' + csp + '">')
    .replace('<link rel="stylesheet" href="./style.css">', () => '<style>' + css + '</style>')
    .replace(mapTag[0], () => '<script type="importmap">' + map + '</script>')
    .replace('<script type="module" src="./app.js"></script>', () =>
      '<script>' + setup + '</script>\n<script type="module">' + entry + '</script>\n<pre hidden>' + notices + '</pre>')
  assert(!/<(?:link|script)\b[^>]*(?:src|href)="(?!data:)/i.test(html) && html.includes(csp) && html.includes(setup))
  return html
}

if (import.meta.main) {
  const [out, ...extra] = process.argv.slice(2)
  assert(out && /\.html$/i.test(out) && !extra.length, 'Pass one new .html path outside this checkout')
  const dir = relative(root, realpathSync(dirname(out)))
  assert(isAbsolute(dir) || /^\.\.(?:[\\/]|$)/.test(dir), 'Keep output outside this checkout')
  const html = await build()
  writeFileSync(out, html, { flag: 'wx' })
  console.log(Buffer.byteLength(html), 'bytes, SHA-256', createHash('sha256').update(html).digest('hex'))
}
