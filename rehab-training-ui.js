/* Room controls and the close-up exercises share a single profile transaction. */
(function(){
'use strict';
const R=PalataRehabRules;
const drills={
 rope:'10 прыжков в ритм',
 pullup:'5 подтягиваний',
 bench:'5 полных повторений',
 bag:'6 ударов с паузами'
};
const approachWord={one:'подход',few:'подхода',many:'подходов',other:'подхода'};
const plural=new Intl.PluralRules('ru');
const formatProgress=new Intl.NumberFormat('ru',{maximumFractionDigits:1});
const unavailable='Тренировка доступна в кабинете реабилитации.';
let root=null,context=null,selected='rope',active=null,lastResult=null,timer=null;

function equipmentName(id){
 return id==='bag'&&context?.mode==='trip'?'Манекен':R.equipment[id].name;
}
function allowed(){
 return context?.allowed()===true&&(!active||context.mode===active.mode);
}
function sessionState(id){
 const session=active?.id===id?active:null;
 const result=lastResult?.id===id?lastResult:null;
 return {active:!!session,progress:session?session.progress*100:0,success:!!result?.ok,message:result?.message||''};
}
function report(id,ok,message){
 lastResult={id,ok,message};
 paint();
}
function clearSession(){
 active=null;
 window.PalataRehabScene?.setTraining(null);
}
function stop(message){
 const id=active.id;
 clearSession();
 report(id,false,message);
}
function begin(id){
 if(active)return false;
 if(!allowed()){
  report(id,false,unavailable);
  return false;
 }
 updateEnergyTimer();
 const check=R.status(stats.rehabTraining,id,stats.energy);
 if(!check.ok){
  report(id,false,check.error);
  return false;
 }
 lastResult=null;
 selected=id;
 active={id,mode:context.mode,progress:0};
 window.PalataRehabScene?.setTraining(id);
 paint();
 return true;
}
function finish(id){
 clearSession();
 updateEnergyTimer();
 // Journal one replacement snapshot. A failed journal rolls back both progress and energy.
 const result=weaponTransaction(()=>{
  const next=R.finish(stats.rehabTraining,id,stats.energy);
  if(!next.ok)return next;
  stats.rehabTraining=next.progress;
  stats.energy-=next.cost;
  stats.maxEnergy+=next.energyBonus;
  return {ok:true,rank:next.rank,rankUp:next.rankUp,cost:next.cost};
 });
 if(!result.ok){
  report(id,false,result.error);
  return;
 }
 const completion=`Подход засчитан. Списано: ${result.cost} ед. энергии.`;
 const point=result.rankUp&&result.rank===1?' +1 очко боевой специализации за первый ранг на этом снаряде.':'';
 const text=result.rankUp?`${completion} Присвоен ранг ${result.rank}. Постоянный бонус применён.`:completion;
 report(id,true,text+point+(result.pendingSave?' Результат записан в журнал. Сохранение повторится.':''));
}
function advance(id,progress){
 if(!active||active.id!==id||!Number.isFinite(progress))return;
 if(!allowed()){
  stop('Тренировка прервана. Энергия не списана.');
  return;
 }
 active.progress=Math.max(active.progress,Math.min(1,progress));
 if(active.progress===1){
  finish(id);
  return;
 }
 const meter=root?.querySelector('[data-session-progress]');
 if(meter)meter.value=active.progress*100;
}
function cancel(id){
 if(active&&active.id===id)stop('Тренировка отменена. Энергия не списана.');
}
function element(tag,text,cls){
 const node=document.createElement(tag);
 if(text!==undefined)node.textContent=text;
 if(cls)node.className=cls;
 return node;
}
function button(text){
 const node=element('button',text);
 node.type='button';
 return node;
}
function trackValue(parent,title,key){
 const value=element('dd');
 value.dataset[key]='';
 parent.append(element('dt',title),value);
}
function openExercise(){
 if(selected==='bag')window.PalataBoxing.open(context.mode);
 else if(selected==='pullup')window.PalataPullups.open(context.mode);
 else window.PalataExercises.open(selected,context.mode);
}
function trackCard(){
 const card=element('section',undefined,'rehab-track');
 const title=element('h5');
 title.dataset.trackTitle='';
 const practice=element('p',undefined,'rehab-drill');
 practice.dataset.drill='';
 const progress=element('progress');
 progress.value=0;
 progress.dataset.rankProgress='';
 progress.setAttribute('aria-label','Прогресс ранга');
 const summary=element('p',undefined,'rehab-rank-summary');
 summary.dataset.rankSummary='';
 const values=element('dl',undefined,'rehab-bonus');
 trackValue(values,'Действующий бонус','currentBonus');
 trackValue(values,'Бонус следующего ранга','nextBonus');
 const wait=element('p',undefined,'rehab-readiness');
 wait.dataset.remaining='';
 const start=button('Открыть упражнение');
 start.addEventListener('click',openExercise);
 card.append(title,practice,progress,summary,values,wait,start);
 return card;
}
function setText(node,value){
 if(node.textContent!==value)node.textContent=value;
}
function updateTrack(status,isAllowed){
 const card=root.querySelector('.rehab-track');
 const name=equipmentName(selected);
 const title=card.querySelector('[data-track-title]');
 setText(title,`${name} · ранг ${status.rank} из ${status.maxRank}`);
 setText(card.querySelector('[data-drill]'),`${drills[selected]} · ${R.equipment[selected].energy} ед. энергии`);
 const rankSummary=card.querySelector('[data-rank-summary]');
 const bar=card.querySelector('[data-rank-progress]');
 const capped=status.rank>=status.maxRank;
 if(bar.max!==status.rankTarget)bar.max=status.rankTarget;
 if(bar.value!==status.rankProgress)bar.value=status.rankProgress;
 const meterLabel=`${name} · прогресс ранга`;
 if(bar.getAttribute('aria-label')!==meterLabel)bar.setAttribute('aria-label',meterLabel);
 const meterValue=`${formatProgress.format(status.rankProgress)} из ${status.rankTarget} зачётных подходов`;
 if(bar.getAttribute('aria-valuetext')!==meterValue)bar.setAttribute('aria-valuetext',meterValue);
 const approaches=status.approachesLeft;
 setText(rankSummary,capped?'Все ранги получены.':`До повышения: ${approaches} ${approachWord[plural.select(approaches)]}.`);
 setText(card.querySelector('[data-current-bonus]'),status.currentBonus);
 const nextBonus=capped?'Максимальный ранг':`${status.nextBonus} (${status.nextGain} за повышение)`;
 setText(card.querySelector('[data-next-bonus]'),nextBonus+(status.rank===0?' и 1 очко боевой специализации':''));
 const remaining=card.querySelector('[data-remaining]');
 remaining.dataset.seconds=String(Math.ceil(status.remainingMs/1000));
 const message=active?'Подход выполняется.':capped?'':status.remainingMs>0?
  `Следующий подход через ${remaining.dataset.seconds} с.`:status.ok?(isAllowed?'Можно начать.':'Доступно после текущего действия.'):status.error;
 remaining.hidden=capped;
 setText(remaining,message);
 const start=card.querySelector('button');
 start.dataset.train=selected;
 start.disabled=!isAllowed||!!active||!status.ok;
}
function paint(){
 if(!root)return;
 const isAllowed=allowed();
 const now=Date.now();
 const energy=stats.energy;
 const progress=stats.rehabTraining;
 const available=root.querySelector('[data-rehab-energy]');
 setText(available,`Энергия: ${energy} / ${stats.maxEnergy}`);
 for(const item of root.querySelectorAll('[data-select-equipment]')){
  const id=item.dataset.selectEquipment;
  const state=R.status(progress,id,energy,now);
  item.setAttribute('aria-pressed',String(id===selected));
  setText(item.querySelector('[data-track-rank]'),`Ранг ${state.rank}/${state.maxRank}`);
  if(id===selected)updateTrack(state,isAllowed);
 }
 const mat=root.querySelector('[data-practice-mat]');
 if(mat)mat.disabled=!isAllowed||!!active;
 const practiceCount=root.querySelector('[data-mat-count]');
 setText(practiceCount,`Выполнено: ${context.matCount||0}.`);
 const session=root.querySelector('.rehab-session');
 session.hidden=!active;
 if(active){
  const title=session.querySelector('[data-session-title]');
  setText(title,`${equipmentName(active.id)}: подход выполняется.`);
  session.querySelector('[data-session-progress]').value=active.progress*100;
 }
 const message=root.querySelector('[role="status"]');
 setText(message,sessionState(selected).message);
}
function tick(){
 if(active&&!allowed())stop('Тренировка прервана. Энергия не списана.');
 if(!root?.isConnected&&!active){
  clearInterval(timer);
  timer=null;
  return;
 }
 paint();
}
function render(host,ctx){
 context=ctx;
 root=element('section',undefined,'rehab-training');
 root.setAttribute('aria-label','Карта восстановления');
 const heading=element('h4','Карта восстановления');
 const note=element('p','Ранги общие для обоих режимов. Энергия списывается за завершённый подход. Перерыв на том же тренажёре — 60 секунд.');
 const energy=element('p',undefined,'rehab-energy');
 energy.dataset.rehabEnergy='';
 const nav=element('nav');
 nav.setAttribute('aria-label','Тренажёры');
 for(const id of Object.keys(R.equipment)){
  const item=button(equipmentName(id));
  item.dataset.selectEquipment=id;
  const rank=element('small');
  rank.dataset.trackRank='';
  item.append(rank);
  item.addEventListener('click',()=>{
   selected=id;
   paint();
  });
  nav.append(item);
 }
 const track=trackCard();
 const message=element('p',undefined,'rehab-feedback');
 message.setAttribute('role','status');
 const session=element('section',undefined,'rehab-session');
 const sessionTitle=element('p');
 sessionTitle.dataset.sessionTitle='';
 const progress=element('progress');
 progress.max=100;
 progress.dataset.sessionProgress='';
 progress.setAttribute('aria-label','Выполнение подхода');
 const cancelButton=button('Отменить подход');
 cancelButton.addEventListener('click',()=>cancel(active?.id));
 session.append(sessionTitle,progress,cancelButton);
 const mat=element('section',undefined,'rehab-mat');
 const matCount=element('p');
 matCount.dataset.matCount='';
 mat.append(element('h5','Координация на мате'),element('p','Короткая проба с визуальными подсказками и паузами. Помогает освоить индикатор следующей атаки. Без расхода энергии и изменения рангов.'),matCount);
 if(context.mode==='patient'&&context.practiceMat){
  const practice=button('Выполнить пробу');
  practice.dataset.practiceMat='';
  practice.addEventListener('click',()=>context.practiceMat());
  mat.append(practice);
 }else{
  mat.append(element('p','Доступно в режиме «Пациент».'));
 }
 root.append(heading,note,energy,nav,track,message,session,mat);
 host.insertBefore(root,host.querySelector('.quest-note'));
 paint();
 if(active)window.PalataRehabScene?.setTraining(active.id);
 if(timer===null)timer=setInterval(tick,500);
}

window.PalataRehabUI=Object.freeze({
 startExercise(id){return (id==='rope'||id==='bench')&&begin(id);},
 advanceExercise:advance,
 cancelExercise:cancel,
 exerciseState:sessionState,
 startPullups(){return begin('pullup');},
 advancePullups(value){advance('pullup',value);},
 cancelPullups(){cancel('pullup');},
 pullupState(){return sessionState('pullup');},
 startBoxing(){return begin('bag');},
 advanceBoxing(value){advance('bag',value);},
 cancelBoxing(){cancel('bag');},
 boxingState(){return sessionState('bag');},
 select(id){
  if(!Object.hasOwn(R.equipment,id))return;
  selected=id;
  context?.reveal();
 },
 render
});
})();
