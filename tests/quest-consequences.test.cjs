'use strict';
const {test}=require('node:test');
const a=require('node:assert/strict');
const E=require('../quest-engine.js');
const {issuedLinenRepeat}=require('./quest-issued-v4.cjs');
const {nextOperation,stateBeforeJob}=require('./quest-workbench-solver.cjs');
const clone=x=>JSON.parse(JSON.stringify(x));
function apply(s,event){const r=E.apply(s,event);a.equal(r.ok,true,r.message);return r;}
function move(s,room){if(s.room!==room)apply(s,{type:'move',room});}
function accept(s,id){move(s,E.jobs[id].giver);return apply(s,{type:'action',id:'accept:'+id});}
function work(s,id,op,value){return apply(s,{type:'work',id,op,value});}
function solve(s,id){for(let i=0;i<60;i++){const b=E.workbench(s,id);if(!b)return;const o=nextOperation(b);if(o.navigate){move(s,o.navigate);solve(s,o.action);move(s,o.resumeRoom);}else work(s,id,o.op,o.value);}throw Error('Unfinished '+id);}
function rejected(s,event){const before=JSON.stringify(s),result=E.apply(s,event);a.equal(result.ok,false);a.equal(JSON.stringify(s),before);return result;}

test('version11 world starts unknown and preserves facts without accepting future schemas',()=>{
 const initial=E.initial();a.equal(initial.version,11);a.equal(E.supportsSave(initial),true);a.deepEqual(E.roomEffects(initial,'ward406'),[]);a.deepEqual(E.roomEffects(initial,'doctor'),[]);
 for(const version of [1,6,7]){const legacy=E.restore({version,mode:'patient',room:'nurse',jobs:{k2:{active:false,count:12},d1:{active:false,count:9}},world:{version:1,linen406:{prepared:true}},cargo:[]});a.equal(legacy.world.linen406,null);a.deepEqual(legacy.world.calls,{ward407:null,ward408:null});a.equal(legacy.world.doctorReview,null);}
 for(const raw of [{...initial,version:12},{...initial,world:{...initial.world,version:3}},{...initial,world:{...initial.world,futureEffect:true}},{...initial,jobs:{k2:{active:true,revision:4,variant:0,work:{}}}}]){const before=JSON.stringify(raw);a.equal(E.supportsSave(raw),false);a.equal(JSON.stringify(raw),before);}
});

