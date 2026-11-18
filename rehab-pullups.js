/* First-person pull-ups: approved scene, projection and cuff artwork stay intact. */
(function(){
'use strict';
let current=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),M=PalataPullupModel;
function open(mode){
 if(current)return;const previous=document.activeElement,dialog=document.createElement('dialog');dialog.className='rehab-pullups';dialog.dataset.mode=mode;dialog.setAttribute('aria-label','Подтягивания на турнике');
 const header=document.createElement('header'),back=document.createElement('button'),start=document.createElement('button'),status=document.createElement('p');back.textContent='Назад в комнату';back.dataset.pullupBack='';start.textContent='Начать · 5 подтягиваний · '+PalataRehabRules.equipment.pullup.energy+' энергии';start.dataset.pullupStart='';start.disabled=true;status.setAttribute('role','status');status.textContent='Загрузка турника…';header.append(back,start,status);
 const meters=document.createElement('section');meters.className='pullup-meters';
 const count=document.createElement('label'),progress=document.createElement('progress'),heightLabel=document.createElement('label'),heightTrack=document.createElement('span'),height=document.createElement('progress');count.textContent='Повторы: 0 / 5';count.dataset.pullupCount='';progress.max=5;progress.value=0;progress.setAttribute('aria-label','Завершённые повторы');heightLabel.textContent='Высота: 0% · цель 100%';heightTrack.className='pullup-height-track';height.max=100;height.value=0;height.setAttribute('aria-label','Высота подтягивания до цели');heightTrack.append(height);meters.append(count,progress,heightLabel,heightTrack);
 const viewport=document.createElement('section');viewport.className='pullup-viewport';const view=document.createElement('button');view.className='pullup-view';view.disabled=true;view.dataset.pullupView='';view.setAttribute('aria-label','Удерживайте пробел, Enter или экран, чтобы подтянуться');const image=document.createElement('img');image.className='pullup-main';image.src='assets/rehabilitation/pullup-'+(mode==='trip'?'trip':'patient')+'.png';image.alt='Руки держат изогнутые концы турника; взгляд вверх';image.draggable=false;const ceiling=document.createElement('img');ceiling.className='pullup-ceiling';ceiling.src=image.src;ceiling.alt='';ceiling.setAttribute('aria-hidden','true');const world=document.createElement('span');world.className='pullup-world';world.append(image,ceiling);const canvas=document.createElement('canvas');canvas.className='pullup-sleeves';canvas.width=1672;canvas.height=941;canvas.setAttribute('aria-hidden','true');const hint=document.createElement('span');hint.className='pullup-action-hint';hint.setAttribute('aria-hidden','true');hint.textContent='Удерживайте пробел или экран';view.append(world,canvas,hint);viewport.append(view);dialog.append(header,meters,viewport);document.body.append(dialog);
 let art=null;try{art=PalataPullupArt.create(canvas,mode);}catch(error){canvas.remove();}
 let model=M.initial(),active=false,disposed=false,ready=false,raf=0,last=0,pointer=null;const keys=new Set();
 function setHeld(down){advance(performance.now());if(active)M.hold(model,down);else if(!down)M.hold(model,false);}
 function release(){pointer=null;keys.clear();setHeld(false);}
 function close(){if(disposed)return;active=false;PalataRehabUI.cancelPullups();release();disposed=true;cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',hidden);document.removeEventListener('keyup',keyUp);window.removeEventListener('blur',release);art?.dispose();dialog.close();dialog.remove();current=null;PalataRehabScene.resume();if(previous?.isConnected)previous.focus();else document.querySelector('[data-rehab-equipment=pullup]')?.focus();}
 current={close};back.onclick=close;dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 start.onclick=()=>{if(PalataRehabUI.startPullups()){model=M.initial();pointer=null;keys.clear();active=true;last=performance.now();start.disabled=true;view.focus();status.textContent='Удерживайте пробел или экран до отметки 100%. Вверху отпустите: спуск плавный и автоматический. Затем повторите.';}else status.textContent=PalataRehabUI.pullupState().message||'Подход недоступен: проверьте энергию или другое активное занятие.';};
 view.addEventListener('pointerdown',e=>{if(e.button!==0||!active||pointer!==null)return;e.preventDefault();pointer=e.pointerId;view.focus({preventScroll:true});view.setPointerCapture(e.pointerId);setHeld(true);});
 function pointerUp(e){if(e.pointerId!==pointer)return;pointer=null;setHeld(keys.size>0);}
 view.addEventListener('pointerup',pointerUp);view.addEventListener('pointercancel',pointerUp);view.addEventListener('lostpointercapture',pointerUp);
 view.addEventListener('contextmenu',e=>e.preventDefault());view.addEventListener('click',e=>e.preventDefault());
 view.addEventListener('keydown',e=>{if(![' ','Enter'].includes(e.key))return;e.preventDefault();if(e.repeat||!active)return;keys.add(e.key);setHeld(true);});
 function keyUp(e){if(!keys.has(e.key))return;e.preventDefault();keys.delete(e.key);setHeld(keys.size>0||pointer!==null);}
 document.addEventListener('keyup',keyUp);view.addEventListener('blur',release);window.addEventListener('blur',release);
 function advance(time){
  time=Math.max(last,time);
  const dt=last?(time-last)/1000:0;last=time;
  if(active||model.phase==='down')M.step(model,dt);
  if(active){
   PalataRehabUI.advancePullups(model.reps/model.target);
   const session=PalataRehabUI.pullupState();
   if(!session.active){active=false;pointer=null;keys.clear();M.hold(model,false);status.textContent=session.message||(session.success?'Подход завершён. Результат сохранён.':'Подход остановлен.');}
  }
  start.disabled=!ready||active||model.phase==='down';
 }
 function frame(time){
  if(disposed)return;if(!dialog.isConnected){close();return;}advance(time);
  count.textContent='Повторы: '+model.reps+' / '+model.target;progress.value=model.reps;
  const percent=Math.round(model.lift*100);height.value=percent;heightLabel.textContent='Высота: '+percent+'% · цель 100%';height.setAttribute('aria-valuetext',percent+' из 100');
  hint.textContent=model.complete?'Подход завершён':!active?'Удерживайте пробел или экран':model.phase==='down'?(model.held?'Повтор засчитан — отпустите':'Плавный спуск'):(model.held&&model.engaged?'Тянитесь до отметки 100%':model.held?'Отпустите для следующего повтора':'Удерживайте для следующего повтора');
  const pose=PalataPullupArt.projection(model.lift);
  world.style.transform=reduced.matches?'none':`translateY(${pose.shift*100}%) scale(${pose.scale})`;
  ceiling.style.visibility=reduced.matches?'hidden':'visible';
  if(ready)art?.draw(model.lift,!reduced.matches);
  dialog.dataset.pullupLift=model.lift.toFixed(4);dialog.dataset.pullupReps=String(model.reps);dialog.dataset.pullupPhase=model.phase;dialog.dataset.pullupMotion=model.motion;dialog.dataset.pullupEffort=model.effort.toFixed(4);dialog.dataset.pullupHeld=String(model.held);dialog.dataset.pullupHolds=String(model.holds);
  raf=requestAnimationFrame(frame);
 }
 function hidden(){if(document.hidden){release();last=0;}}
 document.addEventListener('visibilitychange',hidden);
 dialog.showModal();raf=requestAnimationFrame(frame);
 Promise.all([image.decode(),art?.ready]).then(()=>{if(disposed)return;ready=true;dialog.dataset.pullupReady='true';dialog.dataset.pullupRenderer=art?'webgl':'image';start.disabled=false;view.disabled=false;status.textContent='Начните подход. Одно удержание — один подъём; отпустите и удерживайте снова для следующего повтора.';}).catch(()=>{if(!disposed){dialog.dataset.pullupReady='error';status.textContent='Не удалось загрузить сцену. Вернитесь в комнату и попробуйте снова.';}});
}
window.PalataPullups=Object.freeze({open,close:()=>current?.close()});
})();
