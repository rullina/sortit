const $=id=>document.getElementById(id)
function group(id,fn,start=0){
 const buttons=Array.from($(id).querySelectorAll('button'))
 function select(i){buttons.forEach((b,k)=>{b.classList.toggle('on',i===k);b.setAttribute('aria-pressed',String(i===k))});fn(i)}
 buttons.forEach((b,k)=>b.onclick=()=>select(k));if(start>=0)select(start);return select
}
function queue(){
 let n=3,ar=+$('arrival').value,ser=+$('service').value
 $('an').textContent=ar;$('sn').textContent=ser
 const series=Array.from({length:7},()=>n=Math.max(0,n+ar-ser))
 $('queue').innerHTML=series.map((v,i)=>'<div style="height:'+v/Math.max(6,...series)*90+'%;background:'+(v>6?'#ff8a59':'#91c8ac')+'"><span>'+v+'</span><i>Д'+(i+1)+'</i></div>').join('')
 $('result').innerHTML='<b>Остаток к концу недели — '+n+'.</b> '+(n>6?'Вне лотка — '+(n-6)+'.':n?'Всё помещается в лоток.':'К вечеру лоток пуст.')
}
$('arrival').oninput=$('service').oninput=queue;queue()
let log=[]
const observations=['Шкаф 01','Шкаф 01 → П03 → К07','Шкаф 01','Стойка в рюкзаке','Рюкзак → Передний карман','Начата новая сверка']
function record(){
 let loc='На стойке С01',risk=true,action='Подтвердить наличие перед выездом.',st=false
 for(let k of log){
 if(k===3){st=true;if(loc==='На стойке С01')loc='Последняя связь со стойкой'}
 if(k===5){risk=true;action='Сверить головку заново. История сохранена.';st=false}
 if([0,1,2,4].includes(k)){loc=observations[k];risk=k!==4;action=risk?'Проверить Г01 отдельно.':'Г01 подтверждена в кармане.'}
 if(k===3&&risk)action='Отметка о стойке не подтверждает Г01.'
 }
 $('where').textContent=loc;$('detail').textContent=loc==='Шкаф 01'?'Полка неизвестна. Уточнять сейчас необязательно.':loc.includes('П03')?'Полка 03 · Коробка 07':loc.includes('карман')?'Отдельно от стойки.':'Сведения последней записи.'
 $('shelf').classList.toggle('coarse',loc==='Шкаф 01')
 $('shelf').children[1].classList.toggle('hot',loc.includes('П03'))
 $('risk').textContent=action+' '+(st?'С01 в рюкзаке.':'С01 ещё не сверена.')
 $('risk').classList.toggle('good',st&&!risk)
 $('history').innerHTML=log.slice(-3).reverse().map((k,i)=>'<div>'+(log.length-i)+' · '+observations[k]+'</div>').join('')||'Исходная установка · Г01 на С01'
 $('undo').disabled=!log.length
}
group('speech',k=>{log.push(k);record()},-1)
function clearActive(){document.querySelectorAll('#speech button').forEach((b,k)=>{b.classList.toggle('on',k===log.at(-1));b.setAttribute('aria-pressed',String(k===log.at(-1)))});record()}
$('undo').onclick=()=>{log.pop();clearActive()};$('reset').onclick=()=>{log=[];clearActive()};record()
const cables=[
['К01 · HDMI','Камера А → HDMI IN карты','1,8 м · клипса на стойке → задний край стола','Сигнал А пропадёт, даже если карта останется подключена.'],
['К02 · USB-C','Карта → ПК, порт 1','1 м · лоток под столом → ПК','Захват А потеряет соединение с ПК.'],
['К03 · USB-C','Камера Б → ПК, порт 2','2 м · левая направляющая → ПК','Камера Б станет недоступна.'],
['К04 · USB-C','Коробка К07 · свободен','1,5 м · питание проверено, видео и скорость неизвестны','Ничего не отключится. Для замены К02 нужен отдельный тест.']]
let ci=0,removed=false,physical=false
function cable(){
 const c=cables[ci];$('cName').textContent=c[0];$('cInfo').innerHTML='<b>'+c[1]+'</b><p class="small">'+c[2]+'</p>'
 $('cRisk').textContent=(removed?'Сценарий изъятия. ':'')+c[3];$('take').textContent=removed?'Вернуть в схему':'Смоделировать изъятие'
 if(physical){
 const routes=['M70 60L123 60V138H211','M263 138H345V224H501','M69 261H145V196H500V245','M422 72Q448 40 471 72T520 72']
 $('net').innerHTML='<rect x="105" y="85" width="463" height="186" rx="12" fill="#e4d1b3"/><rect x="158" y="181" width="368" height="55" rx="6" fill="#b3c4b5"/><text x="180" y="171" fill="#203b35">Лоток под столом</text><rect x="381" y="20" width="181" height="77" rx="8" fill="#e9ede6"/><text x="391" y="43">К07 · запас</text>'+routes.map((d,k)=>'<path d="'+d+'" fill="none" stroke="'+(ci===k?'#e75d30':'#608a80')+'" stroke-width="'+(ci===k?7:3)+'" stroke-linejoin="round" '+(ci===k&&removed?'stroke-dasharray="9 8"':'')+'/>').join('')+[[6,37,'Кам. А'],[6,238,'Кам. Б'],[196,111,'Карта'],[486,209,'ПК']].map(([x,y,t])=>'<rect x="'+x+'" y="'+y+'" width="84" height="45" rx="8" fill="#1e3634"/><text x="'+(x+42)+'" y="'+(y+29)+'" text-anchor="middle" fill="white">'+t+'</text>').join('')+'<text x="14" y="324" font-size="15">Вид сверху · условный маршрут без масштаба</text>'
 return
 }
 let parts=[['Камера А' ,12,45],['Захват',237,45],['ПК',462,45],['Камера Б',12,184],['Резерв',237,268]]
 $('net').innerHTML=['M138 75H237','M363 75H462','M138 214H505Q525 214 525 194V105','M363 298H451'].map((d,i)=>'<path d="'+d+'" fill="none" stroke="'+(ci===i?'#e85a26':'#81a499')+'" stroke-width="'+(ci===i?7:4)+'" '+(i===3||removed&&ci===i?'stroke-dasharray="9 9"':'')+'/>').join('')+parts.map(([n,x,y])=>'<rect x="'+x+'" y="'+y+'" width="126" height="60" rx="10" fill="#1e3634"/><text x="'+(x+63)+'" y="'+(y+37)+'" text-anchor="middle" fill="white" font-weight="700" font-size="18">'+n+'</text>').join('')+[[188,59],[412,59],[296,198],[406,282]].map(([x,y],i)=>'<text text-anchor="middle" x="'+x+'" y="'+y+'" fill="'+(i===ci?'#b93c18':'#435a55')+'" font-size="16" font-weight="800">К0'+(i+1)+(i===ci&&removed?' ×':'')+'</text>').join('')
}
$('cables').innerHTML=cables.map(c=>'<button>'+c[0].slice(0,3)+'</button>').join('')
group('netMode',i=>{physical=!!i;cable()});group('cables',i=>{ci=i;removed=false;cable()},1);$('take').onclick=()=>{removed=!removed;cable()}
function timer(){
 let p=+$('channels').value,slots=Array.from({length:p},()=>[]),hours=[0,0]
 for(let [name,t,c] of [['Ф01',80,'#365e57'],['Ф02',45,'#b44924'],['Мик.',30,'#475774']]){
 if($('lamp').checked&&name==='Ф02')continue
 let k=p===2&&hours[1]<hours[0]?1:0;slots[k].push([name,t,c]);hours[k]+=t
 }
 const stop=Math.max(...hours)+15,left=120-stop,at=t=>String(16+Math.floor(t/60))+':'+String(t%60).padStart(2,'0')
 $('timechart').innerHTML=slots.map((slot,i)=>'<div class="row" style="margin-bottom:6px"><small>Канал '+(i+1)+'</small><div style="flex:1;display:flex;border-radius:7px;background:#eee;overflow:hidden">'+slot.map(([n,t,c])=>'<div style="padding:9px 0;text-align:center;background:'+c+';color:white;width:'+t/155*100+'%">'+n+' · '+t+' мин</div>').join('')+'</div><b>'+at(hours[i])+'</b></div>').join('')
 $('timing').classList.toggle('good',left>=0);$('timing').textContent='С проверкой и упаковкой (15 мин) выход в '+at(stop)+' · '+(left>=0?'запас ':'опоздание на ')+Math.abs(left)+' мин.'
}
$('channels').onchange=$('lamp').onchange=timer;timer()
function viewer(id,scene,scale,aim,az,el){
 const T=THREE,host=$(id),renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.75))
 const cv=renderer.domElement;host.prepend(cv);cv.setAttribute('aria-label','Трёхмерный обзор')
 const camera=new T.OrthographicCamera(-1,1,1,-1,.01,600)
 const light=new T.DirectionalLight(0xfff2de,2.25);light.position.set(3,7,5);scene.add(light,new T.HemisphereLight(0xfff9ed,0xdfe0d7,1.95))
 const focus=new T.Vector3(...aim);let span=scale
 const draw=()=>{
 if(!cv.clientWidth||!cv.clientHeight)return
 const aspect=cv.clientWidth/cv.clientHeight,h=span/2
 camera.left=-h*aspect;camera.right=h*aspect;camera.top=h;camera.bottom=-h;camera.updateProjectionMatrix()
 camera.position.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(scale*2.3).add(focus)
 camera.lookAt(focus);renderer.render(scene,camera)}
 function resize(){renderer.setSize(cv.clientWidth,cv.clientHeight,false);draw()}
 let drag=null
 cv.onpointerdown=e=>{drag=[e.clientX,e.clientY];cv.setPointerCapture(e.pointerId)}
 cv.onpointermove=e=>{if(!drag)return;let dx=e.clientX-drag[0],dy=e.clientY-drag[1];drag=[e.clientX,e.clientY]
 if(e.shiftKey){focus.addScaledVector(new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0),-dx*span/cv.clientHeight);focus.addScaledVector(new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1),dy*span/cv.clientHeight)}
 else{az-=dx*.009;el=Math.max(.02,Math.min(1.569,el+dy*.008))}
 draw()}
 cv.onlostpointercapture=cv.onpointerup=cv.onpointercancel=()=>drag=null
 cv.addEventListener('wheel',e=>{e.preventDefault();span=Math.min(scale*1.8,Math.max(scale*.14,span*Math.exp(e.deltaY*.001)));draw()},{passive:false})
 new ResizeObserver(resize).observe(cv);resize()
 return {cv,draw,set(a,e,sp,target=aim){az=a;el=e;span=sp;focus.set(...target);resize()}}
}
let roomViewer
group('camButtons',i=>{
 try{
 if(i>0&&!roomViewer)roomViewer=viewer('room',studio(THREE),5.6,[0,1.08,0],.61,.51)
 if(roomViewer){roomViewer.cv.classList.toggle('hide',!i);if(i)roomViewer.set(...[null,[.61,.51,5.65],[0,1.565,4.8,[0,.4,0]],[1.23,.19,2.68,[-1.94,1.08,.91]],[.18,.42,3,[.24,1.06,-1.16]],[.64,.24,2.38,[1.86,.94,.39]]][i])}
 document.querySelectorAll('#room img,#room .pin').forEach(n=>n.classList.toggle('hide',!!i))
 }catch(e){$('cameraTip').textContent='WebGL недоступен. Показан статичный рендер.'}
})
group('minutes',i=>{
 const tasks=[['Убери предметы с прохода и освободи одну часть стола.','Убери важную мелочь в подписанный отсек.'],['Отнеси бельё и посуду, верни один комплект.','Протри доступную рабочую поверхность. Проверь лоток.'],['Сверь один ящик и закрепи за потеряшками место.','Убери пыль на открытых полках, пропылесось участок пола.']]
 $('tasks').innerHTML=tasks.slice(0,i+1).map((list,k)=>'<div class="line"><b>'+['Первые 2 минуты','Ещё 8 минут','Ещё 15 минут'][k]+'</b><br>'+list.join(' ')+'</div>').join('')
},1)
group('tread',i=>$('tm').textContent=['Сначала найти модель, ревизию и инструкцию. Пока тип пары «дека и полотно» не подтверждён, не назначать смазку. Записать дату осмотра, известную наработку и симптомы.','Только если руководство подтверждает этот регламент Horizon. Для описанной силиконовой поверхности ориентир — 150 миль (≈241 км) или 3 месяца. Применимость, средство и интервал проверяются по конкретной модели.','Для описанной Horizon вощёной деки и ленты производитель запрещает добавлять смазку на всём сроке службы. Осмотр и очистка по руководству остаются.'][i])
const dialog=$('zoom')
document.querySelectorAll('figure img').forEach(img=>{
 img.tabIndex=0;img.setAttribute('role','button')
 img.onclick=()=>{dialog.children[0].src=img.src;dialog.children[0].alt=img.alt;dialog.showModal()}
 img.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();img.click()}}
})
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
function mark(){
 const a=Array.from(document.querySelectorAll('main section')).filter(v=>v.getBoundingClientRect().top<155).at(-1)
 document.querySelectorAll('nav a:not(.brand)').forEach(i=>i.classList.toggle('active',!!a&&i.hash==='#'+a.id))
}
window.addEventListener('scroll',mark);mark()
