// Adapter to packing/ (W07). Turns the list of a trip into things its solver understands and shows the result in its own viewer.
import * as THREE from 'three'
import { similar } from './guess.js'
import { balance, kindOf, litres, specOf } from './bags.js'
import { html, useEffect, useLayoutEffect, useRef, useState, Icon, Btn, Modal } from './ui.js'

const COLORS = { ink: '#22252e', royal: '#4c6fe0', linen: '#efe9dc', peach: '#f4a98d', teal: '#3f9c90', orange: '#ff5b2e', yellow: '#ffc533', navy: '#31416f', grey: '#8d93a0', lilac: '#a995d6', red: '#b8433c', steel: '#c4c9cd' }
const src = f => window.SORTIT_FILES?.[f] || new URL('../packing/' + f, import.meta.url).href
// Comparison and text steps only need the catalogue and solver.
const scripts = {}
for (const f of ['things.js', 'solver.js', 'view.js']) {
  let ready
  scripts[f] = () => ready ||= new Promise((ok, no) => {
    const s = document.createElement('script')
    s.src = src(f); s.onload = ok; s.onerror = () => no(new Error(f)); document.head.append(s)
  }).catch(error => { ready = null; throw error })
}
const load = async () => { await scripts['things.js'](); await scripts['solver.js']() }
let viewer
async function getViewer() {
  if (!viewer) viewer = (async () => {
    const canvas = document.createElement('canvas')
    // Match the context order and attributes of the bundled Three.js renderer.
    const context = type => canvas.getContext(type, { alpha: true, antialias: true, stencil: true })
    const gl = context('webgl2') || context('webgl') || context('experimental-webgl')
    if (!gl) return null
    window.THREE = THREE
    await scripts['view.js']()
    canvas.tabIndex = 0; canvas.setAttribute('aria-label', 'Рюкзак в объёме. Вращается мышью или стрелками')
    window.View.init(canvas, {})
    return { canvas, gl, view: window.View }
  })()
  const v = await viewer.catch(() => null)
  if (!v) viewer = null
  return v
}
const likely = i => !i.pack && !i.sizeMm ? similar(i.label) : null // no size yet: a similar sample thing, and the page says so
export function toPack(item) { // sizes come from the item when it has them, otherwise from the sample catalogue
  const { THINGS, resolve, custom } = window.Catalog, like = item.pack || likely(item), t = like && THINGS.find(x => x.id === like), cm = item.sizeMm && item.sizeMm.map(v => v / 10)
  if (t) return { ...resolve(t, { ...(cm ? { size: cm } : {}), ...(item.massG ? { kg: item.massG / 1000 } : {}) }), ...(item.soon ? { soon: true } : {}), id: item.id, name: item.label }
  if (!cm) return null
  const c = custom({ id: item.id, name: item.label, size: cm.map(v => Math.max(0.5, v)), kg: (item.massG || 200) / 1000, color: COLORS[item.color] || item.color || '#8d93a0', soft: item.soft, fragile: item.fragile })
  const v = c.size[0] * c.size[1] * c.size[2]; return { ...c, ...(item.soon ? { soon: true } : {}), volume: v, min: v * (c.minShare || 1) }
}
const base = id => id.split('#')[0], copies = i => { const t = toPack(i), n = i.n > 1 ? i.n : 1; return Array.from({ length: t ? n : 1 }, (_, k) => [i, t && n > 1 ? { ...t, id: i.id + '#' + (k + 1), name: `${i.label}, ${k + 1} из ${n}` } : t]) }
const itemKey = items => JSON.stringify(items.map(i => [i.id, i.label, i.pack, i.sizeMm, i.massG, i.color, i.soft, i.fragile, i.soon, i.n]))
function inputs(items) {
  const pairs = items.flatMap(copies)
  return { things: pairs.map(k => k[1]).filter(Boolean), unknown: pairs.filter(k => !k[1]).map(k => k[0]) }
}
const cache = new Map(); let slowLane = false; const main = { w: null }, side = { w: null } // the bag on screen and the comparison search on their own
// where a page may not start workers, the same search runs here in short slices
async function here(bag, things, ms, key) {
  const run = window.Solver.search(bag, things, { ms, seed: 7 }); let s = run.next()
  while (!s.done) { const t = performance.now(); while (!s.done && performance.now() - t < 14) s = run.next(); await new Promise(r => setTimeout(r)) }
  const r = window.Solver.finish(s.value); cache.set(key, r); return r
}
function solve(bag, things, ms, lane = main) {
  // Reuse placement on a display-only rename, but keep changed templates and shapes distinct.
  const key = JSON.stringify([bag.id, bag.w, bag.d, bag.h, things.map(({ name, color, ...shape }) => shape)]); if (cache.has(key)) return Promise.resolve(cache.get(key))
  if (lane.w) lane.w.terminate()
  if (slowLane) return here(bag, things, ms, key)
  return new Promise((ok, no) => { try { lane.w = new Worker(src('solver.js')) } catch { slowLane = true; return here(bag, things, ms * 2, key).then(ok, no) } const mine = lane.w; let heard = false; mine.onerror = e => { e.preventDefault(); if (lane.w !== mine) return; mine.terminate(); lane.w = null; if (!heard) { slowLane = true; return here(bag, things, ms * 2, key).then(ok, no) } ms < 9000 ? solve(bag, things, ms * 3, lane).then(ok, no) : no(e) } // a busy computer may need more time for the first layout
    mine.onmessage = e => { heard = true; if (lane.w === mine && e.data.result) { cache.set(key, e.data.result); mine.terminate(); lane.w = null; ok(e.data.result) } }; mine.postMessage({ job: 1, bag, things: JSON.parse(JSON.stringify(things)), options: { ms, seed: 7 } }) })
}
const time = spec => 2600 * Math.min(3, Math.max(1, litres(spec) / 40)) // a large bag takes longer to try
const POCKET = { sleeve: 'в отсек у спины', front: 'в передний карман', side: 'в боковой карман', straps: 'под стяжки сбоку' }

