'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')
const path = require('node:path')
const { specimen, compare, inspectReplay } = require('./experiment')
const simulate = require('../../../packing/pile/pile')
const { pileMeasure } = require('../../../packing/transport/ranking')

const expected = {
  tee: [[6.21,11.36,9],[2.04,4.81,60],[18.42,10.04,53],[2.00,10.12,6]],
  sweat: [[4.04,11.26,5],[4.02,14.15,51],[2.00,10.80,80],[2.15,9.71,15]]
}

for (const id of Object.keys(expected)) test(id + ' | full replay matches PR7 transport', () => {
  const runs = compare(id,simulate,pileMeasure)
  const reference = pileMeasure(specimen(id), simulate)
  assert.deepEqual(runs.map(r => r.score), reference)
  runs.forEach((r,i) => {
    const {gap,drift} = r.series.at(-1)
    const [g,d,bare] = expected[id][i]
    assert.ok(Math.abs(gap-g) <= .005 && Math.abs(drift-d) <= .005)
    assert.equal(Math.round(r.score.bare*r.score.patches),bare)
    console.log(id, r.degrees, 'gap cm', gap.toFixed(3), 'drift cm', drift.toFixed(3),
      'bare',bare,'of',r.score.patches,'max error cm',r.score.contactError.toExponential(3))
  })
  if (id === 'tee') {
    const [a,b] = runs.slice(2).map(r => r.series.at(-1))
    assert.ok(Math.abs(a.drift-b.drift) < .1 && a.gap - b.gap > 16)
  }
})

test('all frames match a second execution using classic worker imports', () => {
  let data
  const load = name => vm.runInContext(fs.readFileSync(path.join(__dirname,name),'utf8'),ctx,{filename:name})
  const ctx = vm.createContext({
    importScripts: (...names) => names.forEach(load),
    postMessage: message => {data = structuredClone(message)},
    close: () => {}
  })
  load('worker.js')
  assert.ok(data.results, data.error)
  assert.deepEqual(data.results, ['tee','sweat'].map(id => compare(id,simulate,pileMeasure)))
})

test('reject collapsed grid edges in an otherwise separated intermediate frame', () => {
  const spec = specimen('tee')
  const run = simulate(spec)
  const grid = new Float32Array(48*3)
  for (let i=0; i<48; i++) grid.set([2+2*(i%12),13,2+2*Math.floor(i/12)],3*i)
  run.frames[2] = grid
  assert.doesNotThrow(() => inspectReplay(run,spec))
  for (const i of [1,12,13]) {
    const frame = run.frames[2] = grid.slice()
    frame.set(grid.subarray(0,3),3*i)
    assert.throws(() => inspectReplay(run,spec),/Collapsed adjacent edge/)
    frame[3*i] += .0005
    assert.throws(() => inspectReplay(run,spec),/Collapsed adjacent edge/)
  }
})

test('refuse missing markers, broken contacts and impossible positions', () => {
  assert.throws(() => specimen('other'),/Unknown/)
  const spec = specimen('tee')
  const run = simulate(spec)
  const check = patch => inspectReplay({...run,...patch},spec)
  assert.throws(() => check({frames:[]}),/geometry/)
  for (const error of [NaN,Infinity,.001001,-1]) assert.throws(() => check({contactError:error}),/contacts/)
  assert.doesNotThrow(() => check({contactError:.001}))
  function tamper(point) {
    const frames = run.frames.slice()
    frames[2] = frames[2].slice()
    frames[2].set(point)
    check({frames})
  }
  assert.throws(() => tamper([NaN]),/coordinates/)
  assert.throws(() => tamper([.998]),/Wall/)
  assert.throws(() => tamper([10,4,8]),/Block/)
  assert.throws(() => tamper(run.frames[2].slice(9,12)),/Self/)
  assert.throws(() => compare('tee',simulate,()=>[]),/Incomplete/)
  assert.throws(() => compare('tee',simulate,(s,fn) => {
    const scores = pileMeasure(s,fn)
    scores[1].drift += .1
    return scores
  }),/mismatch/)
})