test('bed preparation accepts a pillowcase before a single assisted sheet action and consumes one parcel once',()=>{
 let s=stateBeforeJob(E,'k2');accept(s,'k2');a.equal(s.jobs.k2.revision,5);
 a.doesNotMatch(E.jobStage(s,'k2').text,/недостач|окно/);
 const basket={type:'action',id:'job:laundry'},pickup={type:'action',id:'job:pickupLinen'};
 move(s,'linen');rejected(s,basket);
 solve(s,'job:linen');rejected(s,basket);
 const early=clone(s);early.jobs.k2.work.linenOnChair=true;
 a.equal(E.supportsSave(early),false);delete early.jobs.k2.work.linenOnChair;
 early.jobs.k2.work.returned=true;
 a.equal(E.supportsSave(early),false);
 move(s,'ward406');a.equal(E.workbench(s,'job:deliver').kind,'bedmaking');
 a.match(E.jobStage(s,'k2').text,/натисни на ліжко/);
 const bed=(op,value)=>({type:'work',id:'job:deliver',op,value});
 rejected(s,bed('deliver'));rejected(s,bed('fitLinen','pillowcase'));
 apply(s,bed('startBedPreparation'));
 a.match(E.jobStage(s,'k2').text,/наволочку/);
 rejected(s,bed('fitLinen','sheet'));rejected(s,bed('fitLinen','other'));
 apply(s,bed('fitLinen','pillowcase'));
 a.equal(s.world.linen406,null);a.deepEqual(s.jobs.k2.work.placed,['pillowcase']);a.ok(s.cargo.includes('linen'));a.match(E.cargoDescription(s,'linen'),/розгорнути простирадло/);
 a.ok(E.supportsSave(s));s=E.restore(clone(s));
 a.deepEqual(s.jobs.k2.work.placed,['pillowcase']);a.match(E.jobStage(s,'k2').text,/простирадло/);
 rejected(s,bed('fitLinen','pillowcase'));rejected(s,pickup);
 rejected(s,bed('fitLinen','sheet'));
 apply(s,bed('wardTalk'));
 const result=apply(s,bed('fitLinen','sheet'));
 a.equal(result.completed,'deliver');a.equal(result.reward,undefined);
 a.equal(s.jobs.k2.work.draftScene.method,'assistance');a.equal(s.jobs.k2.work.draftScene.spread,true);
 rejected(s,bed('fitLinen','sheet'));
 a.deepEqual(s.cargo,[]);a.equal(s.jobs.k2.work.linenOnChair,true);a.equal(E.ready(s,'k2'),false);a.equal(s.world.linen406.prepared,true);a.equal(s.world.linen406.order,'k2:1');a.equal(s.world.linen406.items.length,2);a.equal(E.supportsSave(s),true);
 rejected(s,{type:'work',id:'job:deliver',op:'place',value:'pillowZone'});
 rejected(s,basket);rejected({...s,mode:'trip'},pickup);
 move(s,'nurse');rejected(s,{type:'action',id:'claim:k2'});rejected(s,pickup);
 move(s,'linen');rejected(s,basket);rejected(s,pickup);
 const both=clone(s);both.cargo=['dirtyLinen'];a.equal(E.supportsSave(both),false);rejected(both,basket);
 s=E.restore(clone(s));a.equal(s.jobs.k2.work.linenOnChair,true);a.deepEqual(s.cargo,[]);
 a.equal(E.jobStage(s,'k2').action,'job:pickupLinen');a.equal(E.guide(s,'k2').room,'ward406');
 a.match(E.jobStage(s,'k2').text,/стільця/);
 move(s,'ward406');a.equal(E.workbench(s,'job:pickupLinen'),null);
 a.ok(!apply(s,pickup).reward);rejected(s,pickup);
 a.deepEqual(s.cargo,['dirtyLinen']);a.ok(!s.jobs.k2.work.linenOnChair);a.ok(E.supportsSave(s));
 s=E.restore(clone(s));a.deepEqual(s.cargo,['dirtyLinen']);rejected(s,pickup);
 move(s,'nurse');rejected(s,{type:'action',id:'claim:k2'});
 a.equal(E.jobStage(s,'k2').action,'job:laundry');a.equal(E.guide(s,'k2').room,'linen');
 a.match(E.cargoDescription(s,'dirtyLinen'),/кошик/);
 const forged=clone(s);forged.cargo=['delivery'];
 a.equal(E.supportsSave(forged),false);rejected(forged,{type:'action',id:'claim:k2'});
 move(s,'linen');rejected({...s,mode:'trip'},basket);rejected({...s,cargo:[]},basket);
 a.ok(!apply(s,basket).reward);a.equal(E.ready(s,'k2'),true);a.deepEqual(s.cargo,['delivery']);
 a.equal(E.supportsSave(s),true);s=E.restore(clone(s));rejected(s,basket);
 a.equal(s.jobs.k2.work.returned,true);a.equal(E.jobStage(s,'k2').action,'claim:k2');
 move(s,'nurse');const paid=apply(s,{type:'action',id:'claim:k2'});a.deepEqual(paid.reward,{kind:'job',job:'k2',id:'k2:1',...E.payouts.k2});a.match(paid.message,/Клара: подготовку кровати/);
 const fact=clone(s.world.linen406);rejected(s,{type:'action',id:'accept:k2'});s=issuedLinenRepeat(s);a.deepEqual(s.world.linen406,fact);s=E.restore(clone(s));a.deepEqual(s.world.linen406,fact);a.equal(E.roomEffects(s,'ward406')[0].prepared,true);a.deepEqual(E.roomEffects(s,'ward406','trip'),[]);
 const previous=E.roomEffects(s,'nurse').find(effect=>effect.id==='linenReview');
 a.equal(previous.order,'k2:1');a.match(previous.title,/Предыдущее поручение/);a.doesNotMatch(previous.text,/подтверждаю/);
});

