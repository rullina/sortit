// Fixed synthetic inputs only. The shell inserts this trusted markup directly.
const gold = '#ffbe72', mint = '#7cdac4', coral = '#ff9184', paper = '#fff4dd'
const fog = '#c1cfda', ink = '#192837', rim = '#526c7e', panel = '#273f51'
const label = (x,y,text,color = paper,size = 17,align = 'middle') =>
  `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" text-anchor="${align}" font-weight="600">${text}</text>`
const path = (d,stroke = rim,width = 2,fill = 'none') =>
  `<path d="${d}" stroke="${stroke}" fill="${fill}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`
const box = (x,y,w,h,fill,stroke = 'none',r = 6) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`
const dot = (x,y,r,fill,stroke = 'none') =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`
const repeat = (n, draw) => Array.from({length:n}, (_,i) => draw(i)).join('')
const action = (id,label,disabled = false) => ({ id, label, disabled })

// v1 file order. The stand cannot update the head.
const reports = [
  ['head','s03','Head on shelf'], ['head','cab','Head in cabinet'],
  ['stand','bag','Stand outbound'], ['head','front','Head outbound'],
  ['stand','bag','Stand returning'], ['head','front','Head returning']
]
const locations = { s03:'Shelf 03', cab:'Cabinet only', front:'Front pocket' }
const replay = {
  id:'01', title:'Last seen',
  question:'Where was tripod head G01 last reported at each step?',
  limit:'A sighting can go stale. This replay covers six reports without corrections.',
  initial:{ cursor:1 },
  step({cursor},id) {
    if (id === 'next') cursor = Math.min(cursor + 1, reports.length)
    if (id === 'prev') cursor = Math.max(cursor - 1, 0)
    if (id === 'last' && cursor < reports.length - 1) cursor = reports.length
    return {cursor}
  },
  view({cursor}) {
    const at = reports.slice(0,cursor).findLastIndex(([item]) => item === 'head')
    const place = reports[at]?.[1]
    const shelf = place === 's03', cabinet = place === 'cab', pocket = place === 'front'
    const edge = cabinet ? gold : rim
    const active = 44 + cursor * 72
    const art =
      label(38,31,'G01',mint,18,'start') +
      label(482,31,cursor ? `obs${cursor}  /  ${reports[cursor-1][2]}` : 'Before the first report',fog,17,'end') +
      // Cutaway cabinet and open door
      path('M28 193H492 M61 192v-7m132 7v-7m132 7v-7m123 7v-7') +
      path('M47 56l17-11h158l-16 11Z',edge,2,'#41596a') +
      path('M206 56l16-11v132l-16 10Z',edge,2,panel) +
      box(47,56,159,131,cabinet ? '#594637' : panel,edge,3) +
      box(56,65,141,113,cabinet ? '#433c36' : ink,edge,2) +
      box(58,145,137,31,shelf ? '#754c2d' : 'none',shelf ? gold : 'none',1) +
      path('M56 103H197 M56 143H197',edge,4) +
      box(65,79,53,21,'#40576b') + path('M84 85h15',fog) +
      box(124,73,63,27,'#546779') + path('M147 80h17',fog) +
      path('M72 139v-23h12v23m5 0v-27h13v27m6-23 10 22 10-4-10-22Z',rim,2,panel) +
      path('M206 56l45 16v125l-45-10Z',edge,2,'#354d60') + path('M238 125v17',fog,3) +
      (shelf ? label(126,167,'03',gold) : '') +
      // Backpack, top handle, seams, straps and zip pocket
      path('M367 70v-9q0-13 14-13h13q14 0 14 13v9',rim,7) +
      path('M332 97q-24 6-24 60v16q0 9 18 9h126q18 0 18-9v-16q0-54-24-60',rim,3,panel) +
      path('M324 172v-58q0-51 49-51h30q49 0 49 51v58q0 15-15 15h-98q-15 0-15-15Z',rim,3,'#304e5b') +
      path('M333 112q0-40 43-40h25q42 0 42 40 M341 88l-3 13',fog) +
      path('M388 86l10 10-10 10-10-10Z',mint,2,panel) +
      box(337,116,102,60,pocket ? '#70492c' : panel,pocket ? gold : rim,10) +
      path('M344 132h88m-13 0v10',pocket ? gold : fog,2) +
      label(134,216,shelf ? 'Shelf 03' : 'Cabinet',shelf || cabinet ? gold : fog) +
      label(389,216,pocket ? 'Front pocket' : 'Backpack',pocket ? gold : fog) +
      path('M44 240h432',rim,3) + path(`M44 240H${active}`,gold,3) +
      repeat(7,i => dot(44+i*72,240,i === cursor ? 9 : 5,i === cursor ? gold : ink,i <= cursor ? gold : rim) +
        label(44+i*72,272,i ? `obs${i}` : 'Start',i === cursor ? gold : fog,16))
    return {
      art, result:place ? `${locations[place]} · obs${cursor}` : 'No sighting yet',
      detail:!place ? 'The usual shelf is only a home address. Advance to the first sighting.'
        : `${at + 1 === cursor ? 'Head report' : 'Stand report only. Head last logged'} at obs${at + 1}. ` +
          (cabinet ? 'The broader cabinet report replaces the old shelf.' :
            shelf ? 'The first sighting names a shelf inside the cabinet.' :
            'The pocket is the last reported location. Each trip leg needs its own check.'),
      actions:[action('next','Next report',cursor === reports.length),action('prev','Earlier',!cursor),
        action('last','Latest',cursor >= reports.length - 1)]
    }
  }
}


