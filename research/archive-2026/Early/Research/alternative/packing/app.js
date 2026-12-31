// Page logic: list, search in workers, steps, explanations.
{
  const $ = id => document.getElementById(id), { BAGS, THINGS } = Catalog, KEY = 'sortit-packing-1'
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
  const num = (v, d = 1) => v.toLocaleString('ru-RU', { maximumFractionDigits: d, minimumFractionDigits: 0 })
  const plural = (n, a, b, c) => { const m = n % 100, k = n % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c }
  const things = n => n + ' ' + plural(n, 'вещь', 'вещи', 'вещей')
  const state = { bag: 'backpack', off: [], edits: {}, own: [], step: null, focus: null }
  const solved = new Map() // what was packed -> best plan found
  const ready = {} // plan of the sample set for each bag: a good place to start from
  let cur = null, job = 0, playing = null, press = 0, workers = [], hover = null

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ bag: state.bag, off: state.off, edits: state.edits, own: state.own })) } catch { } }
  const catalogue = () => [...THINGS.map(t => Catalog.resolve(t, state.edits[t.id])), ...state.own.map(Catalog.custom).map(t => ({ ...t, volume: t.size[0] * t.size[1] * t.size[2], min: t.size[0] * t.size[1] * t.size[2] * (t.minShare || 1) }))]
  const chosen = () => catalogue().filter(t => !state.off.includes(t.id))
  const signature = list => 'v1' + state.bag + [BAGS[state.bag].w, BAGS[state.bag].d, BAGS[state.bag].h] + JSON.stringify(list.map(t => [t.id, t.size, t.kg]))
  const plain = t => JSON.parse(JSON.stringify(t))

  // ---- search
  function warm(list, from) { // reuse the last order when the list changed a little
    if (!from || !from.gene) return null
    const main = from.mainNow, ids = from.gene.ids.filter(i => main.includes(i))
    main.forEach(i => { if (!ids.includes(i)) ids.splice(Math.floor(ids.length / 2), 0, i) })
    return { order: ids.map(i => main.indexOf(i)), lock: main.map(i => from.gene.lock[i] ?? null), w: from.gene.w, p: from.gene.p, step: from.gene.step }
  }
  function pack(list, r) { // add what the page needs to a raw result
    const main = r.parts.main
    return { ...r, main, gene: r.start && { ids: r.start.order.map(i => main[i]), lock: Object.fromEntries(main.map((id, i) => [id, r.start.lock[i]])), w: r.start.w, p: r.start.p, step: r.start.step } }
  }
  function solve(force) {
    const list = chosen(), sig = signature(list), known = solved.get(sig)
    stopPlay(); workers.forEach(w => w.terminate()); workers = []
    if (known && !force) { $('busy').hidden = true; $('again').disabled = false; show(known); return }
    if (!list.length) { $('busy').hidden = true; $('again').disabled = false; cur = null; renderAll(); View.setLayout({ placed: [], items: [], things: new Map(), pockets: [], nested: [] }); return }
    const id = ++job, bag = BAGS[state.bag], ms = force ? 9000 : 6000, t0 = performance.now(), n = Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 4) - 1))
    const seed = (Math.random() * 1e9) | 0, back = known || cur || ready[state.bag], done = [], seen = Array.from({ length: n }, () => ({ tried: 0, placed: 0 }))
    const mainNow = splitMain(bag, list), start = back && warm(list, { gene: back.gene, mainNow })
    $('busy').hidden = false; $('again').disabled = true
    const tick = () => {
      if (id !== job) return
      $('busy').querySelector('i').style.width = Math.min(100, (performance.now() - t0) / ms * 100) + '%'
      const tried = seen.reduce((a, s) => a + s.tried, 0), best = Math.max(...seen.map(s => s.placed))
      $('busy').querySelector('span').textContent = tried ? `Перебрал ${num(tried, 0)} ${plural(tried, 'вариант', 'варианта', 'вариантов')}, пока лучше всего ${best} из ${mainNow.length}` : 'Примеряю вещи'
      if (done.length < n) setTimeout(tick, 120)
    }
    const finish = r => {
      if (id !== job) return
      done.push(r); if (done.length < n) return
      const best = done.reduce((a, b) => b.score < a.score ? b : a), res = pack(list, best)
      res.stats = { ...best.stats, tried: done.reduce((a, d) => a + d.stats.tried, 0), full: done.reduce((a, d) => a + d.stats.full, 0) }
      if (known) { res.stats.tried += known.stats.tried; res.stats.full += known.stats.full }
      const better = !known || res.score < known.score - 0.05, keep = better ? res : { ...known, stats: res.stats }
      solved.set(sig, keep); try { localStorage.setItem(KEY + '-' + state.bag, JSON.stringify({ sig, keep: { ...keep, by: undefined } })) } catch { } $('busy').hidden = true; $('again').disabled = false
      show(keep, known ? (better ? 'Нашёл вариант лучше' : 'Лучше не нашлось, оставил прежний') : '')
      if (keep.left.length && !force) solve(true) // not everything fits yet: look once more, starting from this plan
    }
    const here = k => { // no workers: same search in small slices on the page itself
      const run = Solver.search(bag, list.map(plain), { ms, seed: seed + k, start })
      const slice = () => { if (id !== job) return; const t = performance.now(); let s; do s = run.next(); while (!s.done && performance.now() - t < 14); if (s.done) return finish(Solver.finish(s.value)); seen[k] = { tried: s.value.stats.tried, placed: s.value.best ? s.value.best.res.placed.length : 0 }; setTimeout(slice, 4) }
      slice()
    }
    for (let k = 0; k < n; k++) {
      let w, dead = false
      const fallback = () => { if (dead || id !== job) return; dead = true; w && w.terminate(); if (k === 0) here(0); else { finish({ score: 1e9, stats: { tried: 0, full: 0 } }) } }
      try {
        w = new Worker('solver.js'); workers.push(w); w.onerror = fallback
        w.onmessage = e => { if (e.data.job !== id) return; if (e.data.progress) seen[k] = e.data.progress; else { finish(e.data.result); w.terminate() } }
        w.postMessage({ job: id, bag, things: list.map(plain), options: { ms, seed: seed + k * 7919, start: k % 2 === 0 ? start : null } })
      } catch { fallback() }
    }
    tick()
  }
  function splitMain(bag, list) { return Solver.solveParts(bag, list).main }

  // ---- show a result
  function show(r, news) {
    const list = chosen(), by = new Map(list.map(t => [t.id, t])), bag = Solver.makeBag(BAGS[state.bag]), items = Solver.prepare(r.main.map(id => by.get(id)))
    const full = Solver.replay(bag, items, r.plan, r.p)
    cur = { ...r, by, bag, items, news, rep: full, m: Solver.measure(bag, items, { placed: full.placed, left: [] }, r.p) }
    press = r.p; explain()
    cur.steps = []
    const pocketStep = p => ({ id: p.id, pocket: p.pocket })
    const first = r.parts.pockets.filter(p => p.pocket === 'sleeve'), rest = r.parts.pockets.filter(p => p.pocket !== 'sleeve')
    cur.steps = [...first.map(pocketStep), ...full.placed.map((q, k) => ({ id: items[q.i].id, k })), ...rest.map(pocketStep)]
    state.step = null; state.focus = null
    if (View.closed) toggleShut(false)
    View.setLayout({ placed: full.placed, items, things: by, pockets: r.parts.pockets, nested: r.parts.nested })
    View.update(full.placed, items, 0); View.setHidden([]); View.setFocus(null)
    $('step').max = cur.steps.length; $('step').value = cur.steps.length; $('press').value = Math.round(press * 100)
    renderAll()
  }
  function explain() { // what each thing lies on and what lies on it, read from the finished layout
    const { bag, items, rep } = cur, owner = new Int16Array(bag.n).fill(-1), h = Float32Array.from(bag.floor)
    cur.info = rep.placed.map(q => {
      const on = new Map(); let lo = 1e9, hi = -1e9, cells = 0, ground = 0
      for (let y = 0; y < q.d; y++) for (let x = 0; x < q.w; x++) {
        const j = y * q.w + x, i = (q.y + y) * bag.W + q.x + x; if (q.bot[j] !== q.bot[j]) continue
        cells++; lo = Math.min(lo, q.bot[j]); hi = Math.max(hi, q.bot[j])
        if (q.bot[j] - h[i] < 1) owner[i] < 0 ? ground++ : on.set(owner[i], (on.get(owner[i]) || 0) + 1)
      }
      for (let y = 0; y < q.d; y++) for (let x = 0; x < q.w; x++) { const j = y * q.w + x, i = (q.y + y) * bag.W + q.x + x; if (q.top[j] === q.top[j] && q.top[j] > h[i]) { h[i] = q.top[j]; owner[i] = q.i } }
      return { on: [...on].filter(([, n]) => n > 0.08 * cells).sort((a, b) => b[1] - a[1]).map(([i]) => items[i]), dip: hi - lo, ground: ground / cells, over: [] }
    })
    rep.placed.forEach((q, k) => cur.info[k].on.forEach(t => { const m = rep.placed.findIndex(z => items[z.i] === t); if (m >= 0) cur.info[m].over.push(items[q.i]) }))
  }
  function where(q) {
    const { W, D, H } = cur.bag, x = (q.x + q.w / 2) / W, y = (q.y + q.d / 2) / D, z = (q.z + q.zTop) / 2 / H, kind = state.bag, out = []
    out.push(q.z < 1.5 ? 'на дно' : z > 0.72 ? 'наверх' : z > 0.4 ? 'в середину' : 'ближе ко дну')
    if (kind === 'backpack') { if (y > 0.6) out.push('к спине'); else if (y < 0.4) out.push('к передней стенке'); if (x < 0.38) out.push('слева'); else if (x > 0.62) out.push('справа') }
    else if (kind === 'suitcase') { if (x < 0.36) out.push('у колёс'); else if (x > 0.64) out.push('у ручки'); if (y < 0.36) out.push('к ближнему краю'); else if (y > 0.64) out.push('к дальнему краю') }
    else { if (x < 0.36) out.push('у левого торца'); else if (x > 0.64) out.push('у правого торца'); if (y < 0.36) out.push('к ближней стенке'); else if (y > 0.64) out.push('к дальней стенке') }
    return out.join(', ')
  }
  const names = l => l.slice(0, 3).map(t => t.name.replace(/, (ещё )?\d+ шт\.$/, '').replace(/^./, c => c.toLowerCase())).filter((n, i, a) => a.indexOf(n) === i).join(', ')
  const lowFirst = s => s.replace(/^./, c => c.toLowerCase())
  const capital = s => s.replace(/^./, c => c.toUpperCase())
  function reasons(t) {
    const k = cur.rep.placed.findIndex(q => cur.items[q.i].id === t.id), out = []
    if (k < 0) return out
    const q = cur.rep.placed[k], f = cur.info[k], { D, H } = cur.bag
    if (f.on.length) out.push(['here', `Лежит на: ${names(f.on)}.`])
    else out.push(['here', 'Лежит прямо на дне.'])
    if (t.soft && f.dip > 1.6) out.push(['', `Мягкое заполняет яму глубиной ${num(f.dip, 0)} см${f.on.length > 1 ? ' между соседями' : ''}.`])
    if (t.fragile) { const soft = [...f.on, ...f.over].filter(z => z.soft); out.push([q.pad >= 0.6 ? '' : 'warn', q.pad >= 0.6 ? `Хрупкое: окружено мягким на ${num(q.pad * 100, 0)}%${soft.length ? `, рядом ${names(soft)}` : ''}.` : `Хрупкое, а мягкого вокруг только ${num(q.pad * 100, 0)}%. Лучше обернуть или взять чехол.`]) }
    if (t.kg > 0.5 && state.bag === 'backpack' && (q.y + q.d / 2) / D > 0.5) out.push(['', `Весит ${num(t.kg, 2)} кг, поэтому ближе к спине.`])
    if (t.kg > 0.5 && state.bag === 'suitcase' && q.x + q.w / 2 < cur.bag.W / 2) out.push(['', `Весит ${num(t.kg, 2)} кг, поэтому ближе к колёсам.`])
    if (t.soon) out.push([q.above ? 'warn' : '', q.above ? `Нужно в дороге, но сверху ${things(q.above)}.` : 'Нужно в дороге: сверху ничего не лежит, достаётся сразу.'])
    return out
  }

  // ---- panels
  function renderList() {
    const groups = {}; catalogue().forEach(t => (groups[t.group] ||= []).push(t))
    const nest = cur ? Object.fromEntries(cur.parts.nested.map(n => [n.id, n.host])) : {}, pk = cur ? Object.fromEntries(cur.parts.pockets.map(p => [p.id, p.pocket])) : {}
    $('things').innerHTML = Object.entries(groups).map(([g, l]) => `<h3>${esc(g)}</h3>` + l.map(t => {
      const off = state.off.includes(t.id), out = cur && cur.left.includes(t.id) && !off
      const note = off ? 'не берём' : out ? 'не влезло' : nest[t.id] ? 'внутрь кроссовка' : pk[t.id] ? BAGS[state.bag].pockets.find(p => p.id === pk[t.id]).name : `${t.size.map(v => num(v)).join(' × ')} см${t.soft ? ', мягкая' : ''}`
      return `<div class="row${off ? ' off' : ''}${out ? ' out' : ''}${state.focus === t.id ? ' on' : ''}"><button class="pickit" data-pick="${esc(t.id)}"><i class="dot" style="background:${esc(t.color)}"></i><b>${esc(t.name)}</b><small>${esc(note)}</small></button><button class="sw" role="switch" aria-checked="${!off}" aria-label="Берём: ${esc(t.name)}" data-sw="${esc(t.id)}"><i></i></button></div>`
    }).join('')).join('')
    const l = chosen(); $('total').textContent = `${things(l.length)}, ${num(l.reduce((a, t) => a + t.kg, 0))} кг`
  }
  function card(t) {
    const q = cur && cur.rep.placed.find(r => cur.items[r.i].id === t.id), nest = cur && cur.parts.nested.find(n => n.id === t.id), pocket = cur && cur.parts.pockets.find(p => p.id === t.id), out = cur && cur.left.includes(t.id)
    const n = cur ? cur.steps.findIndex(s => s.id === (nest ? nest.host : t.id)) : -1
    let h = `<p class="kick">${n >= 0 ? `Шаг ${n + 1} из ${cur.steps.length}` : out ? 'Не влезло' : 'Не берём'}</p><h2>${esc(t.name)}</h2>`
    const inside = cur ? cur.parts.nested.filter(x => x.host === t.id).map(x => cur.by.get(x.id)) : []
    if (t.soft) {
      const f = q ? t.forms[cur.items[q.i].shapes[q.si].form] : t.forms[t.forms.length > 1 && nest ? 1 : 0]
      h += `<div class="folds">${Catalog.foldSteps(t, f).join('<span>›</span>')}</div>`
      const th = q ? cur.rep.placed.find(r => r === q).vol / (q.w * q.d) : null
      h += `<p>${esc(capital(f.name))}. ${esc(f.text)}${q ? ` Выходит ${f.w} × ${f.d} см, под нажимом толщина около ${num(th)} см.` : ''}</p>`
    }
    const li = []
    if (q) li.push(['here', `Клади ${where(q)}.`], ...reasons(t).filter((r, i) => !(i === 0 && q.z < 1.5 && !cur.info[cur.rep.placed.indexOf(q)].on.length)))
    if (inside.length) li.unshift(['here', `Сначала затолкай внутрь: ${names(inside)}. Место не пропадает, и форма держится.`])
    if (nest) li.push(['here', `Заталкивай внутрь: ${lowFirst(cur.by.get(nest.host).name)}. Отдельного места не займёт.`])
    if (pocket) li.push(['here', `${capital(BAGS[state.bag].pockets.find(p => p.id === pocket.pocket).name)}${t.soon ? ': нужно в дороге, доставать не разбирая сумку' : pocket.pocket === 'straps' ? ': внутрь не лезет по длине, крепим снаружи' : ''}.`])
    if (out) li.push(['warn', 'Для неё не нашлось места. Убери что-нибудь крупное или возьми сумку побольше.'])
    h += `<ul class="facts">${li.map(([c, s]) => `<li class="${c}">${esc(s)}</li>`).join('')}</ul>`
    h += `<form class="dims" id="dims"><b>${t.soft ? 'Размер сложенной, без нажима' : 'Размер'}</b><div class="four">${['Длина', 'Ширина', 'Высота', 'Вес, кг'].map((l, i) => `<label>${l}<input id="dim${i}" type="number" min="${i === 3 ? 0 : 0.3}" max="60" step="any" required value="${i === 3 ? t.kg : +t.size[i].toFixed(1)}"></label>`).join('')}</div><button class="line">Сохранить и переложить</button>${t.own ? '<button type="button" class="line" id="dropOwn">Удалить вещь</button>' : ''}</form>`
    return h
  }
  function summary() {
    if (!cur) return '<h2>Сумка пустая</h2><p>Включи вещи в списке слева.</p>'
    const { m, bag, stats, items, rep, left } = cur, soft = items.filter(t => t.soft), a = soft.reduce((s, t) => s + t.volume, 0), b = soft.reduce((s, t) => s + Solver.squeeze(t, cur.p), 0)
    const [cx, cy, cz] = m.centre, li = [], shells = rep.placed.filter(q => items[q.i].fragile), N = items.length
    if (shells.length) { const ok = shells.filter(q => q.pad >= 0.6).length; li.push([ok === shells.length ? '' : 'warn', `Хрупкое внутри в мягком: ${ok} из ${shells.length}.`]) }
    if (state.bag === 'backpack') { const near = cy / bag.D > 0.5; li.push([near ? '' : 'warn', near ? 'Вес ближе к спине, рюкзак не тянет назад.' : 'Вес чуть дальше от спины, чем хотелось бы.']) }
    if (state.bag === 'suitcase') { const w = cx / bag.W < 0.52; li.push([w ? '' : 'warn', w ? 'Тяжёлое ближе к колёсам.' : 'Вес смещён к ручке.']) }
    const side = state.bag === 'suitcase' ? Math.abs(cy / bag.D - 0.5) : Math.abs(cx / bag.W - 0.5); li.push([side < 0.08 ? '' : 'warn', side < 0.08 ? 'Лево и право уравновешены.' : 'Одна сторона заметно тяжелее.'])
    const soon = rep.placed.filter(q => items[q.i].soon); if (soon.length) { const bad = soon.filter(q => q.above); li.push([bad.length ? 'warn' : '', bad.length ? `Чтобы достать ${names(bad.map(q => items[q.i]))}, придётся поднять вещи сверху.` : `Сверху под рукой: ${names(soon.map(q => items[q.i]))}.`]) }
    if (cur.parts.nested.length) li.push(['', `Носки спрятаны в кроссовки: ${cur.parts.nested.length} ${plural(cur.parts.nested.length, 'пара', 'пары', 'пар')}.`])
    return `<h2>Итог укладки</h2>${cur.news ? `<p class="kick">${esc(cur.news)}</p>` : ''}
      <div class="sum"><div><b>${num(m.used / 1000)} л</b><span>занято из ${num(bag.volume / 1000)} л внутри</span></div><div><b>−${num((1 - b / a) * 100 || 0, 0)}%</b><span>объёма одежды ушло при утрамбовке</span></div></div>
      <div class="vs"><b>Сколько влезает в основной отсек</b><div>Наугад<span class="bar"><i style="width:${stats.naive / N * 100}%"></i></span><em>${stats.naive} из ${N}</em></div><div>Подобрано<span class="bar"><i style="width:${(N - left.length) / N * 100}%"></i></span><em>${N - left.length} из ${N}</em></div></div>
      <ul class="facts">${li.map(([c, s]) => `<li class="${c}">${esc(s)}</li>`).join('')}</ul>
      <p class="note">Проверено ${num(stats.tried, 0)} ${plural(stats.tried, 'раскладка', 'раскладки', 'раскладок')}, всё влезло в ${num(stats.full, 0)} из них. «Наугад» значит случайный порядок без утрамбовки. Это расчёт по размерам, а не гарантия: ткань и чехлы ведут себя по-разному.</p>`
  }
  function verdict() {
    const v = $('verdict'), [a, b] = [v.firstElementChild, v.lastElementChild]
    if (!cur) { a.textContent = 'Сумка пустая'; b.textContent = ''; v.className = ''; return }
    const over = cur.over || 0, n = cur.by.size - cur.left.length
    if (over > 0.05) { a.textContent = 'Так не застегнётся'; b.textContent = `Одежда торчит выше края на ${num(over)} см. Прижми сильнее`; v.className = 'bad' }
    else if (cur.left.length) { a.textContent = `Влезло ${n} из ${cur.by.size}`; b.textContent = 'Не влезло: ' + names(cur.left.map(i => cur.by.get(i))); v.className = 'bad' }
    else { a.textContent = n === 1 ? 'Влезла одна вещь' : `Влезло всё: ${things(n)}`; b.textContent = `${num([...cur.by.values()].reduce((s, t) => s + t.kg, 0))} кг вместе с карманами`; v.className = '' }
  }
  function renderAll() {
    $('bags').innerHTML = Object.values(BAGS).map(b => `<button data-bag="${b.id}" aria-pressed="${b.id === state.bag}">${b.name}, ${num(Solver.makeBag(b).volume / 1000, 0)} л</button>`).join('')
    renderList(); renderSide(); verdict(); labels()
  }
  function renderSide() { const t = state.focus && catalogue().find(x => x.id === state.focus); $('right').innerHTML = t ? card(t) : summary(); $('right').scrollTop = 0 }
  function labels() {
    const n = cur ? cur.steps.length : 0, s = state.step == null ? n : state.step
    $('stepNo').textContent = `${s} из ${n}`; $('step').value = s
    if (cur) { const soft = cur.items.filter(t => t.soft), a = soft.reduce((q, t) => q + t.volume, 0) || 1; $('pressNo').textContent = '−' + num((1 - soft.reduce((q, t) => q + Solver.squeeze(t, press), 0) / a) * 100, 0) + '%' }
    $('play').textContent = playing ? 'Пауза' : state.step != null && state.step < n ? 'Дальше' : 'Как укладывать'
  }

  // ---- steps
  function go(k, animate) {
    if (!cur) return
    if (View.closed) toggleShut(false)
    if (Math.abs(press - cur.p) > 1e-3) setPress(cur.p)
    const n = cur.steps.length; k = Math.max(0, Math.min(n, k)); state.step = k; View.settleNow()
    const hide = cur.steps.slice(k).map(s => s.id), nest = cur.parts.nested
    View.setHidden([...hide, ...nest.filter(x => hide.includes(x.host)).map(x => x.id)])
    const s = k ? cur.steps[k - 1] : null; state.focus = s ? s.id : null
    View.setFocus(null)
    if (s) { View.setGlow([s.id]); if (animate) { const t = cur.by.get(s.id); View.dropIn(s.id, t.soft ? Math.min(2, t.volume / Solver.squeeze(t, cur.p)) : 1) } } else View.setGlow([])
    renderList(); renderSide(); labels(); verdict(); keepRow()
  }
  function keepRow() { const el = $('things').querySelector('.on'), box = $('left'); if (el && box.scrollHeight > box.clientHeight) { const a = el.offsetTop - box.offsetTop; if (a < box.scrollTop + 20 || a > box.scrollTop + box.clientHeight - 70) box.scrollTop = a - box.clientHeight / 2 } }
  function stopPlay() { clearTimeout(playing); playing = null; labels() }
  function play() {
    if (playing) return stopPlay()
    if (!cur) return
    const next = () => { const k = (state.step ?? cur.steps.length) >= cur.steps.length ? 0 : state.step; go(k + 1, true); if (state.step < cur.steps.length) { playing = setTimeout(next, 2300) } else playing = null; labels() }
    if (state.step == null || state.step >= cur.steps.length) state.step = 0
    playing = 1; next()
  }
  function focus(id) {
    stopPlay(); state.focus = id && id !== state.focus ? id : null
    if (cur && state.step != null) { state.step = null; View.setHidden([]); View.settleNow() }
    View.setGlow([]); View.setFocus(state.focus && cur && !cur.left.includes(state.focus) && cur.by.has(state.focus) ? [state.focus] : null)
    renderList(); renderSide(); labels(); keepRow()
  }
  function setPress(p) {
    if (!cur) return
    press = p; const r = Solver.replay(cur.bag, cur.items, cur.plan, p); cur.over = Math.max(0, r.over)
    View.update(r.placed, cur.items, r.over > 0.05 ? r.over : 0); $('press').value = Math.round(p * 100); labels(); verdict()
  }
  function toggleShut(v) { const b = $('shut'); View.close(v ? 1 : 0); b.setAttribute('aria-pressed', v); b.textContent = v ? 'Расстегнуть' : 'Застегнуть'; if (v) $('spread').value = 0 }

  // ---- events
  $('bags').onclick = e => { const b = e.target.closest('[data-bag]'); if (!b || b.dataset.bag === state.bag) return; state.bag = b.dataset.bag; cur = null; save(); View.setLayout({ placed: [], items: [], things: new Map(), pockets: [], nested: [] }); View.drawBag(BAGS[state.bag]); state.focus = null; solve(); if (!cur) renderAll() }
  $('things').onclick = e => {
    const s = e.target.closest('[data-sw]'), p = e.target.closest('[data-pick]')
    if (s) { const id = s.dataset.sw; state.off = state.off.includes(id) ? state.off.filter(x => x !== id) : [...state.off, id]; save(); state.focus = null; renderList(); $('things').querySelector(`[data-sw="${CSS.escape(id)}"]`).focus(); clearTimeout(solve.t); solve.t = setTimeout(solve, 500) }
    else if (p) focus(p.dataset.pick)
  }
  $('right').addEventListener('submit', e => {
    e.preventDefault(); const id = state.focus, v = [0, 1, 2, 3].map(i => +$('dim' + i).value), own = state.own.find(o => o.id === id)
    if (own) { own.size = v.slice(0, 3); own.kg = v[3] } else state.edits[id] = { size: v.slice(0, 3), kg: v[3] }
    save(); solve()
  })
  $('right').addEventListener('click', e => { if (e.target.id === 'dropOwn') { state.own = state.own.filter(o => o.id !== state.focus); state.focus = null; save(); solve() } })
  $('addOpen').onclick = () => { $('addForm').hidden = false; $('addOpen').hidden = true; $('ownName').focus() }
  const shutForm = () => { $('addForm').hidden = true; $('addOpen').hidden = false }
  $('ownCancel').onclick = shutForm
  $('addForm').querySelector('.seg').onclick = e => { const b = e.target.closest('[data-kind]'); if (b) $('addForm').querySelectorAll('[data-kind]').forEach(x => x.setAttribute('aria-pressed', x === b)) }
  $('addForm').onsubmit = e => {
    e.preventDefault(); const kind = $('addForm').querySelector('[aria-pressed=true]').dataset.kind, tints = ['#e07a9b', '#58b6a8', '#e3b04b', '#7f93ee', '#d98058']
    state.own.push({ id: 'own' + Date.now(), name: $('ownName').value.trim() || 'Моя вещь', size: ['ownA', 'ownB', 'ownC'].map(i => +$(i).value), kg: +$('ownKg').value, soft: kind === 'soft', fragile: kind === 'fragile', color: tints[state.own.length % tints.length] })
    $('addForm').reset(); shutForm(); save(); solve()
  }
  $('again').onclick = () => solve(true)
  $('play').onclick = play; $('prev').onclick = () => { stopPlay(); go((state.step ?? (cur ? cur.steps.length : 0)) - 1) }
  $('next').onclick = () => { stopPlay(); if (cur) go((state.step ?? cur.steps.length) >= cur.steps.length ? 1 : state.step + 1, true) }
  $('step').oninput = e => { const k = +e.target.value; stopPlay(); go(k) }
  $('spread').oninput = e => { if (View.closed) toggleShut(false); View.setSpread(e.target.value / 100) }
  $('press').oninput = e => { if (View.closed) toggleShut(false); if (state.step != null) { state.step = null; state.focus = null; View.setHidden([]); View.setGlow([]); View.settleNow(); renderSide(); renderList() } stopPlay(); setPress(e.target.value / 100) }
  $('cams').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.look) View.look(b.dataset.look); else if (b.dataset.zoom) View.zoom(+b.dataset.zoom); else if (cur) { if (!View.closed && cur.over > 0.05) setPress(cur.p); stopPlay(); if (!View.closed && state.step != null) focus(null); toggleShut(!View.closed) } }

  View.init($('view'), {
    onPick: id => focus(id), onHover: id => { if (hover !== id) { hover = id; $('view').style.cursor = id ? 'pointer' : ''; View.invalidate() } },
    onDraw: () => {
      const id = hover || state.focus, t = id && cur && cur.by.get(id), p = t && !View.closed && View.screen(id), tag = $('tag')
      tag.hidden = !p; if (!p) return
      tag.textContent = t.name; const w = tag.offsetWidth / 2 + 6, W = $('view').clientWidth
      tag.style.transform = `translate(${Math.min(W - w, Math.max(w, p[0]))}px,${Math.max(40, p[1] - 12) + $('view').offsetTop}px) translate(-50%,-100%)`
    }
  })
  const boot = d => {
    try { Object.assign(state, JSON.parse(localStorage.getItem(KEY) || '{}')) } catch { }
    if (d && d.bag) Object.assign(state, { bag: d.bag, off: d.off, edits: d.edits, own: d.own })
    if (!BAGS[state.bag]) state.bag = 'backpack'
    const keep = { ...state }, all = Object.keys(BAGS) // ready-made plans for the sample set
    for (const b of all) { Object.assign(state, { bag: b, off: [], edits: {}, own: [] }); if (typeof PRESETS !== 'undefined' && PRESETS[b] && PRESETS[b].sig === signature(chosen())) { ready[b] = pack(null, PRESETS[b]); solved.set(PRESETS[b].sig, ready[b]) } }
    for (const b of all) try { const s = JSON.parse(localStorage.getItem(KEY + '-' + b)); if (s && s.sig.startsWith('v1')) solved.set(s.sig, s.keep) } catch { }
    Object.assign(state, keep); View.drawBag(BAGS[state.bag]); solve(); if (!cur) renderAll()
  }
  window.claude?.hot?.snapshot?.(() => ({ bag: state.bag, off: state.off, edits: state.edits, own: state.own }))
  window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {})
}