test('K2 records the private conversation in 406 once, between the two pieces of linen',()=>{
 let s=stateBeforeJob(E,'k2');
 accept(s,'k2');move(s,'linen');solve(s,'job:linen');move(s,'ward406');
 const bed=()=>E.workbench(s,'job:deliver');
 const talk={type:'work',id:'job:deliver',op:'wardTalk'};
 a.equal(bed().returnRequired,true);a.equal(bed().wardTalk,false);
 a.match(bed().brief.deliverable,/кошику/);
 rejected(s,talk);
 work(s,'job:deliver','startBedPreparation');
 rejected(s,talk);
 const premature=clone(s);premature.jobs.k2.work.wardTalk=true;
 a.equal(E.supportsSave(premature),false);
 work(s,'job:deliver','fitLinen','pillowcase');
 a.equal(E.supportsSave(s),true);
 const old=clone(s);delete old.jobs.k2.work.returnRequired;delete old.jobs.k2.work.returned;
 a.equal(E.supportsSave(old),true);rejected(old,talk);
 const legacy=E.workbench(old,'job:deliver');
 a.equal(legacy.returnRequired,false);a.equal(legacy.wardTalk,false);
 a.doesNotMatch(legacy.brief.deliverable,/кошику/);
 const malformed=clone(s);malformed.jobs.k2.work.wardTalk='true';
 a.equal(E.supportsSave(malformed),false);
 s=E.restore(clone(s));a.equal(bed().wardTalk,false);
 move(s,'nurse');rejected(s,talk);move(s,'ward406');
 rejected({...s,mode:'trip'},talk);rejected({...s,cargo:[]},talk);
 const before=clone(s.jobs.k2),result=apply(s,talk);
 a.equal(result.completed,null);a.equal(result.reward,undefined);
 a.deepEqual(s.jobs.k2,{...before,work:{...before.work,wardTalk:true}});
 a.deepEqual(s.cargo,['linen']);a.equal(s.world.linen406,null);
 a.ok(E.supportsSave(s));s=E.restore(clone(s));
 a.equal(bed().wardTalk,true);a.deepEqual(bed().placed,['pillowcase']);
 rejected(s,talk);
 work(s,'job:deliver','fitLinen','sheet');rejected(s,talk);
 a.ok(E.supportsSave(s));s=E.restore(clone(s));
 a.equal(s.jobs.k2.work.wardTalk,true);a.equal(E.jobStage(s,'k2').action,'job:pickupLinen');
 // A v11 profile from before the chair step already has its bundle and can go straight to the basket.
 const carrying=clone(s);delete carrying.jobs.k2.work.linenOnChair;carrying.cargo=['dirtyLinen'];
 a.ok(E.supportsSave(carrying));s=E.restore(carrying);
 rejected(s,{type:'action',id:'job:pickupLinen'});a.equal(E.jobStage(s,'k2').action,'job:laundry');
 move(s,'linen');apply(s,{type:'action',id:'job:laundry'});
 move(s,'nurse');a.deepEqual(apply(s,{type:'action',id:'claim:k2'}).reward,{kind:'job',job:'k2',id:'k2:1',...E.payouts.k2});
 a.ok(E.supportsSave(s));a.equal(E.restore(clone(s)).jobs.k2.work.wardTalk,true);
});

test('legacy bed with a selected window and a sheet down resumes with just the pillow',()=>{
 let s=stateBeforeJob(E,'k2');accept(s,'k2');move(s,'linen');solve(s,'job:linen');move(s,'ward406');
 work(s,'job:deliver','startBedPreparation');work(s,'job:deliver','chooseMethod','window');
 work(s,'job:deliver','selectPiece','sheet');work(s,'job:deliver','spreadSheet');
 // Issued before the basket was added, with the previous v11 work shape.
 delete s.jobs.k2.work.returnRequired;
 delete s.jobs.k2.work.returned;
 a.ok(E.supportsSave(s));
 s=E.restore(clone(s));a.deepEqual(s.jobs.k2.work.placed,['sheet']);
 a.match(E.jobStage(s,'k2').text,/наволочку/);a.doesNotMatch(E.jobStage(s,'k2').text,/вікн|окно|ползун/);
 a.match(E.cargoDescription(s,'linen'),/надіти наволочку/);
 rejected(s,{type:'work',id:'job:deliver',op:'fitLinen',value:'sheet'});
 a.equal(work(s,'job:deliver','fitLinen','pillowcase').completed,'deliver');
 a.ok(E.supportsSave(s));a.ok(s.world.linen406.prepared);
 s=E.restore(clone(s));a.deepEqual(s.cargo,['delivery']);a.ok(E.ready(s,'k2'));
 move(s,'linen');rejected(s,{type:'action',id:'job:laundry'});
 move(s,'nurse');apply(s,{type:'action',id:'claim:k2'});
});