// Each row encodes a visible band, bent plug and side tag. C05/C06 are twins.
const cables = ['110','101','100','010','000','000']
const clues = ['Has a band?', 'Bent plug?', 'Has a tag?']
function shortlist(answers) {
  const ids = cables.map((_,i) => i).filter(i =>
    answers.every(([k,v]) => v === '?' || cables[i][k] === v))
  // With equal prior weights, the most balanced split maximizes binary information gain.
  const splits = clues.flatMap((question,k) => {
    if (answers.some(([used]) => k === used)) return []
    const yes = ids.filter(i => cables[i][k] === '1').length
    const score = Math.min(yes, ids.length - yes)
    return score ? [{k,question,yes,score}] : []
  })
  return {ids, best:splits.sort((a,b) => b.score - a.score)[0]}
}
function coil(i,active) {
  const [band,bend,tag] = cables[i].split('')
  const c = active ? mint : rim
  const x = 21 + (i%3)*162, y = 52 + Math.floor(i/3)*112
  return `<g transform="translate(${x} ${y})">` +
    box(0,0,154,101,active ? panel : ink,active ? rim : 'none',12) +
    path('M24 55v-9q0-27 28-27h23a23 23 0 0 1 0 46H53a17 17 0 0 1 0-34h20a11 11 0 0 1 0 22H53q-6 0-6-6t6-6h62',c,4) +
    box(18,54,12,15,c) + box(20,69,8,7,c) +
    (bend === '1' ? path('M113 41h13v12',c,10) + box(122,57,8,7,c) : box(111,35,18,12,c) + box(129,37,8,8,c)) +
    (band === '1' ? box(58,13,12,24,active ? gold : rim,ink,3) : '') +
    (tag === '1' ? path('M97 53l18 7-6 14-18-7Z',ink,2,active ? gold : rim) : '') +
    label(77,91,`C0${i+1}`,active ? paper : fog) + (active ? '' : path('M53 85h48',coral,2)) + '</g>'
}
const cable = {
  id:'02',title:'Cable twins',question:'Which visible clue narrows the shortlist most?',
  limit:'Clues can be missing or wrong. Check the physical label before choosing.',
  initial:{answers:[]},
  step({answers},id) {
    const {best} = shortlist(answers)
    if (id === 'again') return {answers:[]}
    if (id === 'back') return {answers:answers.slice(0,-1)}
    const value = {yes:'1',no:'0',skip:'?'}[id]
    return {answers:best && value ? [...answers,[best.k,value]] : answers.slice()}
  },
  view({answers}) {
    const {ids,best} = shortlist(answers)
    const summary = `${ids.length} left`
    const names = ids.map(i => 'C0'+(i+1)).join(', ')
    return {
      art:label(25,34,best?.question ?? 'Check labels',gold,20,'start') +
        label(493,34,best ? `Yes  ${best.yes}    /    No  ${ids.length-best.yes}` : summary,mint,18,'end') +
        repeat(cables.length,i => coil(i,ids.includes(i))),
      result:best ? `${summary} · ${best.question}` : ids.length === 1 ? `Check ${names}` : `${summary} · Unresolved`,
      detail:best ? `Yes leaves ${best.yes}, no leaves ${ids.length-best.yes}. Skip keeps both groups. Candidates · ${names}.`
        : `${names}. ` + (ids.length === 1 ? 'One candidate fits your answers. Verify its ID.' : 'No remaining clue separates these. Read the IDs or revisit an answer.'),
      actions:best ? [action('yes','Yes'),action('no','No'),action('skip','Skip clue')]
        : [action('back','Revisit clue'),action('again','Start over')]
    }
  }
}

