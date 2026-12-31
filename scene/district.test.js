import test from 'node:test'
import {walker} from './plan.js'
import assert from 'node:assert/strict'
import {toApartment, lightState, roomInfo, coverage} from './district.js'

test('outward and right stay perpendicular with no scaling or mirror',()=>{
  const anchor = [3, 14, 2]
  assert.deepEqual(toApartment([0,0],14,anchor),[3,0,2])
  assert.deepEqual(toApartment([1,5],20,anchor),[4,6,-3])
})
test('time and cloud cover only affect outdoor appearance',()=>{
  assert.equal(lightState(-17,0,12).day,0)
  assert.equal(lightState(30,10,6).day,1)
  assert.ok(lightState(8,100,1).cloud > lightState(8,0,1).cloud)
  assert.equal(lightState(-17,0,12).season,0)
  assert.equal(lightState(30,10,6).season,2)
})
test('sum irregular floor area without counting empty corners',()=>{
  const room={id:'r',rects:[[1,0,4,1],[1,1,2,3]]}
  assert.deepEqual(roomInfo(room),{area:5})
  assert.deepEqual(roomInfo({rects:[[2,3,5,5]]}),{area:6,width:3,depth:2})
})
test('inspection coverage uses actual room ids and camera coordinates',()=>{
  const l={rooms:[{id:'r',rects:[[0,0,4,3]]},{id:'s',rects:[[4,0,5,3]]}], views:[{room:'r',at:[1,1,1]},{room:'s',at:[1,1,1]}]}
  assert.deepEqual(coverage(l),['s'])
  l.views[1].at[0]=4.5
  assert.deepEqual(coverage(l),[])
})
test('a highlighted path skirts a door panel and still reaches the destination',()=>{
  const l={rooms:[{rects:[[0,0,4,3]]}],furniture:[],walls:[],routeDoors:[{r:[1.58,0,1.62,1.6]}]}
  const route=walker(l)([.5,.8],[3,.8])
  assert.ok(route && route.some(([x,z])=>z>1.6))
  for (let i=1;i<route.length;i++) for(let t=0;t<=1;t+=.01){
    const [x,z]=route[i].map((v,j)=>t*v+(1-t)*route[i-1][j])
    assert.ok(x<1.58 || x>1.62 || z>1.6)
  }
})
