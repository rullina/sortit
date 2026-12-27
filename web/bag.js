// Adapter to packing/ (W07). Turns the list of a trip into things its solver understands and shows the result in its own viewer.
import * as THREE from 'three'
import { similar } from './guess.js'
import { kindOf, litres, specOf } from './bags.js'
import { html, useEffect, useLayoutEffect, useRef, useState, Icon, Btn, Modal } from './ui.js'
import { searchLane } from './bag-search.js'
import { preview, request, status, visibility } from './bag-plan.js'
import { scripts, viewer } from './bag-view.js'

const COLORS = { ink: '#22252e', royal: '#4c6fe0', linen: '#efe9dc', peach: '#f4a98d', teal: '#3f9c90', orange: '#ff5b2e', yellow: '#ffc533', navy: '#31416f', grey: '#8d93a0', lilac: '#a995d6', red: '#b8433c', steel: '#c4c9cd' }
const src = f => window.SORTIT_FILES?.[f] || new URL('../packing/' + f, import.meta.url).href
const load = scripts(src, document), getViewer = viewer(load, window, THREE)
async function engine() {
  await load('things.js')
  await load('solver.js')
  return searchLane(() => new Worker(src('solver.js')), window.Solver)
}
const likely = i => !i.pack && !i.sizeMm ? similar(i.label) : null // no size yet: a similar sample thing, and the page says so
export function toPack(item) { // sizes come from the item when it has them, otherwise from the sample catalogue
  if (item.sizeMm != null && (!Array.isArray(item.sizeMm) || item.sizeMm.length !== 3 || !item.sizeMm.every(v => Number.isFinite(v) && v > 0))) return null
  const { THINGS, resolve, custom } = window.Catalog, like = item.pack || likely(item), t = like && THINGS.find(x => x.id === like), cm = item.sizeMm && item.sizeMm.map(v => v / 10)
  if (t) return { ...resolve(t, { ...(cm ? { size: cm } : {}), ...(item.massG ? { kg: item.massG / 1000 } : {}) }), ...(item.soon ? { soon: true } : {}), ...(item.fragile ? { fragile: true } : {}), id: item.id, name: item.label }
  if (!cm) return null
  const c = custom({ id: item.id, name: item.label, size: cm.map(v => Math.max(0.5, v)), kg: (item.massG || 200) / 1000, color: COLORS[item.color] || item.color || '#8d93a0', soft: item.soft, fragile: item.fragile })
  const v = c.size[0] * c.size[1] * c.size[2]; return { ...c, ...(item.soon ? { soon: true } : {}), volume: v, min: v * (c.minShare || 1) }
}
const time = spec => 2600 * Math.min(3, Math.max(1, litres(spec) / 40)) // a large bag takes longer to try

export function BagView(props) {
  return html`<${BagPanel} key=${JSON.stringify([props.items, props.bag])} ...${props} />`
}

function BagPanel({ items, inside, bag: place }) {
  const [attempt, retry] = useState(0), [state, setState] = useState('busy'), [plan, setPlan] = useState(null)
  const [step, setStep] = useState(null), [play, setPlay] = useState(false)
  useEffect(() => {
    let dead = false, lane
    setPlan(null); setState('busy'); setStep(null); setPlay(false)
    engine().then(async search => {
      if (dead) return
      lane = search
      const spec = specOf(place, window.Catalog.BAGS), input = request(items, toPack)
      const r = input.things.length ? await lane.solve(spec, input.things, time(spec), attempt > 0) : null
      if (dead) return
      setPlan({ spec, ...input, steps: [], left: [], ...(r && preview(input, spec, r, window.Solver)) })
      setState(status(input, r))
    }).catch(() => { if (!dead) setState('error') })
    return () => { dead = true; lane?.cancel() }
  }, [attempt])
  useEffect(() => {
    if (!play) return
    const timer = setInterval(() => setStep(s => {
      if (s + 1 >= plan.steps.length) { setPlay(false); return null }
      return s + 1
    }), 1700)
    return () => clearInterval(timer)
  }, [play, plan])
  const n = plan?.steps.length || 0, cur = plan?.steps[step]
  const go = d => {
    setPlay(false)
    const k = (step ?? (d > 0 ? -1 : n)) + d
    setStep(k < 0 || k >= n ? null : k)
  }
  return html`<div data-bag-status=${state} role="status">
    ${state === 'busy' && 'Примеряю вещи…'}
    ${state === 'empty' && 'Список пока пуст'}
    ${state === 'error' && 'Не удалось рассчитать раскладку. Список работает. '}
    ${state === 'timeout' && 'Расчёт не завершён. Основной отсек не проверен. '}
    ${(state === 'timeout' || state === 'error') && html`<button class="link" data-bag-retry="plan" onClick=${() => retry(attempt + 1)}>Повторить расчёт</button>`}
    ${plan && !!plan.unknown.length && html`<div class="note warm"><b>Без размеров:</b> ${plan.unknown.join(', ')}. В раскладке их нет.</div>`}
    ${plan && !!plan.left.length && html`<div class="note warm"><b>${state === 'timeout' ? 'Не проверены' : 'Без места в этом варианте'}:</b> ${plan.left.map(id => plan.by.get(id).name).join(', ')}.</div>`}
    </div>
    ${!!n && html`<${Model} plan=${plan} step=${step} inside=${inside} />
    <small>Пример раскладки. Проверьте проём и застёжку вручную. Шаги не отмечают вещи собранными.</small>
    <div class="player"><${Btn} kind="ghost" class="small" icon="left" aria-label="Предыдущий шаг" onClick=${() => go(-1)} /><${Btn} class="small grow" icon=${play ? 'pause' : 'play'} onClick=${() => { if (!play && step == null) setStep(0); setPlay(!play) }}>${play ? 'Пауза' : 'Как уложить'}</${Btn}><${Btn} kind="ghost" class="small" icon="right" aria-label="Следующий шаг" onClick=${() => go(1)} /></div>
    ${cur && html`<div class="note" role="status" data-bag-step=${step + 1}><b>${step + 1} из ${n}. ${plan.by.get(cur.id).name}</b><br />${cur.how[0].toUpperCase() + cur.how.slice(1)}.${cur.fold ? ' ' + cur.fold : ''}<br /><button class="link" onClick=${() => { setPlay(false); setStep(null) }}>К проверенным вещам</button></div>`}
    ${!cur && html`<${Weight} plan=${plan} place=${place} />`}`}
    ${plan && !!plan.estimates.length && html`<small>Примерные размеры: ${plan.estimates.join(', ')}.</small>`}`
}

