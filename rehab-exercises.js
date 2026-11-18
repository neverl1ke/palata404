/* Manual rope and bench scenes share the existing durable training transaction. */
(function(){'use strict';let current=null;
function open(kind,mode){
 if(current||!['rope','bench'].includes(kind))return;
 const M=PalataExerciseModel,previous=document.activeElement,dialog=document.createElement('dialog');dialog.className='rehab-exercise';dialog.dataset.exerciseKind=kind;dialog.dataset.mode=mode;
 const rope=kind==='rope',title=rope?'Скакалка':'Жим лёжа',goal=rope?10:5,energy=PalataRehabRules.equipment[kind].energy;
 dialog.setAttribute('aria-label',title);
 const header=document.createElement('header'),back=document.createElement('button'),start=document.createElement('button'),status=document.createElement('p');
 back.textContent='В комнату';back.dataset.exerciseBack='';
 start.textContent='Начать · '+goal+(rope?' прыжков':' повторов')+' · '+energy+' энергии';start.dataset.exerciseStart='';start.disabled=true;
 status.setAttribute('role','status');status.textContent='Загрузка упражнения…';header.append(back,start,status);
 const meters=document.createElement('section');meters.className='exercise-meters';const count=document.createElement('span'),bar=document.createElement('progress');count.dataset.exerciseCount='';bar.max=100;bar.value=0;bar.setAttribute('aria-label','Прогресс подхода');meters.append(count,bar);
 const viewport=document.createElement('section');viewport.className='exercise-viewport';const view=document.createElement('button');view.className='exercise-view';view.type='button';view.disabled=true;view.dataset.exerciseView='';view.setAttribute('aria-label',rope?'Прыгнуть в отмеченной зоне':'Удерживайте для подъёма, отпустите для спуска');const canvas=document.createElement('canvas');canvas.width=1672;canvas.height=941;canvas.setAttribute('aria-hidden','true');view.append(canvas);viewport.append(view);
 const timing=document.createElement('div'),rhythm=document.createElement('div'),cue=document.createElement('span'),zone=document.createElement('span'),marker=document.createElement('i');
 timing.className='exercise-timing';timing.hidden=!rope;
 rhythm.className='exercise-rhythm';rhythm.dataset.exerciseRhythm='';rhythm.setAttribute('aria-hidden','true');
 zone.className='exercise-window';zone.style.left=M.ROPE_WINDOW.start*100+'%';zone.style.width=(M.ROPE_WINDOW.end-M.ROPE_WINDOW.start)*100+'%';
 cue.className='exercise-cue';cue.dataset.exerciseCue='';rhythm.append(zone,marker);timing.append(rhythm,cue);
 dialog.append(header,meters,viewport,timing);document.body.append(dialog);
 const state=M.initial(kind),art=PalataExerciseArt.create(canvas,kind,mode);
 let ready=false,failed=false,disposed=false,raf=0,last=0,hasStarted=false,focusOnReady=false,reported=0;
 function announce(text){if(status.textContent!==text)status.textContent=text;}
 function close(){if(disposed)return;disposed=true;cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',hidden);globalThis.removeEventListener('blur',release);art.dispose();PalataRehabUI.cancelExercise(kind);dialog.close();dialog.remove();current=null;PalataRehabScene.resume();if(previous?.isConnected)previous.focus();else document.querySelector(`[data-rehab-equipment="${kind}"]`)?.focus();}
 function release(){M.release(state)}
 const settling=()=>state.ropeSettling||state.stage==='rackBack';
 function benchGuide(){
  if(state.stage==='unrack')return 'Дождитесь нижнего положения. Следующий шаг — подъём.';
  if(state.phase==='top')return 'Верхняя точка. Отпустите для плавного спуска.';
  if(state.phase==='down')return 'Спуск. Повтор засчитается в нижней точке.';
  if(state.phase==='retry')return 'Рано отпустили. Уже засчитанные повторы сохранены. Дождитесь спуска.';
  if(state.pressed)return 'Подъём. Удерживайте до верхней точки.';
  return 'Удерживайте кнопку или Пробел для подъёма. Наверху отпустите.';
 }
 function advance(now){
  const dt=last?Math.min(.05,Math.max(0,(now-last)/1000)):0;last=now;M.step(state,dt);
  if(!hasStarted)return;
  if(state.count>reported&&(!state.done||!settling())){
   reported=state.count;PalataRehabUI.advanceExercise(kind,reported/goal);
  }
  const session=PalataRehabUI.exerciseState(kind);
  if(!session.active){
   if(!state.done){state.started=false;release();}
   hasStarted=false;focusOnReady=false;
   announce(session.message||(session.success?'Подход завершён.':'Подход остановлен.'));
  }else if(state.done)announce(rope?'Подход выполнен. Скакалка останавливается.':'Подход выполнен. Штанга возвращается на стойки.');
  else if(!rope)announce(benchGuide());
 }
 function action(){
  advance(performance.now());
  const previousCycle=state.cycle,pace=M.ropeTempo(state.count).id;
  const accepted=M.press(state);
  if(!rope)return;
  if(accepted){
   const nextPace=M.ropeTempo(state.count).id;
   announce('Прыжок засчитан · '+state.count+' / '+goal+(pace===nextPace?'':nextPace==='slow'?'. Следующая группа медленнее.':'. Следующая группа в обычном темпе.'));
  }else if(previousCycle!==state.cycle)announce('В этот раз не в ритм. Засчитанные прыжки сохранены. Дождитесь следующего оборота.');
 }
 start.onclick=()=>{
  if(!ready||hasStarted||settling())return;
  if(!PalataRehabUI.startExercise(kind)){announce(PalataRehabUI.exerciseState(kind).message||'Подход сейчас недоступен.');return;}
  M.start(state);hasStarted=true;focusOnReady=true;reported=0;last=performance.now();
  announce(rope?'Пробел или касание в отмеченной зоне. Один прыжок за оборот.':benchGuide());
 };
 back.onclick=close;dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
 view.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0)return;e.preventDefault();view.setPointerCapture(e.pointerId);action()});for(const event of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(event,release);
 view.addEventListener('click',e=>{if(e.detail===0)action()});view.addEventListener('keydown',e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();if(!e.repeat)action()}});view.addEventListener('keyup',e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();release()}});globalThis.addEventListener('blur',release);
 function hidden(){release();last=0}document.addEventListener('visibilitychange',hidden);
 function frame(now){if(disposed)return;if(!dialog.isConnected){close();return}if(!document.hidden){advance(now);if(ready)art.draw(state)}else last=0;
  const meter=title+': '+state.count+' / '+goal;if(count.textContent!==meter)count.textContent=meter;bar.value=state.count/goal*100;
  if(rope){
   marker.style.left=(M.ropePhase(state)*100)+'%';
   const canJump=state.started&&Math.floor(state.time/M.PERIOD)!==state.cycle&&M.ropeInWindow(state);
   rhythm.dataset.exercisePace=M.ropeTempo(state.count).id;
   cue.dataset.cueActive=String(canJump);
   const label=canJump?'Прыгайте':state.started?'Ждите отметку':'Ритм скакалки';
   if(cue.textContent!==label)cue.textContent=label;
  }
  start.disabled=!ready||hasStarted||settling();view.disabled=!ready||!state.started||state.done||state.stage==='unrack';
  if(focusOnReady&&!view.disabled){
   focusOnReady=false;
   if([start,dialog,document.body].includes(document.activeElement))view.focus();
  }
  Object.assign(dialog.dataset,{exerciseReady:failed?'error':String(ready),exerciseCount:String(state.count),exerciseLift:state.lift.toFixed(4),exerciseStage:state.stage,exercisePhase:state.phase,exerciseTime:String(state.time),exerciseDone:String(state.done)});raf=requestAnimationFrame(frame);
 }
 current={close};dialog.showModal();raf=requestAnimationFrame(frame);art.ready.then(()=>{if(disposed)return;ready=true;announce(rope?'Начните подход. Темп меняется между группами.':'Начните подход. Пять полных повторов засчитывают тренировку.');}).catch(()=>{if(!disposed){failed=true;dialog.dataset.exerciseReady='error';announce('Не удалось загрузить упражнение. Вернитесь в комнату и попробуйте ещё раз.');}});
}
globalThis.PalataExercises=Object.freeze({open,close:()=>current?.close()});
})();
