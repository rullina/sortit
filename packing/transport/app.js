'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const svgPaths={
 info:'M12 16v-5m0-3.5v-.2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
 sliders:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
 cube:'M12 2 3 7v10l9 5 9-5V7L12 2m0 20V12M3 7l9 5 9-5',
 layers:'M2 7l10-5 10 5-10 5-10-5zm0 5 10 5 10-5M2 17l10 5 10-5',
 frame:'M9 3H5a2 2 0 0 0-2 2v4m12-6h4a2 2 0 0 1 2 2v4M3 15v4a2 2 0 0 0 2 2h4m12-6v4a2 2 0 0 1-2 2h-4M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 top:'M3 6h18v13H3zM8 3h8M8 22h8M9 12.5h6M12 9.5v6',
 plus:'M4 12h16M12 4v16',minus:'M4 12h16',eye:'M2 12Q12 -3 22 12 12 27 2 12zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 orbit:'M22 12a10 5 0 1 1-5-4.33M15 20a5 10 0 1 1 2-8M19 11l3 1 1-3',
 play:'M6 4l13 8-13 8z',pause:'M7 5v14M17 5v14',
 prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',close:'M6 6l12 12M6 18 18 6',
 back:'M20 12H4M11 5l-7 7 7 7',arrow:'M4 12h16m-7-7 7 7-7 7',
 down:'M6 9l6 6 6-6',edit:'M15 5l4 4M4 20l5-1L21 7a2.83 2.83 0 0 0-4-4L5 15z',
 check:'M4 12l5 5L20 6',reset:'M4 10a8 8 0 1 1 2 8M4 4v6h6',
 shirt:'M8 3l-6 4 3 5 3-2v11h8V10l3 2 3-5-6-4a4 4 0 0 1-8 0',
 scan:'M12 2v20M3 12h18M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
 hide:'M3 3l18 18M9 6q7-3 13 6l-3 4m-3 2q-8 3-14-6l3-4',
};
function ico(name){return '<svg class="ico" viewBox="0 0 24 24" fill="'+(name==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(name==='pause'?4:1.75)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+svgPaths[name]+'"/></svg>'}
$$('i[data-i]').forEach(i=>i.outerHTML=ico(i.dataset.i));
let config=structuredClone(initial),layout,studio,step=0,mode='xray',playing=false,timer,selected=null,hot=null,details='list',foldStep=0;
async function boot(){
 studio=createStudio($('#three'),{hover,select:openItem});
 layout=await rankedPlan(config);step=layout.list.length;
 studio.setBag(config,layout);$('#veil').hidden=true
}

let coverMode='wrapped';
let focusKind='',viewSolo=false,lockedTime=0;
const rail=$('#rail'), sizeLabel=$('#size'), tip=$('#tip'), modal=$('#modal');
const names={tee:'Хлопковая футболка',stripe:'Полосатая футболка',sweat:'Свитшот',towel:'Полотенце',jeans:'Джинсы',cam:'Фотоаппарат',pouch:'Косметичка',bottle:'Бутылка',socks:'Носки',book:'Блокнот'};
const formName=s=>({'Flat fold':'Плашмя','Roll':'Рулон','Compact fold':'Компактно','Folded':'Сложить','Thirds':'Втрое','Padded case':'В жёстком кейсе','Empty · capped':'Пустая, с крышкой','Zipped':'Застегнуть','Paired roll':'Свернуть парой','Flat':'Плашмя'})[s];
const nameOf=id=>names[id],sampleData=structuredClone(kit);
const getPlacement=id=>layout.list.find(o=>o.id===id);
const dims=(...a)=>a.join(' × ').replaceAll('.',',')+' см', mass=g=>g>999?(g/1000).toFixed(2)+' кг':g+' г';
const formFor=id=>getPlacement(id)?.fi??config.locks[id]??0;
const thumb=(id,fi)=>'<img class="thumb" alt="" draggable="false" src="'+studio.thumbnail(id,fi)+'">';
const found=id=>layout.list.findIndex(p=>p.id===id);
const goalNames={low:'Минимум высоты',reach:'Легко достать',smooth:'Меньше заломов'};
function picker(key,value,label,dict){
 return '<label class="picker">'+label+'<b>'+dict[value]+'</b>'+ico('down')+'<select aria-label="'+label+'" id="'+key+'">'+Object.entries(dict).map(([v,n])=>'<option value="'+v+'" '+(v===value?'selected':'')+'>'+n+'</option>').join('')+'</select></label>'
}
function stat(num,unit,label){num=String(num).replace('.',',');return '<div class="stat"><b>'+num+'<span> '+unit+'</span></b><small>'+label+'</small></div>'}
function issue(id){
 if(id==='cam'){
   if(config.handling!=='personal')return 'Камера отдельно. На сумку могут поставить другой багаж. Давление возможно с любой стороны, а прочность футляра неизвестна. Оставьте технику при себе.';
   if(!config.secured)return 'Камера отдельно. Нужен закрытый жёсткий кейс с фиксацией корпуса и объектива в отдельных мягких гнёздах.';
   if(!config.active.includes('sweat'))return 'В наборе нет свитшота для обёртки. Добавьте его или перевозите камеру отдельно.';
   if(config.locks.sweat!=null)return 'Свитшот уже сложен отдельно. Снимите ручной выбор, чтобы обернуть им кейс.';
   if(!config.wrapped)return 'Без полного покрытия свитшотом эта схема отключена. Оставьте технику при себе.';
   if(config.limit*1000<catalog.cam.g+catalog.sweat.g)return 'Кейс со свитшотом тяжелее допустимого веса.';
   return 'Для обёрнутого кейса не нашлось места с нужными зазорами. Оставьте камеру при себе.'
 }
 if(!optionsFor(config,id).length)return 'В выбранном виде вещь не проходит через проём или не помещается по высоте.';
 if(layout.mass+catalog[id].g>config.limit*1000)return 'С этой вещью будет превышен лимит веса.';
 return 'Не удалось найти место с достаточной опорой. Измените набор или размеры сумки.'
}
function itemRow(id){
 const p=getPlacement(id),i=found(id);
 return '<button class="row" data-do="item" data-v="'+id+'" data-item="'+id+'">'+thumb(id,formFor(id))+
 '<span class="itemname">'+(id==='cam'&&p?'Камера + свитшот':nameOf(id))+'<small>'+(p?(id==='cam'?'Кейс в свитшоте':formName(p.label))+(config.locks[id]!=null?' · Вручную':''):'Вне сумки')+'</small></span><span class="weight">'+(p?.g||catalog[id].g)+' г</span>'+ico('next')+'</button>'
}
function renderList(){
 const p=layout,err=p.miss.length;
 showPileLink(p.transport.options[0]);
 let top='<div class="rail-head"><div class="between"><h2>Что в сумке</h2><button class="text" data-do="items">'+ico('plus')+' Изменить</button></div><div class="stats">'+stat(p.list.length+Number(p.wrapped),'/ '+config.active.length,'В сумке')+stat((p.mass/1000).toFixed(2).replace('.',','),'кг','Вес вещей')+stat(config.H-p.peak,'см','До молнии')+'</div>';
 top+=picker('goal',config.goal,'При равной нагрузке',goalNames);
 if(config.active.includes('cam'))top+=handlingPicker()+'<button class="cameraStatus '+(getPlacement('cam')?'':'risk')+'" data-do="item" data-v="cam">'+shieldIcon+'<b>'+(getPlacement('cam')?'Защита камеры · 3 слоя':'Камера отдельно · почему?')+'</b>'+ico('next')+'</button>';
 if(config.goal==='reach'&&config.active.length)top+=picker('first',config.first,'Достать первой',Object.fromEntries(config.active.map(id=>[id,nameOf(id)])));
 if(err-Number(p.miss.includes('cam'))>0)top+='<p class="warning">'+err+' вне сумки. Выберите вещь, чтобы узнать причину.</p>';
 const list=p.miss.concat(p.list.map(o=>o.id));
 let bot='';
 if(p.main){
   const f=getPlacement(p.main),full=p.trials.filter(o=>o.miss.length===err),peak=Math.max(...full.map(o=>o.peak)),gain=peak-p.peak;
   const callout=f?(f.fi===1?'Почему футболка в рулоне?':'Как сложить футболку'):'Другие способы сложить футболку';
   bot='<div class="rail-footer"><button class="nudge" data-do="item" data-v="'+p.main+'">'+ico('shirt')+'<span><b>'+callout+'</b><small>'+(gain>0&&!err?'До '+gain+' см экономии · ':'Сравнить сгибы · ')+'Инструкция в 3D</small></span>'+ico('arrow')+'</button></div>'
 }
 if(p.transport&&p.list.length)bot='<div class="rail-footer"><button class="checkRide" data-trip="open">'+shieldIcon+'<span><b>Проверить укладку</b><small>'+p.transport.count+' '+pluralPlan(p.transport.count)+' · по 12 испытаний</small></span>'+ico('arrow')+'</button></div>';
 if(p.transport.pileUnavailable)top+=pileLine(p.transport);
 rail.innerHTML=top+'</div><div class="scrolling items">'+list.map(itemRow).join('')+'</div>'+bot;
 if($('#handling'))$('#handling').onchange=e=>{config.handling=e.target.value;repack()}; rail.querySelector('#goal').onchange=e=>{config.goal=e.target.value;repack()};
 if($('#first'))$('#first').onchange=e=>{config.first=e.target.value;repack()};
 $('#title').textContent='Дорожная сумка';sizeLabel.innerHTML=dims(config.W,config.D,config.H)+' '+ico('edit');
 sizeLabel.dataset.do='edit';$('#modes').hidden=false;$('#bottom').hidden=false;$('#opacity').hidden=false;$('#gesture').hidden=false;$('#altbar').hidden=true;
 syncTimeline()
}
function syncTimeline(){
 let n=layout.list.length;
 $('#counter').textContent=step+' / '+n;
 $('#play').disabled=!n;
 $('#play').innerHTML=ico(playing?'pause':'play')+(playing?'Пауза':step&&step<n?'Продолжить':'Как уложить');
 $('#steps').innerHTML=layout.list.map((o,i)=>'<button data-do="step" data-v="'+(i+1)+'" title="'+(i+1)+'. '+nameOf(o.id)+'" aria-label="Уложить до шага — '+nameOf(o.id)+'" class="'+(step>i?'filled':'')+'"></button>').join('');
 $('[data-do=next]').disabled=step>=n;$('[data-do=prev]').disabled=!step;
 let partial=step<n||playing||focusKind==='step',o=layout.list[step-1];
 $('#gesture').innerHTML=partial?'<b>'+(o?step+'. '+nameOf(o.id)+' · '+formName(o.label):'Пустая сумка')+'</b>':ico('orbit')+'<span>Вращайте мышью · Наведите на вещь</span>';
 $$('.row').forEach(e=>{
   let i=found(e.dataset.item);
   e.classList.toggle('curr',partial&&step>0&&i===step-1);e.classList.toggle('waiting',i>=step)
 })
}
function stop(){playing=false;clearTimeout(timer)}
function setStep(n,drop){
 hover(null);const prev=step;step=n;focusKind='step';
 studio.position(step,drop&&n>prev);syncTimeline();
 const curr=$('.row.curr');if(curr&&playing)curr.scrollIntoView({block:'nearest'});
}
function play(){
 if(playing){stop();syncTimeline();return}
 if(!layout.list.length)return;
 if(step===layout.list.length)setStep(0,false);
 playing=true;syncTimeline();
 function next(){
   if(!playing)return;
   if(step<layout.list.length){setStep(step+1,true);timer=setTimeout(next,1850)}
   else{stop();focusKind='';syncTimeline()}
 }
 timer=setTimeout(next,300)
}
function hover(id,x,y){
 if(!studio||!layout||details==='stress')return;
 if(details!=='list')id=null;
 if(id!==hot){
   hot=id;studio.mark(id||selected);
   $$('.row').forEach(e=>e.classList.toggle('hovered',e.dataset.item===id))
 }
 const p=getPlacement(id);tip.hidden=!p||x==null;
 if(!tip.hidden){
  tip.innerHTML=nameOf(id)+'<small>'+formName(p.label)+' · '+dims(p.w,p.d,p.h)+'</small>';
  tip.style.left=Math.max(8,Math.min(x+15,$('#scene').clientWidth-tip.offsetWidth-12))+'px';
  tip.style.top=Math.max(6,y-tip.offsetHeight-13)+'px'
 }
}
rail.addEventListener('pointerover',e=>{let b=e.target.closest('[data-item]');if(e.pointerType!=='touch')hover(b?.dataset.item||null)});
rail.addEventListener('pointerleave',()=>hover(null));
rail.addEventListener('focusin',e=>hover(e.target.closest('[data-item]')?.dataset.item||null));
rail.addEventListener('focusout',()=>hover(null));

function renderDetails(){
 const id=selected,c=catalog[id],p=getPlacement(id),fi=formFor(id),f=c.forms[fi],shirt=['tee','stripe'].includes(id),i=found(id);
 const below=p?layout.list.filter(a=>a.y+a.h===p.y&&cross(a,p)):[],above=p?layout.list.filter(a=>a.y>=p.y+p.h&&cross(a,p)):[];
 let content='<div class="detail scrolling"><button class="back" data-do="back">'+ico('back')+'Что в сумке</button>'+
 '<h2>'+nameOf(id)+'</h2><p class="intro">'+(id==='cam'&&!config.secured?'Пример упаковки · вне сумки':c.g+' г &nbsp;·&nbsp; '+formName(f[0])+' &nbsp;·&nbsp; '+dims(...f.slice(1,4)))+'</p>';
 if(shirt||id==='cam')content+='<button class="text sizes" data-do="measure">'+ico('edit')+(shirt?'Свои замеры':'Размеры футляра')+'</button>';
 content+='<div class="seg"><button data-do="solo" data-v="bag" '+(!p?'disabled':'')+' aria-pressed="'+!viewSolo+'">В сумке</button><button data-do="solo" data-v="solo" aria-pressed="'+viewSolo+'">Отдельно</button></div>';
 if(!p&&id!=='cam')content+='<div class="warning">'+issue(id)+'</div>';
 if(id==='cam')content+=protectionCard(p);
 if(c.forms.length>1){
   content+='<div class="between"><h3>Способ укладки</h3><button class="text" data-do="unlock" '+(config.locks[id]==null?'disabled':'')+'>'+(config.locks[id]==null?'Автовыбор':'Выбрать автоматически')+'</button></div>';
   const trials=id===layout.main?layout.trials:null;
   content+='<p>'+(trials?'Справа указана высота всей укладки.':'Выберите способ, и мы пересчитаем укладку.')+'</p>';
   content+=c.forms.map((a,j)=>{
     let r=trials?.[j],summary=r?(r.miss.length>layout.miss.length?r.miss.length+' шт.':r.peak+' см'):'';
     return '<button class="option" data-do="shape" data-v="'+j+'" aria-pressed="'+(j===fi)+'">'+thumb(id,j)+'<div class="grow"><b>'+formName(a[0])+'</b><small>'+dims(...a.slice(1,4))+'</small></div><div class="height">'+summary+(r?'<small>'+(r.miss.length>layout.miss.length?'вне сумки':'высота')+'</small>':(j===fi?ico('check'):''))+'</div></button>'
   }).join('');
   if(trials&&p){
     const choices=trials.filter(r=>r.miss.length===layout.miss.length),spare=config.H-layout.peak;
     const min=Math.min(...choices.map(r=>r.peak));
     const explain=config.locks[id]!=null?'Способ выбран вручную.':config.goal==='smooth'?'Приоритет у бережной укладки.':config.goal==='reach'?'Быстрый доступ — '+nameOf(config.first).toLowerCase()+'.':min===layout.peak?'Минимальная высота в сравнении трёх способов.':'Выбран вариант с учётом нагрузки при перевозке.';
     const row=trials[fi],tie=choices.filter(t=>t.peak===layout.peak).length;
     content+='<p class="intro">'+explain+' До молнии остаётся '+spare+' см.</p>'+
      '<div class="how"><b>Что учитывается</b><p>'+(fi===1?'Рулон уменьшает число резких сгибов. Сверху на него ничего не кладём.':fi===0?'Плоская форма даёт широкую опору, но под весом соседних вещей могут остаться заломы.':'Компактный вариант занимает меньше места на дне, но добавляет поперечные сгибы.')+' '+(tie>1?'Сначала сравниваем нагрузку по шести граням. ':'')+'Минимальная опора в этой схеме — '+Math.round(row.minSupport*100)+'%. Смещение центра тяжести — '+row.offset.toFixed(1).replace('.',',')+' см.</p><button data-do="info" class="text">Метод и исследования '+ico('arrow')+'</button></div>'
   }
 }
 if(p){
  let x=p.x+p.w/2,z=p.z+p.d/2;
  const place=(z<config.D*.38?'у задней стенки':z>config.D*.62?'у передней стенки':'посередине')+' '+(x<config.W*.38?'слева':x>config.W*.62?'справа':'по центру');
  const help={
   jeans:'Совместите штанины и сложите от низа к поясу. Разгладьте выступающие швы.',
   sweat:'Загните рукава внутрь. '+(fi?'Сверните снизу, не растягивая манжеты.':'Поднимите нижний край к вороту и разровняйте ткань для устойчивой опоры.'),
   towel:fi?'Сложите вдоль, затем в плоский прямоугольник.':'Подогните края до нужной ширины и скатайте с короткой стороны.',
   cam:'Положите обёрнутый кейс на устойчивое дно. Убедитесь, что нет точечного давления и блок не скользит.',
   bottle:'Опустошите и закройте бутылку. Закрепите её, чтобы она не покатилась к технике.',
   pouch:'Изолируйте жидкости. Застегните косметичку и положите молнией вверх.',
   socks:'Сложите носки вместе и сверните от мыска. Заправьте края.',
   book:'Закройте блокнот и положите его плашмя.'
  };
  content+='<h3>Шаг '+(i+1)+' · '+place+'</h3><p>'+(p.y?'Опора — '+below.map(a=>nameOf(a.id).toLowerCase()).join(' и ')+'.':'На дно сумки.')+' Длинная сторона '+(p.w>=p.d?'вдоль широкой стенки.':'от передней стенки к задней.')+' '+(help[id]||'')+'</p>'+
    '<div class="stats">'+stat(p.x,'см','От левого края')+stat(p.z,'см','От задней стенки')+stat(p.y,'см','От дна')+'</div>'+
    '<p class="intro">Расстояния до заднего левого угла вещи. '+(above.length?'Сначала выньте '+above.map(a=>nameOf(a.id).toLowerCase()).join(', ')+'. ':'Сверху ничего нет.')+'</p>'
 }
 content+='</div>';
 content+='<div class="rail-footer"><div class="btns">'+(shirt?'<button class="accent" data-do="guide">'+ico('shirt')+'Сложить в 3D</button>':p?'<button class="primary" data-do="place">'+ico('play')+'Показать шаг</button>':'<button class="primary" data-do="edit">Размеры сумки</button>')+'<button class="outline" data-do="remove">Убрать</button></div></div>';
 rail.innerHTML=content;
 $('#bottom').hidden=true;$('#opacity').hidden=viewSolo;$('#gesture').hidden=viewSolo;$('#modes').hidden=viewSolo;
 $('#altbar').hidden=false;$('#altbar').innerHTML='<div class="guidecontrols pop"><button class="base-btn" data-do="back">'+ico('back')+'Все вещи</button>'+(p?'<button class="primary" data-do="place">'+ico('play')+'Шаг '+(i+1)+' из '+layout.list.length+'</button>':'')+'</div>';
 $('#title').textContent=viewSolo?nameOf(id):'Дорожная сумка';sizeLabel.innerHTML=viewSolo?ico('back')+'К сумке':dims(config.W,config.D,config.H)+' '+ico('edit');sizeLabel.dataset.do=viewSolo?'back':'edit';
 if(id==='cam'){
   if($('#handling'))$('#handling').onchange=e=>{config.handling=e.target.value;coverMode='wrapped';viewSolo=false;repack(true)};
   $('#title').textContent=!p?'Пример защиты':viewSolo?'Кейс с камерой':'Дорожная сумка';
   $('#altbar').innerHTML='<div class="guidecontrols pop layers-case">'+[['wrapped','В свитшоте'],['case','Кейс'],['inside','Внутри']].map(([k,label])=>'<button class="caseBtn" data-do="cover" data-v="'+k+'" aria-pressed="'+(k===coverMode)+'">'+label+'</button>').join('')+'</div>';
 }
 if(viewSolo){studio.showItem(id,fi)}else{studio.showBag();studio.mark(id);$('#gesture').innerHTML=ico('orbit')+'Вращайте мышью';if(id==='cam')studio.cover(coverMode)}
}
function openItem(id,alone=false){
 if(details==='stress')return;
 if(id==='cam'&&selected!=='cam')coverMode='wrapped';

 stop();hover(null);selected=id;details='item';viewSolo=alone||!getPlacement(id);step=layout.list.length;studio.position(step);renderDetails();
 if(innerWidth<820)window.scrollTo(0,0);
}
function back(focus=false){
 const id=selected;
 details='list';viewSolo=false;selected=null;hot=null;tip.hidden=true;focusKind='';
 studio.showBag();renderList();if(focus&&id)$('[data-item="'+id+'"]')?.focus({preventScroll:true})
}
function notify(text){
 $('#toast').textContent=text;$('#toast').hidden=false;
 clearTimeout(lockedTime);lockedTime=setTimeout(()=>$('#toast').hidden=true,2600)
}
let busy=false;
function repack(item=false){
 if(busy)return;busy=true;stop();hover(null);
 $('#veil').hidden=false;rail.inert=true;
 if(!config.active.includes(config.first))config.first=config.active[0]||'cam';
 requestAnimationFrame(()=>setTimeout(async()=>{
   try{
    layout=await rankedPlan(config);step=layout.list.length;
    studio.setBag(config,layout);
    if(item&&selected&&config.active.includes(selected))openItem(selected,viewSolo);else back();
   }catch(e){fail(e)}finally{busy=false;rail.inert=false;$('#veil').hidden=true}
 },0))
}

function showDialog(title,contents,footer){
 stop();if(details==='list')syncTimeline();tip.hidden=true;
 modal.innerHTML='<form id="form"><div class="between"><h2 id="dialog-title">'+title+'</h2><button class="sq" type="button" aria-label="Закрыть окно" data-do="close">'+ico('close')+'</button></div><div class="body">'+contents+'</div><div class="actions">'+footer+'</div></form>';
 modal.showModal();return $('#form')
}
function field(key,title,lo,hi,precision=1){
 return '<label>'+title+'<input required type="number" step="'+precision+'" min="'+lo+'" max="'+hi+'" name="'+key+'" value="'+config[key]+'"></label>'
}
function edit(){
 const form=showDialog('Размеры сумки',
 '<p>Измерьте сумку изнутри по самым узким местам. Для начала указаны примерные размеры.</p>'+
 '<h3>Внутри сумки · см</h3><div class="fields">'+field('W','Ширина',15,95)+field('D','Глубина',10,60)+field('H','Высота',6,58,.5)+'</div>'+
 '<h3>Проём · см</h3><div class="fields">'+field('opening','Ширина',5,95)+field('mouth','Глубина',5,60)+field('limit','Лимит · кг',.05,35,.01)+'</div>'+
 '<p class="note">Вещи опускаются через проём по центру. Оставляем под молнией 1,5 см, над футляром камеры — 3 см. Вес самой сумки не учитывается.</p>'+
 '<h3>Примеры размеров</h3><div id="presets">'+[[54,34,24],[50,31,21],[43,27,17]].map(a=>'<button class="outline" type="button" data-preset="'+a.join(',')+'">'+a.join(' × ')+'</button>').join('')+'</div>',
 '<button type="button" data-do="reset" class="link">'+ico('reset')+'Сбросить пример</button><div class="grow"></div><button class="primary" type="submit">Пересчитать '+ico('arrow')+'</button>');
 const els=form.elements;
 for(const [key,paired] of [['W','opening'],['D','mouth']]){
   const a=els[key],b=els[paired];b.max=a.value;let previous=a.value;
   a.addEventListener('input',()=>{
     const linked=previous===b.value;
     if(a.validity.valid){b.max=a.value;if(linked||+b.value>+a.value)b.value=a.value;previous=a.value}
   })
 }
 $$('[data-preset]').forEach(btn=>btn.onclick=()=>{
   const [w,d,h]=btn.dataset.preset.split(',');
   els.opening.max=els.W.value=els.opening.value=w;els.mouth.max=els.D.value=els.mouth.value=d;els.H.value=h;
   els.W.dispatchEvent(new Event('input'));els.D.dispatchEvent(new Event('input'))
 });
 form.onsubmit=e=>{
   e.preventDefault();const data=new FormData(form);
   for(const [k,v] of data)config[k]=Number(v);
   modal.close();repack()
 }
}
function items(){
 const form=showDialog('Выберите вещи','<p>Отметьте вещи для поездки. Вес и размеры взяты для примера.</p>'+
 '<div class="choices">'+kit.map(a=>'<label class="choice">'+thumb(a.id,formFor(a.id))+'<span class="grow">'+nameOf(a.id)+'</span><small>'+a.g+' г</small><input type="checkbox" name="kit" value="'+a.id+'" '+(config.active.includes(a.id)?'checked':'')+'></label>').join('')+'</div>',
 '<button type="button" id="toggle" class="text">Снять все отметки</button><div class="grow"></div><button class="primary" type="submit">Пересчитать</button>');
 const boxes=Array.from(form.querySelectorAll('input'));
 const updateToggle=()=>$('#toggle').textContent=boxes.some(b=>b.checked)?'Снять все отметки':'Выбрать всё';
 $('#toggle').onclick=()=>{let on=!boxes.some(b=>b.checked);boxes.forEach(b=>b.checked=on);updateToggle()};
 updateToggle();form.onchange=updateToggle;
 form.onsubmit=e=>{
   e.preventDefault();config.active=new FormData(form).getAll('kit');modal.close();repack()
 }
}
function info(){
 const s=layout.counts;
 showDialog('Как выбирается укладка',
 '<p>Вращайте сумку мышью или стрелками, меняйте масштаб колесом или клавишами + и −. Нажмите на вещь, чтобы увидеть её размеры и место. Режим «По слоям» раздвигает вещи по высоте.</p>'+
 '<div class="stats">'+stat(s.checked.toLocaleString('ru-RU'),'','Размещений')+stat(s.full,'','Полных схем')+stat(layout.peak,'см','Высота')+'</div>'+
 '<h3>Если сумку передают другому человеку</h3><p>По умолчанию камера остаётся отдельно. Внешнее давление возможно с любой стороны. Поворот объектива и свитшот не гарантируют защиту. Данные об испытаниях конкретного кейса отсутствуют.</p>'+
 '<h3>Если вы несёте сумку сами</h3><p>Пример рассчитан на раздельную фиксацию корпуса и съёмного объектива в закрытом жёстком кейсе. Снаружи свитшот закрывает все шесть сторон. Не ставьте другие вещи сверху. Не переносите эту схему на объективы, которые нельзя снимать.</p>'+
 '<p class="note">По 2 см ткани со всех сторон, 2 см до стенок и твёрдых соседей и 3 см до молнии — допущения для примера. Мы не знаем прочность крышки, жёсткость ткани и величину удара.</p>'+
 '<h3>Как выбираем сгиб</h3><p>Сравниваем плоский и компактный сгибы и рулон с учётом размеров, опоры, нагрузки сверху и баланса. В режиме «Меньше заломов» сильнее учитываем резкие перегибы и вес поверх ткани. Для хлопковой футболки в этой модели рулон получает меньший штраф, чем многослойный сгиб. Оценка условная, универсального победителя нет.</p>'+
 '<h3>Что подтверждают исследования</h3><p><a target="_blank" rel="noopener noreferrer" href="https://openurl.ebsco.com/contentitem/gcd%3A99884082">Ма и соавторы, 2014</a> исследовали влияние состава ткани, давления и времени на восстановление после смятия. Это не прямое сравнение дорожных укладок. <a target="_blank" rel="noopener noreferrer" href="https://www.canada.ca/en/conservation-institute/services/conservation-preservation-publications/canadian-conservation-institute-notes/rolled-storage-textiles.html">Канадский институт консервации</a> описывает хранение подходящих тканей в рулоне.</p>'+
 '<p><a target="_blank" rel="noopener noreferrer" href="https://doi.org/10.1016/j.ejor.2019.12.012">Курпел и соавторы, 2020</a> учитывают ориентацию, опору и разделение предметов в трёхмерной задаче укладки. <a target="_blank" rel="noopener noreferrer" href="https://images.fedex.com/content/dam/fedex/us-united-states/services/GrlPkgGuidelines_fxcom.pdf">Рекомендации FedEx</a> касаются посылок. Мы используем принцип защиты со всех сторон без переноса норм для коробок на сумку.</p>'+
 '<h3>Как выбираем укладку</h3><p>Сначала отбрасываем варианты с нарушениями. При одинаковой комплектности сравниваем худшие результаты испытаний, затем учитываем выбранный приоритет. Раздел «Стенд» показывает отдельный разрез на фиксированном примере.</p><h3>Границы расчёта</h3><p>Размеры и вес примерные. Расчёт проверяет габариты, прямой проход через проём, опору и запас под молнию. Поиск ограничен и может пропустить более удачную схему. Каждую отобранную укладку сравниваем по сдавливанию и падению на шесть граней. Оценка приближённая. Скольжение, остаточная деформация и поломки не рассчитываются.</p>'+
 '<p class="note">Сайт работает локально. При перезагрузке вернутся исходные данные. В файл встроены лицензии Three.js и Manrope.</p>',
 '<button type="button" class="link" data-do="reset">'+ico('reset')+'Сбросить пример</button><div class="grow"></div><button type="button" class="primary" data-do="close">Понятно</button>')
}
function fabric(n){
 $('#fabric').value=n;$('#fabric').style.setProperty('--value',n+'%');$('#percent').value=n+'%';
 $('[data-do=shell]').innerHTML=ico(n?'eye':'hide');
 $('[data-do=shell]').setAttribute('aria-pressed',String(n>0));
 studio.setOpacity(n/100)
}
let lastOpacity=20;
$('#fabric').oninput=e=>{let n=+e.target.value;if(n)lastOpacity=n;fabric(n)};
function handle(command,v,btn){
 if(busy)return;
 switch(command){
  case 'reset': if(details==='stress')ride.close();modal.close();kit.forEach((a,i)=>Object.assign(a,structuredClone(sampleData[i])));config=structuredClone(initial);mode='xray';studio.setMode(mode);fabric(20);lastOpacity=20;syncModes();repack();break;
  case 'measure':measureItem();break;
  case 'info':info();break;
  case 'case':config.secured=!config.secured;viewSolo=false;coverMode='wrapped';repack(true);break;
  case 'wrap':config.wrapped=!config.wrapped;viewSolo=false;coverMode='wrapped';repack(true);break;
  case 'cover':coverMode=v;studio.cover(v);$$('.caseBtn').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===v)));break;
  case 'loads':loadDialog();break;
  case 'edit':if(details==='stress')ride.close();edit();break;
  case 'items':items();break;
  case 'close':modal.close();break;
  case 'mode':mode=v;studio.setMode(v);studio.mark(selected);syncModes();break;
  case 'shell':fabric(+$('#fabric').value?0:lastOpacity);break;
  case 'in':case 'out':case 'home':case 'top':studio.control(command);break;
  case 'play':play();break;
  case 'prev':case 'next':case 'step':
   stop();setStep(command==='step'?+v:step+(command==='next'?1:-1),true);break;
  case 'item':openItem(v);break;
  case 'back':back(true);break;
  case 'solo':viewSolo=v==='solo';renderDetails();break;
  case 'shape':config.locks[selected]=+v;repack(true);break;
  case 'unlock':delete config.locks[selected];repack(true);break;
  case 'remove':config.active=config.active.filter(id=>id!==selected);repack();break;
  case 'place':{
     const index=found(selected);back();if(mode==='layers')handle('mode','xray');setStep(index,false);setStep(index+1,true);break
  }
  case 'guide':showGuide(0);break;
  case 'part':showGuide(+v);break;
  case 'itemback':openItem(selected);break;
 }
}
function syncModes(){$$('[data-do=mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===mode)))}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-do]');
 if(b&&!b.disabled)handle(b.dataset.do,b.dataset.v,b);
 if(e.target===modal&&modal.open)modal.close()
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!modal.open&&!busy){
   if(details==='stress')ride.close();else if(details==='guide')openItem(selected);else if(details==='item')back(true);else if(playing){stop();syncTimeline()}
 }
});
function fail(e){
 $('#veil').hidden=true;$('#fatal').hidden=false;
 $('#fatal').textContent='Не удалось открыть 3D. Попробуйте Chrome или Edge с аппаратным ускорением.';
 console.error(e)
}
async function run(){
 busy=true;
 try{await boot();renderList();fabric(20)}catch(e){fail(e)}finally{busy=false}
 if(layout)ride.deepLink();
}
requestAnimationFrame(run);

