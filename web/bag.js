// Adapter to packing/ (W07). Turns the list of a trip into things its solver understands and shows the result in its own viewer.
import * as THREE from 'three'
import { similar } from './guess.js'
import { html, useEffect, useRef, useState, Icon, Btn, Modal } from './ui.js'

const COLORS = { ink: '#22252e', royal: '#4c6fe0', linen: '#efe9dc', peach: '#f4a98d', teal: '#3f9c90', orange: '#ff5b2e', yellow: '#ffc533', navy: '#31416f', grey: '#8d93a0', lilac: '#a995d6', red: '#b8433c', steel: '#c4c9cd' }
const src = f => window.SORTIT_FILES?.[f] || new URL('../packing/' + f, import.meta.url).href
let ready = null
const load = () => ready ||= (async () => {
  window.THREE = THREE
  for (const f of ['things.js', 'solver.js', 'view.js']) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = src(f); s.onload = ok; s.onerror = () => no(new Error(f)); document.head.append(s) })
  canvas = document.createElement('canvas'); canvas.tabIndex = 0; canvas.setAttribute('aria-label', 'Рюкзак в объёме. Вращается мышью или стрелками'); window.View.init(canvas, {})
})()
let canvas = null
const likely = i => !i.pack && !i.sizeMm ? similar(i.label) : null // no size yet: a similar sample thing, and the page says so
export function toPack(item) { // sizes come from the item when it has them, otherwise from the sample catalogue
  const { THINGS, resolve, custom } = window.Catalog, like = item.pack || likely(item), t = like && THINGS.find(x => x.id === like), cm = item.sizeMm && item.sizeMm.map(v => v / 10)
  if (t) return { ...resolve(t, { ...(cm ? { size: cm } : {}), ...(item.massG ? { kg: item.massG / 1000 } : {}) }), id: item.id, name: item.label }
  if (!cm) return null
  const c = custom({ id: item.id, name: item.label, size: cm.map(v => Math.max(0.5, v)), kg: (item.massG || 200) / 1000, color: COLORS[item.color] || item.color || '#8d93a0', soft: item.soft, fragile: item.fragile })
  const v = c.size[0] * c.size[1] * c.size[2]; return { ...c, volume: v, min: v * (c.minShare || 1) }
}
const base = id => id.split('#')[0], copies = i => { const t = toPack(i), n = i.n > 1 ? i.n : 1; return Array.from({ length: t ? n : 1 }, (_, k) => [i, t && n > 1 ? { ...t, id: i.id + '#' + (k + 1), name: `${i.label}, ${k + 1} из ${n}` } : t]) }
const cache = new Map(); let slowLane = false; const main = { w: null }, side = { w: null } // the bag on screen and the comparison search on their own
// where a page may not start workers, the same search runs here in short slices
async function here(bag, things, ms, key) {
  const run = window.Solver.search(bag, things, { ms, seed: 7 }); let s = run.next()
  while (!s.done) { const t = performance.now(); while (!s.done && performance.now() - t < 14) s = run.next(); await new Promise(r => setTimeout(r)) }
  const r = window.Solver.finish(s.value); cache.set(key, r); return r
}
function solve(bag, things, ms, lane = main) {
  const key = JSON.stringify([bag.id, things.map(t => [t.id, t.size, t.kg])]); if (cache.has(key)) return Promise.resolve(cache.get(key))
  if (lane.w) lane.w.terminate()
  if (slowLane) return here(bag, things, ms, key)
  return new Promise((ok, no) => { try { lane.w = new Worker(src('solver.js')) } catch { slowLane = true; return here(bag, things, ms * 2, key).then(ok, no) } const mine = lane.w; let heard = false; mine.onerror = e => { e.preventDefault(); if (lane.w !== mine) return; mine.terminate(); lane.w = null; if (!heard) { slowLane = true; return here(bag, things, ms * 2, key).then(ok, no) } ms < 9000 ? solve(bag, things, ms * 3, lane).then(ok, no) : no(e) } // a busy computer may need more time for the first layout
    mine.onmessage = e => { heard = true; if (lane.w === mine && e.data.result) { cache.set(key, e.data.result); mine.terminate(); lane.w = null; ok(e.data.result) } }; mine.postMessage({ job: 1, bag, things: JSON.parse(JSON.stringify(things)), options: { ms, seed: 7 } }) })
}
const POCKET = { sleeve: 'в отсек у спины', front: 'в передний карман', side: 'в боковой карман', straps: 'под стяжки сбоку' }

