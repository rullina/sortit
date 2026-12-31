import test from 'node:test'
import assert from 'node:assert/strict'
import {project,locate} from '../../inventory/index.js'
import {cardAxes,parseMm,placeSizes,fitPlaces,shelfChoices} from '../../web/fit-places.js'
const place=(id,type,parent,more={})=>({kind:'place.add',place:id,type,label:id,parent,...more})
function build(outerMm=[457,321,181]){
 const events=[
  place('home','home',null),place('room','room','home'),place('floor','surface','room',{label:'На полу'}),
  place('m','box','floor',{innerMm:[337,250,171],outerMm}),
  place('x','shelf','m',{innerMm:[800,700,300]}),
  place('s1','shelf','room',{innerMm:[465,335,205]}),
  place('s2','shelf','room',{innerMm:[450,335,205]}),
  place('s3','shelf','room',{innerMm:[460,335,205]}),
  place('s4','shelf','room',{innerMm:[460,null,205]}),
  place('s5','shelf','room',{innerMm:[350,500,205]}),
  {kind:'item.add',item:'cam',label:'Футляр',sizeMm:[310,145,90]},
  {kind:'seen',item:'cam',place:'floor',source:'tap'}]
 const inv=project(events.map((e,i)=>({...e,id:'test'+i})))
 const rows=fitPlaces(inv,'cam',{rotate:true,margin:5})
 return {inv,rows}
}
test('a box standing on a floor and a possible shelf are two different checks',()=>{
 const {inv,rows}=build()
 const box=rows.find(r=>r.id==='m')
 assert.equal(box.state,'fits')
 assert.equal(box.outer,null)
 const c=shelfChoices(inv,'m',rows,{margin:5,rotate:true})
 assert.deepEqual(c.map(s=>[s.id,s.state]),[['s1','fits'],['s3','tight'],['s4','unknown'],['s2','blocked'],['s5','blocked']])
 assert.equal(c[0].gaps[0],8)
 assert.equal(c.at(-1).rotated,false)
 assert.equal(inv.places.get('m').parent,'floor')
 assert.equal(locate(inv,'cam').place,'floor')
})
test('no substituted inside dimensions or cycles for a potential shelf',()=>{
 const {inv,rows}=build(null)
 const c=shelfChoices(inv,'m',rows,{bags:['s1']})
 assert.equal(c.length,4)
 assert.ok(c.every(r=>r.state==='unknown' && r.id!=='x' && r.id!=='s1'))
 assert.deepEqual(shelfChoices(inv,'cam',rows),[])
})
test('card labels reorder width, height and depth only at the display boundary',()=>{
 assert.deepEqual(cardAxes.map(k=>parseMm(['310','145','90'])[k]),[310,90,145])
 assert.deepEqual(placeSizes('box',['310,5','','80'],['320','170','100']),{innerMm:[310.5,null,80],outerMm:[320,170,100]})
 assert.deepEqual(placeSizes('shelf',['','',''],['320','170','100']),{innerMm:null,outerMm:null})
})
test('inconsistent measurements and partial item edits rejected',()=>{
 assert.throws(()=>parseMm(['','30','20'],{complete:true}))
 assert.throws(()=>placeSizes('box',['500','',''],['499','','']))
 for(const bad of ['0','-6','1е4','3мм','1.4.2','1e6','9999999','Infinity','0xff'])assert.throws(()=>parseMm([bad,'','']))
})
