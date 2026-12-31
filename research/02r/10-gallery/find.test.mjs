import test from 'node:test'
import assert from 'node:assert/strict'
import find from './find.mjs'

const [history,cable,trays,search,parallel] = find
function run(item,...ids) {
  return item.view(ids.reduce((s,id) => item.step(s,id),item.initial))
}

test('every reachable state has reproducible controls and visible changes', () => {
  assert.deepEqual(find.map(x => x.id), ['01','02','03','04','05'])
  for (const [i,item] of find.entries()) {
    const seen = new Map([[JSON.stringify(item.initial),item.initial]])
    for (const state of seen.values()) {
      assert.ok(seen.size <= 100)
      const snapshot = structuredClone(state)
      const v = item.view(state)
      assert.deepEqual(item.view(state),v)
      for (const value of [item.title,item.question,item.limit,v.art,v.detail,v.result]) {
        assert.equal(typeof value,'string')
        assert.ok(value.trim().length)
        assert.doesNotMatch(value,/NaN|undefined|Infinity/)
      }
      assert.doesNotMatch(v.art,/<(?:svg|style|script|image|foreignObject)\b|\s(?:href|style|on\w+)=/i)
      assert.ok(v.actions.length >= 2 && v.actions.length <= 4)
      assert.ok(v.actions.some(a => !a.disabled))
      assert.equal(new Set(v.actions.map(a => a.id)).size,v.actions.length)
      for (const a of v.actions) {
        assert.ok(a.id && a.label)
        const next = item.step(state,a.id)
        assert.notEqual(next,state)
        assert.deepEqual(item.step(state,a.id),next)
        assert.deepEqual(state,snapshot)
        if (a.disabled) {
          assert.deepEqual(next,state)
          continue
        }
        const updated = item.view(next)
        assert.notEqual(updated.result,v.result)
        assert.notEqual(updated.art,v.art)
        const key = JSON.stringify(next)
        if (!seen.has(key)) seen.set(key,next)
      }
    }
    assert.equal(seen.size,[7,25,4,64,6][i])
  }
})

test('v1 replay broadens to cabinet and ignores stand-only reports', () => {
  const expected = ['Shelf 03','Cabinet only','Cabinet only','Front pocket','Front pocket','Front pocket']
  for (const [i,place] of expected.entries()) {
    const v = run(history,...Array(i).fill('next'))
    assert.equal(v.result,place+' · obs'+(i+1))
    if (i > 0) assert.doesNotMatch(v.art,/>03<|Shelf 03/)
  }
  assert.match(run(history,'next','next').detail,/obs2/)
  assert.match(run(history,'last','prev').detail,/obs4/)
  assert.equal(run(history,'prev').result,'No sighting yet')
})

test('band splits 3–3 before bend 2–4 and tag 1–5. Twins stay tied', () => {
  assert.match(run(cable).result,/band/)
  assert.match(run(cable).detail,/Yes leaves 3, no leaves 3/)
  assert.match(run(cable,'skip').detail,/Yes leaves 2, no leaves 4/)
  assert.match(run(cable,'skip','skip').detail,/Yes leaves 1, no leaves 5/)
  assert.equal(run(cable,'yes','no','yes').result,'Check C02')
  assert.equal(run(cable,'yes','no','no').result,'Check C03')
  assert.match(run(cable,'no','no').detail,/C05, C06/)
  assert.equal(run(cable,'skip','skip','skip').result,'6 left · Unresolved')
  assert.deepEqual(run(cable,'yes','yes','back'),run(cable,'yes'))
})

test('pick and return decisions are independent and trays close between phases', () => {
  assert.equal(run(trays).result,'12 openings · 0 saved')
  assert.match(run(trays,'pick').detail,/Pick uses 3 and return uses 6/)
  assert.match(run(trays,'return').detail,/Pick uses 6 and return uses 3/)
  assert.equal(run(trays,'return','pick').result,'6 openings · 6 saved')
  assert.deepEqual(run(trays,'pick','pick'),run(trays))
})

test('largest uncovered zone wins. A full pass still cannot locate the item', () => {
  assert.equal(run(search).result,'Closet next · 9 left overall')
  assert.equal(run(search,'check1').result,'Desk next · 8 left overall')
  const all = [...Array(3).fill('check0'),...Array(4).fill('check1'),'check2','check2']
  assert.equal(run(search,...all).result,'Sweep complete · Still unknown')
  assert.equal(run(search,...all,'redo2').result,'Bench next · 3 left overall')
})

test('separate parallel locations conflict. Ancestors, duplicates and ordered sightings differ', () => {
  assert.equal(run(parallel).result,'Conflict · Keep both')
  assert.equal(run(parallel,'place').result,'Same place · Keep both')
  assert.equal(run(parallel,'place','place').result,'Compatible · Keep both')
  assert.equal(run(parallel,'order').result,'B later · Side pocket')
  assert.equal(run(parallel,'order','place','place').result,'B later · Desk')
  assert.deepEqual(run(parallel,'order','order'),run(parallel))
})
