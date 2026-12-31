import { html, useApp, useState, useMemo, useRef, useLayoutEffect, Modal, Btn } from '../ui.js'
import { locate } from '../../inventory/index.js'
import { places, tripBags } from '../unpack.js'
import { as64 } from '../passport/db.js'
import { shrink, refreshPhotos, photoKeys, photoOf, registerPhoto } from '../photos.js'
import { photoTwins } from '../photo-match.js'
import { unknownLabel, planUnknown, sendUnknown } from '../unknown-intake.js'

const accepted = 'image/jpeg,image/png,image/webp,image/avif'

async function compare(inv, photo) {
  await refreshPhotos()
  const entries = [...inv.items.values()].filter(i => !i.retired)
    .flatMap(i => photoKeys(i.id).map(key => ({ id: i.id, url: photoOf(key) })))
  return { body: photo.body, ...await photoTwins(photo.blob, entries) }
}

export function UnknownIntake({ onClose }) {
  const app = useApp(), { inv, trips } = app
  const options = useMemo(() => places(inv, tripBags(trips)), [inv, trips])
  const fallback = useMemo(() => unknownLabel(inv, ''), [inv])
  const [draft, setDraft] = useState({ clue: '', place: '', container: '', name: '' })
  const [photo, setPhoto] = useState(null), [invalid, setInvalid] = useState(false)
  const [busy, setBusy] = useState(''), [error, fail] = useState(''), [review, show] = useState(null)
  const camera = useRef(), file = useRef(), heading = useRef(), submit = useRef()
  const locked = useRef(false), closed = useRef(false), reviewing = useRef(false)
  useLayoutEffect(() => () => { closed.current = true }, [])
  useLayoutEffect(() => {
    if (review) heading.current?.focus()
    else if (reviewing.current) submit.current?.focus()
    reviewing.current = !!review
  }, [review])
  const edit = changes => { fail(''); setDraft({ ...draft, ...changes }) }
  const field = key => e => edit({ [key]: e.target.value })
  function finish(item) {
    if (closed.current) return
    closed.current = true
    if (item) app.select({ item })
    onClose()
  }

  function clear() { setPhoto(null); setInvalid(false); fail('') }
  async function pick(files) {
    if (!files.length || locked.current || closed.current || review) return
    locked.current = true
    setBusy('Готовлю фото…')
    clear()
    try {
      const image = files[0]
      if (files.length !== 1) throw Error('Выбери один снимок.')
      if (!image.size || image.size > 24 * 1024 * 1024) throw Error('Нужен снимок до 24 МБ.')
      if (!accepted.split(',').includes(image.type)) throw Error('Подойдёт JPEG, PNG, WebP или AVIF.')
      const blob = await shrink(image), body = await as64(blob)
      if (!closed.current) setPhoto({ blob, body })
    } catch (e) {
      if (!closed.current) {
        setInvalid(true)
        fail(e.name === 'Error' && e.message !== 'empty' ? e.message : 'Не удалось прочитать фото. Выбери другой снимок.')
      }
    } finally { locked.current = false; if (!closed.current) setBusy('') }
  }
  function browse(e) {
    const images = [...e.target.files]
    e.target.value = ''
    pick(images)
  }
  function paste(e) {
    const images = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith('image/'))
    if (images.length) { e.preventDefault(); pick(images) }
  }
  async function save(e) {
    e.preventDefault()
    if (closed.current || locked.current || invalid) return
    locked.current = true
    fail('')
    try {
      if (photo && !review) setBusy('Сверяю фото с карточками…')
      const image = photo && !review ? await compare(inv, photo) : null
      if (closed.current) return
      const plan = review || planUnknown(app, draft, image)
      if (!review && (plan.matches.length || plan.skipped)) { show(plan); return }
      const item = sendUnknown(app, plan, !!review)
      if (plan.body) registerPhoto(item)
      finish(item)
    } catch (err) {
      if (!closed.current) fail(err.message || 'Не удалось сохранить вещь. Проверь список.')
    } finally { locked.current = false; if (!closed.current) setBusy('') }
  }

  const { container, place, name, clue } = draft
  const box = container === 'box'
  const preview = photo && html`<img class="unknown-preview" src=${'data:image/jpeg;base64,' + photo.body} alt="Выбранный снимок" />`
  const problem = error && html`<p role="alert" class="note hot">${error}</p>`
  return html`<${Modal} title="От чего эта хрень?" onClose=${() => finish()}>
    ${review ? html`<div class="unknown-intake form twin-review">
      <h3 ref=${heading} tabindex="-1">${review.matches.length ? 'Уже есть такая вещь?' : 'Проверка фото неполная'}</h3>
      ${preview}
      <p>${review.label}</p>
      ${review.skipped > 0 && html`<p class="note warm">Не удалось сверить фото · ${review.skipped}. Проверь список вручную.</p>`}
      ${review.matches.length > 0 && html`<small>Можно открыть карточку без изменений. Новая вещь и место не появятся.</small>`}
      ${review.matches.map(m => {
        const i = inv.items.get(m.id)
        if (!i || i.retired) return null
        const url = photoOf(i.id) || photoOf(photoKeys(i.id)[0])
        return html`<section key=${i.id} class="twin-option">
          <div class="twin-id">${url && html`<img src=${url} alt="" />`}<div>
            <small>${m.reason}</small><b>${[i.label, i.model].filter(Boolean).join(' · ')}</b>
            <span>${app.path(locate(inv, i.id)?.place) || 'Место неизвестно'} · ${i.count ?? 1} шт.</span>
          </div></div>
          <${Btn} onClick=${() => finish(i.id)}>Открыть карточку</${Btn}>
        </section>`
      })}
      ${problem}
      <div class="unknown-actions">
        <${Btn} onClick=${() => { show(null); fail('') }}>Назад</${Btn}>
        <${Btn} kind="main" onClick=${save}>${review.matches.length ? 'Это другая вещь · добавить' : 'Всё равно добавить'}</${Btn}>
      </div>
    </div>` : html`<form class="unknown-intake form" autocomplete="off" onSubmit=${save} onPaste=${paste} aria-busy=${!!busy}>
      <div class="unknown-image">
        ${preview}
        <input ref=${camera} type="file" accept="image/*" capture="environment" hidden onChange=${browse} />
        <input ref=${file} type="file" accept=${accepted} hidden onChange=${browse} />
        <div class="unknown-actions">
          <${Btn} disabled=${!!busy} icon="camera" onClick=${() => camera.current.click()}>Снять</${Btn}>
          <${Btn} disabled=${!!busy} onClick=${() => file.current.click()}>${photo ? 'Заменить фото' : 'Выбрать фото'}</${Btn}>
          ${(photo || invalid) && html`<${Btn} kind="ghost" disabled=${!!busy} onClick=${clear}>${invalid ? 'Продолжить без фото' : 'Убрать'}</${Btn}>`}
        </div>
        ${!photo && html`<small>Можно вставить снимок из буфера (Ctrl+V) или обойтись без фото.</small>`}
      </div>
      <label>Подсказка
        <input value=${clue} maxlength="80" disabled=${!!busy} onInput=${field('clue')} placeholder="Чёрная деталь с двумя пазами" />
        <small>${clue.trim() ? 'Подсказка станет названием.' : 'Без подсказки — «' + fallback + '».'}</small>
      </label>
      <label>${container ? (box ? 'Где стоит коробка' : 'Где лежит сумка') : 'Где сейчас'}
        <select value=${place} required=${!!container} disabled=${!!busy} onChange=${field('place')}>
          <option value="">${container ? 'Выбери место' : 'Укажу позже'}</option>
          ${container && inv.places.has('home') && html`<option value="home">${inv.places.get('home').label}</option>`}
          ${options.map(p => html`<option key=${p.id} value=${p.id}>${p.label}</option>`)}
        </select>
      </label>
      <div class="unknown-actions">
        ${['box', 'bag'].map(type => html`<${Btn} key=${type} class="small" disabled=${!!busy}
          aria-pressed=${container === type} onClick=${() => edit({ container: type === container ? '' : type,
            place: type === container && place === 'home' ? '' : place })}>
          ${type === container ? '✓' : '+'} ${type === 'box' ? 'Новая коробка' : 'Новая сумка'}
        </${Btn}>`)}
      </div>
      ${container && html`<label>${box ? 'Название коробки' : 'Название сумки'}
        <input value=${name} maxlength="80" required disabled=${!!busy} onInput=${field('name')}
          placeholder=${box ? 'Например, Мелочи №2' : 'Например, Синяя сумка'} />
      </label>`}
      ${problem}
      ${busy && html`<small role="status">${busy}</small>`}
      <div class="unknown-actions">
        <button ref=${submit} class="btn main" type="submit" disabled=${invalid || !!busy}>
          ${container ? (box ? 'Создать коробку и добавить вещь' : 'Создать сумку и добавить вещь') : 'Добавить вещь'}
        </button>
        <${Btn} kind="ghost" onClick=${() => finish()}>Отмена</${Btn}>
      </div>
    </form>`}
  </${Modal}>`
}
