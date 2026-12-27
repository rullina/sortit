import { blocked, editor, exportDraft, kinds } from './sketch.mjs'
import { draw, number, square } from './draw.mjs'

const el = id => document.getElementById(id)
const app = editor(), drawing = el('drawing')
let showPaths = false

function status(message, warning = false) {
  el('status').classList.toggle('warning', warning)
  el('status').textContent = message
}
function redraw() {
  drawing.innerHTML = draw(app.view, app.state, drawing.clientWidth, drawing.clientHeight, showPaths)
}
function dirty() {
  const spec = app.state.specs[app.state.selected]
  return spec.kind !== el('kind').value ||
    spec.w !== el('width').valueAsNumber*10 || spec.h !== el('depth').valueAsNumber*10
}
function render() {
  const {specs, selected} = app.state, n = specs.length
  const {w,h,kind} = specs[selected]
  el('summary').textContent = `${n} room${n === 1 ? '' : 's'}  ·  ${square(app.view.total)}`
  el('doors').textContent = n === 1 ? 'First room' : `${n-1} shared door${n === 2 ? '' : 's'}  ·  0.9 m wide`
  el('reach').textContent = `✓  ${app.view.paths.length}/${n} centres reachable from 01`
  el('room').replaceChildren(...specs.map(({kind},i) => new Option(number(i)+'   ·   '+kind, i)))
  el('room').value = selected
  el('kind').value = kind
  el('width').value = w/10
  el('depth').value = h/10
  el('area').textContent = 'Applied ' + square(w*h/100)
  el('next').textContent = kinds[n] ? `Add ${kinds[n]} beside ${number(selected)} · ${kind}` : 'Plan full. Undo an addition to continue.'
  for (const button of el('sides').children) {
    const side = button.dataset.side, issue = blocked(app.state, side)
    button.disabled = !kinds[n]
    button.classList.toggle('blocked', Boolean(issue))
    button.title = issue || 'Attach to the ' + side
    button.setAttribute('aria-label', issue ? side + ' blocked. ' + issue : 'Attach ' + side)
    button.firstElementChild.textContent = issue ? '×' : button.dataset.arrow
  }
  el('undo').disabled = !app.canUndo
  el('route').disabled = n === 1
  if (n === 1) showPaths = false
  el('route').setAttribute('aria-pressed', showPaths)
  el('route').textContent = showPaths ? 'Show labels' : 'Show paths'
  drawing.setAttribute('aria-label', specs.map(({kind,w,h},i) => `${number(i)} ${kind} ${w/10} by ${h/10} metres`).join('. '))
  redraw()
}

function run(change, message, apply = false) {
  if (!apply && dirty()) {
    el('room').value = app.state.selected
    status('Apply changes or press Escape to discard field edits first.', true)
    return
  }
  try {
    change()
    render()
    status(message())
  } catch (error) {
    status(error.message, true)
  }
}

el('kind').replaceChildren(...kinds.map(kind => new Option(kind, kind)))
function select(i) {
  run(() => app.select(i), () => 'Selected room ' + number(i) + '.')
}
el('room').onchange = e => select(Number(e.target.value))
drawing.onclick = e => {
  if (e.target.hasAttribute('data-index')) select(Number(e.target.dataset.index))
}
for (const button of el('sides').children) {
  button.onclick = () => run(() => app.add(button.dataset.side),
    () => `Added room ${number(app.state.selected)} with a shared door. Choose another side to keep building.`)
}
el('sizing').onsubmit = e => {
  e.preventDefault()
  if (!dirty()) return status('The plan already matches these values.')
  run(() => app.apply(el('kind').value, el('width').valueAsNumber, el('depth').valueAsNumber),
    () => 'Updated the room and checked all paths.', true)
}
el('sizing').oninput = () => status(dirty() ? 'Plan shows the last applied values. Apply changes or press Escape.' : 'No pending changes.')
function cancel() {
  render()
  status('Restored applied values.')
}
el('cancel').onclick = cancel
el('undo').onclick = () => run(app.undo, () => 'Undid the last change.')
el('new').onclick = () => run(app.newPlan, () => 'Started with one studio. Pick a side to attach a kitchen.')
el('reset').onclick = () => run(app.reset, () => 'Restored the three-room example.')
el('route').onclick = () => {
  showPaths = !showPaths
  el('route').setAttribute('aria-pressed', showPaths)
  el('route').textContent = showPaths ? 'Show labels' : 'Show paths'
  redraw()
  status(showPaths ? 'Model paths from room 01 on a 10 cm grid. Clearances are unverified.' : 'Room labels restored.')
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && dirty()) cancel()
})
el('download').onclick = () => run(() => {
  const blob = new Blob([exportDraft(app.state)], {type: 'application/json'})
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = 'synthetic-room-draft.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 2000)
}, () => 'Requested a synthetic JSON download. This draft cannot set the product home.')
render()
new ResizeObserver(redraw).observe(drawing)
