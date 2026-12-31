import {SmartLens} from './smart-lens.js'
import { html, useApp, useState, useRef, useLayoutEffect, Modal, Btn, Icon } from '../ui.js'
import { preparePhoto, recognizePhoto, saveDraft, loadDraft, forgetDraft, reviewRows, saveRows } from '../photo-intake.js'
import { places, tripBags } from '../unpack.js'

const progress = {
  prepare: 'Готовим фото…', recognize: 'Разбираем фото…', open: 'Открываем черновик…',
  save: 'Сохраняем черновик…', remove: 'Удаляем черновик…'
}

function Checklist({ rows, checks, edit, busy }) {
  return html`<div class="pi-list">
    <div class="pi-columns" aria-hidden="true"><span>Вещь</span><span>Шт.</span></div>
    <div class="pi-lines">
      ${rows.map((row, i) => {
        const { issue, blocked } = checks[i]
        const note = issue || (row.uncertain ? 'Стоит проверить' : '')
        const hint = note ? `pi-note-${i}` : undefined
        const item = row.label.trim() || `Строка ${i + 1}`
        return html`<div key=${i} class=${`pi-line${row.selected ? '' : ' pi-off'}`}>
          <label class="pi-pick">
            <input type="checkbox" checked=${row.selected} disabled=${busy}
              aria-label=${`Добавить «${item}», строка ${i + 1}`} aria-describedby=${hint}
              onChange=${e => edit(i, { selected: e.target.checked })} />
          </label>
          <input type="text" value=${row.label} disabled=${busy} placeholder="Название"
            aria-label=${`Название, строка ${i + 1}`} aria-describedby=${hint}
            onInput=${e => edit(i, { label: e.target.value })} />
          <input type="number" value=${row.count} disabled=${busy} min="1" max="999" step="1" inputmode="numeric"
            aria-label=${`Количество, строка ${i + 1}`} aria-describedby=${hint}
            onInput=${e => edit(i, { count: e.target.value === '' ? '' : Number(e.target.value) })} />
          ${note && html`<small id=${hint} class=${row.selected && blocked ? 'pi-block' : ''}>${note}</small>`}
        </div>`
      })}
    </div>
  </div>`
}

