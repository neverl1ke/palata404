/* Text-free painted rooms. Percentage hit regions follow visible scene objects. */
(function(){
const objects={
ward404:{bed:[35,70,30,30],cabinet:[77,68,16,28],door:[65,47,17,36]},ward405:{bed:[36,67,38,30],chair:[72,72,14,25],document:[79,58,12,10]},collector:{cabinet:[36,53,40,72],tray:[69,73,12,7],clock:[75,23,12,18]},quartermaster:{},gym:{L:[15,82,10,12],R:[37,82,9,12],M:[27,86,10,12]},toilet:{sink:[30,65,24,23],cabinet:[78,41,18,27],door:[57,52,22,63]},A:{sign:[23,33,23,17],bench:[24,70,29,30],door:[71,48,24,41]},B:{floor:[52,88,25,15],frame:[55,47,36,54],sign:[22,30,23,14],document:[80,64,12,10],tray:[90,59,10,13],lock:[60,53,10,18]},C:{door:[47,51,26,48],clock:[74,26,10,16],stairs:[88,62,20,35]},nurse:{tray:[9,63,16,14],document:[81,58,11,9],cabinet:[90,30,17,38]},procedure:{tray:[25,57,20,10],document:[57.5,70,14,14],bed:[76,49,26,25]},technical:{cabinet:[29,33,21,23],clock:[72,22,12,18],door:[58,59,23,44]},linen:{linen:[29,66,29,28],cabinet:[73,44,25,56],tray:[62,77,22,10]},ward406:{bed:[38,66,51,36],linen:[53,68,18,10],bell:[80,43,8,13]},ward407:{bed:[35,67,34,40],bell:[76,41,9,15],chair:[73,75,17,29]},ward408:{bed:[36,71,46,40],bell:[80,43,8,14],document:[74,67,18,12]},doctor:{document:[23,61,20,13],cabinet:[89,50,19,82],chair:[28,78,12,15]},stairs:{wall:[90,55,12,20],stairs:[25,72,35,45],lock:[62,50,12,16],sign:[85,31,13,17]}};
const names={bed:'Кровать',cabinet:'Шкаф',document:'Документ',door:'Дверь',tray:'Лоток',linen:'Бельё',bell:'Кнопка вызова',clock:'Часы',stairs:'Лестница',sign:'Табличка',bench:'Скамья',frame:'Дверная рама',chair:'Стул',sink:'Умывальник',lock:'Замок',floor:'Пол',wall:'Стена',L:'Левая опора',R:'Правая опора',M:'Центральный мат'};
const tripObjects={doctor:{document:[23,89,22,12],cabinet:[89,50,19,82],chair:[71,81,14,24]}};
let currentMode='patient';
let current='',hostScene=null,inspect=null,used=new Set();
function place(b,k){const p=(currentMode==='trip'&&tripObjects[current]||objects[current])[k];if(!p)return false;b.classList.add('painted-target');b.dataset.objectKind=k;b.style.left=p[0]+'%';b.style.top=p[1]+'%';b.style.width=p[2]+'%';b.style.height=p[3]+'%';return true;}
function caption(b){const s=document.createElement('span');s.textContent=b.textContent;b.replaceChildren(s);}
function actionObject(id){if(id==='exercise')return 'M';if(['collect','supplyNote','takeHandle'].includes(id))return 'cabinet';if(id==='inspectDoor')return 'door';if(id==='job:difference'||id==='job:baseline')return current==='ward406'?'bed':current==='ward407'?'bell':current==='doctor'?'document':'sign';if(id==='markerA')return 'sign';if(id==='markerB'||id==='unlockB'||id==='unlockC')return current==='A'?'door':'frame';if(id==='observation')return 'document';if(id==='stairsPatient')return 'sign';if(id==='exit')return 'lock';if(id==='descend')return 'stairs';if(id==='job:tag')return 'tray';if(id==='job:linen')return 'linen';if(id==='job:deliver')return 'bed';if(id.includes('bell')||/^job:callRetest/.test(id))return 'bell';if(id==='job:callReview'||/^job:callService/.test(id))return current==='technical'?'cabinet':'document';if(id.startsWith('accept:')||id.startsWith('claim:')||id.startsWith('talk:')||id==='record'||id==='job:copies'||id==='job:log')return 'document';return null;}
const parcelSvg='<svg viewBox="0 0 180 100" aria-hidden="true"><path d="M15 30L125 12 165 35 52 55Z" fill="#f4eedc" stroke="#80715a" stroke-width="2"/><path d="M15 30V70L52 91V55Z" fill="#b5aa91" stroke="#80715a" stroke-width="2"/><path d="M52 55L165 35V74L52 91Z" fill="#ddd3bc" stroke="#80715a" stroke-width="2"/><path d="M75 20L111 44V83M15 50L52 72 165 54" fill="none" stroke="#9d7952" stroke-width="4"/><rect x="114" y="49" width="39" height="25" rx="2" fill="#fff7dd" stroke="#776444"/><text x="133" y="67" text-anchor="middle" fill="#463721" font-size="17">406</text></svg>';
const detailLabels={tag17:'Б-17',tag71:'Б-71',missingSignature:'09:15 · 406 · подпись: —',wrongTime:'Время: 09:15 / 09:15',working:'ВЫЗОВ ПРИНЯТ',broken:'НЕТ ОТВЕТА',order407:'08:05 · 407 → 08:20 · 408',order408:'08:20 · 408 → 08:05 · 407',changedTime:'08:00 → 03:00',changedName:'Дежурный: неизвестен'};
const c1Targets={
 inspectDoor:{room:'A',kind:'door',label:'Дверь A/B'},
 supplyNote:{room:'collector',kind:'cabinet',label:'Шкаф'},
 takeHandle:{room:'collector',kind:'cabinet',label:'Резервный шкаф',mode:'trip'},
 unlockB:{room:'A',kind:'door',label:'Дверь A/B',mode:'trip'},
};

function c1Target(id){
 const target=c1Targets[id];
 return target&&currentMode===(target.mode||'patient')&&target.room===current?target:null;
}

function decorateC1Action(button,id){
 const target=c1Target(id);
 if(!target)return false;
 button.textContent=target.label;
 button.setAttribute('aria-label',target.label);
 place(button,target.kind);
 if(target.kind==='cabinet'){
  Object.assign(button.style,{left:'37%',top:'77%',width:'27%',height:'24%'});
 }else{
  Object.assign(button.style,{left:'74%',top:'46.5%',width:'21.5%',height:'42%'});
 }
 button.classList.add('active-object');
 button.dataset.c1Direct=id;
 used.add(target.kind);
 caption(button);
 hostScene.querySelector(`.painted-prop[data-object-kind="${target.kind}"]`)?.setAttribute('hidden','');
 return true;
}

function c1Element(tag,className,text){
 const element=document.createElement(tag);
 element.className=className;
 if(text)element.textContent=text;
 return element;
}

function renderLatch(inspection,{id,stage,button,onChoice,onClose,onNext,nextLabel}){
 const trip=id==='unlockB';
 const sequence=trip?['leaf','handle','leaf']:['handle','leaf'];
 const complete=stage===sequence.length;
 const expected=sequence[stage];
 const answer=trip&&expected==='handle'?'handle':'door';
 inspection.dataset.latchInspection=trip?'trip':'patient';
 const art=c1Element('div','latch-art');
 art.setAttribute('aria-hidden','true');
 const plate=c1Element('div','latch-plate');
 const lever=c1Element('div','latch-lever');
 const seam=c1Element('div','latch-seam');
 seam.append(c1Element('i','latch-tongue'));
 plate.append(lever);art.append(plate,seam,c1Element('div','latch-bolt'));
 const crank=trip?c1Element('div','latch-crank'):null;
 if(trip){
  if(stage<2)art.append(c1Element('div','latch-tool-roll','При себе'));
  art.append(c1Element('div','latch-retracted-bolt'),crank);
 }
 const head=c1Element('header','latch-head');
 head.append(c1Element('h4','latch-title',trip&&!complete?'Заклинившая дверь A/B':trip?'Секция B':'Дверь A/B'));
 const close=button(trip&&complete?'Назад в A':'В коридор',onClose);
 close.dataset.c1Close='';close.classList.add('c1-button','latch-close');
 const surface=c1Element('div','latch-parts');
 const footer=c1Element('div','latch-footer');
 const progress=c1Element('span','latch-progress',stage+' / '+sequence.length);
 progress.setAttribute('aria-label','Выполнено: '+stage+' из '+sequence.length);
 const hints=trip?[
  'Дверь перекосило. Засов зажат краем створки.',
  'Створка встала ровно. Примерьте рукоять к приводу засова.',
  'Щёлкнуло. Конец засова вышел из скобы.',
  'Проход открыт. Мокрые следы ведут к свету у процедурной.'
 ]:[
  'Что удерживает дверь? Попробуйте детали механизма.',
  'Ручка опущена. Язычок ушёл; проверьте, свободна ли створка.',
  'Створку держит отдельный засов. Аварийная рукоять хранится в резервном шкафу.'
 ];
 const feedback=c1Element('p','latch-feedback',hints[stage]);
 feedback.id='first-latch-feedback';
 feedback.dataset.latchFeedback='';feedback.setAttribute('role','status');
 footer.append(progress,feedback);
 if(complete){
  const next=button(nextLabel,onNext);
  next.dataset.latchNext='';next.classList.add('c1-button','latch-next');
  next.setAttribute('aria-describedby',feedback.id);
  footer.append(next);
 }
 function react(part,message){
  feedback.textContent=message;
  inspection.dataset.latchReaction=part;
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
   const target=part==='leaf'?plate:part==='handle'?(crank||lever):art.querySelector('.latch-bolt');
   target?.animate([{translate:'0'},{translate:'-4px'},{translate:'3px'},{translate:'0'}],{duration:240});
  }
 }
 function operate(part,dragged=false){
  if(part===expected){onChoice(answer,part,dragged);return;}
  if(trip){
   const errors=[
    {handle:'Рукоять упёрлась. Сначала надо снять нагрузку со створки.',bolt:'Засов намертво зажат перекошенной створкой.'},
    {leaf:'Створка выровнена, но засов всё ещё в скобе.',bolt:'В приводе квадратное гнездо. Подойдёт рукоять из шкафа.'},
    {handle:'Рукоять дошла до упора. Засов уже свободен.',bolt:'Скоба пуста. Теперь дверь можно потянуть на себя.'}
   ];
   react(part,errors[stage][part]);
  }else if(part==='bolt')react(part,'Глухой стук. Засов сидит в скобе, пальцами его не сдвинуть.');
  else if(part==='leaf')react(part,'Створка не поддаётся. Язычок у ручки ещё в пазу.');
  else react(part,'Ручка уже опущена; язычок вышел из паза.');
 }
 function addPart(part,label,description){
  const control=c1Element('button','latch-part');
  control.type='button';control.dataset.latchPart=part;
  control.setAttribute('aria-label',description);
  control.setAttribute('aria-describedby',feedback.id);
  control.append(c1Element('span','latch-part-label',label));
  if(part===expected)control.dataset.choice=answer;
  const tool=trip&&part==='handle';
  const pulling=trip&&part==='leaf'&&stage===2;
  let start=null,handledDrag=false;
  const displacement=event=>part==='handle'?event.clientY-start.y:event.clientX-start.x;
  control.addEventListener('pointerdown',event=>{
   if(!event.isPrimary||event.button!==0)return;
   start={x:event.clientX,y:event.clientY,id:event.pointerId};handledDrag=false;
   control.setPointerCapture(event.pointerId);
  });
  control.addEventListener('pointermove',event=>{
   if(!start||event.pointerId!==start.id)return;
   const distance=displacement(event);
   if(tool&&stage<2){
    art.style.setProperty('--crank-x',event.clientX-start.x+'px');
    art.style.setProperty('--crank-y',event.clientY-start.y+'px');
   }else if(!trip&&part==='handle'&&stage===0){
    art.style.setProperty('--lever-travel',Math.min(29,Math.max(0,distance*.48))+'deg');
    art.style.setProperty('--tongue-travel',-Math.min(92,Math.max(0,distance*1.6))+'%');
   }else if(part==='leaf'){
    art.style.setProperty('--leaf-travel',Math.min(7,Math.max(pulling?-27:-3,distance*.18))+'px');
   }
  });
  function reset(){
   start=null;
   for(const value of ['--lever-travel','--tongue-travel','--leaf-travel','--crank-x','--crank-y'])art.style.removeProperty(value);
  }
  control.addEventListener('pointercancel',reset);
  control.addEventListener('lostpointercapture',reset);
  control.addEventListener('pointerup',event=>{
   if(!start||event.pointerId!==start.id)return;
   const distance=displacement(event);
   const across=part==='handle'?event.clientX-start.x:event.clientY-start.y;
   const deadZone=event.pointerType==='touch'?10:5;
   const threshold=Math.max(12,Math.min(22,control.getBoundingClientRect().height*.16));
   if(Math.max(Math.abs(distance),Math.abs(across))>deadZone){
    handledDrag=true;
    if(tool){
     const drive=surface.querySelector('[data-latch-part="bolt"]').getBoundingClientRect();
     if(stage!==1||(event.clientX>=drive.left&&event.clientX<=drive.right&&event.clientY>=drive.top&&event.clientY<=drive.bottom))operate(part,true);
     else react(part,'Мимо привода. Подведите рукоять к гнезду на засове.');
    }else if(pulling&&(distance>=-threshold||Math.abs(across)>Math.abs(distance)*1.4))
     react(part,'В раму створка уже не идёт. Потяните её влево, на себя.');
    else if(!pulling&&part!=='bolt'&&(distance<=0||Math.abs(across)>Math.abs(distance)*1.4))
     react(part,part==='handle'?'Выше ручка не идёт. Рычаг поворачивается вниз.':'Створка упёрлась в раму. Попробуйте нажать вправо, к косяку.');
    else if(!pulling&&part!=='bolt'&&distance<threshold)
     react(part,part==='handle'?'Ручка подалась. Опустите её чуть ниже.':'Створка подалась. Прижмите её ещё немного.');
    else operate(part,true);
   }
   reset();
  });
  control.addEventListener('click',event=>{
   if(!handledDrag||event.detail===0)operate(part);
   handledDrag=false;
  });
  surface.append(control);
 }
 if(!complete){
  if(trip)addPart('handle',stage<2?'Рукоять из шкафа':'Рукоять','Аварийная рукоять: применить к приводу или перетащить на засов');
  else addPart('handle','Ручка','Ручка: нажать или опустить вниз');
  addPart('bolt','Засов','Засов: попробовать сдвинуть');
  addPart('leaf','Створка',trip&&stage===2?'Створка: потянуть влево':'Створка: нажать или подать вправо');
 }
 inspection.append(art,head,close,surface,footer);
 inspection.setAttribute('role','dialog');
 inspection.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();onClose();return;}
  if(event.key!=='Tab')return;
  const controls=inspection.querySelectorAll('button'),first=controls[0],last=controls[controls.length-1];
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
 });
}

