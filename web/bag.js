// Adapter to packing/ (W07). Turns the list of a trip into things its solver understands and shows the result in its own viewer.
import * as THREE from 'three'
import { html, useEffect, useRef, useState, Icon, Btn } from './ui.js'

const COLORS = { ink: '#22252e', royal: '#4c6fe0', linen: '#efe9dc', peach: '#f4a98d', teal: '#3f9c90', orange: '#ff5b2e', yellow: '#ffc533', navy: '#31416f', grey: '#8d93a0', lilac: '#a995d6', red: '#b8433c', steel: '#c4c9cd' }
const src = f => window.SORTIT_FILES?.[f] || new URL('../packing/' + f, import.meta.url).href
let ready = null
const load = () => ready ||= (async () => {
  window.THREE = THREE
  for (const f of ['things.js', 'solver.js', 'view.js']) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = src(f); s.onload = ok; s.onerror = () => no(new Error(f)); document.head.append(s) })
  canvas = document.createElement('canvas'); canvas.tabIndex = 0; canvas.setAttribute('aria-label', 'Рюкзак в объёме. Вращается мышью или стрелками'); window.View.init(canvas, {})
})()
let canvas = null
export function toPack(item) { // sizes come from the item when it has them, otherwise from the sample catalogue
  const { THINGS, resolve, custom } = window.Catalog, t = item.pack && THINGS.find(x => x.id === item.pack), cm = item.sizeMm && item.sizeMm.map(v => v / 10)
  if (t) return { ...resolve(t, { ...(cm ? { size: cm } : {}), ...(item.massG ? { kg: item.massG / 1000 } : {}) }), id: item.id, name: item.label }
  if (!cm) return null
  const c = custom({ id: item.id, name: item.label, size: cm.map(v => Math.max(0.5, v)), kg: (item.massG || 200) / 1000, color: COLORS[item.color] || item.color || '#8d93a0', soft: item.soft, fragile: item.fragile })
  const v = c.size[0] * c.size[1] * c.size[2]; return { ...c, volume: v, min: v * (c.minShare || 1) }
}
const cache = new Map(); let worker = null, slowLane = false
// where a page may not start workers, the same search runs here in short slices
async function here(bag, things, ms, key) {
  const run = window.Solver.search(bag, things, { ms, seed: 7 }); let s = run.next()
  while (!s.done) { const t = performance.now(); while (!s.done && performance.now() - t < 14) s = run.next(); await new Promise(r => setTimeout(r)) }
  const r = window.Solver.finish(s.value); cache.set(key, r); return r
}
function solve(bag, things, ms) {
  const key = JSON.stringify([bag.id, things.map(t => [t.id, t.size, t.kg])]); if (cache.has(key)) return Promise.resolve(cache.get(key))
  if (worker) worker.terminate()
  if (slowLane) return here(bag, things, ms, key)
  return new Promise((ok, no) => { try { worker = new Worker(src('solver.js')) } catch { slowLane = true; return here(bag, things, ms * 2, key).then(ok, no) } const mine = worker; let heard = false; mine.onerror = e => { e.preventDefault(); if (worker !== mine) return; mine.terminate(); worker = null; if (!heard) { slowLane = true; return here(bag, things, ms * 2, key).then(ok, no) } ms < 9000 ? solve(bag, things, ms * 3).then(ok, no) : no(e) } // a busy computer may need more time for the first layout
    mine.onmessage = e => { heard = true; if (worker === mine && e.data.result) { cache.set(key, e.data.result); mine.terminate(); worker = null; ok(e.data.result) } }; mine.postMessage({ job: 1, bag, things: JSON.parse(JSON.stringify(things)), options: { ms, seed: 7 } }) })
}
const POCKET = { sleeve: 'в отсек у спины', front: 'в передний карман', side: 'в боковой карман', straps: 'под стяжки сбоку' }

