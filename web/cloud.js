// Keeps a second copy of the log in the page's own private store, when the page is opened inside Claude.
// The browser copy stays the first one: the site works the same without this file.
//   head/current                { gen }            which log is the current one
//   gens/<gen>/parts/<part>     { events: [...] }  the start of the log in pieces, then one growing piece per browser
const PIECE = 200, FULL = 120000
export async function connect(store, db, { device, onState = () => {}, onForeign = () => {} }) {
  const own = () => store.log.some(e => !String(e.id).startsWith('seed-')); let head, following = null, stop = null, docs = new Map(), sure = false, busy = Promise.resolve(), lastGen = store.gen, dead = false
  const fail = e => { dead = e && e.code === 'revoked' || e && e.code === 'not_granted'; onState('error', e) }
  const parts = gen => db.collection(`gens/${gen}/parts`), queue = f => { busy = busy.then(f).catch(fail); return busy }
  function follow(gen) { // listen to all pieces of one log
    if (following === gen) return; stop && stop(); following = gen; docs = new Map(); sure = false
    stop = parts(gen).onSnapshot(s => {
      docs = new Map(s.docs.map(d => [d.id, d.data().events || []])); const all = [...docs.values()].flat()
      if (gen !== store.gen) { if (s.metadata.fromCache || !all.length) return; if (own()) onForeign(store.export()); lastGen = gen; store.replace(all, gen) } else store.merge(all)
      if (!s.metadata.fromCache) { sure = true; push() }
    }, fail)
  }
  function push() { // everything the store does not have yet goes into this browser's piece
    if (dead || !sure || following !== store.gen) return
    queue(async () => {
      if (following !== store.gen) return; let n = 0; while (docs.has(`${device}-${n + 1}`)) n++
      const mine = `${device}-${n}`, there = new Set([...docs].filter(([id]) => id !== mine).flatMap(([, l]) => l.map(e => e.id))), events = store.log.filter(e => !there.has(e.id)), had = docs.get(mine) || []
      if (events.length === had.length) return onState('saved'); const fresh = JSON.stringify(had).length > FULL, body = fresh ? events.filter(e => !had.some(h => h.id === e.id)) : events, id = fresh ? `${device}-${n + 1}` : mine
      onState('saving'); await parts(store.gen).doc(id).set({ events: body }); docs.set(id, body); onState('saved')
    })
  }
  const begin = () => queue(async () => { // the first real record, or a deliberate fresh start
    const gen = store.gen, log = [...store.log]; if (head === gen) return; onState('saving')
    for (let i = 0; i * PIECE < log.length || i === 0; i++) await parts(gen).doc(`base-${String(i).padStart(4, '0')}`).set({ events: log.slice(i * PIECE, (i + 1) * PIECE) })
    await db.doc('head/current').set({ gen }); head = gen; onState('saved'); follow(gen)
  })
  const off = store.subscribe(() => { if (dead || head === undefined) return; if (store.gen !== lastGen) { lastGen = store.gen; begin(); return } if (head === null) { if (own()) begin() } else push() })
  const unhead = db.doc('head/current').onSnapshot(s => {
    if (s.metadata.fromCache && !s.exists) return // an empty cache is not an empty store
    if (!s.exists) { head = null; onState('empty'); if (own()) begin(); return }
    head = s.data().gen; follow(head)
  }, fail)
  return () => { off(); unhead(); stop && stop() }
}
