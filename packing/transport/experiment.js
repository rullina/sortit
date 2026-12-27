'use strict';
(()=>{
 const lab=$('#lab'),mass=$('#labMass'),offset=$('#labOffset'),scrub=$('#labTime'),play=$('#labPlay');
 $('#labBrand').innerHTML=$('.brand').innerHTML;
 let rig,frame=0,run=false,t=0,mode='flat',protection='wrapped',view='cut',prior;
 const num=(x,d=1)=>x.toFixed(d).replace('.',','),ease=x=>x*x*(3-2*x);
 const fmt=x=>x===0?'0':num(x,Math.abs(x)<1?2:1);
 const text=(id,str)=>$('#'+id).textContent=str;
 function render(){
  const wheel=mode==='wheel',bare=protection==='none',weight=+mass.value,dx=+offset.value;
  const lift=5*(1-ease(Math.min(1,t/.24))),kg=weight*ease(Math.max(0,t-.24)/.76);
  const p={kg,mode,protection,offset:dx};
  const r=solveBench(p),contact=r.clearance<=0&&!bare;
  rig.update(p,r,lift);
  scrub.value=Math.round(t*1000);
  text('labKg',weight+' кг');text('labCm',dx?(dx>0?'+':'')+String(dx).replace('.',',')+' см':'По центру');
  text('applied',fmt(r.force)+' Н');text('labArea',r.area+' см² опоры');
  text('labLabel',r.stopped?'Опыт остановлен':lift>0?'До касания':fmt(r.force)+' Н  ↓');
  text('labIndent',num(r.drop,1)+' см');text('labPressure',fmt(r.pressure)+' кПа');
  $('#caseReport').classList.toggle('alert',r.stopped||r.force>0&&(contact||bare&&r.caseForce>0));
  const title=r.stopped?'Предел модели колеса':!r.force?'Нагрузки пока нет':!r.caseForce?'Опора за краем камеры':bare?'Нагрузка прямо на технику':contact?'Возможен контакт с камерой':'Зазор под крышкой '+num(r.clearance*10)+' мм';
  text('labVerdict',title);
  text('labExplain',r.stopped?'Опускается уже сам корпус чемодана. Опыт остановлен перед вторым касанием при '+fmt(r.force)+' Н. Полная масса не приложена.':!r.force?'После касания вес чемодана постепенно передаётся на вещи.':!r.caseForce?'По модели вес приходится на соседнюю одежду. Боковое смещение вещей не учтено.':
  bare?'На область камеры приходится '+fmt(r.caseForce)+' Н. Сверху только одежда. Повреждения оптики модель не рассчитывает.':
  'На кейс приходится '+fmt(r.caseForce)+' Н. Прогиб крышки '+num(r.deflection*10)+' мм.'+(contact?' Зазор 6 мм исчерпан. Штриховка отмечает крышку. Дальше расчёт условный.':' Нагрузка на объектив не измерена.'));
  text('labCaption',(wheel?'Весь вес на одном колесе. ':'Вес распределён по площади опоры. ')+(bare?'Без жёсткой защиты. ':protection==='wrapped'?'Свитшот вокруг кейса. ':'Вместо обёртки сверху добавлена одежда. ')+'Свойства материалов условные. Опыт не подтверждает безопасность.');
  rig.draw()
 }
 function label(){
  play.innerHTML=ico(run?'pause':t===1?'reset':'play')+(run?'Пауза':t===1?'Повторить':t?'Продолжить':'Поставить')
 }
 function pause(){cancelAnimationFrame(frame);run=false;label()}
 function animate(){
  pause();if(t===1)t=0;
  run=true;label();let last;
  const tick=now=>{
    if(!run)return;
    if(last)t=Math.min(1,t+Math.min(105,now-last)/3200);last=now;
    render();
    if(t<1)frame=requestAnimationFrame(tick);else pause()
  };
  frame=requestAnimationFrame(tick)
 }
 function open(){
  if(!lab.hidden)return;
  if(details==='stress')ride.pause();prior=document.activeElement;stop();if(details==='list')syncTimeline();
  lab.hidden=false;document.querySelector('body>header').inert=$('main').inert=true;
  document.body.style.overflow='hidden';
  if(!rig)rig=buildExperiment($('#experiment'));
  if(prior?.tagName==='BUTTON')$('#labExit').focus({preventScroll:true});
  if(!t&&!matchMedia('(prefers-reduced-motion: reduce)').matches)animate();
  else {if(!t)t=1;render();label()}
 }
 function close(){
  pause();lab.hidden=true;document.querySelector('body>header').inert=$('main').inert=false;
  document.body.style.overflow='';prior?.focus({preventScroll:true})
 }
 function explain(){
   pause();
   showDialog('Как устроен опыт',
    '<p>Используется одна демонстрационная укладка размером 48 × 30 × 19 см. Изменения в основном планировщике на этот опыт не влияют. В режиме «Камера» видно сечение ткани и крышки по центру. Передние части скрыты, расчёт сохраняется.</p>'+
    '<h3>Что сминается</h3><p>Чемодан медленно опускается на ткань. Вес равен массе, умноженной на 9,81 м/с². Среднее наружное давление равно силе, делённой на площадь опоры. Для дна это до 36 × 24 см, для колеса — 5 × 4 см. Чемодан остаётся горизонтальным даже при смещении. Вся нагрузка передаётся через выбранную опору. При глубине вмятины 9,6 см расчёт для колеса останавливается перед касанием корпуса.</p>'+
    '<p>Две области под опорой сжимаются на одну глубину. Нагрузка делится между одеждой и участком с камерой. Чем плотнее сжата ткань, тем труднее сжать её дальше. Форма складок показана схематично.</p>'+
    '<h3>Что происходит с камерой</h3><p>Жёсткий кейс 18 × 15 × 12 см опирается на дно или на слой свитшота толщиной 2 см. В варианте с обёрткой нагрузка условно распространяется на 2 см в стороны. Без кейса корпус остаётся жёстким. Количество одежды сверху подобрано так, чтобы высота всех укладок совпадала.</p>'+
    '<p>Крышка прогибается сильнее вдали от края. При прогибе от 6 мм модель отмечает возможный контакт с техникой. После этого она не вычисляет силы внутри. При сходе колеса с края кейса расчёт может измениться скачком.</p>'+
    '<h3>Пределы модели</h3><p>Значения жёсткости, распределение давления и зазор условные. Нет испытаний конкретного кейса или ткани. Не учитываются удары, скольжение, опрокидывание, остаточные вмятины и поломки. Перемотка возвращает предыдущий шаг расчёта.</p>',
    '<div class="grow"></div><button class="primary" type="button" data-do="close">Понятно</button>')
 }
 $('#labLaunch').onclick=open;$('#labExit').onclick=close;$('#labInfo').onclick=$('#labWhy').onclick=explain;
 document.addEventListener('click',e=>{if(e.target.closest('[data-lab]'))open()});
 document.addEventListener('keydown',e=>{if(!lab.hidden&&e.key==='Escape'&&!modal.open){e.stopImmediatePropagation();close()}},true);
 play.onclick=()=>run?pause():animate();
 $('#labReset').onclick=()=>{t=0;pause();render()};
 scrub.oninput=()=>{t=+scrub.value/1000;pause();render()};
 mass.oninput=offset.oninput=()=>{if(run||t<.25)t=1;pause();render()};
 for(const id of ['angles','surface','guard'])$('#'+id).onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   for(const a of b.parentNode.children)a.setAttribute('aria-pressed',String(a===b));
   const v=b.dataset.lv;
   if(id==='angles'){view=v;rig.angle(v);render();return}
   if(id==='surface')mode=v;else protection=v;
   if(run||t<.25)t=1;pause();render()
 };
 $('#labHome').onclick=()=>{rig.angle(view);render()};
 $('#labPlus').onclick=()=>rig.magnify(1.2);$('#labMinus').onclick=()=>rig.magnify(1/1.2);
 if(lab.hasAttribute('data-start')||location.hash==='#lab')requestAnimationFrame(open)
})();
