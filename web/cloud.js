// Keeps a second copy of the log in the page's own private store, when the page is opened inside Claude.
// The browser copy stays the first one: the site works the same without this file.
//   head/current                { gen }            which log is the current one
//   gens/<gen>/parts/<part>     { events: [...] }  the start of the log in pieces, then one growing piece per browser
const PIECE = 200, FULL = 120000 // events in a base piece; characters in a growing one, documents of the store are capped
// Reject malformed list fields before the provider can feed them to a projection.
function invalidEvent(e) {
  if (!e?.id || !e.kind) return true
  const lists = e.kind === 'trip.plan' ? ['need', 'legs', 'wear'] : e.kind === 'trip.edit' ? ['legs'] : e.kind === 'kit.save' ? ['items', 'words'] : []
  return lists.some(key => e[key] != null && !Array.isArray(e[key]))
}
const supported = part => part && (part.format === undefined || part.format === 'sortit-log') &&
  (part.version === undefined || part.version === 1)
const nothing = { read: () => null, write: () => {} }
// started keeps the name of a log that was begun on purpose and has not reached the store yet, so a closed page does not bring the old one back
export async function connect(store, db, { device, aside, started = nothing, again = 30000, onState = () => {}, onForeign = () => {}, onReplaced = () => {} }) {
  if (store.readOnly) return () => {}
  const own = () => store.log.some(e => !String(e.id).startsWith('seed-')); let applying = false, head, following = null, stop = null, docs = new Map(), sure = false, busy = Promise.resolve(), lastGen = store.gen, dead = false, timer = 0
  const live = () => !dead && !store.readOnly
  const fail = e => {
    if (!live()) return
    dead = e?.code === 'revoked' || e?.code === 'not_granted'
    onState('error', e)
    clearTimeout(timer)
    if (!dead) { timer = setTimeout(retry, again); timer.unref?.() }
  }
  const parts = gen => db.collection(`gens/${gen}/parts`), queue = (f, active = live) => { busy = busy.then(f).catch(e => { if (active()) fail(e) }); return busy }
  // A later storage event can arrive after this callback or while a part is uploading.
  let inherited = null
  function currentLog(expected) {
    if (!live() || store.gen !== expected) return false
    applying = true
    try { store.sync() } finally { applying = false }
    if (!store.trouble && store.gen === expected) return true
    if (store.gen !== expected) inherited = lastGen = store.gen
    sure = false
    onState('error', new Error('Local log changed or unavailable'))
    return false
  }
  function acceptForeign(events, gen) {
    const previous = own() && store.export()
    applying = true
    try {
      if (aside) {
        // An app with a recovery menu requires both writes before changing live state.
        if (store.replaceSafely?.(events, aside, gen) !== true) return false
      } else {
        // Legacy callers without a recovery menu report write failures through trouble.
        store.replace(events, gen)
        if (store.trouble || store.gen !== gen) return false
      }
      inherited = null
      lastGen = gen
    } finally { applying = false }
    onReplaced(!!previous && !!aside)
    if (previous) onForeign(previous)
    return true
  }
  // Reopening the same generation does not revive its previous subscription.
  let watch = 0, invalidations = 0
  function unfollow() {
    watch++
    following = null
    sure = false
    stop?.()
    stop = null
  }
  function follow(gen) {
    if (following === gen) return
    unfollow()
    following = gen
    // The previous receipt cannot confirm an incoming log while its parts are unknown.
    if (gen !== store.gen) onState('saving')
    docs = new Map()
    const ticket = watch
    let expected = store.gen
    stop = parts(gen).onSnapshot(s => {
      if (ticket !== watch || !live()) return
      const entries = s.docs.map(d => {
        const part = d.data()
        return [d.id, supported(part) ? part.events : null]
      })
      if (entries.some(([, events]) => !Array.isArray(events) || events.some(invalidEvent))) {
        sure = false
        onState('error', new Error('Invalid event batch'))
        return
      }
      if (!currentLog(expected)) return
      docs = new Map(entries)
      const all = [...docs.values()].flat()
      if (gen !== store.gen) {
        if (s.metadata.fromCache || !all.length) return
        if (!acceptForeign(all, gen)) { sure = false; onState('error', new Error('Replacement was not saved')); return }
        expected = gen
      } else {
        store.merge(all)
        if (store.trouble) { sure = false; onState('error', new Error('Local merge was not saved')); return }
      }
      if (!s.metadata.fromCache) { sure = true; push() }
    }, e => { if (ticket === watch) fail(e) })
  }
  function push() { // everything the store does not have yet goes into this browser's piece
    const gen = store.gen
    const ticket = watch, subscribed = () => ticket === watch && live()
    if (!subscribed() || store.trouble || !sure || following !== gen) return
    queue(async () => {
      // Check disk again after queueing and each asynchronous write, even for an empty delta.
      const current = () => subscribed() && sure && !store.trouble && following === gen && currentLog(gen)
      if (!current()) return
      let n = 0; while (docs.has(`${device}-${n + 1}`)) n++
      const mine = `${device}-${n}`, there = new Set([...docs.values()].flat().map(e => e.id)), rest = store.log.filter(e => !there.has(e.id)); let body = [...docs.get(mine) || []], size = JSON.stringify(body).length
      if (!rest.length) return onState('saved'); onState('saving')
      const write = async () => { if (!current()) return; const id = `${device}-${n}`; await parts(gen).doc(id).set({ events: body }); if (subscribed()) docs.set(id, body) }
      for (const [i, e] of rest.entries()) { if (size > FULL) { if (i) await write(); n++; body = []; size = 0 } body.push(e); size += JSON.stringify(e).length }
      await write(); if (current()) onState('saved')
    }, subscribed)
  }
  // Pin the generation when scheduling. Never publish another tab's reset as our own.
  const begin = (gen = store.gen, previous = head, epoch = invalidations) => queue(async () => {
    const active = () => epoch === invalidations && gen !== inherited && (head === previous || head === gen) && currentLog(gen)
    if (!active()) return
    if (head === gen) return started.write(null)
    const log = [...store.log]
    started.write(gen)
    onState('saving')
    for (let i = 0; i * PIECE < log.length || i === 0; i++) {
      if (!active()) return
      await parts(gen).doc('base-' + String(i).padStart(4, '0')).set({ events: log.slice(i * PIECE, (i + 1) * PIECE) })
    }
    if (!active()) return
    await db.doc('head/current').set({ gen })
    if (!active()) return
    head = gen
    started.write(null)
    onState('saved')
    follow(gen)
  }, () => epoch === invalidations && live())
  const waiting = () => store.gen !== head && started.read() === store.gen
  const retry = () => { if (!live() || head === undefined) return; if (waiting() || head === null && own()) begin(); else push() }
  const off = store.subscribe(source => {
    if (!live()) return
    if (source === 'sync') {
      if (store.gen !== lastGen) { inherited = lastGen = store.gen; sure = false }
      return
    }
    if (applying || head === undefined) return
    if (store.gen !== lastGen) { inherited = null; lastGen = store.gen; begin(); return }
    if (waiting()) return begin()
    if (head === null) { if (own()) begin() } else push()
  })
  function invalidHead() {
    // A malformed head still supersedes every earlier read and pending publication.
    invalidations++
    head = undefined
    clearTimeout(timer)
    unfollow()
    onState('error', new Error('Invalid generation'))
  }
  const unhead = db.doc('head/current').onSnapshot(s => {
    if (!live()) return
    if (typeof s?.exists !== 'boolean' || !s.metadata) return invalidHead()
    if (s.metadata.fromCache && !s.exists) return // an empty cache is not an empty store
    if (!s.exists) { unfollow(); head = null; onState('empty'); if (own()) begin(); return }
    let gen
    try {
      const value = s.data()
      gen = value?.gen
      if (!supported(value) || typeof gen !== 'string' || !gen.trim() || gen.includes('/')) return invalidHead()
    } catch { return invalidHead() }
    head = gen; if (waiting()) begin(); else follow(head)
  }, fail)
  return () => { dead = true; clearTimeout(timer); off(); unhead(); unfollow() }
}
