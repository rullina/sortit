import {html, useState, useRef, useLayoutEffect, useApp, Btn, Icon} from '../ui.js'
import {prepareCrop} from '../lens-image.js'
import {recognizeCrop} from '../photo-intake.js'
import {choicesFor, applyChoices} from '../lens-decisions.js'
import {LensSelector} from './lens-selector.js'

const startBox = () => ({x:.22, y:.22, w:.56, h:.56})

export function SmartLens({files, previews, rows, original, onExit, onAccept}) {
  const app = useApp(), panel = useRef(), pending = useRef()
  const [frame, pick] = useState(0), [rect, setRect] = useState(startBox)
  const [points, setPoints] = useState(null)
  const [crop, preview] = useState(null), [ready, show] = useState(false)
  const [result, receive] = useState(null), [actions, change] = useState([])
  const [busy, wait] = useState(''), [error, fail] = useState('')
  const proposals = result?.proposals
  const staged = actions.filter(a=>a !== 'skip').length
  const step = result ? 3 : crop ? 2 : 1
  const back = rows.length ? 'К списку' : 'К фото'
  function cancel() {
    const token = pending.current
    pending.current = null
    token?.abort()
  }
  useLayoutEffect(()=>cancel,[])
  useLayoutEffect(()=>{
    const root = panel.current
    if (!root.contains(document.activeElement) || document.activeElement.disabled) {
      root.querySelector('[data-first], button:enabled')?.focus({preventScroll:true})
    }
    const dialog = root.closest('.modal')
    if (dialog) dialog.scrollTop = 0
  },[step, busy])
  function select(n) {
    if (pending.current) return
    setPoints(null)
    pick(n)
    setRect(startBox())
    fail('')
  }
  async function run(kind, task, finish) {
    if (pending.current) return
    const token = pending.current = new AbortController()
    fail('')
    wait(kind)
    try {
      const value = await task(token.signal)
      if (!token.signal.aborted) finish(value)
    } catch(e) {
      if (!token.signal.aborted) fail(e.message || 'Попробуй выбрать область ещё раз.')
    } finally {
      if (pending.current === token) {
        pending.current = null
        wait('')
      }
    }
  }
  function cut() {
    if (points) return
    run('crop', () => prepareCrop(files[frame], rect), image => {
      show(false)
      preview(image)
    })
  }
  function send() {
    if (!ready || !crop) return
    run('send', signal => recognizeCrop(crop, signal), response => {
      const proposals = choicesFor(app, rows, original, response.rows)
      change(proposals.map(()=>'skip'))
      receive({proposals, cached:response.cached})
    })
  }
  function again() {
    if (pending.current) return
    fail('')
    preview(null)
    receive(null)
    change([])
  }
  function accept() {
    try {
      const next = applyChoices(app, rows, original, proposals, actions)
      onAccept(next)
    } catch (e) { fail(e.message) }
  }
  function choose(i, action) {
    fail('')
    change(old => old.map((v,n) => i === n ? action : v))
  }
  function selectBox() {
    return html`
      ${previews.length > 1 && html`<div class="ln-frames" role="group" aria-label="Выбери снимок">
        ${previews.map((url,n) => html`<button type="button" key=${n} aria-label=${'Фото ' + (n+1)}
          disabled=${!!busy} aria-pressed=${frame===n} onClick=${()=>select(n)}>
          <img src=${url} alt="" />${n+1}
        </button>`)}
      </div>`}
      <${LensSelector} key=${frame} src=${previews[frame]} points=${points} setPoints=${setPoints} rect=${rect} onRect=${setRect} disabled=${!!busy}/>
      <div class="ln-bar">
        <${Btn} kind="ghost" icon="left" onClick=${onExit}>${back}</${Btn}>
        <${Btn} kind="main" disabled=${!!busy || !!points} onClick=${cut}>Проверить фрагмент</${Btn}>
      </div>`
  }
  function confirm() {
    return html`<figure class="pi-preview ln-fragment">
      <img src=${crop.url} alt="Фрагмент для отправки" onLoad=${()=>show(true)}
        onError=${()=>{show(false);fail('Не удалось показать фрагмент. Выдели его заново.')}} />
      <figcaption><small>${crop.width} × ${crop.height} · ${Math.ceil(crop.bytes/1024)} КБ</small>
        <${Btn} class="small" kind="ghost" disabled=${!!busy} onClick=${again}>Изменить рамку</${Btn}>
      </figcaption>
    </figure>
    <p class="pi-privacy" id="ln-info"><${Icon} n="shield"/>
      <span>В OpenAI через Codex уйдёт только этот фрагмент. Проверь, что в нём нет личных данных.</span></p>
    <div class="ln-bar">
      ${busy ? html`<${Btn} onClick=${()=>{cancel();wait('');fail('Запрос остановлен. Список не изменился.')}}>Отменить разбор</${Btn}>`
        : html`<${Btn} kind="ghost" icon="left" onClick=${onExit}>${back}</${Btn}>
          <${Btn} kind="main" icon="search" disabled=${!ready} aria-describedby="ln-info" onClick=${send}>Разобрать фрагмент</${Btn}>`}
    </div>`
  }
  function check() {
    return html`<div class="ln-check">
      <img src=${crop.url} alt="Выделенная область для сверки" />
      <div class="ln-options">
        ${!proposals.length && html`<p>Не удалось различить вещи. Попробуй изменить рамку или выбери другой снимок.</p>`}
        ${proposals.map(({row,index,reason,canAdd,canRename},i) => html`<div key=${i} class="ln-option">
          <strong>${row.label} · ${row.count} шт.</strong>
          ${index >= 0 && html`<small>В списке · ${rows[index].label} × ${rows[index].count || '?'}</small>`}
          ${reason && html`<small class="ln-caution">${reason}</small>`}
          ${row.uncertain && html`<small class="ln-caution">Проверь по фото</small>`}
          ${canAdd || canRename ? html`<label>
            <input type="checkbox" checked=${actions[i] !== 'skip'} onChange=${e=>choose(i,e.target.checked ? (canAdd?'add':'rename') : 'skip')} />
            ${canAdd ? 'Добавить в список' : 'Изменить только название в строке ' + (index+1)}
          </label>` : html`<small>Пропускаем · количество сохранится</small>`}
        </div>`)}
      </div>
    </div>
    <small class="ln-tip">${result.cached ? 'Повторный просмотр без нового вызова ИИ. ' : ''}${proposals.length ? 'Применяются только отмеченные изменения. Сверь список перед сохранением вещей.' : ''}</small>
    <div class="ln-bar">
      <${Btn} kind="ghost" icon="left" onClick=${onExit}>${back}</${Btn}>
      <${Btn} onClick=${again}>Другая область</${Btn}>
      ${proposals.some(p=>p.canAdd||p.canRename) && html`<${Btn} kind="main" disabled=${!staged} onClick=${accept}>Применить · ${staged}</${Btn}>`}
    </div>`
  }
  return html`<section class="ln-body" ref=${panel}>
    <div class="ln-step"><strong>${['Выдели нужные вещи','Проверь перед отправкой','Сравни со списком'][step-1]}</strong>
      <span aria-label=${'Шаг ' + step + ' из 3'}>${[1,2,3].map(n=>html`<i key=${n} class=${n<=step?'done':''}></i>`)}</span>
    </div>
    ${step===1 ? selectBox() : step===2 ? confirm() : check()}
    ${busy && html`<div role="status" class="ln-tip">${busy==='crop'?'Готовим фрагмент…':'Рассматриваем детали…'}</div>`}
    ${error && html`<div role="alert" class="pi-block">${error}</div>`}
  </section>`
}
