import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { middle, problems, roomAt, walker, bounds } from '../../../scene/plan.js'
import { bareSeed, keepHome } from '../../../web/home.js'
import { blocked, editor, build, sample, start, attach, edit, directions, exportDraft, routes } from './sketch.mjs'
import { draw } from './draw.mjs'

test('the immutable v1 scenario stays outside the draft', () => {
  const fixture = JSON.parse(readFileSync(new URL('../../../contracts/v1/room-trip.json', import.meta.url)))
  assert.equal(fixture.synthetic, true)
  assert.equal(fixture.trip.checks[0].focus, 'cab')
  const {layout} = build(sample())
  const seed = bareSeed(layout)
  assert.deepEqual(seed.items, [])
  assert.deepEqual(seed.places[0].in.map(r => r.id), layout.rooms.map(r => r.id))
  assert.ok(seed.places[0].in.every(r => r.in.length === 0))
})

test('two additions reproduce the three-room example without typing', () => {
  const app = editor()
  app.newPlan()
  app.add('east')
  app.add('south')
  assert.equal(app.state.selected, 2)
  assert.deepEqual(app.view.layout, build(sample()).layout)
  assert.equal(app.view.total, 33.75)
  assert.equal(app.view.layout.gaps.length, 2)
  assert.deepEqual(problems(app.view.layout), [])
  assert.equal(app.view.paths.length, 3)
  for (const room of app.view.layout.rooms) assert.equal(roomAt(app.view.layout, ...middle(room)), room.id)
  assert.equal(roomAt(app.view.layout, -1, -1), null)
})

test('PR7 structural checks miss isolated, overlapping and sealed rooms', () => {
  const {layout} = build(sample())
  const sealed = structuredClone(layout)
  sealed.walls.push(...sealed.gaps)
  sealed.gaps = []
  assert.deepEqual(problems(sealed), [])
  assert.equal(walker(sealed)(middle(sealed.rooms[0]),middle(sealed.rooms[2])), null)
  assert.throws(() => routes(sealed), /cannot be reached/)
  for (const rect of [[20,20,23,23], [0,0,3,3]]) {
    const broken = structuredClone(layout)
    broken.rooms[2].rects = [rect]
    assert.deepEqual(problems(broken), [])
    assert.throws(() => routes(broken), /centre mismatch|cannot be reached/)
  }
})

test('routes rejects duplicate IDs even for disjoint, reachable rooms', () => {
  const layout = structuredClone(build(sample()).layout)
  layout.rooms[1].id = layout.rooms[0].id
  assert.deepEqual(problems(layout), [])
  assert.throws(() => routes(layout), /Duplicate room ID/)
})

test('one shared opening per connection, cut through all walls in all four orientations', () => {
  for (const side of directions) {
    for (const [w,h] of [[2,6],[6,2],[3.1,4.9]]) {
      const {layout} = build(edit(attach(start(),side), 'Kitchen', w,h))
      assert.equal(layout.gaps.length, 1)
      const [a,b,c,d] = layout.gaps[0].r.map(v => Math.round(v*10))
      assert.deepEqual([c-a,d-b].sort(), [2,9])
      const walk = walker(layout)
      assert.equal(walk.cost([(a+c)/20,(b+d)/20]), 1)
      const closed = {...layout, walls: [...layout.walls, ...layout.gaps], gaps: []}
      assert.throws(() => routes(closed), /cannot be reached/)
    }
  }
})

test('reflow preserves earlier IDs and cannot fold a branch onto its neighbour', () => {
  const app = editor()
  app.select(2)
  app.add('west')
  app.select(1)
  const before = app.view
  assert.throws(() => app.apply('Bath',3,6.1), /applied draft is unchanged/)
  assert.throws(() => app.apply('Bath',3,2), /overlap.*applied draft is unchanged/)
  assert.equal(app.view, before)
  app.apply('Bath',3.1,4.3)
  const after = app.view.layout
  assert.deepEqual(after.rooms.map(r => r.id), before.layout.rooms.map(r => r.id))
  assert.equal(after.rooms[2].rects[0][1], 4.5)
  assert.equal(after.rooms[1].label, 'Bath')
  app.undo()
  assert.deepEqual(app.view, before)
})

