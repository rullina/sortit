import { compare, chooseItem } from './intent.mjs'
import { cases, score } from './cases.mjs'

const byId = id => document.getElementById(id)
function element(tag, text, className) {
  const node = document.createElement(tag)
  node.textContent = text
  if (className) node.className = className
  return node
}
const field = byId('phrase'), second = byId('second'), more = byId('more')
const snapshot = () => ({ text: field.value, second: second.checked })
let previous = null
const labels = {
  ready: 'Single reading', held: 'Held together', negated: 'Negative', future: 'Plan', find: 'Search',
  pending: 'Needs a choice', review: 'Review', uncertain: 'Uncertain', unknown: 'Unknown',
  new: 'New item', relation: 'Other relation', dated: 'Time supplied', empty: 'Empty', notes: 'Outside trial'
}
const display = {
  head: 'Head', stand: 'Stand', cam: 'Camera', c01: 'Cable 01', c02: 'Cable 02',
  cab: 'Cabinet 01', cab2: 'Cabinet 02', bag: 'Backpack', front: 'Front pocket',
  s03: 'Cabinet 01 / Shelf 03', t03: 'Cabinet 02 / Shelf 03', desk: 'Desk'
}
const list = matches => matches.map(m => display[m.id] ?? m.id).join(' or ')
function card(target, result) {
  const { events, rows, dated } = result
  const n = events.length
  const title = n ? (n === 1 ? 'One proposal' : n + ' proposals') : 'No batch proposal'
  const view = byId(target)
  view.replaceChildren(element('h2', title))
  if (!rows.length) view.append(element('p', 'Enter a sample phrase.'))
  for (const row of rows) {
    const block = element('div', '', 'row')
    if (rows.length > 1) block.append(element('div', row.text ?? '', 'meta'))
    if (row.event) {
      const e = row.event
      const destination = e.place ?? e.to
      const route = display[e.item] + (destination ? '  →  ' + display[destination] : '')
      block.append(element('div', route, 'route'))
      let detail = [e.kind, e.item, destination].filter(Boolean).join(' · ')
      if (!n) detail += ' · batch held'
      if (dated) detail += ' · time supplied'
      block.append(element('p', detail))
      if (e.item === 'head' && e.place === 'cab') block.append(element('p', 'Shelf 03 is historical. The new shelf is unknown.'))
    } else {
      block.append(element('strong', labels[row.status] ?? row.status))
      if (row.reason) block.append(element('p', row.reason))
      if (row.items?.length) block.append(element('p', list(row.items)))
      if (row.places?.length) block.append(element('p', list(row.places)))
      if (target === 'trial' && row.status === 'pending' && rows.length === 1 && row.items?.length > 1) {
        for (const item of row.items) {
          const button = element('button', 'Try ' + item.label)
          button.onclick = () => {
            apply({ text: chooseItem(row, item.id), second: second.checked })
            field.focus()
          }
          block.append(button)
        }
      }
    }
    view.append(block)
  }
}
function render() {
  const state = snapshot()
  const result = compare(state.text, state.second)
  const index = cases.findIndex(c => c.text === state.text && c.second === state.second)
  more.value = String(index)
  for (const button of byId('examples').children) button.setAttribute('aria-pressed', String(Number(button.value) === index))
  byId('undo').disabled = !previous
  for (const side of ['current', 'trial']) card(side, result[side])
}
function apply(next) {
  previous = snapshot()
  field.value = next.text
  second.checked = next.second
  render()
}

more.add(new Option('All 40 samples', '-1', true, true))
more.options[0].disabled = true
cases.forEach((c, i) => {
  more.add(new Option((i + 1) + ' · ' + c.name, String(i)))
  if ([0, 1, 2, 4, 5, 6, 7].includes(i)) {
    const button = element('button', c.name)
    button.value = String(i)
    button.onclick = () => apply(c)
    byId('examples').append(button)
  }
})
more.onchange = () => apply(cases[Number(more.value)])
field.onbeforeinput = () => { previous = snapshot() }
field.oninput = render
second.onchange = () => { previous = { text: field.value, second: !second.checked }; render() }
byId('reset').onclick = () => apply(cases[0])
byId('undo').onclick = () => {
  if (previous) { apply(previous); previous = null; byId('undo').disabled = true; field.focus() }
}
document.addEventListener('keydown', event => {
  if (event.key === '/' && !event.ctrlKey && !event.metaKey && event.target !== field && event.target !== more) {
    event.preventDefault()
    field.focus()
    field.select()
  }
})

const report = score()
byId('counts').textContent = 'Proposed despite a hold label · Current ' + report.current.falseReady.length +
  ' / 27 · Trial ' + report.trial.falseReady.length + ' / 27'
for (const side of ['current', 'trial']) {
  const r = report[side]
  const box = element('div', '')
  box.append(element('strong', (side === 'current' ? 'Current' : 'Trial') + ' · ' + r.hits.length + ' / 13 correct batches'))
  box.append(element('p', 'Missed · ' + (r.misses.join(', ') || 'None')))
  box.append(element('p', 'Unexpected proposals · ' + (r.falseReady.join(', ') || 'None')))
  byId('metrics').append(box)
}
apply(cases[0])
previous = null
byId('undo').disabled = true
