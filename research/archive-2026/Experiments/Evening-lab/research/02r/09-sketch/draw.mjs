import { bounds, middle } from '../../../scene/plan.js'

export const number = i => String(i+1).padStart(2, '0')
export const square = value => Number(value.toFixed(2)) + ' m²'

// Only build() output can supply geometry or labels. No user HTML or file input.
export function draw({ layout, paths }, state, width, height, showPaths) {
  const [x,y,X,Y] = bounds(layout.walls.map(w => w.r))
  const scale = Math.min((width-112)/(X-x), (height-83)/(Y-y), 110)
  const dx = (width-(X-x)*scale)/2 - x*scale + 10
  const dy = (height-(Y-y)*scale)/2 - y*scale + 7
  const rect = ([a,b,c,d], attrs) =>
    `<rect x="${a}" y="${b}" width="${c-a}" height="${d-b}" ${attrs}/>`
  const walls = layout.walls.map(w => rect(w.r, '')).join('')
  const floors = [], labels = [], openings = []
  for (const [i, room] of layout.rooms.entries()) {
    const spec = state.specs[i], [a,b,c,d] = room.rects[0]
    // Reserve the first metre beside the child's 0.9 m door swing.
    const offsetX = spec.side === 'east' ? .5 : spec.side === 'west' ? -.5 : 0
    const offsetY = spec.side === 'south' ? .5 : spec.side === 'north' ? -.5 : 0
    const [mx,my] = middle(room), active = i === state.selected
    const cx = mx + offsetX, cy = my + offsetY
    const labelWidth = c-a - 2*Math.abs(offsetX), labelHeight = d-b - 2*Math.abs(offsetY)
    const font = Math.min(21, scale * labelWidth / 5.3, scale * labelHeight / 4)
    const small = font < 13
    floors.push(rect(room.rects[0], `fill="url(#${active ? 'lit' : 'shade'})"`),
      rect(room.rects[0], `data-index="${i}" fill="url(#planks)" stroke="${active ? '#ffdfa2' : '#2e2b31'}" stroke-width="${active ? 3 : 1}" vector-effect="non-scaling-stroke"`))
    labels.push(`<g transform="translate(${dx+cx*scale} ${dy+cy*scale})" fill="${active ? '#342018' : '#fff4e4'}">
      <text font-size="${small ? 14 : font}" y="${small ? 5 : font*.32}" font-weight="800">${small ? number(i) : room.label}</text>
      ${small ? '' : `<text y="${-font}" font-size="${font*.67}">${number(i)}</text>
      <text y="${font*1.58}" font-size="${font*.7}">${spec.w/10} × ${spec.h/10} m</text>`}
    </g>`)
    if (!i) continue
    const door = layout.gaps[i-1].r, [l,t,r,s] = door
    // Show the open leaf into the child room. Symbol only, no swing test.
    const transform = {
      north: `translate(${l} ${t}) scale(1 -1)`,
      south: `translate(${l} ${s})`,
      east: `translate(${r} ${t}) rotate(90) scale(1 -1)`,
      west: `translate(${l} ${t}) rotate(90)`
    }[spec.side]
    openings.push(rect(door, 'fill="#ffd18c"'),
      `<g transform="${transform}" fill="none" stroke="${active ? '#563c28' : '#ffe3ba'}">
       <path d="M.9 0 A.9 .9 0 0 1 0 .9" stroke-width=".018" stroke-dasharray=".06 .04"/>
       <path d="M0 0V.9" stroke-width=".045"/>
       </g>`)
  }
  const pathsSVG = showPaths ? paths.slice(1).map(path =>
    `<polyline fill="none" stroke="#143937" stroke-width=".105" points="${path.join(' ')}"/>
     <polyline fill="none" stroke="#91ffde" stroke-width=".061" stroke-dasharray=".1 .07" points="${path.join(' ')}"/>`).join('') : ''
  const horizontal = (X-x)*scale, vertical = (Y-y)*scale
  return `<defs>
    <radialGradient id="lit" r="76%"><stop stop-color="#ffe2a2"/><stop offset=".68" stop-color="#eba96c"/><stop offset="1" stop-color="#9b5a40"/></radialGradient>
    <radialGradient id="shade" r="74%"><stop stop-color="#636476"/><stop offset="1" stop-color="#303143"/></radialGradient>
    <pattern id="planks" patternUnits="userSpaceOnUse" width="1.5" height=".8">
      <rect width="1.5" height=".2" fill="#ffd5a2" opacity=".055"/>
      <rect y=".4" width="1.5" height=".2" fill="#443237" opacity=".06"/>
      <path d="M0 0H1.5M0 .2H1.5M0 .4H1.5M0 .6H1.5M0 0V.2M.8 .2V.4M.2 .4V.6M.97 .6V.8" stroke-width=".011" stroke="#2c1f2d" opacity=".23"/>
    </pattern>
  </defs>
  <g transform="translate(${dx} ${dy}) scale(${scale})">
    <g transform="translate(0 .15)" fill="#101121" stroke="#12131c" stroke-width=".08">${walls}</g>
    <g transform="translate(0 .075)" fill="#926f60">${walls}</g>
    <g fill="#eed4b8" stroke="#eed4b8" stroke-width=".008">${walls}</g>
    ${floors.join('')}
    <g pointer-events="none">${openings.join('')}${pathsSVG}</g>
  </g>
  <g pointer-events="none" text-anchor="middle" font-weight="700" font-size="13" fill="#d6d4e0">
    ${showPaths ? '' : labels.join('')}
    <g transform="translate(${dx+x*scale} ${dy+y*scale})">
      <path d="M0 -12v-8m0 4h${horizontal}m0 -4v8 M-12 0h-8m4 0v${vertical}m4 0h-8" stroke="#aaaaba"/>
      <text x="${horizontal/2}" y="-23">${(X-x).toFixed(1)} m</text>
      <text transform="translate(-24 ${vertical/2}) rotate(-90)">${(Y-y).toFixed(1)} m</text>
    </g>
  </g>`
}
