'use strict'
const {solve} = require('./solver.cjs')
const forms = ['folded','compressed']
const measured = v => Array.isArray(v) && v.length === 3 &&
  Array.from(v).every(n => Number.isSafeInteger(n) && n > 0 && n <= 2000)

// Each supplied size describes the entire exterior as presented for loading.
// Synthetic measurements include the same wrapping and mass in all three states.
function example() {
  return {
    id:'day-bag',innerMm:[440,320,110],openingMm:[420,300],limitG:1800,
    items:[
      {id:'parka',sizeMm:[500,290,95],massG:420,soft:true,garment:true,first:true},
      {id:'tee',sizeMm:[170,140,35],massG:175,soft:true,garment:true,first:true},
      {id:'case',sizeMm:[120,105,100],massG:225,protected:true,fragile:true},
      {id:'lens',sizeMm:[90,85,90],massG:650,protected:true,fragile:true,inside:'case'}
    ]
  }
}
const samples = {
  parka:{folded:[235,180,111],compressed:[240,180,86]},
  tee:{folded:[145,110,48],compressed:[150,110,30]}
}

function book(input,{synthetic=false}={}) {
  const source = structuredClone(input)
  const records = new Map()
  const hosts = new Set(source.items.map(i => i.inside))
  for (const item of source.items) {
    if (typeof item.id !== 'string' || !item.id.trim() || records.has(item.id))
      throw Error('Use unique item IDs')
    // Do not reshape a group or a soft protective case. Let the core keep any
    // missing protection or invalid flags unresolved, including nested contents.
    const editable = item.garment === true && item.soft === true &&
      !item.fragile && !item.protected && !('inside' in item) && !hosts.has(item.id)
    const original = editable ? measured(item.sizeMm) : Array.isArray(item.sizeMm)
    records.set(item.id,{editable,original:item.sizeMm ?? null,folded:null,compressed:null,
      origin:{original:original ? (synthetic ? 'synthetic' : 'provided') : null,folded:null,compressed:null},
      active:editable && !measured(item.sizeMm) ? 'unknown' : 'original'})
  }
  function entry(id) {
    if (!records.has(id)) throw Error('Unknown ID')
    return records.get(id)
  }
  function edit(id) {
    const r = entry(id)
    if (!r.editable) throw Error('Only independent ordinary clothing can change')
    return r
  }
  function select(id,form) {
    const r = edit(id)
    if (form !== 'unknown' && form !== 'original' && !forms.includes(form))
      throw Error('Unknown form')
    r.active = measured(r[form]) ? form : 'unknown'
    return r.active
  }
  function record(id,form,sizeMm,confirmed,origin='entered') {
    const r = edit(id)
    if (!forms.includes(form)) throw Error('Only folded or compressed readings can change')
    if (origin !== 'entered' && origin !== 'synthetic') throw Error('Unknown reading source')
    // Clearing, incomplete edits and missing confirmation retire the previous
    // reading immediately. Never silently fall back to the original.
    r[form] = confirmed === true && measured(sizeMm) ? [...sizeMm] : null
    r.origin[form] = r[form] ? origin : null
    return select(id,form)
  }
  function project() {
    const copy = structuredClone(source)
    for (const i of copy.items) {
      const r = entry(i.id)
      if (r.editable) i.sizeMm = r.active === 'unknown' ? null : [...r[r.active]]
    }
    return copy
  }
  function preview(ms=50) {
    const load = project()
    const start = performance.now()
    const result = solve(load,{ms,seed:7})
    const elapsed = performance.now()-start
    if (result.status !== 'invalid' && elapsed >= ms) result.status = 'timeout'
    return {load,result,elapsed}
  }
  return {read:id => structuredClone(entry(id)),select,record,project,preview}
}
module.exports = {book,example,samples}
