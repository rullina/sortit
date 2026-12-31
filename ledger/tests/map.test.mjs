import {test} from 'node:test'
import assert from 'node:assert/strict'
import {roomValues} from '../../web/room-values.js'
import {project} from '../../inventory/index.js'
const rooms=[{id:'a',label:'Одна'},{id:'b',label:'Другая'}]
const spot=(place,parent,type='room')=>({kind:'place.add',place,label:place,parent,type})
const item=(item,purchaseKop,valueKop,count=1)=>({kind:'item.add',item,label:item,purchaseKop,valueKop,count})
const seen=(item,place)=>({kind:'seen',item,place})
const seed=[spot('home',null,'home'),spot('a','home'),spot('b','home'),spot('cup','a','cabinet'),spot('shelf','cup','shelf'),spot('friend','home','person')]
const view=(rows,key='purchaseKop')=>roomValues(project([...seed,...rows].map((e,i)=>({id:'e-'+i,received:new Date(100000+i).toISOString(),...e}))),rooms,key)
const group=(r,id)=>r.groups.find(g=>g.id===id)
test('empty plan keeps all rooms, prices missing',()=>{
 const r=view([]);assert.equal(r.groups.length,2);assert.equal(r.summary.priced,0)
})
test('room and nested shelves roll up, sets priced only once',()=>{
 const r=view([item('cable',300000,null,5),seen('cable','shelf'),item('box',2500),seen('box','a')])
 assert.equal(group(r,'a').total,302500);assert.equal(r.summary.units,6);assert.equal(r.summary.rows[0].id,'cable')
})
test('zero is known, missing is unknown and current price independent',()=>{
 const rows=[item('x',0,250),item('y',500,null),item('z',null,0)]
 const a=view(rows).summary,b=view(rows,'valueKop').summary
 assert.deepEqual([a.priced,a.total,a.missing,b.priced,b.total,b.missing],[2,500,1,2,250,1])
})
test('retired excluded, unattached kept and loans separate',()=>{
 const r=view([item('a1',120),{kind:'item.retire',item:'a1'},item('b1',550),item('c1',650),seen('c1','friend')])
 assert.equal(r.summary.total,1200);assert.equal(group(r,'@away').total,650);assert.equal(group(r,'@loose').total,550)
})
test('shelf moved to another room, attachments follow',()=>{
 const r=view([item('cam',100),item('lens',400),seen('cam','shelf'),{kind:'attached',item:'lens',to:'cam'},{kind:'place.move',place:'cup',to:'b'}])
 assert.equal(group(r,'b').total,500);assert.equal(group(r,'a').total,0)
})
test('negative report also flags attached property until later sighting',()=>{
 const rows=[item('cam',100),item('lens',400),seen('cam','shelf'),{kind:'attached',item:'lens',to:'cam'},{kind:'absent',item:'cam',place:'a'}]
 assert.equal(group(view(rows),'@loose').total,500)
 assert.equal(group(view([...rows,seen('cam','b')]),'b').total,500)
})
test('no duplicate allocation after repeated sightings',()=>{
 const r=view([item('obj',200),seen('obj','a'),seen('obj','b'),seen('obj','b'),item('kit',575),seen('kit','home')])
 assert.equal(group(r,'b').total,200);assert.equal(group(r,'a').total,0)
 assert.equal(r.groups.reduce((n,g)=>n+g.total,0),r.summary.total)
})
test('currency integer overflow is rejected',()=>assert.throws(()=>view([item('a1',Number.MAX_SAFE_INTEGER),item('b1',1)])))
