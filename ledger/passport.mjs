import {randomUUID,createHash} from 'node:crypto'
import {check,money} from './core.mjs'
import {sections,dates,units,maxSize} from '../web/passport/schema.js'
import {points} from '../web/safety/points.js'
import {checks,departure} from '../web/safety/checks.js'
const obj=o=>o&&typeof o==='object'&&!Array.isArray(o)
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
const validId=id=>typeof id==='string'&&/^[a-z0-9][\w-]{0,119}$/i.test(id)&&!Object.hasOwn(Object.prototype,id)
const allowed=new Set([...points,...checks].map(p=>p.id).concat('incidents'))
const hash=data=>createHash('sha256').update(data).digest('hex')
const now=()=>new Date().toISOString()
function validateSafety(id,r){
 check(allowed.has(id)&&obj(r)&&day(r.day)&&typeof r.text==='string'&&r.text.length<=600,'Проверьте запись безопасности.')
 check(Object.keys(r).every(k=>['day','state','text','due'].includes(k)),'Неизвестное поле безопасности.')
 if(id!=='incidents') check(['idea','installed','done','issue'].includes(r.state)&&(!r.due||day(r.due)),'Проверьте статус и срок.')
}
function validateCard(kind,row,layout){
 check(Object.hasOwn(sections,kind)&&obj(row)&&typeof row.title==='string'&&row.title.trim(),'Укажите название.')
 const schema=sections[kind][2]
 for(const [key,v] of Object.entries(row)){
  check((Object.hasOwn(schema,key)||key==='note')&&typeof v==='string'&&v.length<=(key==='note'?4000:300),'Проверьте поля карточки.')
  if(dates.includes(key)&&v) check(day(v),'Проверьте дату.')
  if(['area','height'].includes(key)&&v) check(/^\d{1,5}([.,]\d{1,3})?$/.test(v)&&Number(v.replace(',','.'))>0,'Проверьте замер.')
 }
 if(row.room)check(layout.rooms.some(r=>r.id===row.room),'Помещение не найдено.')
 if(kind==='meter')check(units.includes(row.unit),'Укажите единицу измерения.')
 if(row.cost) money(row.cost)
}
export function binary(raw,photo=false){
 check(typeof raw==='string'&&raw.length>0&&raw.length<=maxSize*4/3+4,'Слишком большой файл.')
 const b=Buffer.from(raw,'base64')
 check(b.length<=maxSize&&b.toString('base64')===raw,'Файл повреждён.')
 const ext=b[0]===255&&b[1]===216&&b[2]===255?'jpg':b.subarray(0,8).toString('hex')==='89504e470d0a1a0a'?'png':!photo&&b.subarray(0,5).toString()==='%PDF-'?'pdf':null
 check(ext,'Допустимы PDF, JPEG и PNG до 12 МБ.')
 return {b,ext}
}
export function passport(db,layout){
 db.exec(`CREATE TABLE IF NOT EXISTS apartment(id TEXT PRIMARY KEY,kind TEXT NOT NULL,rev INTEGER NOT NULL,data TEXT NOT NULL,updated TEXT NOT NULL,archived INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS apartment_history(seq INTEGER PRIMARY KEY,id TEXT NOT NULL,data TEXT NOT NULL,updated TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS apartment_docs(id TEXT PRIMARY KEY,card TEXT NOT NULL,name TEXT NOT NULL,body BLOB NOT NULL);
 CREATE TABLE IF NOT EXISTS apartment_imports(hash TEXT PRIMARY KEY);
 CREATE TABLE IF NOT EXISTS item_photos(id TEXT PRIMARY KEY,mime TEXT,body BLOB);
 CREATE TABLE IF NOT EXISTS sensor_log(id TEXT NOT NULL,rev INTEGER NOT NULL,state TEXT NOT NULL,at TEXT NOT NULL,ttl INTEGER NOT NULL,source TEXT NOT NULL,recorded TEXT NOT NULL,PRIMARY KEY(id,rev));
 CREATE TABLE IF NOT EXISTS meter_log(seq INTEGER PRIMARY KEY,card TEXT,day TEXT,reading TEXT,UNIQUE(card,day));`)
 const get=id=>db.prepare('SELECT * FROM apartment WHERE id=?').get(id)
 const put=(id,kind,data,old,archived=false)=>{
  if(old&&kind!=='safety'&&kind!=='trip')db.prepare('INSERT INTO apartment_history(id,data,updated) VALUES(?,?,?)').run(id,old.data,old.updated)
  db.prepare('INSERT OR REPLACE INTO apartment VALUES(?,?,?,?,?,?)').run(id,kind,(old?.rev||0)+1,JSON.stringify(data),now(),Number(archived))
 }
 const seen=f=>db.prepare('INSERT OR IGNORE INTO apartment_imports VALUES(?)').run(f).changes===0
 function atomic(fn){
  db.exec('BEGIN IMMEDIATE')
  try{const value=fn();db.exec('COMMIT');return value}
  catch(e){db.exec('ROLLBACK');throw e}
 }
 atomic(()=>{
  const seed=(id,k,r)=>{if(!get(id))put(id,k,r)}
  seed('home','home',{title:layout?.name||'Квартира'})
  for(const r of layout?.rooms||[])seed('room-'+r.id,'room',{title:r.label})
  for(const [i,title] of ['Холодная вода','Горячая вода','Канализация','Отопление','Электрощит','Вентиляция'].entries())seed('system-'+i,'system',{title})
 })
 const signals=()=>db.prepare('SELECT * FROM sensor_log s WHERE rev=(SELECT MAX(rev) FROM sensor_log WHERE id=s.id) ORDER BY id').all()
 function recordSignal(c){
   const {id,state,at,ttl,rev}=c
   check(layout?.id==='private-home'&&points.some(p=>p.id===id&&['water','smoke'].includes(p.kind)),'Укажите точку датчика на карте.')
   check(['normal','alarm','offline','unknown'].includes(state)&&[undefined,'manual'].includes(c.source),'Проверьте состояние и источник.')
   check(Number.isInteger(ttl)&&ttl>=1&&ttl<=525600,'Срок актуальности от минуты до года.')
   check(typeof at==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(at)&&Number.isFinite(Date.parse(at))&&day(at.slice(0,10))&&Date.parse(at)<=Date.now(),'Проверьте время. Будущие показания недопустимы.')
   const last=db.prepare('SELECT * FROM sensor_log WHERE id=? ORDER BY rev DESC LIMIT 1').get(id)
   check(rev===(last?.rev||0),'Показания уже обновились. Сверьте новую запись.',409)
   check(!last||Date.parse(at)>=Date.parse(last.at),'Это показание старше последней записи.')
   check(last?.state!=='alarm'||state==='alarm'||state==='normal','Сначала проверьте место и подтвердите нормальное состояние.')
   db.prepare('INSERT INTO sensor_log VALUES(?,?,?,?,?,?,?)').run(id,rev+1,state,new Date(at).toISOString(),ttl,'manual',now())
   return {id,rev:rev+1}
 }
 function snapshot(){
  const cards=db.prepare('SELECT * FROM apartment ORDER BY rowid').all().map(c=>({...c,data:JSON.parse(c.data)}))
  return {cards,signals:signals(),docs:db.prepare('SELECT id,card,name,length(body) AS size FROM apartment_docs').all(),readings:db.prepare('SELECT * FROM meter_log ORDER BY day DESC,seq DESC').all()}
 }
 function write(c){return atomic(()=>{
  check(obj(c),'Нет данных.')
  if(c.op==='signal')return recordSignal(c)
  if(c.op==='legacy'){
   check(obj(c.records),'Повреждены записи браузера.')
   for(const [id,entry] of Object.entries(c.records)){
    check(obj(entry)&&(!Object.hasOwn(entry,'log')||Array.isArray(entry.log)),'Проверьте историю.')
    const {log=[],...one}=entry
    for(const v of [one,...log])validateSafety(id,v)
    if(seen(hash(JSON.stringify([id,entry]))))continue
    const old=get(id)
    if(!old){put(id,'safety',entry);continue}
    const prior=JSON.parse(old.data),{log:history=[],...head}=prior
    const known=new Set([head,...history].map(o=>JSON.stringify(o)))
    const extra=[one,...log].filter(o=>!known.has(JSON.stringify(o)))
    if(extra.length)put(id,'safety',{...head,log:[...history,...extra]},old)
   }
   return {imported:true}
  }
  if(c.op==='photo'){
   check(typeof c.id==='string'&&c.id.length>0&&c.id.length<=240,'Проверьте номер фото.')
   const prior=db.prepare('SELECT body FROM item_photos WHERE id=?').get(c.id)
   if(c.remove===true){db.prepare('DELETE FROM item_photos WHERE id=?').run(c.id);return {ok:true}}
   const {b,ext}=binary(c.body,true)
   if(c.attach===true){
     check(!c.id.startsWith('extra:'),'Нужна карточка вещи.')
     if(prior&&hash(prior.body)===hash(b))return {ok:true,key:c.id}
     const key=prior?'extra:'+c.id+':'+hash(b):c.id
     db.prepare('INSERT OR IGNORE INTO item_photos VALUES(?,?,?)').run(key,ext==='jpg'?'image/jpeg':'image/png',b)
     return {ok:true,key}
   }
   if(c.import&&prior){check(hash(prior.body)===hash(b),'В базе другое фото. Исходник оставлен в браузере.',409);return {ok:true}}
   db.prepare('INSERT OR REPLACE INTO item_photos VALUES(?,?,?)').run(c.id,ext==='jpg'?'image/jpeg':'image/png',b)
   return {ok:true}
  }
  const id=c.id||randomUUID()
  check(validId(id),'Неверный ключ.')
  const old=get(id)
  check(c.rev===(old?.rev||0),'Данные изменились в другом окне. Обновите страницу перед повтором.',409)
  if(c.op==='safety'){
    validateSafety(id,c.data)
    const data={...c.data}
    if(old){const {log=[],...head}=JSON.parse(old.data);data.log=[head,...log]}
    put(id,'safety',data,old)
  }else if(c.op==='trip'){
    const {days,gas,done,started}=c.data||{}
    check(id==='away'&&['short','day','long','week'].includes(days)&&['yes','no','unknown'].includes(gas)&&obj(done)&&Number.isSafeInteger(started),'Проверьте условия отъезда.')
    check(Object.entries(done).every(([key,v])=>typeof v==='boolean'&&key!=='gas-unknown'&&departure(days,gas).some(x=>x.id===key)),'Проверьте отметки.')
    put(id,'trip',{days,gas,done,started},old)
  }else if(c.op==='card'){
    check(old?old.kind===c.kind:(!c.id&&['system','meter','device','work','doc','contact'].includes(c.kind)),'Проверьте тип раздела.')
    validateCard(c.kind,c.data,layout)
    if(old?.kind==='meter'&&db.prepare('SELECT 1 FROM meter_log WHERE card=?').get(id)) {
      const was=JSON.parse(old.data)
      check(was.unit===c.data.unit&&(!was.number||was.number===c.data.number),'Для другого прибора или единицы создайте новую карточку.')
    }
    if(c.file){
     const {b,ext}=binary(c.file.body)
     const name=String(c.file.name||'Документ').split(/[\\/]/).at(-1).replace(/\.[^.]*$/,'').replace(/[\x00-\x1f<>:*?"|]/g,'_').slice(0,140)+'.'+ext
     db.prepare('INSERT INTO apartment_docs VALUES(?,?,?,?)').run(randomUUID(),id,name,b)
    }
    put(id,c.kind,c.data,old,old?.archived)
  }else if(c.op==='archive'){
    check(old&&['system','meter','device','work','doc','contact'].includes(old.kind),'Архивирование недоступно.')
    put(id,old.kind,JSON.parse(old.data),old,!old.archived)
  }else if(c.op==='reading'){
    check(old?.kind==='meter'&&!old.archived&&day(c.day)&&typeof c.reading==='string'&&/^\d{1,10}([.,]\d{1,4})?$/.test(c.reading),'Проверьте дату и показание.')
    const val=c.reading.replace(',','.')
    const rows=db.prepare('SELECT * FROM meter_log WHERE card=?').all(id)
    const correcting=rows.find(v=>v.seq===c.replace)
    check(!c.replace||correcting,'Не удалось найти прежнее показание.')
    const existing=rows.filter(v=>v.seq!==c.replace)
    if(correcting){
      const archive={...JSON.parse(old.data),previousReading:correcting.day+' · '+correcting.reading}
      db.prepare('INSERT INTO apartment_history(id,data,updated) VALUES(?,?,?)').run(id,JSON.stringify(archive),now())
      db.prepare('DELETE FROM meter_log WHERE seq=? AND card=?').run(c.replace,id)
    }
    check(existing.every(v=>v.day!==c.day),'За эту дату уже есть запись.')
    check(existing.every(v=>v.day<c.day?+v.reading<=+val:+v.reading>=+val),'Показания идут вразрез с историей. При замене счётчика добавьте новый.')
    db.prepare('INSERT INTO meter_log(card,day,reading) VALUES(?,?,?)').run(id,c.day,val)
    db.prepare('UPDATE apartment SET rev=rev+1,updated=? WHERE id=?').run(now(),id)
  }else check(false,'Неизвестная операция.')
  return {id,rev:(old?.rev||0)+1}
 })}
 return {snapshot,write,signals,
  photoList:()=>db.prepare('SELECT id FROM item_photos').all().map(p=>p.id),
  photo:id=>db.prepare('SELECT mime,body FROM item_photos WHERE id=?').get(id),
  doc:id=>db.prepare('SELECT name,body FROM apartment_docs WHERE id=?').get(id),
  history:id=>db.prepare('SELECT data,updated FROM apartment_history WHERE id=? ORDER BY seq DESC LIMIT 100').all(id).map(v=>({...v,data:JSON.parse(v.data)}))}
}
