function solve(profile,head,extra){
 const rows=profile===2?3:2,H=rows*18,entry=profile===1?22:24,limit=rows===3?8:6.5
 const modules=[
 ['Камера в защите',23,17,10,1.85,'#ff743c','Вставку у спины зафиксировать в собственной ячейке.'],
 ['Свет',20,13,7,1.1,'#72b8b3','Свет в чехле. Проверь защиту кнопок и рассеивателя.'],
 ['Одежда',22,17,10,.6,'#bca0dc','Мягкий пакет одежды. Не опирай на него технику.'],
 ['Звук',17,10,6,.42,'#f4c55f','Пересчитать оба передатчика, приёмник и переходник.']]
 if(extra)modules.push(['Второй свет',20,13,7,1.1,'#c2d87a','Запасной свет в защитном чехле.'])
 const outer=[['Стойка',7,34,7,.78,'#9bbcdf','Сложенная стойка в боковом кармане. Затянуть фиксирующий ремень.',16,17,-4.5,'боковой карман']]
 if(head)outer.push(['Головка',10,10,6,.23,'#fd9dba','Головка Г01 в мешочке. Проверить молнию переднего кармана.',0,12,15,'передний карман'])
 for(const a of outer){
  const bounds=a[0]==='Стойка'?[7.8,34.5,8]:[15,14,7]
  if(bounds.some((b,k)=>a[k+1]>b))throw Error('Pocket limit exceeded')
 }
 const slots=[]
 for(let z of [-5.5,5.5])for(let j=0;j<rows;j++)slots.push([0,9+18*j,z,(z<0?'у спины':'снаружи')+', ярус '+(j+1)])
 let best=null,num=0,tried=0
 function visit(i,used,items){
 if(i===modules.length){
 tried++
 const all=[...items,...outer],mass=all.reduce((a,v)=>a+v[4],0)
 if(mass>limit)return
 const moment=axis=>all.reduce((a,v)=>a+v[4]*v[axis],0)
 const score=[modules.length-items.length,all.reduce((a,v)=>a+Math.round(v[4]*1000)*(v[9]+11),0),Math.abs(all.reduce((a,v)=>a+Math.round(v[4]*1000)*(v[8]-H/2),0))]
 if(!score[0])num++
 if(!best||score[0]<best.score[0]||score[0]===best.score[0]&&(score[1]<best.score[1]||score[1]===best.score[1]&&score[2]<best.score[2])){
 best={items:all.sort((a,b)=>a[7]!==0?1:b[7]!==0?-1:a[9]-b[9]||a[8]-b[8]),score,mass,cg:[7,8,9].map(k=>moment(k)/mass)}
 }return}
 let v=modules[i]
 if(v[1]<=entry&&v[2]<=18&&v[3]<=11)slots.forEach((s,j)=>{
 if(used.includes(j)||i===0&&(s[2]>0||s[1]<18))return
 visit(i+1,[...used,j],[...items,[...v,...s]])
 })
 if(i!==0||v[1]>entry)visit(i+1,used,items)
 }
 visit(0,[],[])
 return {...best,H,entry,limit,rows,num,tried,missing:modules.filter(m=>!best.items.some(x=>x[0]===m[0])).map(m=>m[0])}
}
if(typeof module!=='undefined')module.exports={solve}
else {
const T=THREE,world=new T.Scene(),rootPack=new T.Group();world.add(rootPack)
let p,viewer3,spread=false,view=0
const dec=v=>v.toFixed(2).replace('.',',')
function renderBag(){
 let n=+$('layer').value
 $('step').textContent=n+' / '+p.items.length
 const m=p.items[n-1]
 $('stepinfo').textContent=n+'. '+m[6]+' '+m[1]+' × '+m[2]+' × '+m[3]+' см · '+dec(m[4])+' кг · '+m[10]+'.'
 Array.from($('legend').children).forEach((b,i)=>b.classList.toggle('on',i===n-1))
 if(!viewer3){
 $('modeText').textContent='План ячеек · WebGL недоступен'
 $('views').classList.add('hide')
 let html=''
 p.items.slice(0,n).forEach(a=>{let x=a[7]?391:a[9]>11?391:a[9]>0?225:60;let y=a[7]?130:383-a[8]*5;html+='<rect x="'+x+'" y="'+(y-26)+'" width="145" height="52" rx="6" fill="'+a[5]+'"/><text x="'+(x+72)+'" y="'+(y+4)+'" text-anchor="middle" font-size="13">'+a[0]+'</text>'})
 $('flat').innerHTML=html;return
 }
 rootPack.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose()});rootPack.clear()
 const H=p.H,mid=H/2,box=(x,y,z,w,h,d,c,alpha=1)=>{
  const geo=new T.BoxGeometry(w,h,d),g=new T.Mesh(geo,new T.MeshStandardMaterial({color:c,transparent:alpha<1,opacity:alpha,depthWrite:alpha===1,roughness:.64,side:T.DoubleSide}))
  g.position.set(x,y-mid,z);rootPack.add(g)
  const outline=new T.LineSegments(new T.EdgesGeometry(geo),new T.LineBasicMaterial({color:alpha<1?0xb2ebd9:0x203737,transparent:true,opacity:alpha<1?.56:.44}))
  outline.position.copy(g.position);rootPack.add(outline)
 }
 const tube=(pts,th,c)=>rootPack.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(([x,y,z])=>new T.Vector3(x,y-mid,z))),28,th,8),new T.MeshStandardMaterial({color:c})))
 box(0,mid,0,24,H,22,0xacd9cc,.083)
 for(let j=1;j<p.rows;j++)box(0,18*j,0,24,.15,22,0x86c2b5,.23)
 box(0,mid,0,24,H,.1,0x84b5a8,.18)
 box(16,17,-4.5,7.8,34.5,8,0xb5e3cf,.17)
 box(0,12,15,15,14,7,0xb5e3cf,.15)
 tube([[-5,H,-5],[-4,H+4,-5],[4,H+4,-5],[5,H,-5]],.66,0x8cbbaa)
 for(let side of [-1,1]){
 tube([[side*6,H-2,-11],[side*8,H-3,-17],[side*10,mid,-19],[side*9,3,-11]],1.38,0x669489)
 tube([[side*11.9,0,10.9],[side*11.9,H,10.9]],.34,0xd6d3b7)
 }
 p.items.slice(0,n).forEach((a,i)=>{
 let [label,w,h,d,m,c,tip,x,y,z]=a
 if(spread){if(x)x+=6;else z+=z>11?19:z>0?11:-7}
 box(x,y,z,w,h,d,c)
 if(label==='Камера в защите'){
  box(x,y,z+d/2+.15,12,7,.3,0x213538);box(x,y+3.5,z+d/2+.16,5,2,.32,0x213538)
  for(let [r,col] of [[2.8,0xeedab3],[2.15,0x33494b]]){let disk=new T.Mesh(new T.CircleGeometry(r,32),new T.MeshBasicMaterial({color:col}));disk.position.set(x,y-mid,z+d/2+(r>2.5?.34:.38));rootPack.add(disk)}
 }else if(label==='Стойка'){for(let y0 of [6,27])box(x,y0,z,7.2,1.8,7.2,0x253b3d)}
 else if(label==='Головка'){box(x,y+2.6,z+.1,w+.03,.67,d+.2,0x62384c)}
 else{for(let i of [-1,1])box(x+i*w*.31,y,z,.67,h+.1,d+.12,0x344e4b)}
 })
 viewer3.draw()
}
function angle(i){
 view=i;spread=i===3
 if(viewer3) viewer3.set([.69,0,1.57,1.04][i],[.36,.03,.03,.29][i],(p.H+20)*(spread?1.29:1),[2,2,spread?7:0])
 renderBag()
}
function recalc(){
 const profile=+$('bagtype').value,head=$('head').checked
 p=solve(profile,head,$('extra').checked)
 $('bagdim').textContent='Основной отсек 24 × '+p.H+' × 22 см · '+dec(24*p.H*22/1000)+' л · вход '+p.entry+' см · предел '+String(p.limit).replace('.',',')+' кг. Карманы отдельно.'
 $('bagstat').classList.toggle('good',head&&p.num>0)
 $('bagstat').textContent=(p.num?'Полных раскладок по ячейкам — '+p.num+'. ':'Вне рюкзака — '+p.missing.join(', ')+'. '+(p.entry<23?'Вставка шире проёма. ':'Нужен ещё один отсек или другая сумка. '))+(head?'':'Г01 не подтверждена. Стойка некомплектна. ')+'Внутри '+dec(p.mass)+' кг.'
 $('legend').innerHTML=p.items.map((m,i)=>'<button><span class="swatch" style="background:'+m[5]+'"></span>'+(i+1)+' · '+m[0]+'</button>').join('')
 $('pieces').textContent='Центр массы груза · '+dec(p.cg[1])+' см от дна, '+dec(p.cg[2]+11)+' см от спины, '+dec(p.cg[0])+' см вправо. Справа стойка, проверь баланс.'
 $('layer').max=p.items.length;$('layer').value=p.items.length
 Array.from($('legend').children).forEach((b,i)=>b.onclick=()=>{$('layer').value=i+1;renderBag()})
 angle(view)
}
try{viewer3=viewer('packView',world,56,[2,2,0],.69,.36)}
catch{ $('packView').insertAdjacentHTML('afterbegin','<svg viewBox="0 0 600 450" id="flat"></svg>') }
$('layer').oninput=renderBag
for(let id of ['extra','head','bagtype'])$(id).onchange=recalc
recalc();group('views',angle)
}