test('invalid values cannot change geometry, history or export', () => {
  const app = editor(), before = exportDraft(app.state)
  for (const v of [NaN, Infinity, -Infinity, -4, 0, 1.9, 2.01, 6.1, 1e9, '', 'abc']) {
    assert.throws(() => app.apply('Studio', v,3))
    assert.throws(() => app.apply('Studio', 3,v))
  }
  for (const invalid of [{parent:2},{side:'middle'},{w:NaN},{h:20.5},{kind:'<svg>'}]) {
    const state = sample()
    Object.assign(state.specs[1], invalid)
    assert.throws(() => build(state))
  }
  assert.throws(() => app.add('west'), /overlap/)
  assert.throws(() => app.add('south'), /overlap/)
  assert.equal(app.canUndo, false)
  assert.equal(exportDraft(app.state), before)
})

test('18 m envelope includes walls. Eight rooms maximum. Reset and new are undoable', () => {
  const app = editor()
  app.newPlan()
  for (let n=0; n<3; n++) app.add('east')
  assert.throws(() => app.add('east'), /18 m/)
  app.select(0)
  app.apply('Studio',4.3,3.5)
  app.select(3)
  app.add('east')
  const [x,,X] = bounds(app.view.layout.walls.map(w => w.r))
  assert.equal(X-x,18)
  app.newPlan()
  for (const dir of ['east','south','south','west','west','north','west']) app.add(dir)
  assert.equal(app.view.paths.length,8)
  assert.throws(() => app.add('south'), /Eight/)
  const max = app.view
  app.reset()
  app.newPlan()
  app.undo()
  assert.equal(app.view.total,33.75)
  app.undo()
  assert.deepEqual(app.view,max)
  for (let i=0; i<36; i++) app.reset()
  let count = 0
  while (app.canUndo) { app.undo(); count++ }
  assert.equal(count,32)
})

test('sealing any opening in an eight-room chain isolates a room, including around corners', () => {
  const app = editor()
  app.newPlan()
  for (const dir of ['east','south','south','west','west','north','west']) app.add(dir)
  const {layout} = app.view
  for (const [i,gap] of layout.gaps.entries()) {
    const sealed = {...layout, walls:[...layout.walls, gap], gaps: layout.gaps.filter(g => g!==gap)}
    const walk = walker(sealed), first = middle(layout.rooms[0])
    for (const [j,r] of layout.rooms.entries())
      assert.equal(Boolean(walk(first, middle(r))), j <= i)
  }
})

test('export is a synthetic envelope, not an import. Spy intercepts all storage calls', () => {
  const text = exportDraft(sample()), output = JSON.parse(text)
  assert.equal(output.units,'m')
  assert.equal(output.synthetic,true)
  assert.equal(output.verified,false)
  assert.deepEqual(output.draft, build(sample()).layout)
  assert.deepEqual(problems(output.draft), [])
  const prior = Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const attempts = []
  Object.defineProperty(globalThis,'localStorage',{configurable:true, value:{
    setItem: key => { attempts.push(key); throw Error('No writes') }
  }})
  try {
    assert.ok(keepHome(text).length)
    assert.deepEqual(attempts, [])
    assert.ok(keepHome(JSON.stringify(output.draft)).length)
    assert.deepEqual(attempts, ['sortit.home.v1'])
  } finally {
    if (prior) Object.defineProperty(globalThis,'localStorage',prior)
    else delete globalThis.localStorage
  }
})

test('SVG marks all picks, labels, openings and actual route overlays', () => {
  const app = editor()
  for (const [width,height] of [[930,474],[530,385]]) {
    const labels = draw(app.view,app.state,width,height,false)
    assert.equal(labels.match(/data-index=/g).length,3)
    assert.match(labels,/Kitchen/)
    assert.match(labels,/8.1 m/)
    assert.match(labels,/6.6 m/)
    assert.equal(labels.match(/A.9 .9/g).length,2)
    const overlay = draw(app.view,app.state,width,height,true)
    assert.equal(overlay.match(/<polyline/g).length,4)
    assert.doesNotMatch(labels+overlay,/NaN|Infinity|undefined/)
  }
})

test('previews predict all 64 sequences of three default additions', () => {
  const completed = [0,0,0,0]
  for (const a of directions) for (const b of directions) for (const c of directions) {
    let state = start()
    for (const side of [a,b,c]) {
      const reason = blocked(state,side)
      const candidate = attach(state,side)
      if (reason) {
        assert.match(reason,/overlap/)
        assert.throws(() => build(candidate), {message:reason})
        break
      }
      const {paths} = build(candidate)
      assert.equal(paths.length, candidate.specs.length)
      state = candidate
    }
    completed[state.specs.length - 1]++
  }
  assert.deepEqual(completed,[0,16,14,34])
})
