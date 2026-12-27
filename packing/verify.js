// node verify.js : checks the ready plans against the rules the page promises
const fs = require('fs'), path = require('path'), S = require('./solver.js'), C = require('./things.js')
const PRESETS = new Function(fs.readFileSync(path.join(__dirname, 'presets.js'), 'utf8') + ';return PRESETS')()
const list = C.THINGS.map(t => C.resolve(t)); let bad = 0
const check = (ok, msg) => { if (!ok) { bad++; console.log('  FAIL', msg) } }
for (const [name, r] of Object.entries(PRESETS)) {
  const bag = S.makeBag(C.BAGS[name]), items = S.prepare(r.parts.main.map(id => list.find(t => t.id === id))), run = S.replay(bag, items, r.plan, r.p)
  const count = r.plan.length + r.left.length + r.parts.pockets.length + r.parts.nested.length
  check(count === list.length, `${count} of ${list.length} things accounted for`)
  const cols = Array.from({ length: bag.n }, () => [])
  let volume = 0, wanted = 0
  for (const q of run.placed) {
    const it = items[q.i]; let v = 0
    check(q.x >= 0 && q.y >= 0 && q.x + q.w <= bag.W && q.y + q.d <= bag.D, it.id + ' outside the bag')
    for (let j = 0; j < q.bot.length; j++) if (q.bot[j] === q.bot[j]) {
      const i = (q.y + (j / q.w | 0)) * bag.W + q.x + j % q.w
      check(q.top[j] <= bag.ceil[i] + 0.06 && q.bot[j] >= bag.floor[i] - 0.01, it.id + ' through the wall')
      // later things never go under earlier ones, so nothing overlaps and the order is loadable from above
      for (const [t, id] of cols[i]) check(q.bot[j] >= t - 0.01, `${it.id} overlaps ${id}`)
      cols[i].push([q.top[j], it.id]); v += q.top[j] - q.bot[j]
    }
    if (it.soft) { volume += v; wanted += S.squeeze(it, r.p); check(Math.abs(v / S.squeeze(it, r.p) - 1) < 0.02, `${it.id} volume ${v.toFixed(0)} instead of ${S.squeeze(it, r.p).toFixed(0)}`) }
  }
  console.log(`${name}: ${run.placed.length} in the main space, left out ${r.left.join() || 'nothing'}, pressure ${r.p}, cloth ${(volume / 1000).toFixed(1)} of ${(wanted / 1000).toFixed(1)} l`)
}
console.log(bad ? bad + ' problems' : 'all rules hold'); process.exitCode = bad ? 1 : 0
