import {chain,locate} from '../inventory/index.js'
import {fixedPlace} from './unpack.js'

// Place ids cannot be empty. A standalone shelf can still be a confirmed home.
const noRoom={id:'',label:'Без комнаты'}
const unknown={id:null,label:'Уточнить место'}

// A disputed sighting still needs work, even though unpack blocks moving it.
export function moveProgress(inv,bags=[]){
  const active=new Set(bags),remaining=new Set(),rooms=new Map()
  let total=0
  for(const item of inv.items.values()){
    if(item.retired||item.owner||(item.count??1)<=0||inv.hosts.has(item.id))continue
    const at=locate(inv,item.id),path=chain(inv,at?.place)
    if(path.some(p=>p.type==='person'||active.has(p.id)))continue

    // Match atHome's ancestor rule and unpack's restrictions on temporary storage.
    const confirmed=at?.place&&at.place!=='home'&&!at.doubt&&path.length>0
    const placed=confirmed&&item.home&&item.home!=='home'&&
      path.some(p=>p.id===item.home)&&fixedPlace(inv,at.place)
    const {id,label}=confirmed?(path.find(p=>p.type==='room')??noRoom):unknown
    if(!rooms.has(id))rooms.set(id,{id,label,placed:0,total:0})
    const group=rooms.get(id)
    group.total++
    total++
    if(placed)group.placed++
    else remaining.add(item.id)
  }
  const groups=[...rooms.values()].sort((a,b)=>
    Number(!a.id)-Number(!b.id)||a.label.localeCompare(b.label,'ru',{numeric:true}))
  return {total,placed:total-remaining.size,remaining,rooms:groups}
}

export function remainingIds(inv,bags=[]){
  return moveProgress(inv,bags).remaining
}