function showGuide(n){
 details='guide';foldStep=n;viewSolo=true;stop();hover(null);
 const id=selected,fi=formFor(selected),f=catalog[id].forms[fi],p=getPlacement(id);
 const steps=[
  ['Расправьте футболку','Положите футболку нижним краем к себе. Расправьте ткань и выровняйте боковые швы.'],
  ['Загните рукава','Загните рукава к центру по линии шва. Края не должны выступать за контур.'],
  ['Выровняйте по ширине','Загните оба края к центру. Ширина полосы — около '+f[1]+' см. Разровняйте складки.'],
  fi===1?['Сверните от нижнего края','Сверните к вороту без сильного сжатия. Держите края ровно. Диаметр рулона — около '+f[3]+' см.']:['Сложите гармошкой','Загибайте ткань в разные стороны с шагом около '+f[2]+' см. Подверните остаток внутрь.'],
  ['Проверьте размеры','Измерьте вещь без сжатия. В расчёте использованы размеры '+dims(...f.slice(1,4))+'. '+(p?'Длинная сторона '+(p.w>=p.d?'вдоль широкой стенки.':'от передней стенки к задней.'):'Попробуйте сложить иначе или измените размеры проёма.')]
 ];
 $('#title').textContent=formName(f[0])+' · инструкция';sizeLabel.innerHTML=ico('back')+nameOf(id);sizeLabel.dataset.do='itemback';
 $('#modes').hidden=$('#opacity').hidden=$('#gesture').hidden=$('#bottom').hidden=true;
 $('#altbar').hidden=false;
 $('#altbar').innerHTML='<div class="guidecontrols pop"><button class="sq" data-do="part" data-v="'+(n-1)+'" aria-label="Предыдущий шаг" '+(n===0?'disabled':'')+'>'+ico('prev')+'</button>'+
 steps.map(([s],i)=>'<button class="sq" data-do="part" data-v="'+i+'" aria-pressed="'+(i===n)+'" aria-label="'+s+'">'+(i+1)+'</button>').join('')+
 (n<4?'<button class="primary" data-do="part" data-v="'+(n+1)+'">Далее '+ico('next')+'</button>':'<button class="primary" data-do="'+(p?'place':'itemback')+'">'+(p?'Уложить':'Назад')+' '+ico('next')+'</button>')+'</div>';
 rail.innerHTML='<div class="detail scrolling"><button class="back" data-do="itemback">'+ico('back')+'Способ укладки</button><h2>'+nameOf(id)+'</h2><p class="intro">'+formName(f[0])+' · '+dims(...f.slice(1,4))+'</p>'+
 '<div class="sequence">'+steps.map(([s,t],i)=>'<button class="instruction" data-do="part" data-v="'+i+'" aria-pressed="'+(n===i)+'"><span class="num">'+(i+1)+'</span><span><b>'+s+'</b>'+(i===n?'<small>'+t+'</small>':'')+'</span></button>').join('')+'</div>'+
 '<p class="intro">Здесь показан пример. Измерьте свою футболку после складывания.</p></div>'+
 '<div class="rail-footer"><div class="btns"><button class="outline" data-do="part" data-v="'+n+'">'+ico('reset')+'Повторить</button>'+
 (n<4?'<button class="primary" data-do="part" data-v="'+(n+1)+'">Дальше '+ico('arrow')+'</button>':'<button class="primary" data-do="'+(p?'place':'itemback')+'">'+(p?'В сумку':'Способ укладки')+'</button>')+'</div></div>';
 studio.showItem(id,fi,n);
 if(n===4){studio.control('home');studio.control('ArrowDown');studio.control('ArrowLeft');studio.control('ArrowLeft')}
 if(innerWidth<820)window.scrollTo(0,0)
}

