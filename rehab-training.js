/* Permanent rehabilitation rules. Saved inside the existing profile transaction. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PalataRehabRules=api;})(globalThis,function(){
'use strict';
const version=2;
const cooldownMs=60000;
const thresholds=Object.freeze([0,3,9,18,30,45]);
const maxRank=thresholds.length-1;
// A tenth of an approach keeps old fractional rank progress exact during migration.
const pointsPerApproach=10;
const equipment=Object.freeze({
 rope:Object.freeze({name:'Скакалка',energy:6,bonus:'максимуму выносливости'}),
 pullup:Object.freeze({name:'Турник',energy:8,bonus:'точности'}),
 bench:Object.freeze({name:'Жим лёжа',energy:8,bonus:'базовому урону'}),
 bag:Object.freeze({name:'Боксёрская груша',energy:6,bonus:'шансу критического удара'})
});
const metricPercent=id=>id==='pullup'||id==='bag';
function displayBonus(id,n){return `+${n}${metricPercent(id)?' п. п.':''} к ${equipment[id].bonus}`;}
function boundedInt(input,max){return Number.isSafeInteger(input)?Math.min(max,Math.max(0,input)):0;}
function rankFrom(points){return thresholds.findLastIndex(n=>n*pointsPerApproach<=points);}
function migratePoints(completed){
 const oldRank=Math.min(maxRank,Math.floor(completed/10));
 const start=thresholds[oldRank];
 if(oldRank===maxRank)return start*pointsPerApproach;
 const end=thresholds[oldRank+1],oldRemaining=10-completed%10;
 // Late ranks grew beyond ten approaches. Honour the old amount still owed.
 const remaining=oldRemaining*Math.min(pointsPerApproach,end-start);
 return end*pointsPerApproach-remaining;
}
function normalize(raw,now=Date.now()){
 const current=raw?.version===version;
 const legacy=raw?.version===undefined;
 const progress={version};
 for(const id of Object.keys(equipment)){
  const stored=current||legacy?raw?.[id]:null;
  const completed=boundedInt(stored?.completed,current?Number.MAX_SAFE_INTEGER:50);
  const lastCompletedAt=Number.isSafeInteger(stored?.lastCompletedAt)&&stored.lastCompletedAt<=now?Math.max(0,stored.lastCompletedAt):0;
  const points=current?boundedInt(stored?.points,thresholds[maxRank]*pointsPerApproach):migratePoints(completed);
  progress[id]={completed,points,lastCompletedAt};
 }
 const pullupRank=rankFrom(progress.pullup.points);
 progress.legacyPullupDamage=current?boundedInt(raw.legacyPullupDamage,pullupRank):pullupRank;
 return progress;
}
function rank(raw,id){return Object.hasOwn(equipment,id)?rankFrom(normalize(raw)[id].points):0;}
function bonuses(raw){
 const p=normalize(raw);
 return {
  damage:p.legacyPullupDamage+rankFrom(p.bench.points),
  critical:rankFrom(p.bag.points)/100,
  energy:rankFrom(p.rope.points),
  accuracy:rankFrom(p.pullup.points)/100
 };
}
function describe(progress,id,energy,now){
 const item=progress[id],spec=equipment[id],at=rankFrom(item.points),capped=at===maxRank;
 const remainingMs=item.lastCompletedAt?Math.max(0,cooldownMs-(now-item.lastCompletedAt)):0;
 const error=capped?'Достигнут максимальный ранг.':remainingMs?'Перерыв между подходами — 60 секунд. Осталось '+Math.ceil(remainingMs/1000)+' с.':!Number.isFinite(energy)||energy<spec.energy?'Недостаточно энергии. Нужно '+spec.energy+'.':'';
 const target=capped?thresholds[at]-thresholds[at-1]:thresholds[at+1]-thresholds[at];
 const legacy=id==='pullup'&&progress.legacyPullupDamage?' · сохранено +'+progress.legacyPullupDamage+' к базовому урону':'';
 return {
  ok:!error,error,rank:at,maxRank,completed:item.completed,cooldownMs,remainingMs,
  nextThreshold:capped?null:thresholds[at+1],rankTarget:target,
  rankProgress:capped?target:(item.points-thresholds[at]*pointsPerApproach)/pointsPerApproach,
  approachesLeft:capped?0:Math.ceil((thresholds[at+1]*pointsPerApproach-item.points)/pointsPerApproach),
  currentBonus:displayBonus(id,at)+legacy,nextBonus:capped?null:displayBonus(id,at+1)+legacy,
  nextGain:capped?null:displayBonus(id,1)
 };
}
function status(raw,id,energy,now=Date.now()){
 if(!Object.hasOwn(equipment,id))return {ok:false,error:'Неизвестный снаряд.'};
 return describe(normalize(raw,now),id,energy,now);
}
function finish(raw,id,energy,now=Date.now()){
 if(!Object.hasOwn(equipment,id))return {ok:false,error:'Неизвестный снаряд.'};
 const progress=normalize(raw,now),before=describe(progress,id,energy,now);
 if(!before.ok)return {ok:false,error:before.error};
 const item=progress[id];
 item.completed=Math.min(Number.MAX_SAFE_INTEGER,item.completed+1);
 item.points=Math.min(thresholds[maxRank]*pointsPerApproach,item.points+pointsPerApproach);
 item.lastCompletedAt=now;
 const rank=rankFrom(item.points),gain=rank-before.rank;
 return {ok:true,progress,cost:equipment[id].energy,energyBonus:id==='rope'?gain:0,rank,rankUp:gain>0};
}
return Object.freeze({equipment,thresholds,maxRank,cooldownMs,normalize,rank,bonuses,status,finish});
});