// Reordering happens within one trip phase only. Each tray switch closes the previous tray.
const phases = ['ABACBC','ABCABC']
function trayRow(order,grouped,phase) {
  const series = grouped ? [...order].sort().join('') : order
  const runs = series.match(/(.)\1*/g)
  const color = grouped ? mint : gold
  const top = 25 + phase*127
  let i = 0
  const art = label(27,top+13,(phase ? 'Return' : 'Pick') + (grouped ? '  /  By tray' : '  /  List order'),paper,18,'start') +
    label(493,top+13,`${runs.length} openings`,color,18,'end') +
    runs.map(run => {
      const x = 26+i*79, w = 79*run.length-6
      i += run.length
      return box(x,top+28,w,76,panel,color,8) +
        box(x+ w/2 - 13,top+35,26,4,color) +
        repeat(run.length,j => {
          const cx = x+36+j*79
          return dot(cx,top+70,21,ink,rim) + label(cx,top+77,run[j],color,21)
        })
    }).join('')
  return {art,count:runs.length}
}
const trays = {
  id:'03',title:'Tray runs',question:'How often would you reopen a tray for six items?',
  limit:'Assumes one open tray and free reordering within each phase. Sorting takes time.',
  initial:{pick:false,return:false},
  step(state,id) {
    return ['pick','return'].includes(id) ? {...state,[id]:!state[id]} : {...state}
  },
  view(state) {
    const pick = trayRow(phases[0],state.pick,0), back = trayRow(phases[1],state.return,1)
    const total = pick.count + back.count
    const baseline = phases.reduce((sum,order) => sum + order.match(/(.)\1*/g).length,0)
    return {
      art:pick.art + path('M26 142H494') + back.art,
      result:`${total} openings · ${baseline-total} saved`,
      detail:`Each frame is one opening. Pick uses ${pick.count} and return uses ${back.count}. List order (${phases.join(' / ')}) takes ${baseline} in total. Trays close between phases.`,
      actions:[action('pick',state.pick ? 'Unsort pick' : 'Group pick'),action('return',state.return ? 'Unsort return' : 'Group return')]
    }
  }
}


