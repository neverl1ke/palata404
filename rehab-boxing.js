/* Separate transparent sprites: the wall never moves with a punch. */
(function(){
'use strict';
let current=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const combinations=[['right','left'],['left','right'],['right','left']];
const trainingOrder=combinations.flat();
const fistNames={right:'правая',left:'левая'};
function sprite(file,viewBox,width,height,cls){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),image=document.createElementNS(ns,'image');
 svg.setAttribute('viewBox',viewBox);svg.style.overflow='hidden';svg.setAttribute('aria-hidden','true');svg.classList.add(cls);image.setAttribute('href',file);image.setAttribute('width',width);image.setAttribute('height',height);svg.append(image);return svg;
}
function arm(id){
 const right=id==='right',svg=sprite('assets/rehabilitation/boxing-fists-painted.png',right?'887 0 887 887':'0 0 887 887',1774,887,'boxing-fist');
 const guard=svg.querySelector('image'),strike=guard.cloneNode();
 strike.setAttribute('href','assets/rehabilitation/boxing-fists-extended.png');strike.setAttribute('transform',right?'translate(15 -60)':'translate(-15 -60)');strike.style.opacity='0';
 guard.classList.add('boxing-guard-art');strike.classList.add('boxing-strike-art');svg.append(strike);svg.classList.add(id);svg.setAttribute('preserveAspectRatio','xMidYMax meet');svg.armFrames={guard,strike};return svg;
}
function poseBlend(t){const q=Math.max(0,Math.min(1,(t-.15)/.5));return q*q*(3-2*q);}
function open(mode){
 if(current)return;
 const previous=document.activeElement,dialog=document.createElement('dialog');dialog.className='rehab-boxing';dialog.dataset.mode=mode;
 dialog.setAttribute('aria-label',mode==='trip'?'Тренировка с манекеном':'Тренировка с боксёрской грушей');
 const toolbar=document.createElement('header'),back=document.createElement('button'),start=document.createElement('button'),notice=document.createElement('p'),progress=document.createElement('progress'),sequence=document.createElement('p');
 back.textContent='В комнату';back.dataset.boxingBack='';start.textContent='Начать подход · '+PalataRehabRules.equipment.bag.energy+' энергии';start.dataset.boxingStart='';notice.setAttribute('role','status');progress.max=100;progress.value=0;progress.setAttribute('aria-label','Прогресс подхода');
 sequence.className='boxing-sequence';sequence.dataset.boxingSequence='';sequence.hidden=true;
 toolbar.append(back,start,progress,notice,sequence);
 const stage=document.createElement('div');stage.className='boxing-stage';
 const background=sprite('assets/rehabilitation/boxing-backgrounds.png',mode==='trip'?'0 0 1672 486':'0 494 1672 447',1672,941,'boxing-background');
 background.setAttribute('preserveAspectRatio','xMidYMid slice');
 const target=document.createElement('button');target.className='boxing-target';target.dataset.boxingTarget='';target.setAttribute('aria-label','Ударить '+(mode==='trip'?'манекен':'грушу'));
 target.append(sprite('assets/rehabilitation/boxing-targets.png',mode==='trip'?'330 0 340 941':'1000 0 360 941',1671,941,'boxing-target-art'));
 const left=arm('left'),right=arm('right');
 const impact=document.createElement('div');impact.className='boxing-impact';impact.setAttribute('aria-hidden','true');
 impact.innerHTML='<svg viewBox="0 0 100 100"><g fill="none" stroke="#e8dab8" stroke-width="3" stroke-linecap="round"><path d="M15 30L31 39M12 60L29 55M40 10L44 28M72 16L62 32M88 43L73 46M80 78L67 66M45 89L47 73"/></g><ellipse cx="51" cy="51" rx="15" ry="12" fill="#cab88e" opacity=".22"/></svg>';
 const light=document.createElement('div');light.className='boxing-light';stage.append(background,target,left,right,impact,light);dialog.append(toolbar,stage);document.body.append(dialog);
 let raf=0,disposed=false,last=0,punch=null,next='right',angle=0,velocity=0,hits=0,accepted=0,ready=false,started=false,restUntil=0,impactAt=-Infinity;
 function showSequence(){
  sequence.hidden=!started;
  if(!started)return;
  const group=Math.min(Math.floor(accepted/2),combinations.length-1);
  const order=combinations[group].map(hand=>fistNames[hand]).join(' → ');
  const step=trainingOrder[accepted];
  sequence.textContent='Серия '+(group+1)+' / '+combinations.length+' · '+order+' · '+accepted+' / '+trainingOrder.length+(step?' · Следующий удар: '+fistNames[step]:'');
 }
 function close(){if(disposed)return;disposed=true;cancelAnimationFrame(raf);window.PalataRehabUI.cancelBoxing();dialog.close();dialog.remove();current=null;window.PalataRehabScene.resume();if(previous?.isConnected)previous.focus();else document.querySelector('[data-rehab-equipment=bag]')?.focus();}
 current={close};back.onclick=close;dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
 start.onclick=()=>{
  if(!ready||started||punch||performance.now()<restUntil)return;
  if(!window.PalataRehabUI.startBoxing()){notice.textContent=window.PalataRehabUI.boxingState().message||'Подход сейчас недоступен.';return;}
  started=true;hits=accepted=0;progress.value=0;start.disabled=true;
  dialog.dataset.boxingHits='0';dialog.dataset.boxingAccepted='0';dialog.dataset.boxingPhase='ready';
  notice.textContent='Один удар за нажатие. После пары дождитесь паузы. Промедление не сбрасывает серию.';
  showSequence();target.focus();
 };
 // Map the leading knuckle and target cheek into screen coordinates. This
 // keeps a hook on the visible side of the prop, across viewport sizes.
 function hookGeometry(id){
  const hand=id==='right'?right:left,old=hand.style.transform;hand.style.transform='none';
  const rect=hand.getBoundingClientRect(),room=stage.getBoundingClientRect();
  const knuckle=new DOMPoint(id==='right'?1219:555,120).matrixTransform(hand.getScreenCTM());
  hand.style.transform=old;
  const art=target.querySelector('svg'),x=mode==='trip'?(id==='right'?615:370):(id==='right'?1310:1040);
  const contactPoint=new DOMPoint(x,480).matrixTransform(art.getScreenCTM());
  return{knuckle,contactPoint,pivot:{x:rect.left+rect.width*.5,y:rect.top+rect.height*.9},room,sx:room.width/stage.clientWidth,sy:room.height/stage.clientHeight};
 }
 function aimKnuckle(pose,geometry,point,rotation,scale){
  const dx=geometry.knuckle.x-geometry.pivot.x,dy=geometry.knuckle.y-geometry.pivot.y,a=rotation*Math.PI/180;
  pose.x=(point.x-geometry.pivot.x-(dx*Math.cos(a)-dy*Math.sin(a))*scale)/geometry.sx;
  pose.y=(point.y-geometry.pivot.y-(dx*Math.sin(a)+dy*Math.cos(a))*scale)/geometry.sy;
  pose.r=rotation;pose.s=scale;
 }
 function between(a,b,t){return{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};}
 function throwPunch(){
  if(punch||disposed||target.disabled||performance.now()<restUntil)return;
  const hand=started?trainingOrder[accepted]:next;
  if(!hand)return;
  punch={hand,time:performance.now(),contact:false,training:started,...hookGeometry(hand)};
  dialog.dataset.boxingStrike='corner-diagonal';
  if(!started)next=next==='right'?'left':'right';
  dialog.dataset.boxingHand=hand;dialog.dataset.boxingPhase='windup';
 }
 target.onclick=event=>{event.stopPropagation();throwPunch();};stage.onclick=throwPunch;
 target.addEventListener('keydown',event=>{
  if(event.repeat&&[' ','Enter'].includes(event.key))event.preventDefault();
 });
 function frame(time){
  if(disposed)return;
  if(!dialog.isConnected){close();return;}
  const dt=Math.min(.032,last?(time-last)/1000:0);last=time;
  const poses={left:{x:0,y:0,r:0,s:1},right:{x:0,y:0,r:0,s:1}};
  if(punch){
   const elapsed=Math.max(0,time-punch.time),side=punch.hand==='right'?1:-1,pose=poses[punch.hand],base=punch.knuckle,room=punch.room;
   const chamber={x:Math.max(room.left+room.width*.12,Math.min(room.right-room.width*.12,base.x+side*room.width*.02)),y:Math.min(room.bottom-room.height*.09,base.y+room.height*.025)};
   const strikeScale=1.2;pose.idleBlend=0;
   let point,rotation,scale;
   if(elapsed<150){
    const q=elapsed/150,t=q*q*(3-2*q);point={x:base.x+(chamber.x-base.x)*t,y:base.y+(chamber.y-base.y)*t};rotation=-side*8*t;scale=1;
   }else if(elapsed<350){
    const q=(elapsed-150)/200,t=q*q;
    point=between(chamber,punch.contactPoint,t);
    pose.blur=Math.min(1.7,Math.hypot(punch.contactPoint.x-chamber.x,punch.contactPoint.y-chamber.y)*2*q/200*.35);
    rotation=-side*8;scale=1+(strikeScale-1)*t;pose.artBlend=poseBlend(t);
   }else{
    const age=punch.contactAt?time-punch.contactAt:0;
    if(age<280){
     const q=Math.min(1,Math.max(0,age-80)/200),t=q*q*(3-2*q);
     point=between(punch.contactPoint,chamber,t);rotation=-side*8;scale=strikeScale+(1-strikeScale)*t;pose.artBlend=poseBlend(1-t);
    }else{
     const q=Math.min(1,(age-280)/170),t=q*q*(3-2*q);
     point=between(chamber,base,t);rotation=-side*8*(1-t);scale=1;pose.idleBlend=t;
    }
   }
   aimKnuckle(pose,punch,point,rotation,scale);
   if(elapsed>=150&&elapsed<350)dialog.dataset.boxingPhase='forward';
   if(elapsed>=350&&!punch.contact){
    punch.contact=true;punch.contactAt=time;hits++;velocity+=punch.hand==='right'?1.05:-1.05;impactAt=time;
    const rect=stage.getBoundingClientRect();
    impact.style.left=((punch.contactPoint.x-rect.left)/punch.sx)+'px';impact.style.top=((punch.contactPoint.y-rect.top)/punch.sy)+'px';
    dialog.dataset.boxingImpact=punch.hand;dialog.dataset.boxingHits=String(hits);dialog.dataset.boxingPhase='contact';
    if(!started)notice.textContent=(punch.hand==='right'?'Удар правой.':'Удар левой.')+' Пробных ударов: '+hits;
   }
   if(punch.contact&&time-punch.contactAt>=80)dialog.dataset.boxingPhase=time-punch.contactAt<280?'return':'recover';
   if(punch.contact&&time-punch.contactAt>=450){
    const training=punch.training;
    punch=null;
    if(training&&started){
     accepted++;
     dialog.dataset.boxingAccepted=String(accepted);
     window.PalataRehabUI.advanceBoxing(accepted/trainingOrder.length);
     showSequence();
    }
    if(hits%2===0&&(!training||accepted<trainingOrder.length)){
     restUntil=time+1000;dialog.dataset.boxingRestStarted=String(time);dialog.dataset.boxingPhase='cooldown';notice.textContent='Пара завершена. Пауза 1 секунда.';
    }else{
     dialog.dataset.boxingPhase='ready';
     if(training&&accepted<trainingOrder.length)notice.textContent='Следующий удар готов.';
    }
   }
  }
  if(!punch&&restUntil&&time>=restUntil){restUntil=0;dialog.dataset.boxingPhase='ready';notice.textContent=started?'Следующая серия готова.':'Следующая пробная пара: правая → левая.';}
  dialog.dataset.boxingRest=String(Math.max(0,Math.ceil(restUntil-time)));
  for(const [id,hand]of [['left',left],['right',right]]){
   const pose=poses[id],breath=pose.idleBlend??1,breathX=Math.sin(time/850+(id==='left'?0:.4))*2*breath,breathY=Math.sin(time/610+(id==='left'?0:.25))*3*breath;
   hand.style.filter=!reduced.matches&&pose.blur?`blur(${pose.blur.toFixed(2)}px)`:'none';
   hand.style.transform=reduced.matches?'none':`translate(${pose.x+breathX}px,${pose.y+breathY}px) rotate(${pose.r}deg) scale(${pose.s})`;
   const blend=reduced.matches?0:pose.artBlend??0;hand.armFrames.guard.style.opacity=String(1-blend);hand.armFrames.strike.style.opacity=String(blend);
  }
  const impactAge=time-impactAt,impactVisible=!reduced.matches&&impactAge>=0&&impactAge<190;
  impact.style.opacity=impactVisible?String(1-impactAge/190):'0';impact.style.transform=`translate(-50%,-50%) scale(${.7+Math.min(1,impactAge/190)*.5})`;
  dialog.dataset.boxingEffect=impactVisible?'impact':'none';
  velocity+=(-24*angle-4.5*velocity)*dt;angle+=velocity*dt;angle=Math.max(-.2,Math.min(.2,angle));
  target.style.transform=reduced.matches?'none':`rotate(${angle*180/Math.PI}deg)`;dialog.dataset.boxingAngle=angle.toFixed(5);
  const phase=time%14000,dip=phase>7600&&phase<8350?Math.sin((phase-7600)/750*Math.PI):phase>8550&&phase<9200?.65*Math.sin((phase-8550)/650*Math.PI):0;
  light.style.opacity=reduced.matches?'0':String(dip*(mode==='trip'?.25:.12));
  const session=window.PalataRehabUI.boxingState();
  if(session.active)progress.value=session.progress;
  else if(started){
   progress.value=session.success?100:0;notice.textContent=session.message||'Подход остановлен.';
   started=false;next='right';hits=0;showSequence();
  }
  start.disabled=!ready||started||Boolean(punch)||time<restUntil;
  raf=requestAnimationFrame(frame);
 }
 target.disabled=true;start.disabled=true;notice.textContent='Загрузка тренировки…';
 dialog.showModal();raf=requestAnimationFrame(frame);
 Promise.all(['assets/rehabilitation/boxing-backgrounds.png','assets/rehabilitation/boxing-targets.png','assets/rehabilitation/boxing-fists-painted.png','assets/rehabilitation/boxing-fists-extended.png'].map(source=>{const image=new Image();image.src=source;return image.decode();})).then(()=>{
  if(disposed)return;ready=true;dialog.dataset.boxingReady='true';target.disabled=false;start.disabled=false;
  notice.textContent='Нажатие по цели, Пробел или Enter — пробный удар. Подход состоит из трёх пар.';target.focus();
 }).catch(()=>{if(!disposed){dialog.dataset.boxingReady='error';notice.textContent='Не удалось загрузить изображения. Вернитесь в комнату и попробуйте ещё раз.';}});
}
window.PalataBoxing=Object.freeze({open,close:()=>current?.close()});
})();
