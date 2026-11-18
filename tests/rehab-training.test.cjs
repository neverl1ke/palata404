const {test}=require('node:test');
const assert=require('node:assert/strict');
const R=require('../rehab-training.js');

function train(id,count,progress={}){
 const outcomes=[];
 for(let i=0;i<count;i++){
  const result=R.finish(progress,id,100,100000+i*R.cooldownMs);
  assert.equal(result.ok,true);
  outcomes.push(result);
  progress=result.progress;
 }
 return outcomes;
}

test('early and later thresholds award each permanent rank once, with no separate mode account',()=>{
 const approaches=train('rope',45);
 assert.deepEqual(approaches.flatMap((step,i)=>step.rankUp?[i+1]:[]),[3,9,18,30,45]);
 const {progress}=approaches.at(-1);
 assert.equal(approaches.reduce((sum,step)=>sum+step.energyBonus,0),5);
 assert.equal(R.rank(progress,'rope'),5);
 assert.equal(R.status(progress,'rope',100,9999999).nextThreshold,null);
 assert.equal(R.finish(progress,'rope',100,9999999).ok,false);
 assert.deepEqual(R.bonuses(progress),{damage:0,critical:0,energy:5,accuracy:0});
});

test('the first ranks of the four equipment tracks stack within one full starter energy pool',()=>{
 let progress={},energy=100;
 for(let round=0;round<3;round++){
  for(const [index,id] of Object.keys(R.equipment).entries()){
   const step=R.finish(progress,id,energy,100000+round*R.cooldownMs+index*1000);
   assert.equal(step.ok,true);
   progress=step.progress;
   energy-=step.cost;
  }
 }
 assert.equal(energy,16);
 assert.deepEqual(R.bonuses(progress),{damage:1,critical:.01,energy:1,accuracy:.01});
 assert.equal(R.status(progress,'bench',energy,300000).approachesLeft,6);
});

test('cooldown and insufficient energy are shown without changing the save; a different equipment track remains available',()=>{
 const first=R.finish({},'bench',100,100000);
 const snapshot=JSON.stringify(first.progress);
 assert.equal(R.status(first.progress,'bench',100,159999).remainingMs,1);
 assert.equal(R.finish(first.progress,'bench',100,159999).ok,false);
 assert.equal(R.finish(first.progress,'rope',6,100000).ok,true);
 assert.equal(R.finish(first.progress,'bench',7,160000).ok,false);
 assert.equal(R.finish(first.progress,'bench',8,160000).ok,true);
 assert.equal(JSON.stringify(first.progress),snapshot);
 assert.equal(R.finish({},'unknown',100).ok,false);
});

test('migration preserves completed ranks, exact partial progress, and accrued pull-up damage',()=>{
 const legacy={rope:{completed:9,lastCompletedAt:15000},pullup:{completed:21},bench:{completed:10},bag:{completed:50}};
 const p=R.normalize(legacy,50000);
 assert.equal(p.rope.completed,9);
 assert.equal(R.status(p,'rope',100,50000).rankProgress,2.7);
 assert.equal(R.status(p,'rope',100,50000).remainingMs,25000);
 assert.equal(R.status(p,'pullup',100,50000).rankProgress,.9);
 assert.deepEqual(R.bonuses(p),{damage:3,critical:.05,energy:0,accuracy:.02});
 assert.deepEqual(R.normalize(JSON.parse(JSON.stringify(p)),50000),p);
 const rope=R.finish(p,'rope',100,75000);
 assert.deepEqual([rope.rank,rope.progress.rope.completed,rope.energyBonus],[1,10,1]);
 assert.deepEqual(R.normalize(rope.progress,80000),rope.progress);
 assert.deepEqual(R.bonuses(rope.progress),{damage:3,critical:.05,energy:1,accuracy:.02});
});

test('a nearly complete legacy late rank never takes more approaches than before',()=>{
 const old={bench:{completed:49}};
 const p=R.normalize(old);
 assert.equal(R.rank(p,'bench'),4);
 assert.equal(R.status(p,'bench',8).approachesLeft,1);
 assert.equal(R.finish(p,'bench',8,100000).rank,5);
 assert.equal(R.status({rope:{completed:40}},'rope',6).approachesLeft,10);
});

test('upcoming pull-up ranks add accuracy while the earned legacy damage stays fixed',()=>{
 const raw={pullup:{completed:29}};
 const next=R.finish(raw,'pullup',8,100000);
 assert.equal(next.rank,3);
 assert.equal(next.progress.legacyPullupDamage,2);
 assert.deepEqual(R.bonuses(JSON.parse(JSON.stringify(next.progress))),{damage:2,critical:0,energy:0,accuracy:.03});
});

test('old capped tracks retain their cap; invalid values cannot generate progress',()=>{
 assert.equal(R.rank({rope:{completed:50}},'rope'),5);
 assert.equal(R.normalize({bag:{completed:'50'}}).bag.completed,0);
 assert.equal(R.normalize({rope:{completed:999}}).rope.completed,50);
 assert.equal(R.normalize({version:2,pullup:{points:-5},legacyPullupDamage:5}).legacyPullupDamage,0);
});

test('mat practice preserves the current step after an error or reload and never grants rank rewards',()=>{
 const Q=require('../quest-engine.js');
 const state=Q.initial();
 assert.equal(Q.apply(state,{type:'move',room:'gym'}).ok,true);
 const move=(target,choice)=>Q.apply(target,{type:'interact',id:'exercise',choice});
 assert.equal(move(state,'R').ok,false);
 assert.equal(state.interactions.exercise||0,0);
 assert.equal(move(state,'L').ok,true);
 const resumed=Q.restore(JSON.parse(JSON.stringify(state)));
 assert.equal(resumed.interactions.exercise,1);
 assert.equal(move(resumed,'M').ok,false);
 assert.equal(move(resumed,'R').ok,true);
 const result=move(resumed,'M');
 assert.equal(result.ok,true);
 assert.equal(result.reward,null);
 assert.equal(resumed.interactions.exercise,0);
 assert.equal(resumed.exerciseCount,1);
});