const shieldIcon='<svg class="ico" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2 3.5 5v6.5c0 5.4 4.9 8.3 8.5 10.5 3.6-2.2 8.5-5.1 8.5-10.5V5zM8 12l3 3 5-6"/></svg>';
function handlingPicker(){
 return picker('handling',config.handling,'Перевозка',{unknown:'Передаю сумку',personal:'Несу сам без груза сверху'})
}
function protectionCard(p){
 const f=catalog.cam.forms[0],size=dims(...f.slice(1,4).map(v=>v+4));
 return '<section class="guard">'+handlingPicker()+
 (p?'<p class="personal">Только для личной переноски без внешнего давления. Не передавайте сумку и не ставьте на неё багаж.</p>':'<div class="warning">'+issue('cam')+'</div>')+
 '<button class="stress" data-lab>'+ico('layers')+'Сжатие сумки в 3D '+ico('arrow')+'</button>'+
 '<button class="stress" data-do="loads">'+shieldIcon+'Если сверху поставят сумку '+ico('arrow')+'</button>'+
 '<button data-do="case" role="switch" aria-checked="'+config.secured+'" class="caseSwitch"><span>Есть жёсткий кейс с фиксацией</span><span class="switch"></span></button>'+
 '<button data-do="wrap" role="switch" aria-checked="'+config.wrapped+'" class="caseSwitch"><span>Свитшот закрывает все стороны</span><span class="switch"></span></button>'+
 '<div class="dir down"><b>1 · Уложите технику в кейс</b><p>Здесь показан съёмный объектив. Если это допускает инструкция, снимите его, закройте байонет и оба торца крышками. Уложите детали в отдельные мягкие гнёзда и защёлкните крышку.</p></div>'+
 '<div class="dir down"><b>2 · Оберните кейс свитшотом</b><p>Подложите спинку под дно, поднимите края на стенки и перекройте верх рукавами. В примере отведено по 2 см ткани на каждую сторону. Размер блока — '+size+'. '+(p?'Свитшот уже учтён.':'Показан отдельный пример, вне расчёта сумки.')+'</p></div>'+
 '<div class="dir up"><b>3 · Проверьте путь нагрузки</b><p>Внешнюю нагрузку должны принимать крышка, жёсткие стенки и основание. Объектив, крепление и экран уязвимы. Ни одна сторона мягкой сумки не считается безопасной при сдавливании.</p></div>'+
 (p?'<div class="stats">'+stat(Math.min(p.x,p.z,config.W-p.x-p.w,config.D-p.z-p.d),'см','До стенки')+stat(config.H-p.h,'см','До молнии')+stat(p.g,'г','Вес блока')+'</div>':'')+
 '<button class="text" data-do="info">Метод и ограничения '+ico('arrow')+'</button></section>'
}
function loadDialog(){
 showDialog('Что давит на сумку',
 '<p>Пример статической нагрузки. Вес другой сумки может приходиться на широкое дно или на одно колесо. Чем меньше площадь контакта, тем выше среднее давление при той же силе.</p>'+
 '<div class="load-demo"><label>Масса сверху <b id="kg"></b><input type="range" id="weightLoad" min="1" max="35" value="10"></label><label>Площадь контакта <b id="areaValue"></b><input type="range" id="areaLoad" min="1" max="40" value="20"></label><div class="seg"><button type="button" id="broad">Дно сумки</button><button type="button" id="pointLoad">Колесо</button></div><div class="stats"><div class="stat"><b id="force"></b><small>Сила</small></div><div class="stat"><b id="pressure"></b><small>На поверхности</small></div></div></div>'+
 '<p class="warning">Давление внутри кейса неизвестно. Это расчёт для наружной поверхности. Он не учитывает удар, прогиб крышки и смещение вещей.</p>'+
 '<p>После передачи сумки любой бок, угол или ребро может оказаться под нагрузкой. Одежда сминается. Если нет испытаний на сжатие и удар именно для такого комплекта, не сдавайте технику вместе с сумкой.</p>'+
 '<h3>На чём основан вывод</h3><p><a href="https://onlinemanual.nikonimglib.com/p1100/en/12-02.html" target="_blank" rel="noopener noreferrer">Nikon</a> предупреждает о давлении на экран и усилии на объектив. <a href="https://www.ista.org/test_procedures.php" target="_blank" rel="noopener noreferrer">ISTA</a> описывает лабораторные проверки упаковки при транспортировке. Эта модель таких испытаний не проходила.</p>',
 '<div class="grow"></div><button type="button" class="primary" data-do="close">Понятно</button>');
 const update=()=>{
  const m=+$('#weightLoad').value,A=(+$('#areaLoad').value)**2;
  $('#kg').textContent=m+' кг';$('#areaValue').textContent=A+' см²';
  $('#force').textContent=(m*9.81).toLocaleString('ru-RU',{maximumFractionDigits:1})+' Н';
  $('#pressure').textContent=(m*98.1/A).toLocaleString('ru-RU',{maximumFractionDigits:2})+' кПа'
 };
 $('#weightLoad').oninput=$('#areaLoad').oninput=update;
 $('#broad').onclick=()=>{$('#areaLoad').value=20;update()};
 $('#pointLoad').onclick=()=>{$('#areaLoad').value=2;update()};update()
}
function measureItem(){
 const a=catalog[selected],cam=selected==='cam',sample=sampleData.find(i=>i.id===selected);
 function number(k,label,value,min,max,step=.5){
   return '<label>'+label+'<input type="number" required name="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'"></label>'
 }
 const form=showDialog(cam?'Футляр с камерой':'Замеры футболки',
 '<p>'+(cam?'Измерьте закрытый футляр с учётом выступов. Взвесьте его вместе с камерой.':'Сложите футболку каждым способом. Измерьте её без сжатия. Округляйте размеры вверх до половины сантиметра.')+'</p>'+
 a.forms.map(([label,w,d,h],j)=>{
  const roll=!cam&&j===1;
  return '<h3>'+formName(label)+' · см</h3><div class="fields">'+number('w'+j,roll?'Длина':'Ширина',w,cam?10:9,cam?48:35)+number('d'+j,roll?'Диаметр':'Глубина',d,cam?8:4,cam?40:32)+(!roll?number('h'+j,'Высота',h,cam?5:1,cam?38:20):'')+'</div>'
 }).join('')+'<h3>Вес</h3><div class="fields">'+number('mass','Граммы',a.g,cam?200:20,cam?10000:1000,1)+'</div><p class="note">Замеры меняют расчёт и размеры 3D-модели. Данные сохраняются до перезагрузки страницы.</p>',
 '<button type="button" class="link" id="defaults">Пример</button><div class="grow"></div><button class="primary" type="submit">Пересчитать</button>');
 $('#defaults').onclick=()=>{sample.forms.forEach((f,j)=>['w','d','h'].forEach((k,b)=>{if(form.elements[k+j])form.elements[k+j].value=f[b+1]}));form.elements.mass.value=sample.g};
 form.onsubmit=e=>{
   e.preventDefault();
   const d=new FormData(form);
   a.g=Number(d.get('mass'));
   a.forms.forEach((f,j)=>{f[1]=Number(d.get('w'+j));f[2]=Number(d.get('d'+j));f[3]=Number(d.get('h'+j)??f[2])});
   modal.close();repack(true)
 }
}
