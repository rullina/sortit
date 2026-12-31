import {chain,locate} from '../inventory/index.js'
import {stats} from './valuation.js'

// Each active card contributes its whole price once, even for sets.
export function roomValues(inv,rooms,key){
  const areas=new Map(rooms.map(r=>[r.id,{id:r.id,label:r.label,rows:[],mapped:true}]))
  const loose={id:'@loose',label:'Уточнить место',rows:[]}
  const away={id:'@away',label:'У других людей',rows:[]}
  const rows=[]
  for(const i of inv.items.values()){
    if(i.retired)continue
    const where=locate(inv,i.id)
    let doubt=!!where?.doubt
    for(let host=where?.via;host;){
      const at=locate(inv,host)
      if(!inv.items.has(host)||inv.items.get(host).retired||at?.doubt)doubt=true
      host=at?.via
    }
    const ancestors=chain(inv,where?.place)
    const person=ancestors.find(p=>p.type==='person')
    const room=ancestors.find(p=>areas.has(p.id))
    const area=doubt?loose:person?away:areas.get(room?.id)||loose
    const row={...i,count:i.count??1,spot:where?.place,uncertain:doubt}
    area.rows.push(row)
    rows.push(row)
  }
  function summarize(area){
    area.rows.sort((a,b)=>(b[key]??-1)-(a[key]??-1)||a.label.localeCompare(b.label,'ru'))
    const {total,units,priced}=stats(area.rows,key,'category')
    return {...area,total,units,priced,missing:area.rows.length-priced}
  }
  const groups=[...areas.values(),loose,away].filter(a=>a.mapped||a.rows.length)
    .map(summarize).sort((a,b)=>b.total-a.total||b.priced-a.priced||b.rows.length-a.rows.length)
  return {groups,summary:summarize({label:'Все вещи',rows})}
}
