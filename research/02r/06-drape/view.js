'use strict'

const find = selector => document.querySelector(selector)
const cards = [...document.querySelectorAll('article')]
const buttons = [...document.querySelectorAll('[data-turn]')]
const slider = find('#time'), play = find('#play'), statusLine = find('#status')
const colours = ['#ffc085','#9de0d3']
let results, turn = 2, frame = 165, animation = 0

function diagram(canvas, run, index) {
  const c = canvas.getContext('2d'), f = run.frames[frame]
  const project = (x,y,z) => [129 + 22*x + 7*z, 429 - 19.3*y - 4*z]
  const path = (points, fill, stroke, w = 1) => {
    c.beginPath()
    for (const [x,y] of points) c.lineTo(x,y)
    if (fill) { c.closePath(); c.fillStyle = fill; c.fill() }
    if (stroke) { c.lineWidth = w; c.strokeStyle = stroke; c.stroke() }
  }
  const dot = (p, r, colour) => {
    c.fillStyle = colour
    c.beginPath()
    c.arc(...p,r,0,Math.PI*2)
    c.fill()
  }
  const rect = (x,y,z,w,h,d) => {
    const p = (a,b,e) => project(x+w*a,y+h*b,z+d*e)
    return [[p(0,0,0),p(1,0,0),p(1,0,1),p(0,0,1)],
      [p(0,1,0),p(1,1,0),p(1,1,1),p(0,1,1)],
      [p(0,0,0),p(1,0,0),p(1,1,0),p(0,1,0)],
      [p(1,0,0),p(1,0,1),p(1,1,1),p(1,1,0)]]
  }
  c.clearRect(0,0,1000,490)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  const walls = rect(0,0,0,29,19,14)
  const outline = [walls[2][0],walls[2][1],walls[0][2],walls[1][2],walls[1][3],walls[1][0]]
  path(outline,'#171721c0','#ffe6c43b',4)
  path(walls[0],'#87757744','#ffe6c433')
  for (let x = 1; x < 29; x += 2) {
    path([project(x,0,0),project(x,0,14),project(x,19,14)],null,'#fff3e914',1.5)
  }
  for (let y = 0; y <= 19; y += 2) path([project(0,y,14),project(29,y,14)],null,'#fff3e914',1.5)
  const block = rect(6,0,2,8,6,10)
  path(block[1],'#898698','#c0bcca',2)
  path(block[3],'#484859','#888294',2)
  path(block[2],'#646275','#aba6b6',2)
  for (const x of [6.8,12.5]) {
    path(rect(x,0,2,.7,6,10)[1],'#515062')
    path(rect(x,0,2,.7,6,10)[2],'#424354')
  }
  c.font = 'bold 19px sans-serif'
  c.textAlign = 'center'
  c.fillStyle = '#fbf4ed'
  c.fillText('FIXED', ...project(10,2.65,2))

  const n = run.nx*2
  const node = (u,k) => {
    const j = 3*(k*n + u)
    return project(f[j],f[j+1],f[j+2])
  }
  const mix = (a,b,t) => a.map((x,i) => x + (b[i]-x)*t)
  const tiles = []
  for (let k=0; k<run.nz-1; k++) for (let u=0; u<n-1; u++) {
    const points = [node(u,k),node(u+1,k),node(u+1,k+1),node(u,k+1)]
    const z = [0,1,n,n+1].reduce((s,j) => s + f[(k*n+u+j)*3+2],0)
    tiles.push({ points, z, u })
  }
  for (const {points,z,u} of tiles.sort((a,b) => b.z-a.z)) {
    const [a,b,d,e] = points
    const shine = Math.min(1,Math.abs(a[0]-b[0])/53)
    const light = 44 + 18*shine + (u<run.nx?6:0) - z/6
    const tone = 'hsl(' + (index?169:28) + ' ' + (index?41:76) + '% ' + light + '%)'
    path(points,tone,tone,9)
    path([...points,a],null,'#271a294a',2)
    for (let j=1; j<8; j++) {
      path([mix(a,b,j/8),mix(e,d,j/8)],null,'#fff9eb35',1.4)
      path([mix(a,e,j/8),mix(b,d,j/8)],null,'#3218232e',1)
    }
  }
  for (const u of [0,n-1]) {
    const edge = Array.from({length:run.nz},(_,k)=>node(u,k))
    path(edge,null,'#23212b',8)
    path(edge,null,'#fff4d8',3)
    for (const p of edge) {dot(p,6,'#262231'); dot(p,4,'#fff4d8')}
  }
  path([...walls[2],walls[2][0]],null,'#ffeedc66',3)
  path([...walls[3],walls[3][0]],null,'#ffeedc52',2)
  for (const p of walls[2]) dot(p,5,'#ded0c1')
}