export function BagView({ items, inside, kind = 'backpack', compact }) {
  const box = useRef(), [plan, setPlan] = useState(null), [busy, setBusy] = useState('Загружаю рюкзак'), [step, setStep] = useState(null), playing = useRef(0), [play, setPlay] = useState(false), sign = items.map(i => i.id + (i.sizeMm || '')).join()
  useEffect(() => {
    let dead = false; setPlan(null); setStep(null); setPlay(false)
    load().then(async () => {
      if (dead) return; box.current.prepend(canvas); const { Catalog, Solver, View } = window, spec = Catalog.BAGS[kind], known = items.map(i => [i, toPack(i)]), things = known.map(k => k[1]).filter(Boolean), unknown = known.filter(k => !k[1]).map(k => k[0])
      View.drawBag(spec); if (!things.length) { View.setLayout({ placed: [], items: [], things: new Map(), pockets: [], nested: [] }); setBusy('Список пока пуст'); return }
      setBusy('Примеряю вещи'); const r = await solve(spec, things, 2600); if (dead) return
      const by = new Map(things.map(t => [t.id, t])), bag = Solver.makeBag(spec), list = Solver.prepare(r.parts.main.map(id => by.get(id))), full = Solver.replay(bag, list, r.plan, r.p)
      View.setLayout({ placed: full.placed, items: list, things: by, pockets: r.parts.pockets, nested: r.parts.nested }); View.update(full.placed, list, 0)
      const pk = p => ({ id: p.id, how: POCKET[p.pocket] }), first = r.parts.pockets.filter(p => p.pocket === 'sleeve').map(pk), rest = r.parts.pockets.filter(p => p.pocket !== 'sleeve').map(pk)
      const steps = [...first, ...full.placed.map(q => { const t = list[q.i], f = t.soft && t.forms[t.shapes[q.si].form], z = (q.z + q.zTop) / 2 / bag.H; return { id: t.id, how: [f && f.name, q.z < 1.5 ? 'на дно' : z > 0.7 ? 'наверх' : 'в середину', (q.y + q.d / 2) / bag.D > 0.6 ? 'к спине' : (q.y + q.d / 2) / bag.D < 0.4 ? 'к передней стенке' : ''].filter(Boolean).join(', '), fold: f && f.text } }), ...rest]
      setPlan({ steps, left: r.left, unknown, by, kg: things.reduce((a, t) => a + t.kg, 0), squeeze: r.p }); setBusy('')
    }).catch(e => { console.warn(e); if (!dead) setBusy('Объёмный рюкзак сейчас недоступен. Список работает.') })
    return () => { dead = true; clearInterval(playing.current); canvas && canvas.remove() }
  }, [sign, kind])
  const insideKey = [...inside].sort().join(), was = useRef(null)
  useEffect(() => { // what is really in the bag, or the steps up to the chosen one
    if (!plan) return; const V = window.View, hide = step == null ? plan.steps.map(s => s.id).filter(id => !inside.has(id)) : plan.steps.slice(step + 1).map(s => s.id); V.setHidden(hide); V.setFocus(step == null ? null : [plan.steps[step].id])
    if (step == null && was.current && was.current.plan === plan) for (const id of inside) if (!was.current.set.has(id)) V.dropIn(id, 1.5); if (step != null) V.dropIn(plan.steps[step].id, 1.5)
    was.current = { plan, set: new Set(inside) }
  }, [plan, step, insideKey])
  useEffect(() => { clearInterval(playing.current); if (play && plan) playing.current = setInterval(() => setStep(s => { const n = s == null ? 0 : s + 1; if (n >= plan.steps.length) { setPlay(false); return null } return n }), 1700); return () => clearInterval(playing.current) }, [play, plan])
  const n = plan ? plan.steps.length : 0, cur = plan && step != null ? plan.steps[step] : null, go = d => { setPlay(false); setStep(s => { const k = (s == null ? (d > 0 ? -1 : n) : s) + d; return k < 0 || k >= n ? null : k }) }
  return html`<div class="bagbox" ref=${box}><div class="cams"><button aria-label="Приблизить" onClick=${() => window.View?.zoom(1.18)}><${Icon} n="plus" s=${15} /></button><button aria-label="Отдалить" onClick=${() => window.View?.zoom(0.85)}><${Icon} n="minus" s=${15} /></button></div>${busy && html`<div class="busy" role="status">${busy}</div>`}</div>
    ${plan && html`<div class="player"><${Btn} kind="ghost" class="small" icon="left" aria-label="Предыдущий шаг" onClick=${() => go(-1)} /><${Btn} class="small grow" icon=${play ? 'pause' : 'play'} onClick=${() => { if (!play && step == null) setStep(0); setPlay(!play) }}>${play ? 'Пауза' : 'Как уложить'}</${Btn}><${Btn} kind="ghost" class="small" icon="right" aria-label="Следующий шаг" onClick=${() => go(1)} /></div>`}
    ${cur && html`<div class="note" role="status"><b>${step + 1} из ${n}. ${plan.by.get(cur.id).name}</b><br />${cur.how[0].toUpperCase() + cur.how.slice(1)}.${cur.fold ? ' ' + cur.fold : ''}</div>`}
    ${plan && !cur && !!plan.left.length && html`<div class="note hot"><b>Не помещается:</b> ${plan.left.map(id => plan.by.get(id).name).join(', ')}. Это лучшая из найденных раскладок, а не доказательство: попробуйте чемодан или уберите что-то.</div>`}
    ${plan && !cur && !!plan.unknown.length && html`<div class="note"><b>Без размеров:</b> ${plan.unknown.map(i => i.label).join(', ')}. В раскладке их нет.</div>`}`
}
export const weigh = items => items.reduce((a, i) => { const t = window.Catalog && toPack(i); return a + (i.massG ? i.massG / 1000 : t ? t.kg : 0) }, 0)