export function PhotoIntake({ onClose }) {
  const app = useApp(), file = useRef(), originals = useRef([]), append = useRef(false), panel = useRef(), pending = useRef()
  const adding = useRef(false), baseRows = useRef([]), attach = useRef()
  const [lens, showLens] = useState(false)
  const [busy, setBusy] = useState(''), [error, fail] = useState(''), [notice, tell] = useState('')
  const [photo, setPhoto] = useState(null), [ready, setReady] = useState(false)
  const [rows, setRows] = useState([]), [place, setPlace] = useState('')
  const [draft, setDraft] = useState(false), [dirty, setDirty] = useState(false)
  const [confirm, ask] = useState(''), [zoom, setZoom] = useState(false)
  const reviewing = rows.length > 0

  function stop() {
    const controller = pending.current
    pending.current = null
    controller?.abort()
  }
  useLayoutEffect(() => stop, [])
  useLayoutEffect(() => {
    // Modal handles initial focus and Tab. Restore a target when a step removes its button.
    const body = panel.current
    if (body.contains(document.activeElement) && !document.activeElement.disabled) return
    const control = body.querySelector('button:not(:disabled), input:not([hidden]):not(:disabled)')
    const target = control || body.closest('.modal').querySelector('.close')
    target.focus()
  }, [busy, confirm, reviewing, photo, lens])

  function clear() { fail(''); tell('') }
  async function run(step, request, accept) {
    if (pending.current || adding.current || !panel.current) return
    const controller = pending.current = new AbortController()
    clear()
    setBusy(step)
    try {
      const result = await request(controller.signal)
      if (!controller.signal.aborted) accept(result)
    } catch (e) {
      if (!controller.signal.aborted) fail(e.message || 'Не удалось завершить действие. Попробуй ещё раз.')
    } finally {
      if (pending.current === controller) {
        pending.current = null
        setBusy('')
        ask(current => current === 'waiting' ? '' : current)
      }
    }
  }

  function launchLens() {
    clear()
    if (!originals.current.length) return attach.current.click()
    showLens(true)
  }
  function restoreSource(e) {
    const picked = Array.from(e.target.files || [])
    e.target.value = ''
    if (!picked.length || pending.current) return
    run('prepare',()=>preparePhoto(picked),next=>{
      originals.current = picked
      setPhoto(next)
      showLens(true)
    })
  }
  function acceptLens(next) {
    baseRows.current = next.original
    setRows(next.rows)
    setDirty(true)
    setZoom(false)
    showLens(false)
    tell([next.added && 'Новых строк — ' + next.added, next.renamed && 'Уточнено названий — ' + next.renamed]
      .filter(Boolean).join(' · ') + '. Проверь итоговый список.')
  }
  function close() {
    if (lens) return showLens(false)
    if (confirm) return ask('')
    if (busy === 'save' || busy === 'remove') return ask('waiting')
    if (dirty) return ask('close')
    stop()
    onClose()
  }
  function choose(e) {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (!files.length || pending.current) return
    const selection = append.current ? originals.current.concat(files) : files
    run('prepare', () => preparePhoto(selection.length === 1 ? selection[0] : selection), next => {
      originals.current = selection
      if (next.url !== photo?.url) setReady(false)
      setPhoto(next)
    })
  }
  function pick(more = false) {
    append.current = more
    file.current.click()
  }
  function recognize() {
    if (!ready) return
    run('recognize', signal => recognizePhoto(photo, signal), result => {
      if (!result.rows.length) return tell('Не удалось различить вещи. Попробуй другое фото.')
      baseRows.current = result.rows
      setRows(result.rows)
      if (result.cached) tell('Показан прошлый разбор этого фото.')
    })
  }
  function open() {
    run('open', () => loadDraft(), saved => {
      if (!saved?.length) return tell('Черновика пока нет.')
      setDraft(true)
      baseRows.current = saved
      setRows(saved)
      tell('Черновик открыт.')
    })
  }
  function save() {
    ask('')
    run('save', async signal => {
      // A new photo has no draft revision yet. Read it only on explicit save.
      if (!draft && confirm !== 'replace' && (await loadDraft())?.length) return false
      if (signal.aborted) return
      await saveDraft(rows)
      return true
    }, saved => {
      if (!saved) return ask('replace')
      setDraft(true)
      setDirty(false)
      tell('Черновик сохранён.')
    })
  }
  function remove() {
    ask('')
    run('remove', () => forgetDraft(), () => {
      setDraft(false)
      setDirty(true)
      tell('Черновик удалён. Список остался в этом окне.')
    })
  }
  function edit(index, patch) {
    clear()
    setDirty(true)
    setRows(prev => prev.map((row, i) => i === index ? { ...row, ...patch } : row))
  }

  const targets = reviewing ? places(app.inv, tripBags(app.trips)) : []
  const unavailable = place && !targets.some(p => p.id === place)
  const checks = reviewing ? reviewRows(app, rows) : []
  const selected = rows.filter(row => row.selected).length
  const blocked = checks.some((check, i) => rows[i].selected && check.blocked)
  const canAdd = selected && !blocked && !unavailable && !busy
  function add() {
    if (!canAdd || pending.current || adding.current) return
    adding.current = true
    try {
      saveRows(app, rows, place)
    } catch (e) {
      adding.current = false
      tell('')
      fail(e.message || 'Не удалось добавить вещи.')
      return
    }
    onClose()
  }

  function start() {
    return html`<input type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" ref=${file} hidden onChange=${choose} />
      ${photo ? html`
        <figure class="pi-preview">
          <img src=${photo.url} alt="Сжатое фото перед отправкой" onLoad=${() => setReady(true)}
            onError=${() => { setReady(false); fail('Не удалось показать снимок. Выбери другое фото.') }} />
          <figcaption>
            <small>${photo.width} × ${photo.height} · ${Math.ceil(photo.bytes / 1024)} КБ</small>
            ${photo.frames < 4 && html`<${Btn} kind="ghost" class="small" disabled=${!!busy} onClick=${() => pick(true)}>+ Ещё фото</${Btn}>`}
            <${Btn} kind="ghost" class="small" disabled=${!!busy} onClick=${() => pick()}>Заменить</${Btn}>
          </figcaption>
        </figure>
        <${Btn} class="ln-entry" icon="search" disabled=${!ready || !!busy} onClick=${launchLens}>Умная лупа · выделить часть</${Btn}>
        <p id="pi-privacy" class="pi-privacy"><${Icon} n="shield" />
          <span>${photo.frames > 1 ? 'Снимков в коллаже — ' + photo.frames + '. Одна вещь с разных ракурсов может попасть в список дважды. ' : ''}Codex отправит в OpenAI сжатое изображение. Список вещей останется в Sortit.</span>
        </p>
        ${busy === 'recognize'
          ? html`<${Btn} onClick=${() => { stop(); setBusy(''); tell('Разбор отменён.') }}>Отменить разбор</${Btn}>`
          : html`<${Btn} kind="main" class="big" disabled=${!ready || !!busy} aria-describedby="pi-privacy"
              onClick=${recognize}>Разобрать в ChatGPT</${Btn}>`}
      ` : html`
        <button type="button" class="pi-choose" disabled=${!!busy} aria-label="Выбрать фото"
          aria-describedby="pi-choice" onClick=${() => pick()}>
          <span class="pi-frame"><${Icon} n="camera" s=${32} /></span>
          <strong>Выбрать фото</strong>
          <small id="pi-choice">До 4 фото разных вещей за один запрос</small>
        </button>
        <${Btn} kind="ghost" icon="list" disabled=${!!busy} onClick=${open}>Открыть черновик</${Btn}>
      `}`
  }

  function review() {
    return html`<div class="pi-overview">
        <h3>Проверь список</h3>
        <input type="file" multiple hidden ref=${attach} accept="image/jpeg,image/png,image/webp,image/avif" onChange=${restoreSource}/>
        <${Btn} class="small ln-entry" icon="search" disabled=${!!busy} onClick=${launchLens}>${photo?'Умная лупа':'Лупа по новому фото'}</${Btn}>
        <small role="status">Выбрано ${selected} из ${rows.length}</small>
      </div>
      <div class=${`pi-review${photo && !zoom ? ' pi-split' : ''}`}>
        ${photo && html`<button type="button" class="pi-photo" aria-expanded=${zoom}
          aria-label=${zoom ? 'Свернуть фото' : 'Увеличить фото'} onClick=${() => setZoom(!zoom)}>
          <img src=${photo.url} alt="Фото для сверки" />
          <span><${Icon} n=${zoom ? 'minus' : 'search'} /></span>
        </button>`}
        <${Checklist} rows=${rows} checks=${checks} edit=${edit} busy=${!!busy} />
      </div>
      ${blocked && html`<p class="pi-block" role="status">Исправь ошибки и сними галочки с повторов.</p>`}
      <label class="pi-place">Место для выбранных вещей
        <select value=${place} disabled=${!!busy} onChange=${e => { clear(); setPlace(e.target.value) }}>
          <option value="">Укажу позже</option>
          ${unavailable && html`<option value=${place} disabled>Место недоступно</option>`}
          ${targets.map(p => html`<option key=${p.id} value=${p.id}>${p.label}</option>`)}
        </select>
      </label>
      ${unavailable && html`<p role="alert" class="pi-block">Выбери другое место или укажи его позже.</p>`}
      <div class="pi-actions">
        <${Btn} icon="save" disabled=${!!busy || (draft && !dirty)} onClick=${save}
          aria-describedby="pi-draft">Сохранить черновик</${Btn}>
        ${draft && html`<${Btn} kind="ghost" icon="trash" disabled=${!!busy} onClick=${() => ask('remove')}>Удалить черновик</${Btn}>`}
        <${Btn} kind="main" disabled=${!canAdd} onClick=${add}>Добавить выбранные</${Btn}>
      </div>
      <small id="pi-draft">Один локальный черновик. Только список, без фото и места.</small>`
  }

  function question() {
    const [message, action, label] = {
      close: ['Закрыть окно? Несохранённые правки пропадут.', onClose, 'Закрыть без сохранения'],
      waiting: ['Сервер ещё не ответил. Закрыть окно, не дожидаясь результата?', onClose, 'Закрыть окно'],
      remove: ['Удалить черновик? Список останется в этом окне.', remove, 'Удалить'],
      replace: ['Заменить черновик этим списком? Прежний список будет удалён.', save, 'Заменить черновик']
    }[confirm]
    return html`<p role="alert">${message}</p>
      <div class="bar">
        <${Btn} onClick=${() => ask('')}>Вернуться к списку</${Btn}>
        <${Btn} kind="ghost" onClick=${action}>${label}</${Btn}>
      </div>`
  }

  return html`<${Modal} title=${lens?'Умная лупа':'Фоторазбор'} wide=${(reviewing || lens) && !confirm} onClose=${close}>
    <div class="pi-intake" ref=${panel}>
      ${lens ? html`<${SmartLens} files=${originals.current} previews=${photo.previews}
        rows=${rows} original=${baseRows.current} onExit=${()=>showLens(false)} onAccept=${acceptLens}/>`
        : confirm ? question() : reviewing ? review() : start()}
      <div role="status" class="pi-status">${!confirm && (progress[busy] || notice)}</div>
      ${!confirm && error && html`<p class="note hot" role="alert">${error}</p>`}
    </div>
  </${Modal}>`
}
