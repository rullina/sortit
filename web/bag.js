// Adapter to packing/ (W07). Turns the list of a trip into things its solver understands and shows the result in its own viewer.
import * as THREE from 'three'
import { similar } from './guess.js'
import { balance, kindOf, litres, specOf } from './bags.js'
import { html, useEffect, useLayoutEffect, useRef, useState, Icon, Btn, Modal } from './ui.js'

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
  if (t) return { ...resolve(t, { ...(cm ? { size: cm } : {}), ...(item.massG ? { kg: item.massG / 1000 } : {}) }), ...(item.soon ? { soon: true } : {}), id: item.id, name: item.label }
  if (!cm) return null
  const c = custom({ id: item.id, name: item.label, size: cm.map(v => Math.max(0.5, v)), kg: (item.massG || 200) / 1000, color: COLORS[item.color] || item.color || '#8d93a0', soft: item.soft, fragile: item.fragile })
  const v = c.size[0] * c.size[1] * c.size[2]; return { ...c, ...(item.soon ? { soon: true } : {}), volume: v, min: v * (c.minShare || 1) }
}
const base = id => id.split('#')[0], copies = i => { const t = toPack(i), n = i.n > 1 ? i.n : 1; return Array.from({ length: t ? n : 1 }, (_, k) => [i, t && n > 1 ? { ...t, id: i.id + '#' + (k + 1), name: `${i.label}, ${k + 1} из ${n}` } : t]) }
const cache = new Map(), main = {}, side = {}
let slowLane = false
const timedOut = r => !!r.timedOut || (r.stats.tried === 0 && r.parts.main.length > 0)
function solve(bag, things, ms, lane = main) {
  lane.cancel?.()
  const options = { ms, seed: 7 }, key = JSON.stringify([bag, things, options])
  if (cache.has(key)) return Promise.resolve(cache.get(key))
  return new Promise((ok, no) => {
    let worker, run, timer, heard = false, done = false
    function finish(result, error, restart = false) {
      if (done) return
      done = true; lane.cancel = null
      worker?.terminate(); clearTimeout(timer); run?.return()
      if (restart) return ok(solve(bag, things, ms * 3, lane))
      if (error) return no(error)
      if (result && !timedOut(result)) {
        if (cache.size >= 12) cache.delete(cache.keys().next().value)
        cache.set(key, result)
      }
      ok(result)
    }
    lane.cancel = () => finish(null)
    // Release the sliced generator on cancellation, even between yields.
    function slice() {
      if (done) return
      try {
        run ||= window.Solver.search(bag, things, options)
        const start = performance.now()
        do {
          const s = run.next()
          if (s.done) return finish(window.Solver.finish(s.value))
        } while (performance.now() - start < 14)
        timer = setTimeout(slice)
      } catch (error) { finish(null, error) }
    }
    // Preserve startup allowances only for worker failures, never a normal timeout.
    function fallback() { worker?.terminate(); worker = null; slowLane = true; options.ms = ms * 2; slice() }
    if (slowLane) return slice()
    try {
      worker = new Worker(src('solver.js'))
      worker.onmessage = ({ data }) => {
        if (done || !worker) return
        heard = true
        if (data.result) finish(data.result)
      }
      worker.onerror = e => {
        e.preventDefault()
        if (done || !worker) return
        if (heard) finish(null, e, ms < 9000)
        else fallback()
      }
      worker.onmessageerror = e => { if (worker) finish(null, e) }
      worker.postMessage({ job: 1, bag, things: JSON.parse(JSON.stringify(things)), options })
    } catch { fallback() }
  })
}
const time = spec => 2600 * Math.min(3, Math.max(1, litres(spec) / 40)) // a large bag takes longer to try
const POCKET = { sleeve: 'в отсек у спины', front: 'в передний карман', side: 'в боковой карман', straps: 'под стяжки сбоку' }

