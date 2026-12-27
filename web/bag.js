// Adapter to packing/ (W07). Turns the list of a trip into things its solver understands and shows the result in its own viewer.
import * as THREE from 'three'
import { grams, toPack } from './bag-input.js'
export { toPack }
import { kindOf, litres, plannerSpecOf as specOf } from './bags.js'
import { html, useEffect, useLayoutEffect, useRef, useState, Icon, Btn, Modal } from './ui.js'
import { searchLane } from './bag-search.js'
import { fit, loadOf, preview, request, status, visibility } from './bag-plan.js'
import { scripts, viewer } from './bag-view.js'
import { MeasureDialog } from './bag-measure-dialog.js'
import { foldOf } from './bag-measure-fold.js'

const src = f => window.SORTIT_FILES?.[f] || new URL('../packing/' + f, import.meta.url).href
const load = scripts(src, document), getViewer = viewer(load, window, THREE)
async function engine() {
  await load('things.js')
  await load('solver.js')
  return searchLane(() => new Worker(src('solver.js')), window.Solver)
}
const time = spec => 2600 * Math.min(3, Math.max(1, litres(spec) / 40)) // a large bag takes longer to try
const messages = {
  candidate: 'По замерам есть вариант для прямой загрузки в защитном чехле. Проверьте вживую.',
  estimate: 'Пример по неполным замерам. Проём и защиту нужно проверить.',
  blocked: 'В заданной ориентации чехол не проходит через проём или не помещается внутри.',
  unknown: 'Уточните габариты с защитой, ориентацию, размеры отсека и проёма.',
  partial: 'Раскладка неполная. Проверьте оставшиеся вещи отдельно.'
}

export function BagView(props) {
  return html`<${BagPanel} key=${JSON.stringify([props.items, props.bag])} ...${props} />`
}