export function BagView({ items, inside, bag: place }) {
  const box = useRef(), [plan, setPlan] = useState(null), [busy, setBusy] = useState('Загружаю рюкзак'), [step, setStep] = useState(null), playing = useRef(0), [play, setPlay] = useState(false), sign = itemKey(items), kind = [kindOf(place), place?.sizeMm].join()
  useLayoutEffect(() => {
    let dead = false; setBusy('Загружаю рюкзак'); setPlan(null); setStep(null); setPlay(false)
    load().then(async () => {
      if (dead) return; const { Catalog, Solver } = window, spec = specOf(place, Catalog.BAGS), { things, unknown } = inputs(items)
      if (!things.length) { setBusy(unknown.length ? omitted(unknown) : 'Список пока пуст'); return }
      setBusy('Примеряю вещи'); const r = await solve(spec, things, time(spec)); if (dead) return
      const by = new Map(things.map(t => [t.id, t])), bag = Solver.makeBag(spec), list = Solver.prepare(r.parts.main.map(id => by.get(id))), full = Solver.replay(bag, list, r.plan, r.p)
      const layout = { placed: full.placed, items: list, things: by, pockets: r.parts.pockets, nested: r.parts.nested }
      const pk = p => ({ id: p.id, how: POCKET[p.pocket] }), first = r.parts.pockets.filter(p => p.pocket === 'sleeve').map(pk), rest = r.parts.pockets.filter(p => p.pocket !== 'sleeve').map(pk)
      const steps = [...first, ...full.placed.map(q => { const t = list[q.i], f = t.soft && t.forms[t.shapes[q.si].form], z = (q.z + q.zTop) / 2 / bag.H; return { id: t.id, how: [f && f.name, q.z < 1.5 ? 'на дно' : z > 0.7 ? 'наверх' : 'в середину', (q.y + q.d / 2) / bag.D > 0.6 ? 'к спине' : (q.y + q.d / 2) / bag.D < 0.4 ? 'к передней стенке' : ''].filter(Boolean).join(', '), fold: f && f.text } }), ...rest]
      const m = Solver.measure(bag, list, { ...full, left: [] }, r.p), out = { sleeve: [spec.w / 2, spec.d, 0.4 * spec.h], front: [spec.w / 2, 0, 0.2 * spec.h], side: [spec.w, spec.d / 2, 0.3 * spec.h], straps: [0, spec.d / 2, 0.5 * spec.h] }
      const sits = balance(spec, [...(m.kg ? [{ kg: m.kg, x: m.centre[0], y: m.centre[1], z: m.centre[2] }] : []), ...r.parts.pockets.map(p => ({ kg: by.get(p.id).kg, x: out[p.pocket][0], y: out[p.pocket][1], z: out[p.pocket][2] }))]), deep = full.placed.filter(q => q.above).map(q => ({ id: list[q.i].id, above: q.above }))
      setPlan({ layout, sits, deep, left: r.left, unknown, likely: items.filter(i => likely(i) && toPack(i)), by, steps, kg: things.reduce((a, t) => a + (r.left.includes(t.id) ? 0 : t.kg), 0) }); setBusy('')
    }).catch(e => { console.warn(e); if (!dead) setBusy('Объёмный рюкзак сейчас недоступен. Список работает.') })
    return () => { dead = true; clearInterval(playing.current) }
  }, [sign, kind])
  const [model, setModel] = useState(null)
  useLayoutEffect(() => {
    let dead = false, v
    const flat = e => { e?.preventDefault(); v?.canvas.remove(); setModel(false) }
    const show = () => {
      try {
        if (!v || v.gl.isContextLost()) return flat()
        v.view.drawBag(specOf(place, window.Catalog.BAGS))
        box.current.prepend(v.canvas)
        setModel({ ...v })
      } catch { flat() }
    }
    load().then(() => !dead && getViewer()).then(result => {
      if (dead) return
      v = result
      v?.canvas.addEventListener('webglcontextlost', flat)
      v?.canvas.addEventListener('webglcontextrestored', show)
      show()
    }).catch(() => { if (!dead) flat() })
    return () => {
      dead = true
      v?.canvas.removeEventListener('webglcontextlost', flat)
      v?.canvas.removeEventListener('webglcontextrestored', show)
      v?.canvas.remove()
    }
  }, [kind])
  function draw(fn) {
    if (!model) return
    try { fn(model.view) } catch { model.canvas.remove(); setModel(false) }
  }
  useLayoutEffect(() => draw(V => {
    const layout = plan?.layout || { placed: [], items: [], things: new Map(), pockets: [], nested: [] }
    V.setLayout(layout)
    if (plan) V.update(layout.placed, layout.items, 0)
  }), [model, plan])
  const insideKey = [...inside].sort().join(), was = useRef(null)
  useLayoutEffect(() => draw(V => { // what is really in the bag, or the steps up to the chosen one
    if (!plan) return
    const hide = step == null ? plan.steps.map(s => s.id).filter(id => !inside.has(base(id))) : plan.steps.slice(step + 1).map(s => s.id); V.setHidden(hide); V.setFocus(step == null ? null : [plan.steps[step].id])
    if (step == null && was.current && was.current.plan === plan) for (const s of plan.steps) if (inside.has(base(s.id)) && !was.current.set.has(base(s.id))) V.dropIn(s.id, 1.5); if (step != null) V.dropIn(plan.steps[step].id, 1.5)
    was.current = { plan, set: new Set(inside) }
  }), [model, plan, step, insideKey])
  useEffect(() => { clearInterval(playing.current); if (play && plan) playing.current = setInterval(() => setStep(s => { const n = s == null ? 0 : s + 1; if (n >= plan.steps.length) { setPlay(false); return null } return n }), 1700); return () => clearInterval(playing.current) }, [play, plan])
  const n = plan ? plan.steps.length : 0, cur = plan && step != null ? plan.steps[step] : null, go = d => { setPlay(false); setStep(s => { const k = (s == null ? (d > 0 ? -1 : n) : s) + d; return k < 0 || k >= n ? null : k }) }
  return html`<div class=${model ? 'bagbox' : ''} ref=${box}>
    ${model && html`<div class="cams"><button aria-label="Приблизить" onClick=${() => draw(V => V.zoom(1.18))}><${Icon} n="plus" s=${15} /></button><button aria-label="Отдалить" onClick=${() => draw(V => V.zoom(0.85))}><${Icon} n="minus" s=${15} /></button></div>`}
    ${busy ? html`<div class="busy" role="status">${busy}</div>` : model === false && html`<small role="status">Объёмный рюкзак сейчас недоступен. Список работает.</small>`}
    </div>
    ${plan && html`<div class="player"><${Btn} kind="ghost" class="small" icon="left" aria-label="Предыдущий шаг" onClick=${() => go(-1)} /><${Btn} class="small grow" icon=${play ? 'pause' : 'play'} onClick=${() => { if (!play && step == null) setStep(0); setPlay(!play) }}>${play ? 'Пауза' : 'Как уложить'}</${Btn}><${Btn} kind="ghost" class="small" icon="right" aria-label="Следующий шаг" onClick=${() => go(1)} /></div>`}
    ${cur && html`<div class="note" role="status"><b>${step + 1} из ${n}. ${plan.by.get(cur.id).name}</b><br />${cur.how[0].toUpperCase() + cur.how.slice(1)}.${cur.fold ? ' ' + cur.fold : ''}</div>`}
    ${plan && !cur && !!plan.steps.length && html`<${Weight} plan=${plan} place=${place} />`}
    ${plan && !cur && !!plan.left.length && html`<div class="note hot"><b>Не помещается:</b> ${plan.left.map(id => plan.by.get(id).name).join(', ')}. Это лучшая из найденных раскладок, а не доказательство: попробуйте чемодан или уберите что-то.</div>`}
    ${plan && !cur && !!plan.likely.length && html`<div class="note"><b>Размер прикинут по названию:</b> ${plan.likely.map(i => i.label).join(', ')}. Измерьте и впишите в карточку вещи, тогда раскладка станет точнее.</div>`}
    ${plan && !cur && !!plan.unknown.length && html`<div class="note">${omitted(plan.unknown)}</div>`}`
}
const omitted = unknown => html`<b>Без размеров:</b> ${unknown.map(i => i.n > 1 ? i.label + ' × ' + i.n : i.label).join(', ')}. В раскладке их нет.`
function Weight({ plan, place }) { // how heavy it gets and how it sits on the back; an empty bag weighs nothing until somebody weighs it
  const own = (place?.massG || 0) / 1000, all = plan.kg + own, most = (place?.limitG || 0) / 1000, over = most && all > most, kg = v => String(Math.round(v * 10) / 10).replace('.', ',') + ' кг', bad = plan.sits?.bad || []
  return html`<div class=${`note ${over ? 'hot' : bad.length ? 'warm' : ''}`}><b>${over ? `Тяжелее предела на ${kg(all - most)}` : `Около ${kg(all)}`}</b>${over ? `: ${kg(all)} при пределе ${kg(most)}` : most ? `, предел ${kg(most)}` : ''}${own ? '' : ', без самой сумки'}.${bad.length ? ` ${bad.join('; ').replace(/^./, c => c.toUpperCase())}.` : ' Вес распределён ровно.'}${plan.deep.length ? html`<br />Придётся доставать из глубины: ${plan.deep.map(d => plan.by.get(d.id).name).join(', ')}.` : ''}</div>`
}
// the same list tried in every bag, the smallest one first: the measured bags of the person and a typical one of every kind they do not have
export function Compare({ items, bag: mine, bags, onPick, onClose }) {
  const [rows, setRows] = useState([]), [now, setNow] = useState('Загружаю сумки'), [{ unknown, checked }, setCoverage] = useState({ unknown: [], checked: false })
  const sign = itemKey(items), bagKey = JSON.stringify(bags.map(b => [b.id, b.label, kindOf(b), b.sizeMm]))
  useLayoutEffect(() => {
    let dead = false
    setRows([]); setCoverage({ unknown: [], checked: false }); setNow('Загружаю сумки')
    load().then(async () => {
      if (dead) return
      const B = window.Catalog.BAGS, all = [...bags.map(b => ({ id: b.id, name: b.label, own: b, spec: specOf(b, B) })), ...Object.values(B).filter(t => !bags.some(b => kindOf(b) === t.id)).map(t => ({ id: t.id, name: t.name, spec: t }))].sort((a, b) => litres(a.spec) - litres(b.spec)), { things, unknown } = inputs(items)
      setCoverage({ unknown, checked: things.length > 0 })
      if (!things.length) { setRows(all); setNow(''); return }
      for (const one of all) { if (dead) return; setNow(one.name); try { const r = await solve(one.spec, things, time(one.spec), side), by = new Map(things.map(t => [t.id, t.name])); if (!dead) setRows(x => [...x, { ...one, left: r.left.map(id => by.get(id)) }]) } catch { if (!dead) setRows(x => [...x, { ...one, error: true }]) } }
      if (!dead) setNow('')
    }).catch(() => { if (!dead) setNow('Сравнить сейчас не получилось') })
    return () => { dead = true }
  }, [sign, bagKey])
  const best = checked && !unknown.length && !now && rows.find(r => !r.error && !r.left.length)
  function outcome(r) {
    if (!checked) return unknown.length ? 'Нет размеров для сравнения.' : 'Список пока пуст'
    if (r.error) return 'Не удалось примерить.'
    if (r.left.length) return `Не нашлось места: ${r.left.join(', ')}.`
    if (unknown.length) return 'Раскладка неполная.'
    return r === best ? 'Влезает всё, и это самая маленькая из подходящих.' : 'Влезает всё.'
  }
  return html`<${Modal} title="Во что это влезет" wide onClose=${onClose}><div class="form">
    ${!!unknown.length && html`<p role="status">${omitted(unknown)}</p>`}
    ${rows.map(r => html`<div class=${`note ${r === best ? 'good' : r.left?.length ? 'hot' : ''}`} key=${r.id}><b>${r.name}, ${litres(r.spec)} л</b>${r.own && !r.own.sizeMm ? ' · размер типовой' : ''}${r.id === mine?.id ? ' · собираем сюда' : ''}<br />${outcome(r)}${!r.own ? html`<br /><small>Такой сумки в квартире не записано.</small>` : checked && r.id !== mine?.id && !r.error ? html`<div class="choice"><${Btn} class="small" onClick=${() => onPick(r.id)}>Собирать сюда</${Btn}></div>` : ''}</div>`)}
    ${now && html`<p class="muted" role="status">Примеряю: ${now}…</p>`}<p class="muted">Если места не нашлось, это лучшая из найденных раскладок, а не доказательство.</p></div></${Modal}>`
}
export const weigh = items => items.reduce((a, i) => { const t = window.Catalog && toPack(i); return a + (i.massG ? i.massG / 1000 : t ? t.kg : 0) }, 0)