export function BagView({ items, inside, kind = 'backpack', compact }) {
  const box = useRef(), [plan, setPlan] = useState(null), [busy, setBusy] = useState('Загружаю рюкзак'), [step, setStep] = useState(null), playing = useRef(0), [play, setPlay] = useState(false), sign = items.map(i => i.id + (i.sizeMm || '') + (i.n || '')).join()
  useEffect(() => {
    let dead = false; setPlan(null); setStep(null); setPlay(false)
    load().then(async () => {
      if (dead) return; box.current.prepend(canvas); const { Catalog, Solver, View } = window, spec = Catalog.BAGS[kind], known = items.flatMap(i => copies(i)), things = known.map(k => k[1]).filter(Boolean), unknown = known.filter(k => !k[1]).map(k => k[0])
      View.drawBag(spec); if (!things.length) { View.setLayout({ placed: [], items: [], things: new Map(), pockets: [], nested: [] }); setBusy('Список пока пуст'); return }
      setBusy('Примеряю вещи'); const r = await solve(spec, things, 2600); if (dead) return
      const by = new Map(things.map(t => [t.id, t])), bag = Solver.makeBag(spec), list = Solver.prepare(r.parts.main.map(id => by.get(id))), full = Solver.replay(bag, list, r.plan, r.p)
      View.setLayout({ placed: full.placed, items: list, things: by, pockets: r.parts.pockets, nested: r.parts.nested }); View.update(full.placed, list, 0)
      const pk = p => ({ id: p.id, how: POCKET[p.pocket] }), first = r.parts.pockets.filter(p => p.pocket === 'sleeve').map(pk), rest = r.parts.pockets.filter(p => p.pocket !== 'sleeve').map(pk)
      const steps = [...first, ...full.placed.map(q => { const t = list[q.i], f = t.soft && t.forms[t.shapes[q.si].form], z = (q.z + q.zTop) / 2 / bag.H; return { id: t.id, how: [f && f.name, q.z < 1.5 ? 'на дно' : z > 0.7 ? 'наверх' : 'в середину', (q.y + q.d / 2) / bag.D > 0.6 ? 'к спине' : (q.y + q.d / 2) / bag.D < 0.4 ? 'к передней стенке' : ''].filter(Boolean).join(', '), fold: f && f.text } }), ...rest]
      setPlan({ steps, left: r.left, unknown, likely: items.filter(i => likely(i) && toPack(i)), by, kg: things.reduce((a, t) => a + t.kg, 0), squeeze: r.p }); setBusy('')
    }).catch(e => { console.warn(e); if (!dead) setBusy('Объёмный рюкзак сейчас недоступен. Список работает.') })
    return () => { dead = true; clearInterval(playing.current); canvas && canvas.remove() }
  }, [sign, kind])
  const insideKey = [...inside].sort().join(), was = useRef(null)
  useEffect(() => { // what is really in the bag, or the steps up to the chosen one
    if (!plan) return; const V = window.View, hide = step == null ? plan.steps.map(s => s.id).filter(id => !inside.has(base(id))) : plan.steps.slice(step + 1).map(s => s.id); V.setHidden(hide); V.setFocus(step == null ? null : [plan.steps[step].id])
    if (step == null && was.current && was.current.plan === plan) for (const s of plan.steps) if (inside.has(base(s.id)) && !was.current.set.has(base(s.id))) V.dropIn(s.id, 1.5); if (step != null) V.dropIn(plan.steps[step].id, 1.5)
    was.current = { plan, set: new Set(inside) }
  }, [plan, step, insideKey])
  useEffect(() => { clearInterval(playing.current); if (play && plan) playing.current = setInterval(() => setStep(s => { const n = s == null ? 0 : s + 1; if (n >= plan.steps.length) { setPlay(false); return null } return n }), 1700); return () => clearInterval(playing.current) }, [play, plan])
  const n = plan ? plan.steps.length : 0, cur = plan && step != null ? plan.steps[step] : null, go = d => { setPlay(false); setStep(s => { const k = (s == null ? (d > 0 ? -1 : n) : s) + d; return k < 0 || k >= n ? null : k }) }
  return html`<div class="bagbox" ref=${box}><div class="cams"><button aria-label="Приблизить" onClick=${() => window.View?.zoom(1.18)}><${Icon} n="plus" s=${15} /></button><button aria-label="Отдалить" onClick=${() => window.View?.zoom(0.85)}><${Icon} n="minus" s=${15} /></button></div>${busy && html`<div class="busy" role="status">${busy}</div>`}</div>
    ${plan && html`<div class="player"><${Btn} kind="ghost" class="small" icon="left" aria-label="Предыдущий шаг" onClick=${() => go(-1)} /><${Btn} class="small grow" icon=${play ? 'pause' : 'play'} onClick=${() => { if (!play && step == null) setStep(0); setPlay(!play) }}>${play ? 'Пауза' : 'Как уложить'}</${Btn}><${Btn} kind="ghost" class="small" icon="right" aria-label="Следующий шаг" onClick=${() => go(1)} /></div>`}
    ${cur && html`<div class="note" role="status"><b>${step + 1} из ${n}. ${plan.by.get(cur.id).name}</b><br />${cur.how[0].toUpperCase() + cur.how.slice(1)}.${cur.fold ? ' ' + cur.fold : ''}</div>`}
    ${plan && !cur && !!plan.left.length && html`<div class="note hot"><b>Не помещается:</b> ${plan.left.map(id => plan.by.get(id).name).join(', ')}. Это лучшая из найденных раскладок, а не доказательство: попробуйте чемодан или уберите что-то.</div>`}
    ${plan && !cur && !!plan.likely.length && html`<div class="note"><b>Размер прикинут по названию:</b> ${plan.likely.map(i => i.label).join(', ')}. Измерьте и впишите в карточку вещи, тогда раскладка станет точнее.</div>`}
    ${plan && !cur && !!plan.unknown.length && html`<div class="note"><b>Без размеров:</b> ${plan.unknown.map(i => i.label).join(', ')}. В раскладке их нет.</div>`}`
}
// the same list tried in every bag, the smallest one first
export function Compare({ items, kind, bags, onPick, onClose }) {
  const [rows, setRows] = useState([]), [now, setNow] = useState('Загружаю сумки')
  useEffect(() => {
    let dead = false
    load().then(async () => {
      const all = Object.values(window.Catalog.BAGS).sort((a, b) => a.w * a.d * a.h - b.w * b.d * b.h), things = items.flatMap(copies).map(k => k[1]).filter(Boolean)
      for (const spec of all) { if (dead) return; setNow(spec.name); try { const r = await solve(spec, things, 2600, side), by = new Map(things.map(t => [t.id, t.name])); if (!dead) setRows(x => [...x, { spec, left: r.left.map(id => by.get(id)), press: r.p }]) } catch { if (!dead) setRows(x => [...x, { spec, error: true }]) } }
      if (!dead) setNow('')
    }).catch(() => setNow('Сравнить сейчас не получилось'))
    return () => { dead = true }
  }, [])
  const best = !now && rows.find(r => !r.error && !r.left.length)
  return html`<${Modal} title="Во что это влезет" wide onClose=${onClose}><div class="form">${rows.map(r => { const mine = bags.filter(b => (b.look || 'backpack') === r.spec.id); return html`<div class=${`note ${r === best ? 'good' : r.left?.length ? 'hot' : ''}`} key=${r.spec.id}><b>${r.spec.name}, ${Math.round(r.spec.w * r.spec.d * r.spec.h / 1000)} л</b>${r.spec.id === kind ? ' · собираем сюда' : ''}<br />${r.error ? 'Не удалось примерить.' : r.left.length ? `Не нашлось места: ${r.left.join(', ')}.` : r === best ? 'Влезает всё, и это самая маленькая из подходящих.' : 'Влезает всё.'}${r.spec.id !== kind && !r.error ? mine.length ? html`<div class="choice">${mine.map(b => html`<${Btn} class="small" onClick=${() => onPick(b.id)}>Собирать сюда: ${b.label}</${Btn}>`)}</div>` : html`<br /><small>Такой сумки в квартире не записано.</small>` : ''}</div>` })}
    ${now && html`<p class="muted" role="status">Примеряю: ${now}…</p>`}<p class="muted">Размеры сумок типовые. Если места не нашлось, это лучшая из найденных раскладок, а не доказательство.</p></div></${Modal}>`
}
export const weigh = items => items.reduce((a, i) => { const t = window.Catalog && toPack(i); return a + (i.massG ? i.massG / 1000 : t ? t.kg : 0) }, 0)
