'use strict';
function pluralPlan(n){return n%10===1&&n%100!==11?'укладка':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'укладки':'укладок'}
const ride=(()=>{
 const faces={top:'Верх',bottom:'Дно',left:'Слева',right:'Справа',front:'Спереди',back:'Сзади'};
 const acts={press:'Сжатие',drop:'Падение'},label={top:'верх',bottom:'дно',left:'левый бок',right:'правый бок',front:'передняя стенка',back:'задняя стенка'};
 const player=$('#testPlayer'),hint=$('#testLegend'),section=$('#scene');
 const num=(x,n=1)=>Number(x||0).toFixed(n).replace('.',',');
 const mass=()=>config.loadKg??20, fall=()=>config.dropCm??60;
 let choice=0,test,progress=1,raf=0,active=false,prevMode,focus=null,folds=[];
 const option=()=>layout.transport.options[choice];
 function worst(o){return o.tests.reduce((a,b)=>b.score>a.score?b:a)}
 const which=(face,type)=>option().tests.find(t=>t.type===type&&t.face===face);
 function tabs(on){
   $('#testTab').setAttribute('aria-pressed',String(on));$('#packTab').setAttribute('aria-pressed',String(!on));
   section.classList.toggle('testing',on);player.hidden=hint.hidden=$('#shiftStats').hidden=!on;
   rail.classList.toggle('diagnostic',on)
 }
 function pause(){active=false;cancelAnimationFrame(raf);updatePlayer()}
 function updatePlayer(){
  const btn=$('#tripPlay');if(!btn||!test)return;
  btn.innerHTML=ico(active?'pause':progress===1?'reset':'play')+(active?'Пауза':progress===1?'Повторить':progress>0?'Продолжить':'Запустить');
  $('#tripTime').value=Math.round(progress*1000);
  $('#tripStep').textContent=progress===0?'Старт':progress<.20?'Поворот':progress<.54?'Перестройка':progress<.76?(test.type==='drop'?'В полёте':'До касания'):test.type==='drop'?(progress<.86?'Удар':'После удара'):'Сжатие';
  if(focus){
    const cursor=progress*folds.length,i=Math.max(0,Math.ceil(cursor)-1);
    const {before,after,axis}=folds[i].fold;
    const r=cursor-i,s=r*r*(3-2*r);
    const span=before[axis]+(after[axis]-before[axis])*s;
    $('#tripStep').textContent=Math.round(progress*100)+'%';
    $('#clothValue').textContent='XYZ'[axis]+' · '+num(before[axis])+' → '+dims(num(span));
  }
  for(const b of $$('.snapTrip'))b.setAttribute('aria-pressed',String(Math.abs(progress-Number(b.dataset.p))<.01))
 }
 function paint(){
  studio.stress(test,progress,focus);updatePlayer()
 }
 function run(){
  if(active){pause();return}
  if(progress===1)progress=0;
  active=true;let last;
  const tick=now=>{
    if(!active)return;
    if(last)progress=Math.min(1,progress+Math.min(95,now-last)/4200);
    last=now;paint();
    if(progress===1)pause();else raf=requestAnimationFrame(tick)
  };
  raf=requestAnimationFrame(tick)
 }
 function select(t,play=true){
   pause();test=t;focus=null;hint.hidden=false;
   const o=option(),obj=t.target?nameOf(t.target):'Укладка',a=t.type==='drop',max=worst(o);
   $('#title').textContent=acts[t.type]+' · '+label[t.face];
   $('#size').innerHTML=ico('back')+'К укладке';$('#size').dataset.do='tripBack';
   $('#tripSummary').innerHTML='<div class="between"><b>'+obj+'</b><span>'+(a?num(t.energyJ,2)+' Дж':num(t.forceN)+' Н')+'</span></div><p>'+(t.target==='cam'?'Снаружи кейса':t.target?'На поверхности вещи':'Оценка')+' ≈ '+num(t.pressureKPa)+' кПа · мягкий слой '+num(t.padCm)+' см.'+(t.hardId?' Рядом — '+nameOf(t.hardId).toLowerCase()+'.':'')+'</p>';
   $$('.tripCell').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.face===t.face&&b.dataset.trip===t.type)));
   $('#tripWorst').innerHTML='Макс. · '+acts[max.type].toLowerCase()+', '+label[max.face]+' '+ico('arrow');
   const m=t.motion,flipped=[...new Set(m.moves.filter(r=>r.angle).map(r=>nameOf(r.id)))],movers=[...new Set(m.moves.map(r=>nameOf(r.id)))];
   const summary=flipped.length?'Поворот на 90° · '+flipped.join(', '):movers.length?'Сдвиг · '+movers.slice(0,2).join(', ')+(movers.length>2?' и ещё '+(movers.length-2):''):'Положение сохраняется';
   $('#shiftStats').innerHTML='<div class="shiftText"><b>'+summary+'</b><small>'+(m.moved?'Сместилось '+m.moved+' из '+o.list.length+' · наибольший путь '+num(m.maxTravelCm)+' см':'Нет свободного хода в этом направлении')+'</small></div><div class="shiftBtns">'+[['До',0],['После поворота',.54],[a?'Удар':'Сжатие',a?.84:1]].map(([n,v])=>'<button data-trip="seek" class="snapTrip" data-p="'+v+'">'+n+'</button>').join('')+'</div>';
   const fabrics=[...new Set(m.moves.filter(e=>e.fold).map(e=>e.id))].sort((a,b)=>Number(b==='tee')-Number(a==='tee'));
   if(fabrics.length){
     $('#tripSummary').insertAdjacentHTML('beforeend','<div class="clothChoices">'+fabrics.map(id=>
       '<button data-trip="cloth" data-id="'+id+'">'+nameOf(id)+' ↗</button>').join('')+'</div>');
     $('.shiftBtns').insertAdjacentHTML('beforeend','<button id="clothZoom" data-trip="cloth" data-id="'+fabrics[0]+'">'+nameOf(fabrics[0])+' ↗</button>');
   }
   progress=1;paint();
   if(play&&!matchMedia('(prefers-reduced-motion: reduce)').matches)run()
 }
 function inspect(id){
   pause();
   hint.hidden=true;focus=id;folds=test.motion.moves.filter(e=>e.fold&&e.id===id);
   const phases=Array.from({length:folds.length+1},(_,i)=>'<button data-trip="seek" class="snapTrip" data-p="'+(i/folds.length)+'">'+Math.round(100*i/folds.length)+'%</button>');
   $('#shiftStats').innerHTML='<div class="shiftText"><b>'+nameOf(id)+'</b><small id="clothValue"></small></div><div class="shiftBtns">'+phases.join('')+'<button data-trip="unfocus" id="clothClose">'+ico('back')+faces[test.face]+'</button></div>';
   for(const b of $$('.clothChoices button'))b.setAttribute('aria-pressed',String(b.dataset.id===id));
   progress=1;paint();
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)run()
 }
 function outline(o){
  const colors={cam:'#77e1c4',tee:'#ffc26e',jeans:'#7897df',sweat:'#83c9bc',pouch:'#e99375',bottle:'#80bede',stripe:'#e3dece',socks:'#f3b3aa',towel:'#9dbaf1',book:'#cea3df'};
  return '<svg viewBox="0 0 '+config.W+' '+config.D+'" aria-hidden="true">'+o.list.map(v=>'<rect x="'+(v.x+.3)+'" y="'+(v.z+.3)+'" width="'+Math.max(.3,v.w-.6)+'" height="'+Math.max(.3,v.d-.6)+'" rx="1.4" fill="'+colors[v.id]+'" stroke="#18223c" stroke-width=".5"/>').join('')+'</svg>'
 }
 function draw(keep=false){
   const tr=layout.transport,o=option(),best=tr.options[0],anyCam=!!o.wrapped;
   const tag=(t)=>'<button class="tripCell" data-trip="'+t.type+'" data-face="'+t.face+'" title="'+acts[t.type]+' · '+faces[t.face]+'" aria-label="'+acts[t.type]+' · '+faces[t.face]+' · '+num(t.score)+'"><i style="width:'+Math.round(100*t.score/Math.max(.001,o.score))+'%"></i><span>'+num(t.score)+'</span></button>';
   showPileLink(o);
   const y=rail.scrollTop;
   rail.innerHTML='<div class="between"><h2>Сравнение</h2><button class="text" data-trip="about">'+ico('info')+' Как считаем</button></div>'+
    '<p class="tripLead">'+tr.count+' '+pluralPlan(tr.count)+' · по 12 проверок. Чем меньше индекс, тем ниже расчётная нагрузка.</p>'+
    '<div id="pickTrip">'+tr.options.map((v,i)=>'<button data-trip="choice" data-index="'+i+'" aria-pressed="'+(i===choice)+'">'+outline(v)+'<span>'+(i?'Вариант '+(i+1):'Выбран')+'</span><b>'+num(v.score)+'</b></button>').join('')+'</div>'+
    '<div class="tripMessage">'+(choice?'Предпросмотр · '+(o.score>best.score+.05?'индекс выше на '+num(o.score-best.score):'тот же индекс')+'. ':'')+(anyCam?'Камера в кейсе со свитшотом. Только личная переноска.':config.active.includes('cam')?'Камера вне сумки. '+(config.handling==='personal'?'Проверьте условия защиты.':'<button data-trip="personal">Пример с камерой '+ico('arrow')+'</button>'):'В расчёте только вещи в сумке.')+'</div>'+
    pileLine(tr,o)+'<div id="tripInput"><label>Груз, кг<input id="tripKg" type="number" min="1" max="35" step="1" value="'+mass()+'"></label><label>Падение, см<input id="tripCm" type="number" min="5" max="150" step="1" value="'+fall()+'"></label><button class="primary" data-trip="calc">Пересчитать</button></div>'+
    '<div class="tripMatrix"><b>Грань</b><b>Сжатие</b><b>Падение</b>'+Object.entries(faces).map(([k,name])=>'<span>'+name+'</span>'+tag(which(k,'press'))+tag(which(k,'drop'))).join('')+'</div>'+
    '<div class="tripLinks"><button data-trip="worst" id="tripWorst"></button><button data-trip="roll" id="tripRoll">Переворот</button></div><div id="tripSummary"></div>'+
    '<p class="tripFine">Штриховка показывает нагрузку. Деформация условная. Индекс не предсказывает поломку.</p>'+
    '<button data-trip="close" class="outline wide">'+ico('back')+'К выбранной укладке</button>';
   rail.scrollTop=y;
   player.innerHTML='<button class="primary" id="tripPlay" data-trip="play"></button><input type="range" min="0" max="1000" id="tripTime" aria-label="Перемотка опыта"><output id="tripStep"></output>';
   $('#tripTime').oninput=e=>{const v=Number(e.target.value);pause();progress=v/1000;paint()};
   $('#tripRoll').hidden=!o.tests.some(t=>t.motion.moved);
   studio.stress(null);studio.setBag(config,o);
   select(keep&&test?which(test.face,test.type):worst(o),!keep)
 }
 function open(){
   if(busy||!layout||details==='stress')return;
   if(!layout.list.length||!layout.transport?.options.length){notify('Сначала уложите вещи в сумку');return}
   stop();hover(null);selected=null;details='stress';choice=0;prevMode=mode;
   studio.setMode('xray');tabs(true);
   for(const s of ['#modes','#opacity','#bottom','#gesture','#altbar'])$(s).hidden=true;
   draw();if(innerWidth<821)scrollTo(0,0)
 }
 function close(){
   if(details!=='stress'||busy)return;
   pause();tabs(false);studio.stress(null);studio.setBag(config,layout);studio.setMode(prevMode);
   step=layout.list.length;back();syncModes()
 }
 function recalc(personal){
   const kg=$('#tripKg'),cm=$('#tripCm');
   for(const x of [kg,cm]){x.required=true;if(!x.reportValidity())return}
   pause();busy=true;rail.inert=true;$('#veil').hidden=false;
   const next={...config,loadKg:+kg.value,dropCm:+cm.value,handling:personal?'personal':config.handling};
   requestAnimationFrame(()=>setTimeout(async()=>{
     try{
       const result=await rankedPlan(next);
       if(!result.list.length){notify('Вариант с вещами не найден');return}
       layout=result;config=next;step=result.list.length;choice=0;draw();
       if(personal&&!layout.wrapped)notify('Кейс не удалось разместить с нужной защитой')
     }catch(e){fail(e)}finally{busy=false;rail.inert=false;$('#veil').hidden=true}
   },0))
 }
 function about(){
   pause();
   showDialog('Индекс нагрузки','<p>Для текущего набора вещей программа отбирает разные допустимые укладки. Для каждой проверяет сдавливание и падение на шесть граней. План с наименьшим худшим индексом среди равных по комплектности получает приоритет. При равенстве учитываются дополнительные критерии.</p>'+
   '<h3>Что означают числа</h3><p>В таблице — относительные индексы. За основу взято оценочное давление с поправкой на соседние твёрдые предметы. Чем оно выше, тем хуже. Это не процент поломки. Среди лучших вариантов показаны до трёх примеров с разной нагрузкой или расположением.</p>'+
   '<p>Для камеры оцениваем наружную поверхность защитного блока. Если камеры нет в сумке, сравниваем другие предметы. Не сравнивайте между собой разные наборы вещей.</p>'+
   '<h3>Как работает модель</h3><p>Сначала поворачиваем сумку и даём незакреплённым вещам сместиться под действием тяжести. Если хватает места, высокий предмет может опрокинуться на бок. Кейс камеры считается закреплённым. Для каждой грани начинаем с исходной укладки и пересчитываем соседей после поворота. Сжатие рассчитывается для параллельных опор с учётом пустот и податливости ткани. При падении потенциальная энергия предмета расходуется на условном пути торможения. Учитываются соседние вещи и толщина мягких слоёв.</p>'+
   '<p>Штриховка отличает выбранную зону от цвета вещей. Изображение показывает направление и ход опыта. Внутренние силы в камере, удары о ребро и угол, трение и поломки не измерены. Точность требует испытаний с макетом. Для точечной нагрузки колесом есть отдельный стенд.</p>',
   '<button class="primary" type="button" data-do="close">Понятно</button>')
 }
 document.addEventListener('click',e=>{
   const b=e.target.closest('[data-trip]');if(busy||!b)return;
   switch(b.dataset.trip){
    case 'open':open();break;case 'close':close();break;
    case 'calc':case 'personal':recalc(b.dataset.trip==='personal');break;
    case 'choice':pause();choice=+b.dataset.index;draw(true);break;
    case 'drop':case 'press':select(which(b.dataset.face,b.dataset.trip));break;
    case 'worst':select(worst(option()));break;
    case 'seek':pause();progress=Number(b.dataset.p);paint();break;
    case 'cloth':inspect(b.dataset.id);break;
    case 'unfocus':select(test,false);progress=.54;paint();break;
    case 'roll':select(option().tests.find(t=>t.type==='drop'&&t.face==='top'));break;
    case 'play':run();break;case 'about':about();break
   }
 });
 $('#packTab').onclick=()=>{if(busy)return;if(details==='stress')close();else if(details!=='list')back()};
 $('#testTab').onclick=open;
 $('#size').addEventListener('click',e=>{if(details==='stress'){e.stopPropagation();close()}});
 function deepLink(){if(['#tests','#roll','#cloth'].includes(location.hash))requestAnimationFrame(()=>{
   open();if(location.hash!=='#tests')$('#tripRoll')?.click();
   if(location.hash==='#cloth')$('#clothZoom')?.click()
 });
 }
 return {close,pause,open,deepLink}
})();
