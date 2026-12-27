// node make-presets.js [seconds per run] [first seed] : long search for the sample set in every bag, saved to presets.js
const fs = require('fs'), path = require('path'), { Worker, isMainThread, parentPort, workerData } = require('worker_threads')
const Solver = require('./solver.js'), Catalog = require('./things.js')
const list = Catalog.THINGS.map(t => Catalog.resolve(t))
if (!isMainThread) parentPort.postMessage(Solver.solve(Catalog.BAGS[workerData.bag], list, workerData))
else (async () => {
  const ms = (+process.argv[2] || 40) * 1000, seed = +process.argv[3] || 11, out = {}
  const one = (bag, seed) => new Promise((ok, no) => new Worker(__filename, { workerData: { bag, seed, ms } }).on('message', ok).on('error', no))
  for (const bag of Object.keys(Catalog.BAGS)) {
    const all = await Promise.all([0, 1, 2, 3].map(k => one(bag, seed + k * 18))), best = all.reduce((a, b) => b.score < a.score ? b : a), b = Catalog.BAGS[bag]
    best.stats.tried = all.reduce((a, r) => a + r.stats.tried, 0); best.stats.full = all.reduce((a, r) => a + r.stats.full, 0)
    best.sig = 'v1' + bag + [b.w, b.d, b.h] + JSON.stringify(list.map(t => [t.id, t.size, t.kg])); out[bag] = best
    console.log(bag, 'left', best.left.join() || 'none', 'p', best.p.toFixed(2), 'score', best.score.toFixed(1), 'tried', best.stats.tried, 'full', best.stats.full)
  }
  fs.writeFileSync(path.join(__dirname, 'presets.js'), '// Made by make-presets.js. Plans found for the sample set, so the page opens packed.\nconst PRESETS = ' + JSON.stringify(out, (k, v) => typeof v === 'number' && !Number.isInteger(v) ? +v.toFixed(4) : v) + '\n')
})()