function BagPanel({ items, inside, bag: place }) {
  const [attempt, retry] = useState(0), [state, setState] = useState('busy'), [plan, setPlan] = useState(null)
  const [step, setStep] = useState(null), [play, setPlay] = useState(false)
  const [measure, setMeasure] = useState(false), [available, setAvailable] = useState(false)
  useEffect(() => {
    let dead = false, lane
    setPlan(null); setState('busy'); setStep(null); setPlay(false)
    engine().then(async search => {
      if (dead) return
      lane = search
      setAvailable(true)
      const spec = specOf(place, window.Catalog.BAGS), input = request(items, toPack)
      const r = input.things.length ? await lane.solve(spec, input.things, time(spec), attempt > 0) : null
      if (dead) return
      setPlan({ spec, ...input, fit: fit(input, r), steps: [], left: [], ...(r && preview(input, spec, r, window.Solver)) })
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
  return html`${place && !!items.length && html`<button type="button" class="link" data-bag-measure="open" disabled=${!available}
      onClick=${() => { setPlay(false); setMeasure(true) }}>Примерить чехол по замерам</button>`}
    ${measure && html`<${MeasureDialog} items=${items} bag=${place} onClose=${() => setMeasure(false)} />`}
    <div data-bag-status=${state} data-bag-fit=${plan?.fit} role="status">
    ${state === 'busy' && 'Примеряю вещи…'}
    ${state === 'empty' && 'Список пока пуст'}
    ${state === 'error' && 'Не удалось рассчитать раскладку. Список работает. '}
    ${state === 'timeout' && 'Расчёт не завершён. Основной отсек не проверен. '}
    ${(state === 'timeout' || state === 'error') && html`<button class="link" data-bag-retry="plan" onClick=${() => retry(attempt + 1)}>Повторить расчёт</button>`}
    ${plan && messages[plan.fit] && html`<small>${messages[plan.fit]}</small>`}
    ${plan && !!plan.protection.length && html`<small>Проверьте защиту: ${plan.protection.join(', ')}. Хрупкие вещи в мягкой упаковке не сжимаем.</small>`}
    ${plan && !!plan.inferred.length && html`<div class="note"><b>Размер прикинут по названию:</b> ${plan.inferred.join(', ')}.</div>`}
    ${plan && !!plan.unknown.length && html`<div class="note warm"><b>Без размеров:</b> ${plan.unknown.join(', ')}. В раскладке их нет.</div>`}
    ${plan && !!plan.left.length && html`<div class="note warm"><b>${state === 'timeout' ? 'Не проверены' : 'Без места в этом варианте'}:</b> ${plan.left.map(id => plan.by.get(id).name).join(', ')}.</div>`}
    ${plan && !cur && state !== 'empty' && html`<${Weight} plan=${plan} place=${place} />`}
    </div>
    ${!!n && html`<${Model} plan=${plan} step=${step} inside=${inside} />
    <small>Проверьте застёжку вручную. Шаги не отмечают вещи собранными.</small>
    <div class="player"><${Btn} kind="ghost" class="small" icon="left" aria-label="Предыдущий шаг" onClick=${() => go(-1)} /><${Btn} class="small grow" icon=${play ? 'pause' : 'play'} onClick=${() => { if (!play && step == null) setStep(0); setPlay(!play) }}>${play ? 'Пауза' : 'Как уложить'}</${Btn}><${Btn} kind="ghost" class="small" icon="right" aria-label="Следующий шаг" onClick=${() => go(1)} /></div>
    ${cur && html`<div class="note" role="status" data-bag-step=${step + 1}><b>${step + 1} из ${n}. ${plan.by.get(cur.id).name}</b><br />${cur.how[0].toUpperCase() + cur.how.slice(1)}.${cur.fold ? ' ' + cur.fold : ''}
      <${Fold} model=${foldOf(plan, cur)} /><br /><button class="link" onClick=${() => { setPlay(false); setStep(null) }}>К проверенным вещам</button></div>`}
    `}
    ${plan && !!plan.estimates.length && html`<small>Примерные размеры: ${plan.estimates.join(', ')}.</small>`}`
}

function Fold({ model }) {
  if (!model) return null
  const { mode, width, depth, reduction } = model
  return html`<br /><small data-bag-fold=${mode}>${mode === 'nested'
    ? 'Вложение рассчитано по минимальному объёму модели. Складки и сжатие не проверены.'
    : `В модели после складывания основание ${width} × ${depth} см, объём ${reduction ? 'меньше примерно на ' + reduction + ' %' : 'почти не меняется'}. Проверьте на своей вещи.`}</small>`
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
const overLimit = load => ['over', 'estimated-over'].includes(load?.state)
function Load({ load }) {
  const { total, limit, shell, missing } = load
  const kg = g => String(g / 1000).replace('.', ',') + ' кг'
  return html`<small data-bag-load=${load.state}>${overLimit(load) && html`<b>Тяжелее предела${missing ? ' по оценке' : ' на ' + kg(total - limit)}. </b>`}
    ${total ? (missing ? 'Около ' : '') + kg(total) + ' за весь список' : 'Вес неизвестен'}${shell ? '' : ', без самой сумки'}${limit ? ', предел ' + kg(limit) : ', предел неизвестен'}.${missing ? ' Уточните вес.' : ''}</small>`
}
function Weight({ plan, place }) {
  const load = loadOf(plan, place), bad = plan.sits?.bad || []
  return html`<div class=${`note ${overLimit(load) ? 'hot' : bad.length ? 'warm' : ''}`}>
    <${Load} load=${load} />
    ${!!bad.length && html`<small>Примерный баланс показанных вещей: ${bad.join(', ')}.</small>`}
    ${!!plan.deep?.length && html`<br />Придётся доставать из глубины: ${plan.deep.map(d => plan.by.get(d.id).name).join(', ')}.`}
  </div>`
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
          const placed = r ? data.things.length - r.left.length : 0
          setRows(x => [...x, { ...one, placed, state: status(data, r), fit: fit(data, r), load: loadOf(data, one.own), left: r?.left.map(id => data.by.get(id).name) || [] }])
        } catch { if (!dead) setRows(x => [...x, { ...one, state: 'error' }]) }
      }
      if (!dead) setNow('')
    }).catch(() => { if (!dead) { setError(true); setNow('') } })
    return () => { dead = true; lane?.cancel() }
  }, [attempt])
  const retryable = error || rows.some(r => r.state === 'error' || r.state === 'timeout')
  return html`<${Modal} title="Во что это влезет" wide onClose=${onClose}><div class="form">
    ${input && !!input.unknown.length && html`<p>Размеры неизвестны: ${input.unknown.join(', ')}. Эти вещи не проверены.</p>`}
    ${input && !!input.estimates.length && html`<small>Примерные размеры: ${input.estimates.join(', ')}.</small>`}
    ${input && !!input.protection.length && html`<small>Проверьте защиту: ${input.protection.join(', ')}. Хрупкие вещи в мягкой упаковке не сжимаем.</small>`}
    ${rows.map(r => html`<div data-bag-row=${r.state} data-bag-fit=${r.fit} class=${`note ${overLimit(r.load) ? 'hot' : r.state !== 'ready' ? 'warm' : ''}`} key=${r.id}>
      <b>${r.name}${r.spec.invalidSize ? ' · уточните размер' : ', ' + litres(r.spec) + ' л'}</b>${!r.own?.sizeMm ? ' · размер типовой' : ''}${r.id === mine?.id ? ' · собираем сюда' : ''}<br />
      ${r.state === 'error' ? 'Не удалось примерить.' : r.state === 'timeout' ? 'Расчёт не завершён. Основной отсек не проверен.' :
        r.state === 'empty' ? 'Список пуст.' : messages[r.fit]}
      ${!!r.left?.length && html`<br />${r.state === 'timeout' ? 'Не проверены' : 'Без места в этом варианте'}: ${r.left.join(', ')}.`}
      ${r.load && r.state !== 'empty' && html`<br /><${Load} load=${r.load} />`}
      ${!r.own ? html`<br /><small>Такой сумки в квартире не записано.</small>` : r.id !== mine?.id && r.placed > 0 && !overLimit(r.load) && ['candidate', 'estimate', 'partial'].includes(r.fit) ? html`<div class="choice"><${Btn} class="small" onClick=${() => onPick(r.id)}>Собирать сюда</${Btn}></div>` : ''}</div>`)}
    ${now && html`<p class="muted" role="status">Примеряю: ${now}…</p>`}
    ${error && html`<p role="status">Сравнить сейчас не получилось.</p>`}
    ${retryable && html`<button class="link" data-bag-retry="compare" onClick=${() => retry(attempt + 1)}>Повторить сравнение</button>`}
    <p class="muted">Расчёт приблизительный. Проверьте проём, защиту вещей и застёжку вручную.</p></div></${Modal}>`
}
export const weigh = items => items.reduce((a, i) => {
  const kg = grams(i.massG) ? i.massG / 1000 : window.Catalog && toPack(i)?.kg
  return a + (kg || 0) * (grams(i.n) ? i.n : 1)
}, 0)