function Model({ plan, step, inside }) {
  const box = useRef(), was = useRef(), [mode, setMode] = useState('loading'), [attempt, retry] = useState(0)
  const [view, setView] = useState(null)
  useLayoutEffect(() => {
    let dead = false, canvas
    const flat = e => { e?.preventDefault(); setMode('flat'); setView(null); canvas?.remove() }
    const restore = () => retry(a => a + 1)
    setMode('loading')
    getViewer().then(v => {
      if (dead) return
      if (!v) return flat()
      canvas = v.canvas
      canvas.addEventListener('webglcontextlost', flat)
      canvas.addEventListener('webglcontextrestored', restore)
      if (v.gl.isContextLost()) return flat()
      v.view.drawBag(plan.spec)
      v.view.setLayout(plan.layout)
      v.view.update(plan.layout.placed, plan.layout.items, 0)
      box.current.prepend(canvas)
      setView(v.view); setMode('3d')
    }).catch(() => { if (!dead) flat() })
    return () => {
      dead = true
      canvas?.removeEventListener('webglcontextlost', flat)
      canvas?.removeEventListener('webglcontextrestored', restore)
      canvas?.remove()
    }
  }, [plan, attempt])
  useLayoutEffect(() => {
    if (!view) return
    const { hidden, focus } = visibility(plan, step, inside)
    view.setHidden(hidden); view.setFocus(focus)
    if (focus) view.dropIn(focus[0], 1.5)
    else if (was.current) for (const { id } of plan.steps) {
      const owner = plan.owner.get(id)
      if (inside.has(owner) && !was.current.has(owner)) view.dropIn(id, 1.5)
    }
    was.current = new Set(inside)
  }, [view, plan, step, JSON.stringify([...inside].sort())])
  return html`<div ref=${box} class=${mode === '3d' ? 'bagbox' : ''} data-bag-view=${mode}>
    ${mode === 'flat' && html`<small>Без 3D. Доступны список и шаги. ${!new URLSearchParams(location.search).has('flat') && html`<button class="link" onClick=${() => retry(attempt + 1)}>Повторить 3D</button>`}</small>`}
    ${view && html`<div class="cams"><button aria-label="Приблизить" onClick=${() => view.zoom(1.18)}><${Icon} n="plus" s=${15} /></button><button aria-label="Отдалить" onClick=${() => view.zoom(0.85)}><${Icon} n="minus" s=${15} /></button></div>`}</div>`
}
function Weight({ plan, place }) { // how heavy it gets and how it sits on the back; an empty bag weighs nothing until somebody weighs it
  const own = (place?.massG || 0) / 1000, all = plan.kg + own, most = (place?.limitG || 0) / 1000, over = most && all > most, kg = v => String(Math.round(v * 10) / 10).replace('.', ',') + ' кг', bad = plan.sits?.bad || []
  return html`<div class=${`note ${over ? 'hot' : bad.length ? 'warm' : ''}`}>${(plan.left.length || plan.unknown.length) ? 'Только для показанных вещей. ' : ''}<b>${over ? `Тяжелее предела на ${kg(all - most)}` : `Около ${kg(all)}`}</b>${over ? `: ${kg(all)} при пределе ${kg(most)}` : most ? `, предел ${kg(most)}` : ''}${own ? '' : ', без самой сумки'}.${bad.length ? ` ${bad.join('; ').replace(/^./, c => c.toUpperCase())}.` : ''}${plan.deep.length ? html`<br />Придётся доставать из глубины: ${plan.deep.map(d => plan.by.get(d.id).name).join(', ')}.` : ''}</div>`
}