function renderC1(scene,options){
 const {id,stage}=options;
 const target=c1Target(id);
 if(!target||scene!==hostScene)return null;
 scene.querySelector(`.painted-prop[data-object-kind="${target.kind}"]`)?.setAttribute('hidden','');
 const isDoor=target.kind==='door';
 const inspection=c1Element('section','c1-inspection');
 inspection.dataset.c1Inspection=id;
 inspection.dataset.c1Stage=String(stage);
 inspection.setAttribute('aria-label',target.label);
 if(isDoor){
  [...scene.children].forEach(child=>{child.inert=true;});
  renderLatch(inspection,options);
  scene.append(inspection);
  return inspection;
 }
 [...scene.children].forEach(child=>{child.inert=true;});
 window.PalataReserveShelf.render(inspection,options);
 scene.append(inspection);
 return inspection;
}

window.PalataQuestScenes={renderC1,render(host,room,mode,onInspect,stairsOpen=false){window.PalataRehabScene?.dispose();current=room;currentMode=mode;hostScene=host;inspect=onInspect;used=new Set();host.className='quest-room-scene painted-room mode-'+mode;host.dataset.sceneRoom=room;const img=document.createElement('img');img.className='scene-painting';const art=window.PalataFloorArt.resolve(room,mode,stairsOpen);img.src=art.background;host.classList.toggle('paired-art',art.paired);img.alt='';img.draggable=false;host.append(img);if(room==='gym')PalataRehabScene.mount(host,mode,id=>PalataRehabUI.select(id));window.PalataFloorArt.renderPerson(host,room,mode);if(room==='nurse'&&mode==='patient'&&window.PalataKlara)return;for(const k of Object.keys(objects[room])){if(room==='stairs'&&k==='lock'&&(mode==='patient'||stairsOpen))continue;const b=document.createElement('button');b.type='button';b.className='painted-prop';const label=room==='gym'?({L:'Левый край мата',R:'Правий край мата',M:'Центр мата'})[k]:names[k];b.textContent=label;b.setAttribute('aria-label','Осмотреть: '+label);place(b,k);caption(b);b.addEventListener('click',()=>{b.classList.toggle('is-inspected');b.setAttribute('aria-pressed',String(b.classList.contains('is-inspected')));onInspect(label+': осмотрено. Доступные действия обозначены светящимся контуром.');});host.append(b);}if(room==='A'||room==='B'){const tag=document.createElement('span');tag.className='scene-live-mark';tag.textContent=room==='A'?'A/B':'B/C';tag.style.left=room==='A'?'23%':'55%';tag.style.top=room==='A'?'33%':'18%';host.append(tag);}},decorate(b,id){
 if(decorateC1Action(b,id))return;
 if(window.PalataKlaraProps?.applies(current,currentMode,id)){
  used.add(PalataKlaraProps.decorate(b,id,hostScene));
  return;
 }
 const kind=actionObject(id);b.setAttribute('aria-label',b.textContent);if(kind&&!used.has(kind)&&place(b,kind)){used.add(kind);b.classList.add('active-object');caption(b);hostScene.querySelectorAll('.painted-prop[data-object-kind="'+kind+'"]').forEach(x=>x.hidden=true);}else b.classList.add('scene-paper-action');},decorateChoice(b,choice){b.setAttribute('aria-label',b.textContent);if(detailLabels[choice]){const label=b.textContent;b.classList.add('scene-paper-choice','quest-evidence-choice');b.innerHTML='<span class="quest-evidence-card">'+detailLabels[choice]+'</span><span>'+label+'</span>';return;}if(choice==='linen'&&current==='linen'){place(b,'linen');b.classList.add('choice-object','quest-parcel-choice');b.innerHTML=parcelSvg+'<span>Забрать комплект 406</span>';return;}if(choice==='keyC'){b.classList.add('scene-key-object','choice-object');b.innerHTML='<svg viewBox="0 0 240 90" aria-hidden="true"><path d="M72 45h115v18h-16V51h-17v15h-17V51H72" fill="#b6a15c" stroke="#e8d597" stroke-width="3"/><circle cx="46" cy="45" r="27" fill="#b6a15c" stroke="#e8d597" stroke-width="3"/><circle cx="46" cy="45" r="14" fill="#353d3a"/><path d="M26 22L11 8" stroke="#dad2b3" stroke-width="2"/><rect x="1" y="1" width="42" height="18" rx="3" fill="#ded4ad"/><text x="22" y="14" text-anchor="middle" fill="#252720" font-size="12">B/C</text></svg><span>Взять ключ B/C</span>';return;}const kind=({record:'document',copy:'document',note:'clock',trace:current==='A'?'sign':'frame',mark:'sign',confirm:'document',handle:'door'})[choice]||choice;const physical=['door','cabinet','floor','wall','L','R','M','sign','bench','frame','clock','chair','tray','linen','bed','bell','lock','document'];if(physical.includes(kind)&&place(b,kind)){b.classList.add('choice-object');caption(b);}else b.classList.add('scene-paper-choice');},renderCargo(host,state,interaction){
 if(state.room==='A'&&state.jobs.d3?.active&&(state.jobs.d3.revision!==4||state.jobs.d3.work?.subjectId==='signA')){const sign=document.createElement('div');sign.className='quest-observation-sign';const observation=[2,3,4].includes(state.jobs.d3.revision)&&window.PalataQuestEngine.observation?.(state);if(observation){for(const [key,label]of [['time','Обход'],['route','Маршрут'],['mark','Отметка']]){const line=document.createElement('span');line.dataset.observationField=key;line.textContent=label+': '+observation[key];sign.append(line);}}else sign.textContent='ОБХОД '+(state.mode==='trip'?'03:00':'08:00');sign.setAttribute('aria-label','Табличка наблюдения в коридоре');host.append(sign);}
 const delivery=state.room==='ward406'&&state.jobs.k2?.done.deliver&&!window.PalataQuestEngine.roomEffects?.(state,state.room,state.mode)?.some(e=>e.kind==='linen');
 const available=state.mode==='patient'&&state.room==='linen'&&state.jobs.k2?.active&&state.jobs.k2.revision===1&&!state.jobs.k2.done.linen;
 if(delivery||available&&!interaction){const item=document.createElement('div');item.className='quest-world-item';item.dataset.worldItem=delivery?'delivered-linen':'linen';item.setAttribute('aria-label',delivery?'Комплект 406 передан':'Комплект 406 на столе');item.style.left=(delivery?53:29)+'%';item.style.top=(delivery?68:66)+'%';item.innerHTML=parcelSvg;host.append(item);}
 if(state.room==='linen'&&state.jobs.k2?.done.linen){const label=document.createElement('p');label.className='quest-object-status';label.textContent='Комплект 406 забран · остальное бельё не относится к поручению';host.append(label);}
},finish(host,info,isInteraction,step){if(isInteraction&&!c1Target(isInteraction))host.querySelectorAll('.painted-prop').forEach(b=>b.hidden=true);const actions=host.querySelector('.scene-actions');if(isInteraction==='unlockC'&&step===1){const key=host.querySelector('[data-choice="keyC"]');if(key){const detail=document.createElement('section');detail.className='scene-key-detail';detail.setAttribute('aria-label','Крупный план открытой ёмкости');const label=document.createElement('p');label.textContent='Открытая ёмкость · схема содержимого';detail.append(label,key);host.append(detail);}}if(actions.childNodes.length===1&&actions.firstChild.nodeType===3){const p=document.createElement('p');p.textContent=actions.textContent;actions.replaceChildren(p);}for(const e of [...actions.children]){if(e.matches('.painted-target'))continue;e.classList.add('scene-instruction');info.insertBefore(e,info.querySelector('document-stamp'));}host.dataset.interaction=String(!!isInteraction);if(isInteraction==='exercise'){for(const [i,k] of ['L','R','M'].entries()){const b=host.querySelector('[data-choice="'+k+'"]');if(b){b.classList.toggle('step-done',i<step);b.setAttribute('aria-pressed',String(i<step));}}}// Physical hit regions can lie beneath the document overlay. Expose the
// same actions in the document without moving the art or bypassing their handlers.
const physical=[...host.querySelectorAll('.painted-target.active-object,.painted-target.choice-object,.scene-key-object.choice-object')].filter(b=>!b.hidden&&b.dataset.action!=='exercise'&&!b.hasAttribute('data-c1-direct'));
if(physical.length){
 const group=document.createElement('section');group.className='scene-document-actions';group.setAttribute('aria-label','Действия с предметами');
 const heading=document.createElement('h4');heading.textContent='Действия с предметами';group.append(heading);
 for(const original of physical){
  const mirror=document.createElement('button');mirror.type='button';mirror.className='scene-paper-action scene-instruction';
  mirror.textContent=original.getAttribute('aria-label')||original.textContent;mirror.dataset.sceneAction=original.dataset.action||original.dataset.choice||'';
  mirror.disabled=original.disabled;
  mirror.addEventListener('click',()=>{if(!original.isConnected||original.disabled)return;original.click();if(original.getAttribute('aria-invalid')==='true')mirror.setAttribute('aria-invalid','true');});
  group.append(mirror);
 }
 info.insertBefore(group,info.querySelector('document-stamp'));
}
const nav=document.createElement('div');nav.className='scene-paper-nav';for(const b of [...info.querySelectorAll(':scope>button:not(.scene-instruction)')])nav.append(b);info.append(nav);}};
})();
