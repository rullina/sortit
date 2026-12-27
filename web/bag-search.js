// A pocket-only layout needs no search. Zero attempts with main items is unresolved.
export const expired = r => !!r.timedOut || (r.parts.main.length > 0 && !r.stats?.tried)

function validate(r, things) {
  const placed = [...r.plan.map(q => r.parts.main[q.i]), ...r.parts.pockets.map(p => p.id)]
  const ids = new Set(things.map(t => t.id))
  const all = [...placed, ...r.parts.nested.map(n => n.id), ...r.left]
  if (ids.size !== things.length || all.some(id => !ids.delete(id)) || ids.size ||
      r.parts.nested.some(n => !placed.includes(n.host))) throw Error('Incomplete packing result')
}

// One active search per mounted panel. Only finished results can cross panels.
const cache = new Map()
export function searchLane(makeWorker, solver) {
  let stop
  const cancel = () => stop?.()
  function solve(bag, things, ms, refresh = false) {
    cancel()
    const options = { ms, seed: 7 }, key = JSON.stringify([bag, things, options])
    if (refresh) cache.delete(key)
    if (cache.has(key)) return Promise.resolve(cache.get(key))
    return new Promise((resolve, reject) => {
      let worker, run, timer, done = false
      function finish(result, error) {
        if (done) return
        done = true
        stop = null
        worker?.terminate()
        clearTimeout(timer)
        run?.return()
        if (error) return reject(error)
        if (result) {
          try { validate(result, things) } catch (e) { reject(e); return }
          if (!expired(result)) {
            if (cache.size >= 12) cache.delete(cache.keys().next().value)
            cache.set(key, result)
          }
        }
        resolve(result)
      }
      stop = () => finish(null)
      function slice() {
        if (done) return
        try {
          const start = performance.now()
          do {
            const s = run.next()
            if (s.done) return finish(solver.finish(s.value))
          } while (performance.now() - start < 14)
          timer = setTimeout(slice, 0)
        } catch (e) { finish(null, e) }
      }
      function local() {
        if (done || run) return
        worker?.terminate()
        worker = null
        try { run = solver.search(bag, things, options); slice() }
        catch (e) { finish(null, e) }
      }
      try {
        worker = makeWorker()
        let heard = false
        worker.onmessage = ({ data }) => {
          if (done || !worker) return
          heard = true
          if (data.result) finish(data.result)
        }
        worker.onerror = e => {
          e.preventDefault()
          if (done || !worker) return
          if (heard) finish(null, e)
          else local()
        }
        worker.onmessageerror = e => { if (worker) finish(null, e) }
        worker.postMessage({ job: 1, bag, things: JSON.parse(JSON.stringify(things)), options })
      } catch { local() }
    })
  }
  return { solve, cancel }
}
