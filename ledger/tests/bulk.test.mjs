import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parseList} from '../../capture/index.js'
test('an ambiguous list cannot silently relocate the last matching item',()=>{
 const items=[{id:'a',label:'Ёлка'},{id:'b',label:'елка'}],places=[{id:'p',label:'Кухня'}]
 const [row]=parseList('Ёлка, Кухня',{items,places})
 assert.equal(row.ambiguous,true)
 assert.equal(row.known,null)
 assert.equal(parseList('Ёлка, Кухня',{items:items.slice(0,1),places})[0].known,'a')
})
