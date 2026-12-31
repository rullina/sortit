import { html, useState } from '../ui.js'
import { DEFAULT_SIGNAL_TTL, MAX_SIGNAL_TTL, localSignalTime, manualSignalTime, signalLegend, signalTime, validTtl } from './signal.js'

const stamp = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'medium' })
const sources = { manual: 'Вручную', device: 'От датчика' }

export function SignalLegend() {
  return html`<details class="sf-signal-legend">
    <summary>Цвета меток датчиков</summary>
    <ul>${Object.values(signalLegend).map(({ label, color }) =>
      html`<li key=${label}><span class="sf-signal-dot" style=${'--signal:' + color}></span>${label}</li>`
    )}</ul>
  </details>`
}

function SignalEdit({ signal, ready, save, close }) {
  const [state, setState] = useState(['normal', 'alarm', 'offline'].includes(signal?.state) ? signal.state : '')
  const [local, setLocal] = useState(localSignalTime(signalTime(signal?.at)))
  const [ttl, setTtl] = useState(String(validTtl(signal?.ttl) ? signal.ttl : DEFAULT_SIGNAL_TTL))
  const [error, setError] = useState('')
  const [rev] = useState(signal?.rev ?? 0)
  const [previousAt] = useState(signal?.at)

  async function submit(event) {
    event.preventDefault()
    const at = manualSignalTime(local, previousAt)
    if (!at) {
      setError('Укажите действительное местное время наблюдения, не позже текущего.')
      return
    }
    const minutes = Number(ttl)
    if (!validTtl(minutes)) {
      setError('Введите целое число минут от 1 до 525 600.')
      return
    }
    setError('')
    if (await save({ state, at, ttl: minutes, rev })) close()
  }

  return html`<form class="sf-edit sf-signal-edit" onSubmit=${submit}>
    <label>Ручная отметка<select required value=${state} onChange=${e => {
      setState(e.target.value)
      setLocal('')
      setError('')
    }}>
      <option value="" disabled>Выберите состояние</option>
      <option value="normal">Норма</option>
      <option value="alarm">Тревога</option>
      <option value="offline" disabled=${signal?.state === 'alarm'}>Нет связи</option>
    </select></label>
    <label>Местное время наблюдения<input type="datetime-local" required step="1" value=${local} onInput=${e => setLocal(e.target.value)} /></label>
    <button type="button" class="link" onClick=${() => { setLocal(localSignalTime(Date.now())); setError('') }}>Указать текущее время</button>
    <label>Срок актуальности, мин<input type="number" required min="1" max=${MAX_SIGNAL_TTL} step="1" value=${ttl} onInput=${e => setTtl(e.target.value)} /></label>
    ${error && html`<p class="sf-signal-error" role="alert">${error}</p>`}
    <div class="bar"><button type="submit" class="btn small main" disabled=${!ready}>Сохранить</button><button type="button" class="btn small soft" onClick=${close}>Отмена</button></div>
  </form>`
}

export function SignalCard({ signal, status, ready, save }) {
  const [editing, setEditing] = useState(false)
  const at = signalTime(signal?.at)
  const alarm = signal?.state === 'alarm'
  const canClear = signal && signal.state !== 'unknown' && !alarm

  return html`<section class="sf-signal" aria-label="Сигнал датчика">
    <div aria-live="polite">
      <b>Сигнал датчика</b>
      <p class="sf-signal-status" style=${'--signal:' + status.color}><span class="sf-signal-dot"></span>${status.label}</p>
      ${signal && html`<small>${[
        sources[signal.source],
        Number.isFinite(at) && stamp.format(at),
        signal.state !== 'unknown' && validTtl(signal.ttl) && `Актуальность ${signal.ttl} мин`,
      ].filter(Boolean).join(' · ')}</small>`}
    </div>
    ${alarm && html`<small>Тревога сохраняется, пока не записана «Норма».</small>`}
    ${editing ? html`<${SignalEdit} signal=${signal} ready=${ready} save=${save} close=${() => setEditing(false)} />` : html`
      <div class="bar">
        <button type="button" class="btn small soft" disabled=${!ready} onClick=${() => setEditing(true)}>Внести вручную</button>
        ${canClear && html`<button type="button" class="btn small soft" disabled=${!ready} onClick=${() => save({
          state: 'unknown',
          at: new Date().toISOString(),
          ttl: validTtl(signal.ttl) ? signal.ttl : DEFAULT_SIGNAL_TTL,
          rev: signal.rev,
        })}>Очистить отметку</button>`}
      </div>`}
    <${SignalLegend} />
  </section>`
}