// A completed compartment records effort only. Ties follow display order.
const zones = ['Desk','Closet','Bench']
const sizes = [4,6,3]
function drawers(i,checked,next) {
  const x = 25 + i*160
  const h = 144 / sizes[i]
  const color = next ? gold : fog
  return label(x+75,36,zones[i],color,19) +
    box(x+4,52,142,162,panel,next ? gold : rim,6) +
    path(`M${x+15} 215v5m120-5v5`,rim,5) +
    repeat(sizes[i],j => {
      const y = 61+j*h
      const done = j < checked
      return box(x+13,y,124,h-4,done ? '#245854' : ink,'none',3) +
        path(`M${x+63} ${y+h/2-2}h24`,done ? mint : rim,3) +
        (done ? path(`M${x+23} ${y+h/2-3}l5 5 9-10`,mint,2) : '')
    }) +
    label(x+75,246,`${sizes[i]-checked} left`,color,18) +
    (next ? label(x+75,271,'Next',gold,16) : '')
}
const search = {
  id:'04',title:'Search sweep',question:'Which zone has the most unchecked drawers?',
  limit:'Drawer count ignores effort and likelihood. A completed sweep can miss an item.',
  initial:{checked:[1,2,1]},
  step({checked},id) {
    return {checked:checked.map((n,i) => {
      if (id === 'redo'+i) return 0
      return id === 'check'+i ? Math.min(n+1,sizes[i]) : n
    })}
  },
  view({checked}) {
    const left = sizes.map((n,i) => n-checked[i])
    const total = left.reduce((a,b) => a+b)
    const most = Math.max(...left), next = most ? left.indexOf(most) : -1
    const tie = left.filter(n => n === most).length > 1
    return {
      art:repeat(3,i => drawers(i,checked[i],i === next)),
      result:total ? `${zones[next]} next · ${total} left overall` : 'Sweep complete · Still unknown',
      detail:total ? `${zones[next]} has ${most} unchecked. ${tie ? 'Ties go left to right. ' : ''}Each check covers one drawer. The item’s location stays unknown.`
        : 'All listed drawers were checked. Reopen a zone for another pass or widen the search.',
      actions:zones.map((zone,i) => total ? action('check'+i,'Check '+zone,!left[i]) : action('redo'+i,'Redo '+zone))
    }
  }
}

const branches = [
  ['Desk','Left drawer'], ['Desk'], ['Bag','Side pocket']
]
const matches = (a,b) => a.every((part,i) => b[i] === part)
function sighting(x,y,source,where,color) {
  return box(x,y,172,85,panel,color,10) + label(x+86,y+22,source,color,16) +
    label(x+86,y+47,where[0],paper,20) + label(x+86,y+70,where[1] || 'No drawer given',fog,16)
}
const conflicts = {
  id:'05',title:'Split sightings',question:'Can both reports about one lens cap be true?',
  limit:'Order must be known. A shared clock time alone cannot establish a conflict.',
  initial:{b:2,parallel:true},
  step({b,parallel},id) {
    return {b:id === 'place' ? (b+1)%branches.length : b, parallel:id === 'order' ? !parallel : parallel}
  },
  view({b,parallel}) {
    const aPlace = branches[0], bPlace = branches[b]
    const compatible = matches(aPlace,bPlace) || matches(bPlace,aPlace)
    const conflict = parallel && !compatible
    const color = conflict ? coral : mint
    const status = !parallel ? 'Later report' : conflict ? 'Conflict' : b === 0 ? 'Same place' : 'Compatible'
    const art = label(260,33,parallel ? 'Same moment  /  independent reports' : 'Known order  /  A then B',fog,18) +
      label(260,77,'Lens cap',paper,19) +
      (parallel ? path('M260 87v10H134v18m126-18h126v18 M128 109l6 6 6-6m240 0 6 6 6-6',gold,3) :
        path('M260 87v10H134v18m-6-6 6 6 6-6M222 157h75m-8-8 8 8-8 8',gold,3)) +
      sighting(48,118,'Report A',aPlace,gold) + sighting(300,118,'Report B',bPlace,color) +
      (parallel ? path('M134 204v17h252v-17M260 221v12',color) : path('M386 204v17H260v12',color)) +
      box(163,232,194,42,ink,color,21) + label(260,260,status,color,19)
    return {
      art,result:parallel ? (conflict ? 'Conflict · Keep both' : status+' · Keep both') : `B later · ${bPlace.at(-1)}`,
      detail:parallel ? (conflict ? 'Desk and bag are separate here. Hold both reports for review. Neither wins by arrival order.'
        : b === 0 ? 'Both reports name the same drawer. Agreement still needs a physical check.'
          : 'The left drawer is inside the desk. B names only the desk, so the reports can coexist.')
        : `A names the left drawer. B later names ${bPlace.length === 1 ? 'only the desk, replacing drawer precision' : 'the '+bPlace[1].toLowerCase()}. Keep A in history.`,
      actions:[action('place','Change B'), action('order',parallel ? 'Make B later' : 'Same moment')]
    }
  }
}

export default [replay,cable,trays,search,conflicts]
