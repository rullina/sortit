import { test } from 'node:test'
import assert from 'node:assert/strict'
import { weatherReader } from './conditions.mjs'

const city = {latitude:48.123,longitude:1.989,label:'private'}
const time = 1720512000
const sample = {time,temperature_2m:-7.5,cloud_cover:98,snowfall:0.1,rain:0,showers:0}
const reply = current => ({ok:true,json:async()=>({current})})
test('one city-only request per cache interval, shared across tabs',async()=>{
  let count=0, now=time*1000, last
  const read=weatherReader(city,async url=>{count++;last=url;return reply(sample)},()=>now)
  const [a,b]=await Promise.all([read(),read()])
  assert.deepEqual(a,b)
  assert.equal(a.precip,'snow')
  assert.equal(a.live,1)
  assert.equal(last.searchParams.get('latitude'),'48.12')
  assert.ok(!last.toString().includes('private'))
  await read()
  assert.equal(count,1)
  now+=610000
  await read()
  assert.equal(count,2)
})
test('model outage, expired sample or missing variables return scenario mode',async()=>{
  for (const bad of [async()=>{throw Error()},async()=>({ok:false}),async()=>reply({...sample,time:time-3900}),async()=>reply({...sample,rain:null})]) {
    const read=weatherReader(city,bad,()=>time*1000)
    assert.deepEqual(await read(),{live:0})
  }
  assert.equal(weatherReader(null),null)
})
test('precipitation is distinct from temperature or season',async()=>{
  for (const [rain,expected] of [[0,'none'],[0.1,'rain']]) {
    const read=weatherReader(city,async()=>reply({...sample,rain,snowfall:0}),()=>time*1000)
    assert.equal((await read()).precip,expected)
  }
})