test('missing linen requires a recorded shortage and an explicitly matching authorized reserve',()=>{
 const s=issuedLinenRepeat(E.restore({version:6,mode:'patient',room:'nurse',jobs:{k2:{active:false,count:1,done:{linen:true,deliver:true}}}}));a.equal(s.jobs.k2.variant,1);move(s,'linen');let b=E.workbench(s,'job:linen');a.equal(b.request.missingComponent,'Наволочка с маркировкой Л');a.equal(b.authorizedSubstitution,undefined);
 rejected(s,{type:'work',id:'job:linen',op:'select',value:'linen-1'});move(s,'nurse');a.equal(E.workbench(s,'job:linenReserve'),null);move(s,'linen');work(s,'job:linen','noteShortage');a.equal(E.jobStage(s,'k2').room,'nurse');a.ok(E.workbench(s,'job:linen'));
 move(s,'nurse');b=E.workbench(s,'job:linenReserve');a.equal(b.kind,'clarification');work(s,'job:linenReserve','select','reserve-small');rejected(s,{type:'work',id:'job:linenReserve',op:'submit'});a.equal(s.jobs.k2.work.reserveGranted,false);
 work(s,'job:linenReserve','select','reserve-same-size');const granted=work(s,'job:linenReserve','submit');a.equal(granted.completed,'linenReserve');a.equal(granted.reward,undefined);a.deepEqual(s.cargo,[]);a.equal(s.world.linen406,null);
 a.equal(E.jobStage(s,'k2').room,'linen');a.match(E.jobStage(s,'k2').text,/разрешённую наволочку/);move(s,'linen');b=E.workbench(s,'job:linen');a.equal(b.authorizedSubstitution.itemId,'linen-1');a.equal(b.items.find(x=>x.id==='linen-1').unavailable,false);solve(s,'job:linen');move(s,'ward406');work(s,'job:deliver','startBedPreparation');
 a.doesNotMatch(E.workbench(s,'job:deliver').brief.purpose,/окно|сквозняк/);
 a.doesNotMatch(E.jobStage(s,'k2').text,/окно|сквозняк|ползун/);
 solve(s,'job:deliver');a.equal(s.world.linen406.mark,'Л');a.equal(s.world.linen406.items.find(x=>x.type==='Наволочка').measure,'70 × 70 см');
});

test('issued revision3 diagnostic facts and doctor review retain their old contract without automatic repairs',()=>{
 let s=E.restore({version:8,world:{version:1,linen406:null,calls:{ward407:null,ward408:null},doctorReview:null},mode:'patient',room:'doctor',jobs:{d1:{active:true,revision:3,variant:0,count:0,startTrip:0,done:{},work:{}}},cargo:[]});a.equal(s.jobs.d1.revision,3);move(s,'ward407');work(s,'job:bell407','inspect','connector');work(s,'job:bell407','test');a.equal(s.world.calls.ward407.report,null);a.equal(s.world.calls.ward407.responseCode,'acknowledged');a.equal(s.world.doctorReview,null);
 rejected(s,{type:'work',id:'job:bell407',op:'report',value:'noResponse'});a.equal(s.world.calls.ward407.report,null);solve(s,'job:bell407');move(s,'ward408');solve(s,'job:bell408');a.equal(s.world.calls.ward408.report,'disconnected');a.equal(E.roomEffects(s,'ward408')[0].maintenance,false);
 move(s,'doctor');const result=apply(s,{type:'action',id:'claim:d1'});a.match(result.message,/Врач: по палатам 408/);a.deepEqual(s.world.doctorReview.maintenance,['ward408']);a.equal(E.roomEffects(s,'ward408')[0].maintenance,true);a.match(E.roomEffects(s,'doctor')[0].text,/повторная проверка ещё не подтверждены/);
 const review=clone(s.world.doctorReview);accept(s,'d1');move(s,'ward407');work(s,'job:bell407','inspect','connector');work(s,'job:bell407','test');a.equal(s.world.calls.ward407.order,'d1:2');a.deepEqual(s.world.doctorReview,review);a.equal(E.roomEffects(s,'ward408')[0].maintenance,true);
 s=E.restore(clone(s));a.equal(E.supportsSave(s),true);a.deepEqual(s.world.doctorReview,review);const effects=E.roomEffects(s,'doctor');effects[0].calls.ward408.report='working';a.equal(s.world.doctorReview.calls.ward408.report,'disconnected');a.deepEqual(E.roomEffects(s,'doctor','trip'),[]);
});

