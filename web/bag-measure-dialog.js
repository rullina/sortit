import { Btn, html, useLayoutEffect, useRef, useState } from './ui.js'
import { clearance } from './bag-measure.js'
import { kindOf } from './bags.js'

const reasons = {
  choice: 'Выберите вещь, отсек и допустимый поворот.',
  dimensions: 'Укажите все размеры целыми числами от 1 до 1000 мм.',
  case: 'Сверьте габариты вещи и чехла по тем же осям. Чехол меньше записанной вещи или её размер некорректен.',
  bag: 'Сверьте размеры отсека и проёма с внешними размерами сумки.'
}

function Result({ result }) {
  if (!result) return null
  const { state, size, turned, tight, reason } = result
  return html`<div class=${state === 'candidate' && !tight ? 'note' : 'note warm'} data-clearance=${state} role="status">
    ${state === 'candidate' ? html`<b>${tight ? 'Впритык' : 'По размерам проходит'}${turned ? ' с поворотом на 90°' : ' без поворота'} · ${size.join(' × ')} мм.</b> Проверьте зазор и застёжку вручную.` :
      state === 'blocked' ? 'При таком положении чехол не проходит в проём или не помещается в отсек.' : reasons[reason]}
  </div>`
}

// Native modal keeps the bag panel's scroll clipping and global shortcuts outside the check.
export function MeasureDialog({ items, bag, onClose }) {
  const ref = useRef(), [fields, setFields] = useState({}), [result, setResult] = useState(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  const update = e => {
    const { name, value } = e.currentTarget
    const next = { ...fields, [name]: value }
    if (name === 'item') for (const key of ['caseW', 'caseD', 'caseH', 'rotation']) delete next[key]
    if (name === 'target') for (const key of ['innerW', 'innerD', 'innerH', 'openW', 'openD']) delete next[key]
    setFields(next)
    setResult(null)
  }
  const select = (name, label, options) => html`<label>${label}
    <select name=${name} value=${fields[name] || ''} onChange=${update}>
      <option value="">Выберите…</option>
      ${options.map(([value, text]) => html`<option key=${value} value=${value}>${text}</option>`)}
    </select></label>`
  const rowStyle = 'display:grid;grid-template-columns:1.6fr repeat(3,1fr);gap:8px;align-items:center'
  const row = (name, label) => html`<div style=${rowStyle}><b>${label}</b>
    ${['W', 'D', 'H'].slice(0, name === 'open' ? 2 : 3).map((axis, i) => {
      const key = name + axis, title = ['Ширина', 'Глубина', 'Высота'][i]
      return html`<input key=${key} name=${key} value=${fields[key] || ''} aria-label=${label + ' · ' + title + ', мм'}
        inputmode="numeric" onInput=${update} />`
    })}</div>`
  const check = e => {
    e.preventDefault()
    setResult(clearance(items.find(i => i.id === fields.item), bag, fields, window.Catalog, window.Solver))
  }
  return html`<dialog class="modal glass" ref=${ref} aria-label="Примерка чехла" style="color:inherit;width:540px"
     onKeyDown=${e => e.stopPropagation()} onCancel=${onClose}>
    <header><h2>Примерка чехла</h2><small>Без сохранения</small></header>
    <form class="form" autocomplete="off" onSubmit=${check}>
      <p>Один чехол в пустом отсеке. Прямо вниз через проём по центру, без сжатия. Список и раскладка не изменятся.</p>
      ${select('item', 'Вещь', items.map(i => [i.id, i.label]))}
      <div class="two">
        ${select('target', bag.label || 'Отсек', [['main', 'Основной отсек'], ['front', kindOf(bag) === 'suitcase' ? 'Карман в крышке' : 'Передний карман']])}
        ${select('rotation', 'Поворот', [['fixed', 'Без поворота'], ['xy', 'Можно на 90° по горизонтали']])}
      </div>
      <div style=${rowStyle}><small>В мм · от 1 до 1000</small><b>Ширина</b><b>Глубина</b><b>Высота</b></div>
      ${row('case', 'Вещь с защитой')}
      ${row('inner', 'Отсек внутри')}
      ${row('open', 'Свободный проём')}
      <${Result} result=${result} />
      <div class="bar"><button class="btn main grow" type="submit">Проверить размеры</button>
        <${Btn} onClick=${onClose}>Закрыть · Esc</${Btn}></div>
    </form>
  </dialog>`
}