function plot() {
  const ctx = find('#chart').getContext('2d')
  ctx.clearRect(0,0,1680,100)
  const peak = Math.max(20,...results.flatMap(runs => runs[turn].series.map(p => p.gap)))
  for (const [i, runs] of results.entries()) {
    ctx.strokeStyle = colours[i]
    ctx.setLineDash(i ? [12,5] : [])
    ctx.lineWidth = 4
    ctx.beginPath()
    runs[turn].series.forEach(({gap},j) => ctx.lineTo(15+10*j,98-gap*95/peak))
    ctx.stroke()
  }
}

function draw() {
  slider.value = frame
  const time = (frame/50).toFixed(2)+' s'
  slider.setAttribute('aria-valuetext',time)
  find('#clock').textContent = time
  cards.forEach((card,i) => {
    const run = results[i][turn], point = run.series[frame], score = run.score
    diagram(card.querySelector('canvas'),run,i)
    const fields = card.querySelectorAll('strong')
    fields[0].textContent = point.gap.toFixed(2)+' cm'
    fields[1].textContent = point.drift.toFixed(2)+' cm'
    fields[2].textContent = Math.round(score.bare * score.patches)+' / '+score.patches
  })
}

function pause() {
  cancelAnimationFrame(animation)
  animation = 0
  play.textContent = frame === 165 ? 'Replay' : 'Play'
}

function select(i) {
  frame = 165
  pause()
  turn = i
  buttons.forEach((button,j) => button.setAttribute('aria-pressed',String(i===j)))
  plot()
  draw()
  const [a,b] = results.map(runs => runs[i].series.at(-1).gap.toFixed(2))
  statusLine.textContent = buttons[i].textContent+'  ·  Final edge gaps are '+a+' cm for A and '+b+' cm for B. '+
    (i >= 2 ? 'Reverse the half-turn to compare.' : 'Try the opposite quarter-turn.')
}

function enable(on) {
  document.querySelectorAll('button,input').forEach(button => { button.disabled = !on })
}

function fail(message) {
  pause()
  enable(false)
  statusLine.textContent = 'Comparison unavailable. '+message
}

enable(false)
try {
  const worker = new Worker('worker.js')
  worker.onerror = () => fail('Check that the repository is served from a local HTTP root.')
  worker.onmessage = ({data}) => {
    if (data.error) return fail(data.error)
    results = data.results
    select(2)
    enable(true)
  }
} catch (error) { fail(error.message) }

buttons.forEach((button,i) => button.onclick = () => select(i))
find('#reset').onclick = () => select(2)
slider.oninput = () => {
  frame = Number(slider.value)
  pause()
  draw()
}
play.onclick = () => {
  if (animation) return pause()
  if (frame === 165) frame = 0
  const start = performance.now() - frame * 20
  play.textContent = 'Pause'
  function tick(now) {
    frame = Math.max(0, Math.min(165,Math.floor((now-start)/20)))
    draw()
    if (frame === 165) return pause()
    animation = requestAnimationFrame(tick)
  }
  animation = requestAnimationFrame(tick)
}
