// Collects the files the site needs into one folder that any static host can serve: node web/pack.mjs OUT [home.json]
// With a home file the result is private: it holds somebody's real layout. Keep OUT outside the checkout.
import { cpSync, mkdirSync, readFileSync, writeFileSync, readdirSync, existsSync, rmSync } from 'fs'
import { fileURLToPath } from 'url'
import path from 'path'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), [out, home] = process.argv.slice(2)
if (!out || path.resolve(out).startsWith(path.resolve(root) + path.sep)) { console.error('Give a folder outside the checkout'); process.exit(1) }
if (existsSync(out) && readdirSync(out).length) { console.error('The folder is not empty'); process.exit(1) }
const skip = /(\.test\.js|check\.cjs|pack\.mjs|README\.md|DECISION\.md|package\.json|demo\.html)$|[\\/]home$/
for (const d of ['web', 'scene', 'inventory', 'trips', 'capture', 'equipment', 'care']) cpSync(path.join(root, d), path.join(out, d), { recursive: true, filter: f => !skip.test(f) || f === path.join(root, d) })
mkdirSync(path.join(out, 'packing')); for (const f of ['things.js', 'solver.js', 'view.js']) cpSync(path.join(root, 'packing', f), path.join(out, 'packing', f))
let page = readFileSync(path.join(root, 'web/index.html'), 'utf8').replaceAll('"./', '"./web/').replaceAll('"../', '"./')
rmSync(path.join(out, 'web/index.html'))
if (home) { mkdirSync(path.join(out, 'home')); writeFileSync(path.join(out, 'home/home.js'), 'window.SORTIT_HOME = ' + readFileSync(home, 'utf8') + '\n'); page = page.replace('<script type="importmap">', '<script src="./home/home.js"></script>\n<script type="importmap">') }
const notices = ['web/vendor/LICENSES.txt', 'scene/vendor/THREE-LICENSE.txt', 'web/fonts/OFL.txt', 'scene/props/LICENSE.txt']
  .map(file => readFileSync(path.join(out, file), 'utf8').replaceAll('\r\n', '\n').replaceAll('&', '&amp;').replaceAll('<', '&lt;')).join('\n')
page = page.replace('</body>', () => '<pre hidden>' + notices + '</pre>\n</body>')
writeFileSync(path.join(out, 'index.html'), page)
