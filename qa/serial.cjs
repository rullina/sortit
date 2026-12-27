'use strict'
// node serial.cjs REPO [gpu|swiftshader] [--check]  (optional SHOTS folder)
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { createRequire } = require('node:module')
const [, , root, mode = 'swiftshader', check] = process.argv
if (!root || !['gpu', 'swiftshader'].includes(mode) || (check && check !== '--check') || process.argv.length > 5)
  throw Error('Usage: node serial.cjs REPO [gpu|swiftshader] [--check]')
const filename = path.resolve(root, 'web/check.cjs')
let code = fs.readFileSync(filename, 'utf8')
function replace(from, to) {
  if (code.split(from).length !== 2) throw Error('Unexpected runner layout: ' + from)
  code = code.replace(from, () => to)
}
replace("decodeURIComponent(q.url.split('?')[0])", "decodeURIComponent(q.url.split('?')[0]).replace(/^\\/web\\/$/, '/web/index.html')")
replace('args: GL', "channel: 'chrome', args: " + (mode === 'gpu' ? '[]' : 'GL'))
replace('only = process.argv[2]', 'only = undefined')
replace('p = await ctx.newPage()', 'p = await openPage(ctx, url)')
replace('t && await t.p.context().close()', 'for (const ctx of browser.contexts()) await ctx.close()')
replace('await Promise.all([0, 1].map(async () => { while (queue.length) await one(queue.shift()) }))',
  "console.log('Chrome', browser.version(), 'Cases', queue.length); while (queue.length) await one(queue.shift())")
replace('await browser.close(); server.close(); process.exit(bad ? 1 : 0)',
  "console.log('Cases', Object.keys(TESTS).length, 'failed', bad); await browser.close(); server.close(); process.exitCode = bad ? 1 : 0")
replace('await p.goto(url); await p.waitForSelector(\'.tabs\')', "await p.goto(url); await p.waitForSelector('.tabs'); await reportGPU(p)")
if (!code.includes("server.listen(0, '127.0.0.1', ok)")) throw Error('Expected loopback server')
const run = vm.compileFunction(code, ['require', '__dirname', 'openPage', 'reportGPU'], { filename })
async function openPage(ctx, url) {
  const origin = new URL(url).origin
  await ctx.route('**/*', r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort())
  return ctx.newPage()
}
async function reportGPU(page) {
  const renderer = await page.evaluate(() => {
    const gl = window.v?.canvas?.getContext('webgl2')
    const ext = gl?.getExtension('WEBGL_debug_renderer_info')
    return !gl ? 'unavailable' : ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'masked'
  })
  console.log('Requested', mode, 'live WebGL2 renderer', renderer)
}
if (check) console.log('Compiled', filename, mode, 'without launching')
else {
  if (process.env.SHOTS) fs.mkdirSync(process.env.SHOTS, {recursive:true})
  const local = createRequire(filename)
  const cli = createRequire(path.join(path.dirname(process.execPath), 'node_modules/@playwright/cli/package.json'))
  const load = name => name === 'playwright' ? cli(name) : local(name)
  console.log('Playwright', cli('playwright/package.json').version)
  run(load, path.dirname(filename), openPage, reportGPU)
}