export function BagView({ items, inside, bag: place }) {
  const box = useRef(), [plan, setPlan] = useState(null), [busy, setBusy] = useState('Загружаю рюкзак'), [step, setStep] = useState(null), playing = useRef(0), [play, setPlay] = useState(false), [attempt, retry] = useState(0)
  const sign = JSON.stringify([items, place])
  useLayoutEffect(() => {
    let dead = false; setBusy('Загружаю рюкзак'); setPlan(null); setStep(null); setPlay(false)
    load().then(async () => {
      if (dead) return; box.current.prepend(canvas); const { Catalog, Solver, View } = window, spec = specOf(place, Catalog.BAGS), known = items.flatMap(i => copies(i)), things = known.map(k => k[1]).filter(Boolean), unknown = known.filter(k => !k[1]).map(k => k[0])
      View.drawBag(spec); View.setLayout({ placed: [], items: [], things: new Map(), pockets: [], nested: [] })
      if (!things.length) { setBusy('Список пока пуст'); return }
      setBusy('Примеряю вещи'); const r = await solve(spec, things, time(spec)); if (dead || !r) return
      const by = new Map(things.map(t => [t.id, t])), bag = Solver.makeBag(spec), list = Solver.prepare(r.parts.main.map(id => by.get(id))), full = Solver.replay(bag, list, r.plan, r.p)
      View.setLayout({ placed: full.placed, items: list, things: by, pockets: r.parts.pockets, nested: r.parts.nested }); View.update(full.placed, list, 0)
      const pk = p => ({ id: p.id, how: POCKET[p.pocket] }), first = r.parts.pockets.filter(p => p.pocket === 'sleeve').map(pk), rest = r.parts.pockets.filter(p => p.pocket !== 'sleeve').map(pk)
      const steps = [...first, ...full.placed.map(q => { const t = list[q.i], f = t.soft && t.forms[t.shapes[q.si].form], z = (q.z + q.zTop) / 2 / bag.H; return { id: t.id, how: [f && f.name, q.z < 1.5 ? 'на дно' : z > 0.7 ? 'наверх' : 'в середину', (q.y + q.d / 2) / bag.D > 0.6 ? 'к спине' : (q.y + q.d / 2) / bag.D < 0.4 ? 'к передней стенке' : ''].filter(Boolean).join(', '), fold: f && f.text } }), ...rest]
      const m = Solver.measure(bag, list, { ...full, left: [] }, r.p), out = { sleeve: [spec.w / 2, spec.d, 0.4 * spec.h], front: [spec.w / 2, 0, 0.2 * spec.h], side: [spec.w, spec.d / 2, 0.3 * spec.h], straps: [0, spec.d / 2, 0.5 * spec.h] }
      const sits = balance(spec, [...(m.kg ? [{ kg: m.kg, x: m.centre[0], y: m.centre[1], z: m.centre[2] }] : []), ...r.parts.pockets.map(p => ({ kg: by.get(p.id).kg, x: out[p.pocket][0], y: out[p.pocket][1], z: out[p.pocket][2] }))]), deep = full.placed.filter(q => q.above).map(q => ({ id: list[q.i].id, above: q.above }))
      setPlan({ timedOut: timedOut(r), sits, deep, left: r.left, unknown, likely: items.filter(i => likely(i) && toPack(i)), by, steps, kg: things.reduce((a, t) => a + (r.left.includes(t.id) ? 0 : t.kg), 0) }); setBusy('')
    }).catch(e => { console.warn(e); if (!dead) setBusy('Объёмный рюкзак сейчас недоступен. Список работает.') })
    return () => { dead = true; main.cancel?.(); clearInterval(playing.current); canvas && canvas.remove() }
  }, [sign, attempt])
  const insideKey = [...inside].sort().join(), was = useRef(null)
  useEffect(() => { // what is really in the bag, or the steps up to the chosen one
    if (!plan || (step != null && !plan.steps[step])) return; const V = window.View, hide = step == null ? plan.steps.map(s => s.id).filter(id => !inside.has(base(id))) : plan.steps.slice(step + 1).map(s => s.id); V.setHidden(hide); V.setFocus(step == null ? null : [plan.steps[step].id])
    if (step == null && was.current && was.current.plan === plan) for (const s of plan.steps) if (inside.has(base(s.id)) && !was.current.set.has(base(s.id))) V.dropIn(s.id, 1.5); if (step != null) V.dropIn(plan.steps[step].id, 1.5)
    was.current = { plan, set: new Set(inside) }
  }, [plan, step, insideKey])
  useEffect(() => { clearInterval(playing.current); if (play && plan?.steps.length) playing.current = setInterval(() => setStep(s => { const n = s == null ? 0 : s + 1; if (n >= plan.steps.length) { setPlay(false); return null } return n }), 1700); return () => clearInterval(playing.current) }, [play, plan])
  const n = plan ? plan.steps.length : 0, cur = plan && step != null ? plan.steps[step] : null, go = d => { setPlay(false); setStep(s => { const k = (s == null ? (d > 0 ? -1 : n) : s) + d; return k < 0 || k >= n ? null : k }) }
  return html`<div class="bagbox" ref=${box}><div class="cams"><button aria-label="Приблизить" onClick=${() => window.View?.zoom(1.18)}><${Icon} n="plus" s=${15} /></button><button aria-label="Отдалить" onClick=${() => window.View?.zoom(0.85)}><${Icon} n="minus" s=${15} /></button></div>${busy && html`<div class="busy" role="status">${busy}</div>`}</div>
    ${!!n && html`<div class="player"><${Btn} kind="ghost" class="small" icon="left" aria-label="Предыдущий шаг" onClick=${() => go(-1)} /><${Btn} class="small grow" icon=${play ? 'pause' : 'play'} onClick=${() => { if (!play && step == null) setStep(0); setPlay(!play) }}>${play ? 'Пауза' : 'Как уложить'}</${Btn}><${Btn} kind="ghost" class="small" icon="right" aria-label="Следующий шаг" onClick=${() => go(1)} /></div>`}
    ${cur && html`<div class="note" role="status"><b>${step + 1} из ${n}. ${plan.by.get(cur.id).name}</b><br />${cur.how[0].toUpperCase() + cur.how.slice(1)}.${cur.fold ? ' ' + cur.fold : ''}</div>`}
    ${plan && !plan.timedOut && !cur && !!plan.steps.length && html`<${Weight} plan=${plan} place=${place} />`}
    ${plan?.timedOut && html`<div class="note warm" role="status"><b>Время вышло. Основной отсек не проверен.</b> ${plan.left.map(id => plan.by.get(id).name).join(', ')}. <${Btn} class="small" onClick=${() => retry(attempt + 1)}>Повторить расчёт</${Btn}></div>`}
    ${plan && !plan.timedOut && !cur && !!plan.left.length && html`<div class="note hot"><b>В этой раскладке не нашлось места:</b> ${plan.left.map(id => plan.by.get(id).name).join(', ')}. Попробуйте другую сумку или измените список.</div>`}
    ${plan && !cur && !!plan.likely.length && html`<div class="note"><b>Размер прикинут по названию:</b> ${plan.likely.map(i => i.label).join(', ')}. Измерьте и впишите в карточку вещи, тогда раскладка станет точнее.</div>`}
    ${plan && !cur && !!plan.unknown.length && html`<div class="note"><b>Без размеров:</b> ${plan.unknown.map(i => i.label).join(', ')}. В раскладке их нет.</div>`}`
}
function Weight({ plan, place }) { // how heavy it gets and how it sits on the back; an empty bag weighs nothing until somebody weighs it
  const own = (place?.massG || 0) / 1000, all = plan.kg + own, most = (place?.limitG || 0) / 1000, over = most && all > most, kg = v => String(Math.round(v * 10) / 10).replace('.', ',') + ' кг', bad = plan.sits?.bad || []
  return html`<div class=${`note ${over ? 'hot' : bad.length ? 'warm' : ''}`}><b>${over ? `Тяжелее предела на ${kg(all - most)}` : `Около ${kg(all)}`}</b>${over ? `: ${kg(all)} при пределе ${kg(most)}` : most ? `, предел ${kg(most)}` : ''}${own ? '' : ', без самой сумки'}.${bad.length ? ` ${bad.join('; ').replace(/^./, c => c.toUpperCase())}.` : ' Вес распределён ровно.'}${plan.deep.length ? html`<br />Придётся доставать из глубины: ${plan.deep.map(d => plan.by.get(d.id).name).join(', ')}.` : ''}</div>`
}
// the same list tried in every bag, the smallest one first: the measured bags of the person and a typical one of every kind they do not have
export function Compare({ items, bag: mine, bags, onPick, onClose }) {
  const [rows, setRows] = useState([]), [now, setNow] = useState('Загружаю сумки'), [attempt, retry] = useState(0)
  const sign = JSON.stringify([items, bags, mine])
  useLayoutEffect(() => {
    let dead = false
    setRows([]); setNow('Загружаю сумки')
    load().then(async () => {
      if (dead) return
      const B = window.Catalog.BAGS, all = [...bags.map(b => ({ id: b.id, name: b.label, own: b, spec: specOf(b, B) })), ...Object.values(B).filter(t => !bags.some(b => kindOf(b) === t.id)).map(t => ({ id: t.id, name: t.name, spec: t }))].sort((a, b) => litres(a.spec) - litres(b.spec))
      const things = items.flatMap(copies).map(k => k[1]).filter(Boolean)
      const by = new Map(things.map(t => [t.id, t.name]))
      for (const one of all) {
        if (dead || !things.length) break
        setNow(one.name)
        try {
          const r = await solve(one.spec, things, time(one.spec), side)
          if (dead || !r) return
          setRows(x => [...x, { ...one, timedOut: timedOut(r), left: r.left.map(id => by.get(id)) }])
        } catch { if (!dead) setRows(x => [...x, { ...one, error: true }]) }
      }
      if (!dead) setNow('')
    }).catch(() => { if (!dead) setNow('Сравнить сейчас не получилось') })
    return () => { dead = true; side.cancel?.() }
  }, [sign, attempt])
  const incomplete = rows.some(r => r.timedOut || r.error)
  const best = !now && !incomplete && rows.find(r => !r.left.length)
  return html`<${Modal} title="Во что это влезет" wide onClose=${onClose}><div class="form">
    ${!now && !rows.length && !!items.length && html`<p>Без размеров: ${items.map(i => i.label).join(', ')}. Эти вещи не проверены.</p>`}
    ${rows.map(r => html`<div class=${`note ${r === best ? 'good' : r.timedOut ? 'warm' : r.left?.length ? 'hot' : ''}`} key=${r.id}><b>${r.name}, ${litres(r.spec)} л</b>${r.own && !r.own.sizeMm ? ' · размер типовой' : ''}${r.id === mine?.id ? ' · собираем сюда' : ''}<br />${r.error ? 'Не удалось примерить.' : r.timedOut ? `Время вышло. Не проверены: ${r.left.join(', ')}.` : r.left.length ? `Не нашлось места: ${r.left.join(', ')}.` : r === best ? 'Влезает всё, и это самая маленькая из подходящих.' : 'Влезает всё.'}${!r.own ? html`<br /><small>Такой сумки в квартире не записано.</small>` : r.id !== mine?.id && !r.error && !r.timedOut ? html`<div class="choice"><${Btn} class="small" onClick=${() => onPick(r.id)}>Собирать сюда</${Btn}></div>` : ''}</div>`)}
    ${now && html`<p class="muted" role="status">Примеряю: ${now}…</p>`}
    ${!now && incomplete && html`<${Btn} class="small" onClick=${() => retry(attempt + 1)}>Повторить сравнение</${Btn}>`}
    <p class="muted">Расчёт приблизительный. Если места не нашлось, другая раскладка всё же может подойти.</p></div></${Modal}>`
}
export const weigh = items => items.reduce((a, i) => { const t = window.Catalog && toPack(i); return a + (i.massG ? i.massG / 1000 : t ? t.kg : 0) }, 0)
