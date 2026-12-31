import find from './find.mjs'
import carry from './carry.mjs'
import space from './space.mjs'
import time from './time.mjs'

const groups = [
  ['Find', find, 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6M8 10h4'],
  ['Carry', carry, 'M4 7h16v13H4zM9 7V4h6v3M8 10v7m8-7v7'],
  ['Space', space, 'M10 3H3v7m11-7h7v7M3 14v7h7m4 0h7v-7M8 12h8m-4-4v8'],
  ['Time', time, 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 6v6l4 2']
]
export const exhibits = groups.flatMap(([, items]) => items)
export function indexFor(hash) {
  return Math.max(0, exhibits.findIndex(item => '#' + item.id === hash))
}
export function neighbor(index, delta) {
  return exhibits[(index + delta + exhibits.length) % exhibits.length].id
}

export function trial(item) {
  let state = structuredClone(item.initial)
  const past = []
  return {
    view: () => item.view(state),
    canUndo: () => past.length > 0,
    change(id) {
      const next = item.step(state, id)
      past.push(state)
      if (past.length > 30) past.shift()
      state = next
    },
    undo() {
      if (past.length) state = past.pop()
    },
    reset() {
      state = structuredClone(item.initial)
      past.length = 0
    }
  }
}

function mount() {
  const get = selector => document.querySelector(selector)
  const trials = exhibits.map(trial)
  const links = []
  const heading = get('#title')
  const actions = get('#actions')
  const art = get('[data-art]')
  const undo = get('#undo')
  let index

  for (const [name, items, icon] of groups) {
    const section = document.createElement('section')
    const label = document.createElement('h2')
    label.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="${icon}"/></svg>${name}`
    section.append(label)
    for (const item of items) {
      const link = document.createElement('a')
      link.href = '#' + item.id
      link.dataset.exhibit = item.id
      const number = document.createElement('span')
      number.textContent = item.id
      link.append(number, item.title)
      link.addEventListener('click', event => {
        if (location.hash === link.hash && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
          event.preventDefault()
          heading.focus()
        }
      })
      links.push(link)
      section.append(link)
    }
    get('#catalog').append(section)
  }

  function paint() {
    const current = trials[index]
    const view = current.view()
    art.innerHTML = view.art
    art.setAttribute('aria-label', exhibits[index].title + ' — ' + view.result)
    get('[data-result]').textContent = view.result
    get('#detail').textContent = view.detail
    const previous = document.activeElement
    const oldAction = previous?.dataset.action
    undo.disabled = !current.canUndo()
    actions.replaceChildren(...view.actions.map(action => {
      const button = document.createElement('button')
      button.dataset.action = action.id
      button.textContent = action.label
      button.disabled = Boolean(action.disabled)
      button.addEventListener('click', () => {
        current.change(action.id)
        paint()
      })
      return button
    }))
    if (oldAction !== undefined || (previous === undo && undo.disabled)) {
      const same = Array.from(actions.children).find(b => b.dataset.action === oldAction && !b.disabled)
      const target = same || actions.querySelector(':enabled') || get('[data-reset]')
      target.focus()
    }
  }

  function select(moveFocus) {
    index = indexFor(location.hash)
    const item = exhibits[index]
    if (location.hash !== '#' + item.id) history.replaceState(null, '', '#' + item.id)
    for (const link of links) link.removeAttribute('aria-current')
    links[index].setAttribute('aria-current', 'page')
    heading.textContent = item.title
    document.title = item.title + ' · Sortit'
    get('#counter').textContent = item.id + ' / ' + exhibits.length
    get('#section').textContent = groups[Math.floor(index / 5)][0] + ' · ' + item.id
    get('#question').textContent = item.question
    get('#limit').textContent = item.limit
    paint()
    if (moveFocus) heading.focus()
  }

  function turn(delta) {
    location.hash = neighbor(index, delta)
  }
  get('#previous').onclick = () => turn(-1)
  get('#next').onclick = () => turn(1)
  get('[data-reset]').onclick = () => { trials[index].reset(); paint() }
  undo.onclick = () => { trials[index].undo(); paint() }
  window.addEventListener('hashchange', () => select(true))
  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      turn(event.key === 'ArrowLeft' ? -1 : 1)
    }
  })
  select(false)
  get('#loading').remove()
  get('main').hidden = false
}

if (typeof document !== 'undefined') mount()
