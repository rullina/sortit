import {html,useApp,useMemo,Icon} from '../ui.js'
import {placementFor} from '../placement.js'

export function Placement({items,onChoose,bags}) {
  const {inv,layout}=useApp()
  const suggest=useMemo(()=>placementFor(inv,bags,layout),[inv,bags,layout])
  const options=suggest(items)
  if(!options.length)return null
  return html`<div class="up-places" role="group" aria-label="Подходящие места">
    ${options.map(({id,label,reason})=>html`
      <button key=${id} type="button" title=${label} onClick=${()=>onChoose(id)}>
        <b><bdi dir="ltr">${label}</bdi></b>
        <small>${reason}</small>
        <${Icon} n="right" s=${16}/>
      </button>`)}
  </div>`
}
