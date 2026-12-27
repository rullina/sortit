import { area, middle, problems, roomAt, walker } from '../../../scene/plan.js'

// Integer decimetres until the boundary with scene/plan.js.
const WALL = 2, OPENING = 9, SPAN = 180, LIMIT = 8
export const directions = ['north', 'east', 'south', 'west']
export const kinds = ['Studio', 'Kitchen', 'Study', 'Hall', 'Bedroom', 'Bath', 'Pantry', 'Laundry']
const defaults = [[45,35], [30,35], [30,25], [25,25], [40,35], [25,25], [20,20], [25,20]]
const entry = (index, parent, side) => {
  const [w,h] = defaults[index]
  return { parent, side, w, h, kind: kinds[index] }
}
export const start = () => ({ specs: [entry(0, null, null)], selected: 0 })
export const sample = () => attach(attach(start(), 'east'), 'south', 1)
export function attach(state, side, selected = state.specs.length) {
  if (state.specs.length >= LIMIT) throw Error('Eight rooms is the limit. Undo an addition first.')
  return { specs: [...state.specs, entry(state.specs.length, state.selected, side)], selected }
}
export function edit(state, kind, width, depth) {
  const dimension = raw => {
    const value = Number(raw)
    if (!Number.isInteger(value * 10) || value < 2 || value > 6)
      throw Error('Enter 2–6 m in 0.1 m steps. The applied draft is unchanged.')
    return value * 10
  }
  const next = { ...state.specs[state.selected], kind, w: dimension(width), h: dimension(depth) }
  return { ...state, specs: state.specs.map((r,i) => i === state.selected ? next : r) }
}
const metres = rect => rect.map(x => x / 10)
function place({ parent, side, w, h, kind }, i, floors, gaps) {
  if (!kinds.includes(kind) || ![w,h].every(v => Number.isInteger(v) && v >= 20 && v <= 60))
    throw Error('Check the room type and dimensions.')
  if (!i) {
    if (parent !== null || side !== null) throw Error('The first room must stand alone.')
    return [0, 0, w, h]
  }
  if (!Number.isInteger(parent) || parent < 0 || parent >= i || !directions.includes(side))
    throw Error('Attach the room to an earlier room.')
  const [a,b,c,d] = floors[parent]
  const x = side === 'west' ? a - WALL - w : side === 'east' ? c + WALL : a
  const y = side === 'north' ? b - WALL - h : side === 'south' ? d + WALL : b
  const vertical = x !== a
  const span = vertical ? Math.min(d-b,h) : Math.min(c-a,w)
  const offset = Math.floor((span - OPENING) / 2)
  const u = vertical ? Math.min(c, x+w) : a + offset
  const v = vertical ? b + offset : Math.min(d, y+h)
  gaps.push(vertical ? [u,v,u+WALL,v+OPENING] : [u,v,u+OPENING,v+WALL])
  for (const [l,t,r,s] of floors)
    if (x < r + WALL && x+w + WALL > l && y < s + WALL && y+h + WALL > t)
      throw Error('Rooms would overlap or crowd a wall. The applied draft is unchanged. Try another side or size.')
  return [x, y, x+w, y+h]
}

// Rasterise each exterior ring once. Remove openings after union so a shared
// wall has neither a second skin nor an uncut strip on the other side.
function buildWalls(floors, gaps) {
  const min = k => Math.min(...floors.map(r => r[k])) - WALL
  const max = k => Math.max(...floors.map(r => r[k])) + WALL
  const left = min(0), top = min(1), width = max(2) - left, height = max(3) - top
  if (width > SPAN || height > SPAN) throw Error('That would exceed 18 m including walls. The applied draft is unchanged.')
  const grid = new Uint8Array(width * height)
  function fill([a,b,c,d], value) {
    for (let y=b; y<d; y++) {
      const index = (y-top)*width - left
      grid.fill(value, index+a, index+c)
    }
  }
  for (const [a,b,c,d] of floors) fill([a-WALL,b-WALL,c+WALL,d+WALL], 1)
  for (const r of [...floors,...gaps]) fill(r, 0)
  const strips = [], previous = new Map()
  for (let y=0; y<height; y++) {
    for (let x=0; x<width;) {
      if (!grid[y*width+x]) { x++; continue }
      const start = x
      while (x < width && grid[y*width+x]) x++
      const key = start + '/' + x, strip = previous.get(key)
      if (strip && strip[3] === y + top) strip[3]++
      else {
        const r = [start+left, y+top, x+left, y+top+1]
        strips.push(r)
        previous.set(key, r)
      }
    }
  }
  return strips.map(r => ({ r: metres(r), mat: 'plaster', h: 2.5 }))
}

export function routes(layout) {
  if (problems(layout).length) throw Error('The scene rejected this layout.')
  const ids = new Set(layout.rooms.map(room => room.id))
  if (ids.size !== layout.rooms.length) throw Error('Duplicate room ID.')
  const walk = walker(layout), origin = middle(layout.rooms[0])
  return layout.rooms.map(room => {
    const centre = middle(room)
    if (roomAt(layout, ...centre) !== room.id) throw Error('Room centre mismatch.')
    const path = walk(origin, centre)
    if (!path) throw Error('A room cannot be reached from room 01.')
    return path
  })
}
function geometry({ specs, selected }) {
  if (!Array.isArray(specs) || !specs.length || specs.length > LIMIT ||
      !Number.isInteger(selected) || selected < 0 || selected >= specs.length)
    throw Error('Select one of 1–8 rooms.')
  const floors = [], gaps = []
  for (const [i, spec] of specs.entries()) floors.push(place(spec, i, floors, gaps))
  const walls = buildWalls(floors, gaps)
  const rooms = specs.map(({kind},i) => ({
    id: 'sketch-' + (i+1), label: kind, rects: [metres(floors[i])]
  }))
  const layout = { synthetic: true, name: 'Synthetic room draft', rooms, walls,
    gaps: gaps.map(r => ({ r: metres(r), mat: 'door' })), furniture: [] }
  return layout
}

export function blocked(state, side) {
  try { geometry(attach(state, side)); return null }
  catch (error) { return error.message }
}
export function build(state) {
  const layout = geometry(state)
  return { layout, paths: routes(layout), total: layout.rooms.reduce((n,r) => n + area(r), 0) }
}

export function exportDraft(state) {
  const {layout} = build(state)
  return JSON.stringify({ format: 'sortit.synthetic-sketch.v1', synthetic: true,
    verified: false, units: 'm', draft: layout }, null, 2)
}

// Apply only after all geometry and scene checks pass. Never store input strings.
export function editor() {
  let state = sample(), view = build(state)
  const history = []
  function change(candidate) {
    const result = build(candidate)
    history.push(state)
    if (history.length > 32) history.shift()
    state = candidate
    view = result
  }
  return {
    get state() { return state },
    get view() { return view },
    get canUndo() { return history.length > 0 },
    select(i) {
      if (!Number.isInteger(i) || !state.specs[i]) throw Error('Unknown room.')
      state = { ...state, selected: i }
    },
    add: side => change(attach(state, side)),
    apply: (...values) => change(edit(state, ...values)),
    reset: () => change(sample()),
    newPlan: () => change(start()),
    undo() {
      if (!history.length) return
      const prior = history.at(-1)
      view = build(prior)
      state = history.pop()
    }
  }
}