export function Compare(props) {
  return html`<${Comparison} key=${JSON.stringify([props.items, props.bags, props.bag])} ...${props} />`
}
function Comparison({ items, bag: mine, bags, onPick, onClose }) {
  const [rows, setRows] = useState([]), [now, setNow] = useState('Загружаю сумки'), [input, setInput] = useState(null)
  const [attempt, retry] = useState(0), [error, setError] = useState(false)
  useEffect(() => {
    let dead = false, lane
    setError(false); setRows([]); setNow('Загружаю сумки')
    engine().then(async search => {
      if (dead) return
      lane = search
      const B = window.Catalog.BAGS, data = request(items, toPack)
      setInput(data)
      const all = [...bags.map(b => ({ id: b.id, name: b.label, own: b, spec: specOf(b, B) })),
        ...Object.values(B).filter(t => !bags.some(b => kindOf(b) === t.id)).map(t => ({ id: t.id, name: t.name, spec: t }))]
        .sort((a, b) => litres(a.spec) - litres(b.spec))
      for (const one of all) {
        if (dead) return
        setNow(one.name)
        try {
          const r = data.things.length ? await lane.solve(one.spec, data.things, time(one.spec)) : null
          if (dead) return
          setRows(x => [...x, { ...one, state: status(data, r), left: r?.left.map(id => data.by.get(id).name) || [] }])
        } catch { if (!dead) setRows(x => [...x, { ...one, state: 'error' }]) }
      }
      if (!dead) setNow('')
    }).catch(() => { if (!dead) { setError(true); setNow('') } })
    return () => { dead = true; lane?.cancel() }
  }, [attempt])
  const retryable = error || rows.some(r => r.state === 'error' || r.state === 'timeout')
  const best = !now && !retryable && rows.find(r => r.state === 'ready')
  return html`<${Modal} title="Во что это влезет" wide onClose=${onClose}><div class="form">
    ${input && !!input.unknown.length && html`<p>Размеры неизвестны: ${input.unknown.join(', ')}. Эти вещи не проверены.</p>`}
    ${input && !!input.estimates.length && html`<small>Примерные размеры: ${input.estimates.join(', ')}.</small>`}
    ${rows.map(r => html`<div data-bag-row=${r.state} class=${`note ${r === best ? 'good' : r.state !== 'ready' ? 'warm' : ''}`} key=${r.id}>
      <b>${r.name}, ${litres(r.spec)} л</b>${!r.own?.sizeMm ? ' · размер типовой' : ''}${r.id === mine?.id ? ' · собираем сюда' : ''}<br />
      ${r.state === 'error' ? 'Не удалось примерить.' : r.state === 'timeout' ? 'Расчёт не завершён. Основной отсек не проверен.' :
        r.state === 'empty' ? 'Список пуст.' : r.state === 'unknown' ? 'Нет размеров для сравнения.' :
        r.state === 'partial' ? 'Раскладка неполная.' : r === best ? 'Наименьший объём среди найденных раскладок на весь список.' : 'Есть пример раскладки на весь список.'}
      ${!!r.left?.length && html`<br />${r.state === 'timeout' ? 'Не проверены' : 'Без места в этом варианте'}: ${r.left.join(', ')}.`}
      ${!r.own ? html`<br /><small>Такой сумки в квартире не записано.</small>` : r.id !== mine?.id && ['ready', 'partial'].includes(r.state) ? html`<div class="choice"><${Btn} class="small" onClick=${() => onPick(r.id)}>Собирать сюда</${Btn}></div>` : ''}</div>`)}
    ${now && html`<p class="muted" role="status">Примеряю: ${now}…</p>`}
    ${error && html`<p role="status">Сравнить сейчас не получилось.</p>`}
    ${retryable && html`<button class="link" data-bag-retry="compare" onClick=${() => retry(attempt + 1)}>Повторить сравнение</button>`}
    <p class="muted">Расчёт приблизительный. Проверьте проём, защиту вещей и застёжку вручную.</p></div></${Modal}>`
}
export const weigh = items => items.reduce((a, i) => { const t = window.Catalog && toPack(i); return a + (i.massG ? i.massG / 1000 : t ? t.kg : 0) }, 0)
