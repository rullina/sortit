import { openTrial } from './trial.mjs'
import { generate, samples, side, variants, referenceCount } from './samples.mjs'

const byId = id => document.getElementById(id)
const trial = openTrial()
const buttons = []
const modes = []

function draw(canvas, pixels) {
  canvas.width = canvas.height = side
  canvas.getContext('2d').putImageData(new ImageData(pixels, side), 0, 0)
}

function showResult(result, id) {
  const { guess, reason, ranked, color } = result
  const first = ranked[0]?.id
  const second = ranked[1]?.id
  byId('verdict').textContent = guess !== null ? 'Possibly ' + samples[guess].name.toLowerCase() :
    reason === 'ambiguous' ? 'Too close to call' : 'No clear match'
  byId('reason').textContent = {
    suggestion: 'One outline clears 75% overlap and leads by at least 8 points. Check by hand.',
    ambiguous: 'The two closest outlines are less than 8 points apart. Leave this unresolved.',
    unfamiliar: 'Every outline falls below 75% overlap. Try the original or leave this unresolved.',
    unusable: 'The foreground is too small or touches the image edge.'
  }[reason]
  byId('color').textContent = samples[color]?.name ?? 'No match'
  byId('scores').replaceChildren(...ranked.map(({ id, score }) => {
    const row = document.createElement('div')
    row.className = 'score'
    const meter = document.createElement('meter')
    meter.value = score
    meter.setAttribute('aria-label', samples[id].name + ' overlap')
    const label = document.createElement('span')
    label.textContent = Math.round(score * 100) + '%'
    row.append(samples[id].name, meter, label)
    return row
  }))
  const truth = byId('truth')
  const miss = guess !== null && guess !== id
  truth.classList.toggle('miss', miss)
  if (miss) truth.textContent = id === 6 && guess === 0 ? 'False match. The toy replica shares the tripod head’s outline.' : 'False match. This sample is ' + samples[id].name.toLowerCase() + '.'
  else if (guess !== null) truth.textContent = 'Matches the synthetic label. Real identity remains unverified.'
  else if (id >= referenceCount) truth.textContent = 'Correctly withheld. This sample is outside the five references.'
  else if (reason === 'ambiguous') truth.textContent = samples[first].name + ' and ' + samples[second].name.toLowerCase() + ' look alike in this view.'
  else truth.textContent = 'Missed a known shape. The synthetic label is ' + samples[id].name.toLowerCase() + '.'
}

function render() {
  const { id, variant, pixels, result, canUndo } = trial.view()
  const name = samples[id].name
  draw(byId('subject'), pixels)
  byId('subject').setAttribute('aria-label', variants[variant].label + ' synthetic ' + name.toLowerCase())
  byId('sample').textContent = name
  byId('number').textContent = 'Sample 0' + (id + 1) + ' / 07'
  byId('undo').disabled = !canUndo
  buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(id === i)))
  modes.forEach((b, i) => b.setAttribute('aria-pressed', String(variant === i)))
  byId('status').textContent = result ? 'Matching locally' : 'Matching off'
  byId('status').classList.toggle('on', !!result)
  byId('intro').hidden = !!result
  byId('active').hidden = !result
  if (result) showResult(result, id)
  else {
    for (const key of ['scores', 'truth', 'verdict', 'reason', 'color']) byId(key).replaceChildren()
    byId('truth').classList.remove('miss')
  }
}

function choose(id, variant) {
  trial.choose(id, variant)
  render()
}
for (const [id, sample] of samples.entries()) {
  const button = document.createElement('button')
  button.title = sample.name + ' (' + (id + 1) + ')'
  button.setAttribute('aria-label', button.title)
  const preview = document.createElement('canvas')
  preview.setAttribute('aria-hidden', 'true')
  draw(preview, generate(id))
  button.append(preview)
  button.onclick = () => choose(id, modes.findIndex(selected))
  byId('gallery').append(button)
  buttons.push(button)
}
function selected(button) {
  return button.getAttribute('aria-pressed') === 'true'
}
for (const [variant, { label }] of variants.entries()) {
  const button = document.createElement('button')
  button.textContent = label
  button.onclick = () => choose(buttons.findIndex(selected), variant)
  byId('modes').append(button)
  modes.push(button)
}
byId('undo').onclick = () => {
  trial.undo()
  render()
  buttons.find(selected).focus()
}
byId('allow').onclick = () => {
  trial.optIn()
  render()
  byId('revoke').focus()
}
function reset() {
  trial.reset()
  render()
  byId('allow').focus()
}
byId('revoke').onclick = byId('reset').onclick = reset
window.addEventListener('keydown', event => {
  if (event.altKey || event.metaKey || event.ctrlKey || event.repeat) return
  if (event.key === 'Escape') reset()
  if (/^[1-7]$/.test(event.key)) {
    buttons[event.key - 1].click()
    buttons[event.key - 1].focus()
  }
})
for (const event of ['dragover', 'drop']) window.addEventListener(event, e => e.preventDefault())
window.addEventListener('pagehide', () => {
  trial.reset()
  render()
})
render()
