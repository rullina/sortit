import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { openLedger } from './store.mjs'
import { service } from './server.mjs'
import { dimensions, datePart, money, stats } from './core.mjs'

function setup(t) {
  const s = openLedger(':memory:')
  t.after(s.close)
  const save = (data, id) => s.write({ revision: s.read().revision, action: 'save', data, id })
  return { ...s, save }
}
test('unknown, free, rubles and kopecks stay distinct', () => {
  assert.equal(money(''),null)
  assert.equal(money('0'),0)
  assert.equal(money('42 000,50 ₽'),4200050)
  assert.equal(money('0.1'),10)
  for (const s of ['-1','4 2','1.234','3k','1e9','90071992547410']) assert.throws(() => money(s))
})
test('preserve partial purchase dates and reject invalid days', () => {
  for (const date of ['','2024','2024-02','2024-02-29']) assert.equal(datePart(date),date)
  for (const date of ['2023-02-29','2024-15','11.04']) assert.throws(() => datePart(date))
})
test('one explicit metric triple, no guess from packaging', () => {
  assert.deepEqual(dimensions('Ш×В×Г 12,5 х 10 х 6,3 см'),[125,100,63])
  assert.deepEqual(dimensions('120x55x31.2 mm'),[120,55,31.2])
  for (const v of ['123×45×67','Упаковка 1×2×3 см','1x2x3 cm, 4x5x6 cm','0x2x3 cm','1x2x3x4 cm']) assert.equal(dimensions(v),null)
})
test('one total per group and separate price coverage', t => {
  const s = setup(t)
  s.save({label:'Вилки',count:6,purchaseKop:60000,place:'Пол'})
  s.save({label:'Книга',place:'пол',purchaseKop:0})
  s.save({label:'Сумка',valueKop:50000})
  const { rows } = s.read()
  assert.deepEqual(stats(rows,'purchaseKop','place'),{ total:60000, units:8, priced:2, groups:[{label:'Пол',amount:60000,cards:2,priced:2},{label:'Место неизвестно',amount:0,cards:1,priced:0}] })
  assert.equal(stats(rows,'valueKop','place').priced,1)
})
test('partial changes preserve location, provenance, traits and history', t => {
  const s = setup(t)
  const first = s.save({label:'Камера',place:'На полу',traits:[['Состояние','Новое']],valueKop:50,sizeMm:[22,55,80],sizeSource:'Паспорт'})
  const id = first.changed
  const edit = s.save({purchased:'2023'},id)
  assert.equal(edit.rows[0].place,'На полу')
  assert.equal(edit.rows[0].valuedAt,first.rows[0].valuedAt)
  assert.deepEqual(edit.rows[0].traits,first.rows[0].traits)
  assert.equal(edit.rows[0].sizeSource,'Паспорт')
  assert.equal(s.save({place:'Стол'},id).rows[0].place,'Стол')
  assert.equal(s.db.prepare("select count(*) n from ledger where json_extract(body,'$.kind')='seen'").get().n,2)
})
test('stale tabs and replayed requests cannot add copies', t => {
  const s = setup(t)
  s.save({label:'Блок'})
  assert.throws(() => s.write({revision:0,action:'save',data:{label:'Блок'}}), {status:409})
  assert.throws(() => s.save({label:' БЛОК '}),{status:422})
  assert.equal(s.write({revision:1,action:'save',data:{label:'Блок'},allowDuplicate:true}).rows.length,2)
})
test('invalid cards and unsafe URLs leave no partial rows', t => {
  const s = setup(t)
  for (const part of [{label:'  '},{count:-1},{count:0.5},{purchaseKop:-100},{valueKop:1.5},{sizeMm:[1,2]},
    {productUrl:'javascript:alert(1)'},{traits:[['цвет','а'],['Цвет','б']]},{place:123}])
    assert.throws(() => s.save({label:'Вещь',place:'Пол',...part}))
  assert.deepEqual(s.read(),{revision:0,rows:[]})
})
test('archive and restore keep the same identity and sighting', t => {
  const s = setup(t)
  const {revision,changed:id,rows} = s.save({label:'Книга',place:'Стол',purchaseKop:0})
  const a = s.write({revision,action:'archive',id})
  assert.ok(a.rows[0].retired)
  assert.deepEqual(s.write({revision:a.revision,action:'restore',id}).rows,rows)
})
test('loopback API denies foreign origins and returns a reopenable SQLite backup', async t => {
  const dir = mkdtempSync(join(tmpdir(),'sortit-test-'))
  const server = service(join(dir,'original.sqlite'))
  t.after(async () => {
    await new Promise(resolve => server.close(resolve))
    rmSync(dir,{recursive:true,force:true})
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const base = 'http://127.0.0.1:' + server.address().port
  const get = path => fetch(base + path)
  assert.equal((await get('/store.mjs')).status,404)
  assert.equal((await fetch(base+'/api',{headers:{Origin:'http://example.org'}})).status,403)
  assert.equal((await fetch(base+'/api',{method:'POST',body:'{}'})).status,415)
  const response = await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json',Origin:base},
    body:JSON.stringify({action:'save',revision:0,data:{label:'Вещь',place:'Пол'}})})
  assert.equal(response.status,200)
  const bytes = await (await get('/backup')).arrayBuffer()
  const path = join(dir,'restored.sqlite')
  writeFileSync(path,Buffer.from(bytes))
  const restored = openLedger(path)
  try { assert.deepEqual(restored.read(),await (await get('/api')).json()) } finally { restored.close() }
})

test('app and card API share one history, including legacy dimension order', t => {
  const store = openLedger(':memory:', [{kind:'place.add',id:'seed',place:'home',label:'Дом',at:'2000-01-01T00:00:00Z'}])
  t.after(store.close)
  const item = store.write({action:'save',revision:1,data:{label:'Прибор',sizeMm:[111,222,333],purchaseKop:0}}).changed
  assert.deepEqual(store.log().at(-1).sizeMm,[111,333,222])
  const events = [{kind:'item.edit',item,received:new Date().toISOString(),id:'e',sizeMm:[15,25,35]}]
  assert.deepEqual(store.write({action:'append',revision:2,events}),{revision:3})
  assert.throws(()=>store.write({action:'append',revision:2,events}),{status:409})
  const row = store.read().rows[0]
  assert.deepEqual(row.sizeMm,[15,35,25])
  assert.equal(row.purchaseKop,0)
  const edited = store.write({action:'save',revision:3,id:item,data:{note:'OK'}})
  assert.deepEqual(edited.rows[0].sizeMm, row.sizeMm)
  assert.deepEqual(store.read().rows[0].sizeMm, row.sizeMm)
})
test('reject an incomplete app transaction without leaking the first item', t => {
  const s = setup(t)
  const received = new Date().toISOString()
  const events = [{kind:'item.add',label:'Тест',item:'i',id:'a',received},{kind:'seen',place:'unknown',item:'i',id:'b',received}]
  assert.throws(()=>s.write({action:'append',revision:0,events}))
  assert.deepEqual(s.read(),{rows:[],revision:0})
})
