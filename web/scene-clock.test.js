import test from 'node:test'
import assert from 'node:assert/strict'
import { sceneClock, validTime, flightParams } from './scene-clock.js'

const night=Date.UTC(2026,11,28,18,43)
test('home always starts at local noon, including at midnight',()=>{
  for(const t of [night,night+3600000,night+9*3600000]){
    assert.equal(sceneClock(t,5).time,'12:00')
    assert.equal(sceneClock(t,5).mode,'day')
  }
  assert.equal(sceneClock(night+3600000,5).date,'2026-12-29')
})
test('only now follows local time',()=>{
  assert.equal(sceneClock(night,5,'now').time,'23:43')
  assert.equal(sceneClock(night+3600000,5,'now').time,'00:43')
  for(const [v,label] of [[0,'00:00'],[75,'01:15'],[1439,'23:59']])
    assert.equal(sceneClock(night,5,v).time,label)
})
test('ignore malformed time messages',()=>{
  for(const v of [null,'',false,undefined,[],{},NaN,1.5,1440,-1,'0']) assert.equal(validTime(v),false)
})
test('real weather remains available independently of simulated sunlight',()=>{
  const w={live:1,time:night/1000,precip:'snow',cloud:99,temp:-8}
  const p=mode=>flightParams(sceneClock(night,5,mode),w,night)
  assert.deepEqual([p('day').hour,p('day').precip,p('day').realCloud],[12,'none',99])
  assert.deepEqual([p('now').cloud,p('now').precip],[99,'snow'])
  assert.equal(p(0).hour,0)
  assert.equal(flightParams(sceneClock(night,5),w,night+7200000).live,0)
})