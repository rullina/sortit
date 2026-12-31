import {useState,useEffect} from '../ui.js'
let snapshot={cards:[],docs:[],readings:[],signals:[]}, trouble='',ready=false
const listeners=new Set()
const emit=()=>listeners.forEach(f=>f({book:snapshot,error:trouble,ready}))
let fetching=false,epoch=0
function freshest(rows){
 const previous=new Map(snapshot.signals.filter(s=>rows.some(r=>r.id===s.id)).map(s=>[s.id,s]))
 for(const row of rows)if((previous.get(row.id)?.rev||0)<=row.rev)previous.set(row.id,row)
 return [...previous.values()]
}
async function poll(){
 if(fetching||document.hidden||!ready||!listeners.size)return
 const version=epoch
 fetching=true
 try{
   const rows=await request('/signals',null,AbortSignal.timeout(6000))
   if(version!==epoch||!Array.isArray(rows))return
   snapshot={...snapshot,signals:freshest(rows),disconnected:false}
 }catch{
   if(version!==epoch)return
   // A lost connection to the local ledger must not imply a healthy sensor.
   snapshot={...snapshot,disconnected:true}
 }finally{fetching=false}
 emit()
}
function wake(){if(!document.hidden)poll()}
export function useBook(){
 const [state,set]=useState({book:snapshot,error:trouble,ready})
 useEffect(()=>{
   listeners.add(set);set({book:snapshot,error:trouble,ready})
   const timer=setInterval(poll,10000)
   document.addEventListener('visibilitychange',wake)
   return ()=>{clearInterval(timer);listeners.delete(set);document.removeEventListener('visibilitychange',wake)}
 },[])
 return state
}
export async function request(path,cmd,signal){
 const response=await fetch(path,cmd?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(cmd)}:{cache:'no-store',signal})
 const value=await response.json()
 if(!response.ok)throw Error(value.error||'Нет подтверждения записи.')
 return value
}
export async function refreshBook(){
 let result
 try{result=await request('/passport',null,AbortSignal.timeout(8000))}
 catch(e){
  snapshot={...snapshot,disconnected:true}
  emit();throw e
 }
 if(!Array.isArray(result.cards))throw Error('Паспорт не загрузился.')
 epoch++
 snapshot={...result,signals:freshest(result.signals||[]),disconnected:false};ready=true;emit()
 return result
}
export async function commit(cmd){
 const receipt=await request('/passport',cmd)
 const current=await refreshBook()
 if(!(cmd.op==='signal'?current.signals:current.cards).some(r=>r.id===receipt.id&&r.rev>=receipt.rev))throw Error('Обновите страницу и сверьте результат записи.')
 return receipt.id
}
export const as64=blob=>new Promise((resolve,reject)=>{
 const reader=new FileReader()
 reader.onerror=()=>reject(Error('Файл не читается.'))
 reader.onload=()=>resolve(reader.result.split(',')[1])
 reader.readAsDataURL(blob)
})
export function warning(text){trouble=text;emit()}
export async function startBook(home){
 const key='sortit.safety.v1.'+home
 try{
   await refreshBook()
   const raw=localStorage.getItem(key)
   if(raw){
     const records=JSON.parse(raw)
     const result=await request('/passport',{op:'legacy',records})
     const after=await refreshBook()
     if(!result.imported||!Object.keys(records).every(id=>after.cards.some(r=>r.id===id&&r.kind==='safety')))throw Error('Не все карточки получены.')
     if(localStorage.getItem(key)===raw)localStorage.removeItem(key)
   }
 }catch(e){warning(ready?'Старые записи браузера не удалены. Проверьте перенос. '+e.message:'Не удалось открыть паспорт. Обновите страницу.')}
}