test('issued version7 work stays revision2 and only records what its old delivery proves',()=>{
 let s=E.restore({version:7,mode:'patient',room:'ward406',jobs:{k2:{active:true,revision:2,count:2,startTrip:0,variant:2,done:{linen:true},work:{selected:['linen-0','linen-1']}}},cargo:['linen']});a.equal(s.jobs.k2.revision,2);a.equal(E.workbench(s,'job:deliver').kind,'delivery');work(s,'job:deliver','deliver');a.equal(s.world.linen406.prepared,false);a.equal(s.world.linen406.order,'k2:3');a.equal(s.world.linen406.revision,2);a.equal(E.supportsSave(s),true);
 move(s,'nurse');apply(s,{type:'action',id:'claim:k2'});const fact=clone(s.world.linen406);rejected(s,{type:'action',id:'accept:k2'});a.equal(s.jobs.k2.revision,2);a.deepEqual(s.world.linen406,fact);
});

test('world facts reject malformed future data instead of silently converting it into a positive result',()=>{
 const s=E.initial();accept(s,'d1');move(s,'ward407');solve(s,'job:bell407');const raw=clone(s);
 for(const edit of [r=>{r.world.calls.ward407.report='future-diagnosis';},r=>{r.world.calls.ward407.responseCode=r.world.calls.ward407.responseCode==='none'?'acknowledged':'none';},r=>{r.world.calls.ward407.kind='invented';},r=>{r.world.linen406={order:'k2:1',delivered:true,prepared:true,revision:3,mark:'М',items:[]};}]){const bad=clone(raw);edit(bad);a.equal(E.supportsSave(bad),false);a.deepEqual(E.roomEffects(bad,'ward407'),[]);}
});

test('container intake isolates a verified broken seal, keeps it across reload, and pays one usable medkit on hand-in',()=>{
 let s=E.initial();const offer=accept(s,'k1');
 a.match(offer.message,/аптечка.*10%/);
 move(s,'procedure');
 const items=E.workbench(s,'job:tag').items;
 rejected(s,{type:'work',id:'job:tag',op:'hold',value:items[0].id});
 for(const item of items)work(s,'job:tag','inspect',item.id);
 const checked=E.workbench(s,'job:tag'),broken=checked.items.find(i=>i.details.seal==='повреждена'),good=checked.items.find(i=>i.details.seal==='целая'&&i.details.kit===checked.request.kit&&i.details.lot===checked.request.lot);
 rejected(s,{type:'work',id:'job:tag',op:'hold',value:good.id});
 work(s,'job:tag','select',broken.id);work(s,'job:tag','hold',broken.id);
 s=E.restore(clone(s));a.deepEqual(E.workbench(s,'job:tag').selected,[]);
 a.equal(E.workbench(s,'job:tag').items.find(i=>i.id===broken.id).held,true);
 rejected(s,{type:'work',id:'job:tag',op:'select',value:broken.id});
 rejected(s,{type:'work',id:'job:tag',op:'hold',value:broken.id});
 work(s,'job:tag','select',good.id);work(s,'job:tag','submit');move(s,'nurse');
 const result=apply(s,{type:'action',id:'claim:k1'});
 a.equal(result.reward.medical,'hp_10');a.match(result.message,/аптечка.*10%/);
 s=E.restore(clone(s));rejected(s,{type:'action',id:'claim:k1'});
 a.equal(E.roomEffects(s,'procedure')[0].id,'intakeHeld');
 a.deepEqual(E.roomEffects(s,'procedure','trip'),[]);
});

test('case 46 files the right room after hand-in and keeps the redirect distinct from older two-document cases',()=>{
 let s=stateBeforeJob(E,'k3');const bedding=E.roomEffects(s,'ward406');a.deepEqual(bedding.map(item=>item.id),['linen406']);
 accept(s,'k3');move(s,'procedure');work(s,'job:copies','readSources');
 rejected(s,{type:'work',id:'job:copies',op:'submit',value:'407'});
 solve(s,'job:copies');a.deepEqual(E.roomEffects(s,'ward406'),bedding);
 move(s,'nurse');apply(s,{type:'action',id:'claim:k3'});s=E.restore(clone(s));
 a.equal(E.roomEffects(s,'nurse').find(e=>e.id==='case46Register').route,'ward406');
 a.equal(E.roomEffects(s,'ward407').find(e=>e.id==='case46Redirect').route,'ward406');
 a.equal(E.roomEffects(s,'ward406').find(e=>e.id==='case46Chart').route,'nurse');
 a.deepEqual(E.roomEffects(s,'ward406','trip'),[]);
 const historical=E.restore({version:7,mode:'patient',room:'nurse',jobs:{k3:{active:false,count:1,done:{copies:true}}}});
 a.deepEqual(E.roomEffects(historical,'ward406'),[]);rejected(s,{type:'action',id:'claim:k3'});
});
