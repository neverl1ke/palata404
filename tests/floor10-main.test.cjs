const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
// Real profile adapter in a deterministic VM. Browser layout is tested separately.
const base=fs.readFileSync(path.join(__dirname,'game-logic.test.cjs'),'utf8');
const fixture=new Module(path.join(__dirname,'floor10-fixture.cjs'),module);fixture.filename=path.join(__dirname,'floor10-fixture.cjs');fixture.paths=module.paths;
let harness=base.slice(0,base.indexOf("test('malformed saves"));
harness=harness.replace("appendChild(child) {", "append(...items){this.children.push(...items);},replaceChildren(...items){this.children=items;},prepend(...items){this.children.unshift(...items);},toggleAttribute(name,flag){if(flag)this.setAttribute(name,'');else this.removeAttribute(name);},querySelector(selector){return selector==='[data-open-dossier]'?null:element();},cloneNode(){return element();},replaceWith(){},appendChild(child) {");
harness=harness.replace('querySelectorAll() { return []; },','querySelector(){return element();},querySelectorAll() { return []; },');
harness=harness.replace('createElement() { return element(); },','createElement() { return element(); }, createTextNode(textContent) { return {textContent}; },');
harness=harness.replace("return elements.get(id) || null;","if(!elements.has(id)&&id.startsWith('quest-'))elements.set(id,element(id));return elements.get(id)||null;");
fixture._compile(harness+'\nmodule.exports=game;',fixture.filename);
const E=require('../quest-engine.js');
const W=require('../quest-job-model.js');
const {nextOperation}=require('./quest-workbench-solver.cjs');
const {issuedLinenRepeat}=require('./quest-issued-v4.cjs');
function game(saves={},options={}){
 const g=fixture.exports(saves);
 if(options.withSpecialization)g.run(fs.readFileSync(path.join(__dirname,'..','combat-specialization.js'),'utf8'));
 if(options.withFloor09){
  for(const file of ['outfit-access.js','floor09-progress.js','floor09-combat.js','night-encounters.js'])g.run(fs.readFileSync(path.join(__dirname,'..',file),'utf8'));
  g.run('PalataOutfitAccess.setProfileReader(()=>stats.outfitAccess)');
  g.run('globalThis.PalataFloor09UI={render(){},renderBattle(){},updateBattleClock(){}};globalThis.matchMedia=()=>({matches:false});document.documentElement={dataset:{}};');
 }
 for(const file of ['diagnostic-story.js','quest-job-model.js','quest-engine.js','quest-navigation.js','quest-art.js','quest-journal.js']){
  if(file==='quest-job-model.js'&&options.withoutModel)continue;
  g.run(fs.readFileSync(path.join(__dirname,'..',file),'utf8'));
  if(file==='quest-job-model.js'&&options.staleModel)g.run('PalataQuestJobModel={...PalataQuestJobModel};delete PalataQuestJobModel.supportsRevision;');
  if(file==='quest-engine.js'&&options.staleEngine==='missingBedAPI')g.run('PalataQuestEngine={...PalataQuestEngine};delete PalataQuestEngine.bedPresentation;');
  if(file==='quest-engine.js'&&options.staleEngine==='oldVersion')g.run('PalataQuestEngine={...PalataQuestEngine,initial:()=>({...PalataQuestEngine.restore(null),version:9})};');
 }
 // In the browser window is globalThis; the VM fixture deliberately separates them.
 g.run('window.PalataQuestNavigation=PalataQuestNavigation;');
 const journalForTest=`journalForTest(id,mode){
  tab=E.jobs[id].giver;taskMode=mode;renderTasks();
  const card=journal.list.children.find(row=>row.dataset.questId===id);
  const order=card.children[1];
  const notes=order.children.find(block=>block.className==='quest-journal-more');
  const plan=notes.children.find(block=>block.dataset.callPlan===id);
  const conditions=notes.children.find(block=>block.className==='quest-journal-conditions');
  return {detail:conditions.children[1].textContent,stages:plan?.children[1].children.map(row=>row.children[0].textContent)||[]};
 },`;
 g.run(fs.readFileSync(path.join(__dirname,'..','quest-prototype.js'),'utf8')
  .replace('snapshot:()=>','dispatch, leaveFloor09, performFloor09Action, startFloor09Encounter, floor09BattleAction, '+journalForTest+' snapshot:()=>'));
 return g;
}
const state=g=>JSON.parse(g.run('JSON.stringify(window.PalataQuestPrototype.snapshot())'));
const act=(g,event)=>g.run('window.PalataQuestPrototype.dispatch('+JSON.stringify(event)+')');
const board=(g,id)=>JSON.parse(g.run('JSON.stringify(PalataQuestEngine.workbench(window.PalataQuestPrototype.snapshot(),'+JSON.stringify(id)+'))'));
const progressKey=g=>[...g.storage.keys()].find(k=>k.startsWith('palata404_floor10_progress:'));
const journalKey=g=>progressKey(g).replace('floor10_progress:','floor10_reward:');
const economicSnapshot=g=>JSON.parse(g.run('JSON.stringify({progress:window.PalataQuestPrototype.snapshot(),stats,inventory})'));
function operation(g,id){const next=nextOperation(board(g,id));a.ok(next,'Evidence offers a next operation for '+id);if(next.navigate){move(g,next.navigate);interaction(g,next.action);if(!next.completeOnly)move(g,next.resumeRoom);return next;}a.equal(act(g,{type:'work',id,...next}),true);return next;}
function untilSubmit(g,id){for(let i=0;i<40;i++){const next=nextOperation(board(g,id));a.ok(next);if(next.navigate){operation(g,id);continue;}if(['submit','deliver','record','authorize','confirm'].includes(next.op))return next;a.equal(act(g,{type:'work',id,...next}),true);}a.fail('No final operation for '+id);}
function interaction(g,id){
 if(board(g,id)){
  for(let i=0;i<60&&board(g,id);i++)operation(g,id);
  a.equal(board(g,id),null,'Workbench finishes '+id);return;
 }
 // Grandfathered active jobs and unchanged story interactions retain their saved sequence.
 for(const step of E.interactions[id].steps)a.equal(act(g,{type:'interact',id,choice:step.answer}),true);
}
function move(g,room){if(state(g).room===room)return;a.equal(act(g,{type:'move',room}),true);}
function accept(g,id){move(g,E.jobs[id].giver);a.equal(act(g,{type:'action',id:'accept:'+id}),true);}
function completeIntake(g){accept(g,'k1');move(g,'procedure');interaction(g,'job:tag');move(g,'nurse');a.equal(act(g,{type:'action',id:'claim:k1'}),true);}
function acceptLinen(g){completeIntake(g);accept(g,'k2');}
function returnLaundry(g){
 if(!state(g).jobs.k2.work.returnRequired)return;
 a.equal(state(g).jobs.k2.work.linenOnChair,true);
 a.equal(act(g,{type:'action',id:'job:pickupLinen'}),true);
 a.deepEqual(state(g).cargo,['dirtyLinen']);
 move(g,'linen');a.equal(act(g,{type:'action',id:'job:laundry'}),true);
 a.deepEqual(state(g).cargo,['delivery']);
}
function finishLinen(g){move(g,'linen');interaction(g,'job:linen');move(g,'ward406');interaction(g,'job:deliver');returnLaundry(g);move(g,'nurse');a.equal(act(g,{type:'action',id:'claim:k2'}),true);}
function complete(g){acceptLinen(g);finishLinen(g);}
test('earned version 11 stairs carry ninth-floor progress across return and reload',()=>{
 const options={withFloor09:true}, start=game({},options), key=progressKey(start);
 const legacy={...state(start),room:'stairs',mode:'trip',flags:{unlockB:true,unlockC:true,route:true,doctorWon:true}};
 const saves=Object.fromEntries(start.storage);
 saves[key]=JSON.stringify(legacy);
 let g=game(saves,options);
 a.equal(act(g,{type:'action',id:'descend'}),false);
 a.equal(state(g).version,11);
 saves[key]=JSON.stringify({...legacy,flags:{...legacy.flags,exit:true}});
 g=game(saves,options);
 a.equal(act(g,{type:'action',id:'descend'}),true);
 a.equal(state(g).version,12);
 a.equal(state(g).floor09.room,'901');
 a.equal(g.run('currentRoom.id'),'floor09-901');
 a.equal(act(g,{type:'move',room:'ward404'}),false);
 a.equal(act(g,{type:'switch'}),false);
 a.equal(state(g).mode,'trip');
 a.equal(g.run("window.PalataQuestPrototype.performFloor09Action('alarm')"),true);
 a.equal(g.run("window.PalataQuestPrototype.performFloor09Action('move:902')"),true);
 a.equal(g.run("window.PalataQuestPrototype.performFloor09Action('read-plan')"),true);
 g=game(Object.fromEntries(g.storage),options);
 a.equal(state(g).floor09.notes.plan,true);
 a.equal(state(g).floor09.room,'902');
 a.equal(state(g).mode,'patient');
 a.equal(g.run("window.PalataQuestPrototype.performFloor09Action('alarm')"),false);
 a.equal(act(g,{type:'switch'}),false);
 a.equal(state(g).mode,'patient');
 a.equal(state(g).floor09.room,'902');
 a.equal(g.run('window.PalataQuestPrototype.leaveFloor09()'),false);
 a.equal(g.run("window.PalataQuestPrototype.performFloor09Action('move:901')"),true);
 a.equal(g.run('window.PalataQuestPrototype.leaveFloor09()'),true);
 a.equal(g.run('currentRoom.id'),'stairs');
 a.equal(act(g,{type:'action',id:'descend'}),false);
 a.equal(act(g,{type:'switch'}),true);
 a.equal(act(g,{type:'action',id:'descend'}),true);
 a.equal(state(g).floor09.notes.plan,true);
});
test('floor nine support reward and its completion recover together after an interrupted profile write',()=>{
 const options={withFloor09:true}, start=game({},options), key=progressKey(start);
 const saves=Object.fromEntries(start.storage);
 saves[key]=JSON.stringify({...state(start),room:'stairs',mode:'trip',flags:{unlockB:true,unlockC:true,route:true,doctorWon:true,exit:true}});
 const profile=JSON.parse(saves.palata404_stats||'{}');
 saves.palata404_stats=JSON.stringify({...profile,outfitAccess:{version:1,unlocked:[]}});
 let g=game(saves,options);
 a.equal(act(g,{type:'action',id:'descend'}),true);
 a.equal(g.run("window.PalataQuestPrototype.performFloor09Action('alarm')"),true);
 const action=(id)=>g.run('window.PalataQuestPrototype.performFloor09Action('+JSON.stringify(id)+')');
 for(const id of ['move:909','inspect-support','fit-support','move:906'])a.equal(action(id),true);
 const transaction=state(g).transaction;
 g.failedKeys.add('palata404_stats');
 a.equal(action('test-walk'),true);
 a.equal(state(g).floor09.preparation.support.completed,true);
 a.equal(g.storage.has(journalKey(g)),true);
 a.equal(JSON.parse(g.storage.get(key)).floor09.preparation.support.completed,false);
 g=game(Object.fromEntries(g.storage),options);
 a.equal(state(g).floor09.preparation.support.completed,true);
 a.equal(g.run("PalataOutfitAccess.item('gear-olive-sneakers').available"),true);
 a.equal(g.run("PalataOutfitAccess.item('gear-burgundy-shirt').available"),false);
 a.equal(state(g).transaction,transaction+1);
 a.equal(g.storage.has(journalKey(g)),false);
 a.equal(action('test-walk'),false);
 a.equal(state(g).transaction,transaction+1);
});
test('an unsaved floor nine archive entry is retried before a later fight can replace it',()=>{
 const options={withFloor09:true}, start=game({},options), key=progressKey(start);
 const floor=JSON.parse(start.run(`JSON.stringify({...PalataFloor09Progress.initial(),active:true,room:'903',
  notes:{...PalataFloor09Progress.initial().notes,plan:true,examination:true}})`));
 const saves=Object.fromEntries(start.storage);
 saves[key]=JSON.stringify({...state(start),version:12,room:'stairs',mode:'trip',flags:{unlockB:true,unlockC:true,exit:true},floor09:floor});
 let g=game(saves,options);
 g.run('stats.baseDamage=1000');
 const begin=()=>g.run("window.PalataQuestPrototype.startFloor09Encounter('fixator')");
 a.equal(begin(),true);
 const battleId=state(g).floor09Battle.id;
 const before=JSON.parse(g.run('JSON.stringify({silver:stats.silver,exp:stats.exp,bosses:stats.bossesKilled})'));
 const storageSet=g.storage.set.bind(g.storage);
 g.storage.set=(name,value)=>{
  if(name.startsWith('palata404_raid_archive:'))throw new Error('Simulated archive write failure');
  return storageSet(name,value);
 };
 a.equal(g.run("window.PalataQuestPrototype.floor09BattleAction({type:'attack',target:'fixator'})"),true);
 a.equal(state(g).floor09Report.battleId,battleId);
 a.equal(state(g).floor09Report.participants[0].turns,1);
 a.deepEqual(state(g).floor09Report.participants[0].rewards,{exp:30,silver:10});
 a.equal(g.run('stats.exp'),before.exp+30);
 a.equal(g.run('stats.silver'),before.silver+10);
 a.equal(g.run('stats.bossesKilled'),before.bosses+1);
 a.equal(begin(),false);
 g=game(Object.fromEntries(g.storage),options);
 a.equal(g.run(`readRaidArchive().some(report=>report.battleId===${JSON.stringify(battleId)})`),true);
 a.equal(g.run('stats.bossesKilled'),before.bosses+1);
 a.equal(begin(),true);
 g.run('stats.baseDamage=1000');
 a.equal(g.run("window.PalataQuestPrototype.floor09BattleAction({type:'attack',target:'fixator'})"),true);
 a.equal(state(g).floor09Report.payout.exp,0);
 a.equal(g.run('stats.exp'),before.exp+30);
 a.equal(g.run('stats.bossesKilled'),before.bosses+2);
});
test('an aborted first victory can retry after a failed journal and recover exactly once after an interrupted profile write',()=>{
 const options={withFloor09:true}, initial=game({},options), key=progressKey(initial);
 const floor=JSON.parse(initial.run(`JSON.stringify({...PalataFloor09Progress.initial(),active:true,room:'906',
  notes:{...PalataFloor09Progress.initial().notes,plan:true,examination:true,anchor:true,coordination:true},
  preparation:{...PalataFloor09Progress.initial().preparation,AB:{cleared:true,tested:true}},
  clears:{fixator:true,metronome:false,duo:false}})`));
 const saves=Object.fromEntries(initial.storage);
 saves[key]=JSON.stringify({...state(initial),version:12,room:'stairs',mode:'trip',flags:{unlockB:true,unlockC:true,exit:true},floor09:floor});
 let g=game(saves,options);
 g.run('stats.baseDamage=1000;stats.exp=90;stats.level=1;stats.nextLvlExp=100;saveGameProgress()');
 const initialSilver=g.run('stats.silver'), initialHp=g.run('stats.maxHp');
 a.equal(g.run("window.PalataQuestPrototype.startFloor09Encounter('metronome')"),true);
 const strike=()=>g.run("window.PalataQuestPrototype.floor09BattleAction({type:'attack',target:'metronome'})");
 const journal=journalKey(g);
 g.failedKeys.add(journal);
 a.equal(strike(),false);
 a.equal(state(g).floor09.clears.metronome,false);
 a.equal(g.run('stats.silver'),initialSilver);
 a.equal(g.run('stats.exp'),90);
 a.equal(g.run('stats.level'),1);
 a.equal(g.run('stats.maxHp'),initialHp);
 g.failedKeys.delete(journal);
 g.failedKeys.add('palata404_stats');
 a.equal(strike(),true);
 a.equal(g.storage.has(journal),true);
 g=game(Object.fromEntries(g.storage),options);
 a.equal(g.storage.has(journal),false);
 a.equal(state(g).floor09.clears.metronome,true);
 a.equal(g.run('stats.exp'),30);
 a.equal(g.run('stats.level'),2);
 a.equal(g.run('stats.maxHp'),initialHp+5);
 a.equal(g.run('stats.silver'),initialSilver+15+100);
 a.equal(g.run('stats.floor09BossesCounted'),2);
 a.deepEqual(state(g).floor09Report.participants[0].rewards,{exp:40,silver:15});
 g=game(Object.fromEntries(g.storage),options);
 a.equal(g.run('stats.silver'),initialSilver+115);
 a.equal(g.run('stats.floor09BossesCounted'),2);
});
test('the duo prelude and archive note migrate an earlier win without repeating its reward',()=>{
 const options={withFloor09:true}, start=game({},options), key=progressKey(start);
 const floor=JSON.parse(start.run(`JSON.stringify({...PalataFloor09Progress.initial(),active:true,room:'912',
  notes:{...PalataFloor09Progress.initial().notes,plan:true,examination:true,anchor:true,coordination:true},
  preparation:{...PalataFloor09Progress.initial().preparation,AB:{cleared:true,tested:true},BC:{inspected:true,serviced:true,tested:true}},
  clears:{fixator:true,metronome:true,duo:true}})`));
 delete floor.story;
 const saves=Object.fromEntries(start.storage);
 saves[key]=JSON.stringify({...state(start),version:12,room:'stairs',mode:'trip',flags:{unlockB:true,unlockC:true,exit:true},floor09:floor});
 let g=game(saves,options);
 a.equal(g.run('stats.floor09BossesCounted'),3);
 a.equal(g.run('stats.floor09EnemiesCounted'),4);
 g.run('var prelude;PalataFloor09UI.renderDuoPrelude=(_host,actions)=>{prelude=actions;};stats.baseDamage=1000;');
 const begin=()=>g.run("window.PalataQuestPrototype.startFloor09Encounter('duo')");
 a.equal(begin(),true);
 a.equal(state(g).floor09Battle??null,null);
 a.equal(state(g).floor09.story.preludeSeen,false);
 g.failedKeys.add(key);
 a.equal(g.run('prelude.begin()'),false);
 a.equal(state(g).floor09.story.preludeSeen,false);
 a.equal(state(g).floor09Battle??null,null);
 g.failedKeys.delete(key);
 a.equal(g.run('prelude.begin()'),true);
 a.equal(state(g).floor09.story.preludeSeen,true);
 a.equal(state(g).floor09Battle.encounter,'912');

 const win=()=>{
  a.equal(g.run("window.PalataQuestPrototype.floor09BattleAction({type:'attack',target:'metronome'})"),true);
  g.advance(4100);
  a.equal(g.run("window.PalataQuestPrototype.floor09BattleAction({type:'attack',target:'fixator'})"),true);
 };
 win();
 a.equal(state(g).floor09.story.archiveRecorded,true);
 a.match(state(g).floor09Report.boss.conclusion,/два підписи/);
 a.deepEqual(state(g).floor09Report.extraRewards,[]);
 a.equal(state(g).floor09Report.payout.silver,0);
 a.equal(g.run('stats.floor09BossesCounted'),4);
 g=game(Object.fromEntries(g.storage),options);
 a.equal(state(g).floor09.story.archiveRecorded,true);
 a.equal(g.run("readRaidArchive().filter(r=>r.boss.conclusion.includes('два підписи')).length"),1);
 g.run('stats.baseDamage=1000');
 a.equal(begin(),true);
 a.equal(state(g).floor09Battle.encounter,'912');
 win();
 a.doesNotMatch(state(g).floor09Report.boss.conclusion,/два підписи/);
 a.equal(g.run("readRaidArchive().filter(r=>r.boss.conclusion.includes('два підписи')).length"),1);
});
test('Fixator’s reaction is consumed only by a dialogue that can open and save',()=>{
 const options={withFloor09:true}, initial=game({},options), key=progressKey(initial);
 const floor=JSON.parse(initial.run(`JSON.stringify({...PalataFloor09Progress.initial(),active:true,room:'903',
  notes:{...PalataFloor09Progress.initial().notes,plan:true,examination:true},
  clears:{fixator:true,metronome:false,duo:false}})`));
 delete floor.story.fixatorReactionHeard;
 const saves=Object.fromEntries(initial.storage);
 saves[key]=JSON.stringify({...state(initial),version:12,room:'stairs',mode:'patient',flags:{unlockB:true,unlockC:true,exit:true},floor09:floor});
 let g=game(saves,options);
 const talk=()=>g.run("window.PalataQuestPrototype.performFloor09Action('talk:fixator')");
 const installDialogue=()=>g.run(`var line='',show=true;window.PalataQuestDialogues={
  openFixator(options){if(!show)return false;line=options.line;return true;},close(){line='';}
 };`);
 installDialogue();
 a.equal(g.run('line'),'');
 a.equal(state(g).floor09.story.fixatorReactionHeard,false);
 g.run('show=false');
 a.equal(talk(),false);
 a.equal(state(g).floor09.story.fixatorReactionHeard,false);
 g.run('show=true');
 g.failedKeys.add(key);
 a.equal(talk(),false);
 a.equal(g.run('line'),'');
 a.equal(state(g).floor09.story.fixatorReactionHeard,false);
 g.failedKeys.delete(key);
 a.equal(talk(),true);
 a.equal(g.run('line'),'Ти цього разу не відпустив');
 a.equal(state(g).floor09.story.fixatorReactionHeard,true);
 g=game(Object.fromEntries(g.storage),options);
 installDialogue();
 const before=g.storage.get(key);
 a.equal(talk(),true);
 a.equal(g.run('line'),'Сідай. Підберемо опору й перевіримо рівновагу.');
 a.equal(g.storage.get(key),before);
});
function finishCallCycle(g){
 if(state(g).jobs.d1.revision<4)return;
 for(let i=0;i<8&&!E.ready(state(g),'d1');i++){const route=E.jobStage(state(g),'d1');a.ok(route?.action,'Call cycle provides a next real action');move(g,route.room);interaction(g,route.action);}
 a.ok(E.ready(state(g),'d1'));
}
function issueHistorical(g,id,revision){
 const raw=state(g);
 const current=W.make(id,raw.jobs[id]?.count||0,raw.world.callEquipment);
 const issued=W.restore(id,{...current,revision});
 if(id==='d1'&&revision===4)issued.work.authorized=false;
 raw.version=10;
 raw.room=E.jobs[id].giver;
 raw.jobs[id]={active:true,done:{},count:raw.jobs[id]?.count||0,startTrip:raw.trip,...issued};
 a.ok(E.supportsSave(raw),'Legacy contract fixture must validate before adapter load');
 return game({...Object.fromEntries(g.storage),[progressKey(g)]:JSON.stringify(raw)});
}

test('Main entry loads work model before engine and never loads a sandbox',()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 a.ok(html.indexOf('quest-job-model.js')<html.indexOf('quest-engine.js'));
 a.ok(html.indexOf('quest-prototype.js')>html.indexOf('room-scene.js'));
 a.doesNotMatch(html,/quest-sandbox|prototypes\/floor10/);
});
test('Legacy profile keeps money and mode; isolated test profile ignored',()=>{
 const g=game({'palata404_stats':JSON.stringify({silver:777,exp:42,madness:100}),'palata404_quest_test_v1:quest_progress':JSON.stringify({...E.initial(),room:'doctor',flags:{unlockB:true,unlockC:true}})});
 a.equal(g.run('stats.silver'),777);a.equal(g.run('stats.exp'),42);a.equal(state(g).mode,'trip');a.equal(state(g).room,'ward404');a.ok(!state(g).flags.unlockC);
});
test('Actual profile pays each linen order once, including a repeat already issued in a v11 save',()=>{
 let g=game();complete(g);a.equal(g.run('stats.silver'),163);a.equal(g.run('stats.exp'),25);a.equal(g.run('inventory.find(i=>i.name===MEDICAL_ITEMS.hp_10.name).count'),2);
 g=game(Object.fromEntries(g.storage));a.equal(act(g,{type:'action',id:'claim:k2'}),false);a.equal(act(g,{type:'action',id:'accept:k2'}),false);
 const repeat=issuedLinenRepeat(state(g));
 g=game({...Object.fromEntries(g.storage),[progressKey(g)]:JSON.stringify(repeat)});
 a.equal(state(g).jobs.k2.variant,1);finishLinen(g);
 g=game(Object.fromEntries(g.storage));a.equal(act(g,{type:'action',id:'claim:k2'}),false);a.equal(act(g,{type:'action',id:'accept:k2'}),false);a.equal(state(g).jobs.k2.count,2);
 a.equal(g.run('stats.silver'),171);a.equal(g.run('stats.exp'),40);a.equal(g.run('inventory.find(i=>i.name===MEDICAL_ITEMS.hp_10.name).count'),3);a.equal(state(g).cargo.length,0);
});
test('Failed mid-work journal write restores selections, progress, stock and inventory',()=>{
 const g=game();accept(g,'k1');move(g,'procedure');const before=economicSnapshot(g);
 g.failedKeys.add(journalKey(g));const next=nextOperation(board(g,'job:tag'));
 a.equal(act(g,{type:'work',id:'job:tag',...next}),false);
 a.deepEqual(economicSnapshot(g),before);a.equal(g.storage.has(journalKey(g)),false);
});
test('Failed final packing journal cannot grant the parcel or lose selected linen',()=>{
 const g=game();acceptLinen(g);move(g,'linen');const final=untilSubmit(g,'job:linen');const before=economicSnapshot(g);
 g.failedKeys.add(journalKey(g));a.equal(act(g,{type:'work',id:'job:linen',...final}),false);
 a.deepEqual(economicSnapshot(g),before);a.ok(!state(g).cargo.includes('linen'));
});
test('Interrupted profile write restores the same work variant and selection before one reward',()=>{
 let g=game();acceptLinen(g);move(g,'linen');g.failedKeys.add('palata404_stats');operation(g,'job:linen');
 const savedJob=state(g).jobs.k2;const before=economicSnapshot(g);a.ok(g.storage.has(journalKey(g)));
 const next=nextOperation(board(g,'job:linen'));a.equal(act(g,{type:'work',id:'job:linen',...next}),false);a.deepEqual(economicSnapshot(g),before);
 g=game(Object.fromEntries(g.storage));a.deepEqual(state(g).jobs.k2,savedJob);a.equal(g.run('stats.silver'),155);a.equal(g.storage.has(journalKey(g)),false);
 interaction(g,'job:linen');g=game(Object.fromEntries(g.storage));a.ok(state(g).cargo.includes('linen'));
 move(g,'ward406');interaction(g,'job:deliver');returnLaundry(g);move(g,'nurse');a.equal(act(g,{type:'action',id:'claim:k2'}),true);
 g=game(Object.fromEntries(g.storage));a.equal(act(g,{type:'action',id:'claim:k2'}),false);a.equal(g.run('stats.silver'),163);a.equal(g.run('stats.exp'),25);a.equal(g.run('inventory.find(i=>i.name===MEDICAL_ITEMS.hp_10.name).count'),2);
});
test('Interrupted reward profile write recovers receipt without duplicate payout',()=>{
 let g=game();acceptLinen(g);move(g,'linen');interaction(g,'job:linen');move(g,'ward406');interaction(g,'job:deliver');returnLaundry(g);move(g,'nurse');
 g.failedKeys.add('palata404_stats');act(g,{type:'action',id:'claim:k2'});a.ok(g.storage.has(journalKey(g)));
 g=game(Object.fromEntries(g.storage));a.equal(g.run('stats.silver'),163);a.equal(g.run('stats.exp'),25);a.equal(act(g,{type:'action',id:'claim:k2'}),false);a.equal(g.storage.has(journalKey(g)),false);
});
test('Existing parcel must also exist in actual inventory before delivery work',()=>{
 const g=game();acceptLinen(g);move(g,'linen');interaction(g,'job:linen');move(g,'ward406');
 g.run('inventory=inventory.filter(i=>i.questCargo!=="linen")');const before=economicSnapshot(g);
 a.equal(act(g,{type:'work',id:'job:deliver',op:'deliver'}),false);a.deepEqual(economicSnapshot(g),before);a.ok(!state(g).cargo.includes('delivery'));
});
test('K2 a saved bedside conversation reopens at the sheet without credit or replay',()=>{
 let g=parcelForBed(game());
 const bed={type:'work',id:'job:deliver'},talk={...bed,op:'wardTalk'};
 a.equal(act(g,{...bed,op:'startBedPreparation'}),true);
 a.equal(act(g,{...bed,op:'fitLinen',value:'pillowcase'}),true);
 const before=economicSnapshot(g);
 g.failedKeys.add(journalKey(g));a.equal(act(g,talk),false);
 a.deepEqual(economicSnapshot(g),before);
 g.failedKeys.delete(journalKey(g));a.equal(act(g,talk),true);
 g=game(Object.fromEntries(g.storage));
 a.equal(board(g,bed.id).wardTalk,true);a.deepEqual(board(g,bed.id).placed,['pillowcase']);
 const saved=economicSnapshot(g);
 a.deepEqual(saved.inventory,before.inventory);a.deepEqual(saved.stats,before.stats);
 a.equal(act(g,talk),false);a.deepEqual(economicSnapshot(g),saved);
 a.equal(act(g,{...bed,op:'fitLinen',value:'sheet'}),true);
 a.deepEqual(state(g).cargo,[]);a.equal(state(g).jobs.k2.work.wardTalk,true);
 a.equal(state(g).jobs.k2.work.linenOnChair,true);
});
test('K2 used linen stays on the chair through reload and failed pickup, then transfers exactly once',()=>{
 let g=parcelForBed(game());
 const pickup={type:'action',id:'job:pickupLinen'};
 a.equal(act(g,pickup),false);
 interaction(g,'job:deliver');
 g=game(Object.fromEntries(g.storage));
 const before=economicSnapshot(g);
 a.equal(before.progress.jobs.k2.work.linenOnChair,true);
 a.deepEqual(before.progress.cargo,[]);a.ok(!before.inventory.some(i=>i.questCargo==='dirtyLinen'));
 g.failedKeys.add(journalKey(g));a.equal(act(g,pickup),false);
 a.deepEqual(economicSnapshot(g),before);
 g.failedKeys.delete(journalKey(g));g.failedKeys.add('palata404_stats');
 a.equal(act(g,pickup),true);a.ok(g.storage.has(journalKey(g)));
 g=game(Object.fromEntries(g.storage));
 const saved=economicSnapshot(g);
 a.equal(g.storage.has(journalKey(g)),false);a.equal(act(g,pickup),false);
 a.deepEqual(economicSnapshot(g),saved);a.deepEqual(saved.stats,before.stats);
 a.ok(!saved.progress.jobs.k2.work.linenOnChair);a.deepEqual(saved.progress.cargo,['dirtyLinen']);
 a.equal(saved.inventory.filter(i=>i.questCargo==='dirtyLinen').reduce((n,i)=>n+i.count,0),1);
});
test('K2 basket requires the actual used linen in the inventory',()=>{
 const g=parcelForBed(game());
 interaction(g,'job:deliver');a.equal(act(g,{type:'action',id:'job:pickupLinen'}),true);move(g,'linen');
 g.run('inventory=inventory.filter(i=>i.questCargo!=="dirtyLinen")');
 const before=economicSnapshot(g);
 a.equal(act(g,{type:'action',id:'job:laundry'}),false);
 a.deepEqual(economicSnapshot(g),before);
});
test('K2 returning the laundry survives an interrupted write and cannot pay twice',()=>{
 let g=parcelForBed(game());
 interaction(g,'job:deliver');a.equal(act(g,{type:'action',id:'job:pickupLinen'}),true);move(g,'linen');
 g=game(Object.fromEntries(g.storage));
 const basket={type:'action',id:'job:laundry'};
 const before=economicSnapshot(g);
 a.deepEqual(state(g).cargo,['dirtyLinen']);
 a.equal(g.run('inventory.filter(i=>i.questCargo==="dirtyLinen").length'),1);
 g.failedKeys.add(journalKey(g));a.equal(act(g,basket),false);
 a.deepEqual(economicSnapshot(g),before);
 g.failedKeys.delete(journalKey(g));g.failedKeys.add('palata404_stats');
 a.equal(act(g,basket),true);a.ok(g.storage.has(journalKey(g)));
 g=game(Object.fromEntries(g.storage));
 a.equal(g.storage.has(journalKey(g)),false);a.equal(act(g,basket),false);
 a.deepEqual(state(g).cargo,['delivery']);a.equal(state(g).jobs.k2.work.returned,true);
 a.equal(g.run('inventory.some(i=>i.questCargo==="dirtyLinen")'),false);
 a.equal(g.run('inventory.filter(i=>i.questCargo==="delivery").length'),1);
 a.equal(g.run('stats.silver'),before.stats.silver);a.equal(g.run('stats.exp'),before.stats.exp);
 move(g,'nurse');a.equal(act(g,{type:'action',id:'claim:k2'}),true);
 g=game(Object.fromEntries(g.storage));a.equal(act(g,{type:'action',id:'claim:k2'}),false);
 a.equal(g.run('stats.silver'),before.stats.silver+E.payouts.k2.silver);
 a.equal(g.run('stats.exp'),before.stats.exp+E.payouts.k2.exp);
});
test('Baseline must be observed and carried before a new Trip comparison',()=>{
 let g=game();accept(g,'d3');a.ok(!state(g).cargo.includes('baseline'));
 a.equal(act(g,{type:'work',id:'job:difference',op:'submit'}),false);
 interaction(g,'job:baseline');a.equal(state(g).room,'A');a.ok(state(g).cargo.includes('baseline'));
 a.equal(act(g,{type:'switch'}),true);g.run('inventory=inventory.filter(i=>i.questCargo!=="baseline")');const before=economicSnapshot(g);
 const next=nextOperation(board(g,'job:difference'));a.equal(act(g,{type:'work',id:'job:difference',...next}),false);a.deepEqual(economicSnapshot(g),before);
 g=game(Object.fromEntries(g.storage));interaction(g,'job:difference');a.ok(state(g).cargo.includes('difference'));a.ok(!state(g).cargo.includes('baseline'));
 a.equal(act(g,{type:'work',id:'job:difference',op:'submit'}),false);
 a.equal(act(g,{type:'switch'}),true);move(g,'doctor');g.run('inventory=inventory.filter(i=>i.questCargo!=="difference")');
 a.equal(act(g,{type:'action',id:'claim:d3'}),false);a.equal(g.run('stats.silver'),150);a.equal(g.run('stats.exp'),0);
});
test('Failed baseline journal cannot grant a card or advance the fresh-Trip checkpoint',()=>{
 const g=game();accept(g,'d3');
 a.equal(act(g,{type:'work',id:'job:baseline',op:'chooseSubject',value:'signA'}),true);
 move(g,'A');a.equal(act(g,{type:'work',id:'job:baseline',op:'inspect'}),true);
 const before=economicSnapshot(g);
 g.failedKeys.add(journalKey(g));a.equal(act(g,{type:'work',id:'job:baseline',op:'record'}),false);
 a.deepEqual(economicSnapshot(g),before);a.ok(!state(g).cargo.includes('baseline'));
 g.failedKeys.delete(journalKey(g));a.equal(act(g,{type:'work',id:'job:baseline',op:'record'}),true);a.ok(state(g).cargo.includes('baseline'));
});
test('An active old parcel can be delivered and claimed once without reissue',()=>{
 let g=game();const saves=Object.fromEntries(g.storage),key=progressKey(g);
 saves[key]=JSON.stringify({...E.initial(),version:6,room:'ward406',flags:{unlockB:true,unlockC:true},cargo:['linen'],jobs:{k2:{active:true,done:{linen:true},count:3,startTrip:0}},interactions:{'job:linen':1}});
 g=game(saves);a.equal(state(g).jobs.k2.revision,1);a.equal(state(g).jobs.k2.count,3);a.equal(board(g,'job:deliver'),null);a.ok(state(g).cargo.includes('linen'));
 interaction(g,'job:deliver');move(g,'nurse');a.equal(act(g,{type:'action',id:'claim:k2'}),true);a.equal(state(g).jobs.k2.count,4);
 a.equal(g.run('stats.silver'),158);a.equal(g.run('stats.exp'),15);a.ok(state(g).flags.unlockB&&state(g).flags.unlockC);
 a.equal(act(g,{type:'action',id:'accept:k2'}),false);a.equal(state(g).jobs.k2.revision,1);a.equal(state(g).jobs.k2.count,4);
});
test('Repeated call reports retain their observed diagnosis rather than a fixed old item label',()=>{
 const g=game();
 for(let pass=0;pass<2;pass++){
  accept(g,'d1');move(g,'ward407');interaction(g,'job:bell407');
  const report=JSON.parse(g.run('JSON.stringify(inventory.find(i=>i.questCargo==="bell407"))'));
  a.doesNotMatch(report.name,/исправна|неисправна/);
  if(pass===1)a.match(report.desc,/вызов принят/);
  move(g,'ward408');interaction(g,'job:bell408');finishCallCycle(g);move(g,'doctor');a.equal(act(g,{type:'action',id:'claim:d1'}),true);
 }
 a.equal(state(g).jobs.d1.count,2);a.equal(g.run('stats.silver'),170);a.equal(g.run('stats.exp'),40);
});
test('Unrecognized pending journal blocks work and retains its exact bytes',()=>{
 let g=game();acceptLinen(g);move(g,'linen');const final=untilSubmit(g,'job:linen');const saves=Object.fromEntries(g.storage),key=journalKey(g),raw='{"version":99,"future":"keep"}';saves[key]=raw;
 g=game(saves);const before=economicSnapshot(g);a.equal(act(g,{type:'work',id:'job:linen',...final}),false);a.deepEqual(economicSnapshot(g),before);a.equal(g.storage.get(key),raw);
});
test('Unknown future floor save remains byte-for-byte and refuses new economic actions',()=>{
 let g=game();const key=progressKey(g),saves=Object.fromEntries(g.storage),raw='{"version":99,"future":"keep"}';saves[key]=raw;
 g=game(saves);move(g,'nurse');a.equal(act(g,{type:'action',id:'accept:k1'}),false);a.equal(act(g,{type:'action',id:'accept:k2'}),false);a.equal(act(g,{type:'work',id:'job:linen',op:'submit'}),false);a.equal(g.storage.get(key),raw);a.equal(g.run('stats.silver'),150);
});
test('A future work-order revision inside supported floor versions cannot be migrated away',()=>{
 for(const version of [7,8,9,10,11]){let g=game();const key=progressKey(g),saves=Object.fromEntries(g.storage);
  const raw=JSON.stringify({...E.initial(),version,room:'linen',jobs:{k2:{active:true,revision:99,work:{future:'retain'},done:{},count:0,startTrip:0}}});saves[key]=raw;
  g=game(saves);a.equal(g.storage.get(key),raw);a.equal(act(g,{type:'work',id:'job:linen',op:'submit'}),false);a.equal(g.storage.get(key),raw);
 }
});
test('Recovery refuses a future work revision without applying its profile snapshot',()=>{
 let g=game();const saves=Object.fromEntries(g.storage),key=journalKey(g),progress={...E.initial(),transaction:1,jobs:{k2:{active:true,revision:99,work:{future:'retain'},done:{},count:0,startTrip:0}}};
 const profile=JSON.parse(g.run('JSON.stringify(stats)'));profile.silver=999;
 const raw=JSON.stringify({version:2,owner:g.run('raidArchiveOwnerId'),receipt:{kind:'quest',id:'transaction:1'},progress,stats:profile,inventory:[]});saves[key]=raw;
 g=game(saves);a.equal(g.run('stats.silver'),150);a.equal(g.storage.get(key),raw);
});
test('Missing work-model resource cannot downgrade a saved work order',()=>{
 let g=game();acceptLinen(g);move(g,'linen');operation(g,'job:linen');const key=progressKey(g),raw=g.storage.get(key),savedJob=state(g).jobs.k2;
 g=game(Object.fromEntries(g.storage),{withoutModel:true});a.equal(g.storage.get(key),raw);a.equal(act(g,{type:'work',id:'job:linen',op:'submit'}),false);a.equal(g.storage.get(key),raw);
 g=game(Object.fromEntries(g.storage));a.deepEqual(state(g).jobs.k2,savedJob);a.equal(g.run('stats.silver'),155);
});
test('A stale work-model API preserves supported floor saves and a valid pending reward without applying it',()=>{
 for(const version of [7,8,9,10,11]){
  let g=game();move(g,'collector');const before=JSON.parse(g.run('JSON.stringify({silver:stats.silver,pills:stats.pills,exp:stats.exp})'));
  g.failedKeys.add('palata404_stats');a.equal(act(g,{type:'action',id:'collect'}),true);
  const floorKey=progressKey(g),rewardKey=journalKey(g),saves=Object.fromEntries(g.storage);
  const floorState={...JSON.parse(saves[floorKey]),version};if(version===8)floorState.world={version:1,linen406:null,calls:{ward407:null,ward408:null},doctorReview:null};const floorRaw=JSON.stringify(floorState);
  const pending=JSON.parse(saves[rewardKey]);a.equal(pending.receipt.kind,'collector');a.deepEqual(pending.progress.jobs,{});
  pending.progress.version=version;if(version===8)pending.progress.world={version:1,linen406:null,calls:{ward407:null,ward408:null},doctorReview:null};const rewardRaw=JSON.stringify(pending);saves[floorKey]=floorRaw;saves[rewardKey]=rewardRaw;
  // Prove this is a legitimate recoverable journal, rather than an invalid fixture.
  const normal=game(saves);a.equal(normal.run('stats.silver'),before.silver+15);a.equal(normal.run('stats.pills'),before.pills+1);a.equal(normal.storage.has(rewardKey),false);
  g=game(saves,{staleModel:true});
  a.deepEqual(JSON.parse(g.run('JSON.stringify({silver:stats.silver,pills:stats.pills,exp:stats.exp})')),before);
  a.equal(g.storage.get(floorKey),floorRaw);a.equal(g.storage.get(rewardKey),rewardRaw);
  a.equal(act(g,{type:'action',id:'collect'}),false);move(g,'nurse');a.equal(act(g,{type:'action',id:'accept:k1'}),false);a.equal(act(g,{type:'action',id:'accept:k2'}),false);
  a.equal(g.storage.get(floorKey),floorRaw);a.equal(g.storage.get(rewardKey),rewardRaw);
  a.match(g.run('document.getElementById("quest-save").textContent'),/Не удалось загрузить рабочие листы/);
 }
});

function parcelForBed(g,revision=5){
 completeIntake(g);
 if(revision===4)g=issueHistorical(g,'k2',revision);
 else accept(g,'k2');
 move(g,'linen');interaction(g,'job:linen');move(g,'ward406');
 a.equal(board(g,'job:deliver').kind,'bedmaking');
 a.equal(state(g).jobs.k2.revision,revision);
 return g;
}
function bedFirstPiece(g){
 const id='job:deliver';
 a.equal(act(g,{type:'work',id,op:'startBedPreparation'}),true);
 const revision=state(g).jobs.k2.revision;
 const started=economicSnapshot(g);
 a.equal(act(g,{type:'work',id,op:'startBedPreparation'}),revision===4);
 if(revision===5)a.deepEqual(economicSnapshot(g),started);
 const draft=board(g,id).draftScene;
 if(draft?.required)a.equal(act(g,{type:'work',id,op:'chooseMethod',value:'assistance'}),true);
 a.equal(act(g,{type:'work',id,op:'selectPiece',value:'sheet'}),true);
 a.equal(act(g,draft?.required?{type:'work',id,op:'spreadSheet'}:{type:'work',id,op:'place',value:'sheetZone'}),true);
}
for(const revision of [4,5])test('K2 revision '+revision+' partial placement reloads and denied final journal preserves work',()=>{
 let g=parcelForBed(game(),revision);bedFirstPiece(g);const partial=state(g).jobs.k2;
 a.equal(state(g).world.linen406,null);a.ok(state(g).cargo.includes('linen'));a.ok(!state(g).cargo.includes('delivery'));
 g=game(Object.fromEntries(g.storage));a.deepEqual(state(g).jobs.k2,partial);a.equal(state(g).world.linen406,null);
 a.equal(act(g,{type:'work',id:'job:deliver',op:'selectPiece',value:'pillowcase'}),true);const before=economicSnapshot(g);
 g.failedKeys.add(journalKey(g));a.equal(act(g,{type:'work',id:'job:deliver',op:'place',value:'pillowZone'}),false);
 a.deepEqual(economicSnapshot(g),before);a.ok(state(g).cargo.includes('linen'));a.ok(!state(g).cargo.includes('delivery'));
 g.failedKeys.delete(journalKey(g));a.equal(act(g,{type:'work',id:'job:deliver',op:'place',value:'pillowZone'}),true);
 const prepared=state(g).world.linen406;a.equal(prepared.order,'k2:1');a.equal(prepared.prepared,true);a.equal(prepared.delivered,true);a.equal(prepared.revision,revision);
 a.deepEqual(prepared.items.map(x=>x.type).sort(),['Наволочка','Простыня']);a.ok(!state(g).cargo.includes('linen'));returnLaundry(g);a.ok(state(g).cargo.includes('delivery'));
 move(g,'nurse');a.equal(act(g,{type:'action',id:'claim:k2'}),true);const reviewed={...prepared,reviewed:true};a.deepEqual(state(g).world.linen406,reviewed);
 a.equal(act(g,{type:'action',id:'accept:k2'}),false);a.equal(state(g).jobs.k2.variant,0);a.deepEqual(state(g).world.linen406,reviewed);
 g=game(Object.fromEntries(g.storage));a.deepEqual(state(g).world.linen406,reviewed);a.equal(g.run('stats.silver'),163);a.equal(g.run('stats.exp'),25);
});
for(const revision of [4,5])test('K2 revision '+revision+' interrupted final write recovers one prepared world and one receipt',()=>{
 let g=parcelForBed(game(),revision);bedFirstPiece(g);a.equal(act(g,{type:'work',id:'job:deliver',op:'selectPiece',value:'pillowcase'}),true);
 g.failedKeys.add('palata404_stats');a.equal(act(g,{type:'work',id:'job:deliver',op:'place',value:'pillowZone'}),true);
 const prepared=state(g).world.linen406;a.equal(prepared.prepared,true);a.ok(g.storage.has(journalKey(g)));a.equal(g.run('stats.silver'),155);a.equal(g.run('stats.exp'),10);
 g=game(Object.fromEntries(g.storage));a.deepEqual(state(g).world.linen406,prepared);a.equal(g.storage.has(journalKey(g)),false);
 returnLaundry(g);a.deepEqual(state(g).cargo,['delivery']);a.equal(g.run('inventory.filter(i=>i.questCargo==="delivery").reduce((n,i)=>n+i.count,0)'),1);
 a.equal(act(g,{type:'work',id:'job:deliver',op:'place',value:'pillowZone'}),false);move(g,'nurse');a.equal(act(g,{type:'action',id:'claim:k2'}),true);
 g=game(Object.fromEntries(g.storage));a.equal(g.run('stats.silver'),163);a.equal(g.run('stats.exp'),25);a.equal(g.run('inventory.find(i=>i.name===MEDICAL_ITEMS.hp_10.name).count'),2);
 a.equal(act(g,{type:'action',id:'claim:k2'}),false);a.deepEqual(state(g).world.linen406,{...prepared,reviewed:true});a.equal(state(g).jobs.k2.count,1);
});
test('Issued revision3 call observations and doctor review remain factual and atomic during migration',()=>{
 let g=game();const saves=Object.fromEntries(g.storage),key=progressKey(g);saves[key]=JSON.stringify({...E.initial(),version:8,world:{version:1,linen406:null,calls:{ward407:null,ward408:null},doctorReview:null},room:'doctor',jobs:{d1:{active:true,revision:3,variant:0,count:0,startTrip:0,done:{},work:{}}}});g=game(saves);move(g,'ward407');a.equal(act(g,{type:'work',id:'job:bell407',op:'inspect',value:'connector'}),true);
 const beforeTest=economicSnapshot(g);g.failedKeys.add(journalKey(g));a.equal(act(g,{type:'work',id:'job:bell407',op:'test'}),false);a.deepEqual(economicSnapshot(g),beforeTest);
 g.failedKeys.delete(journalKey(g));a.equal(act(g,{type:'work',id:'job:bell407',op:'test'}),true);
 a.equal(state(g).world.calls.ward407.tested,true);a.equal(state(g).world.calls.ward407.responseCode,'acknowledged');a.equal(state(g).world.calls.ward407.reviewed,false);
 interaction(g,'job:bell407');move(g,'ward408');interaction(g,'job:bell408');
 a.equal(state(g).world.calls.ward408.connected,false);a.equal(state(g).world.calls.ward408.indicator,'off');a.equal(state(g).world.calls.ward408.report,'disconnected');
 move(g,'doctor');const beforeClaim=economicSnapshot(g);g.failedKeys.add(journalKey(g));a.equal(act(g,{type:'action',id:'claim:d1'}),false);a.deepEqual(economicSnapshot(g),beforeClaim);
 g.failedKeys.delete(journalKey(g));a.equal(act(g,{type:'action',id:'claim:d1'}),true);const review=state(g).world.doctorReview;
 a.equal(review.order,'d1:1');a.equal(review.commentCode,'maintenance');a.deepEqual(review.maintenance,['ward408']);
 a.equal(review.calls.ward407.report,'working');a.equal(review.calls.ward408.report,'disconnected');a.equal(state(g).world.calls.ward408.connected,false);
 a.equal(state(g).world.calls.ward407.reviewed,true);a.equal(state(g).world.calls.ward408.reviewed,true);
 g=game(Object.fromEntries(g.storage));a.deepEqual(state(g).world.doctorReview,review);a.equal(g.run('stats.silver'),160);a.equal(g.run('stats.exp'),20);
 accept(g,'d1');move(g,'ward407');a.equal(act(g,{type:'work',id:'job:bell407',op:'inspect',value:'connector'}),true);a.equal(act(g,{type:'work',id:'job:bell407',op:'test'}),true);
 a.equal(state(g).world.calls.ward407.order,'d1:2');a.equal(state(g).world.calls.ward407.reviewed,false);a.deepEqual(state(g).world.doctorReview,review);
 g=game(Object.fromEntries(g.storage));a.deepEqual(state(g).world.doctorReview,review);a.equal(state(g).world.calls.ward408.connected,false);a.equal(g.run('stats.silver'),160);
});
test('An issued version-7 revision-2 parcel retains old delivery and records no invented bed preparation',()=>{
 let g=game();const key=progressKey(g),saves=Object.fromEntries(g.storage);const raw={...E.initial(),version:7,room:'ward406',flags:{unlockB:true,unlockC:true},cargo:['linen'],jobs:{k2:{active:true,revision:2,variant:2,work:{selected:['linen-0','linen-1']},done:{linen:true},count:2,startTrip:0}}};delete raw.world;saves[key]=JSON.stringify(raw);
 g=game(saves);a.equal(state(g).jobs.k2.revision,2);a.equal(board(g,'job:deliver').kind,'delivery');a.equal(state(g).world.linen406,null);
 interaction(g,'job:deliver');a.equal(state(g).world.linen406.delivered,true);a.equal(state(g).world.linen406.prepared,false);a.equal(state(g).world.linen406.revision,2);a.equal(state(g).world.linen406.order,'k2:3');
 move(g,'nurse');a.equal(act(g,{type:'action',id:'claim:k2'}),true);a.equal(state(g).jobs.k2.count,3);a.equal(act(g,{type:'action',id:'accept:k2'}),false);a.equal(state(g).jobs.k2.revision,2);
});
test('Unknown next floor and world formats protect their original bytes and cannot apply rewards',()=>{
 for(const change of [{version:12},{world:{version:99,future:'keep'}}]){
  let g=game();const saves=Object.fromEntries(g.storage),key=progressKey(g),raw=JSON.stringify({...E.initial(),...change,room:'nurse'});saves[key]=raw;
  g=game(saves);a.equal(g.storage.get(key),raw);a.equal(act(g,{type:'action',id:'accept:k1'}),false);a.equal(act(g,{type:'action',id:'accept:k2'}),false);a.equal(g.storage.get(key),raw);a.equal(g.run('stats.silver'),150);
 }
 let g=game();const saves=Object.fromEntries(g.storage),key=journalKey(g),progress={...E.initial(),transaction:1,world:{version:99,future:'keep'}},profile=JSON.parse(g.run('JSON.stringify(stats)'));profile.silver=999;
 const raw=JSON.stringify({version:2,owner:g.run('raidArchiveOwnerId'),receipt:{kind:'quest',id:'transaction:1'},progress,stats:profile,inventory:[]});saves[key]=raw;
 g=game(saves);a.equal(g.storage.get(key),raw);a.equal(g.run('stats.silver'),150);
});
for(const boss of ['nurse','doctor'])test('Live '+boss+' raid resumes and awards repeated wins once',()=>{
 let g=game();complete(g);const world=state(g).world,saves=Object.fromEntries(g.storage),key=progressKey(g);saves[key]=JSON.stringify({...state(g),mode:'trip',room:boss,flags:{...state(g).flags,unlockB:true,unlockC:true}});g=game(saves);
 for(let pass=0;pass<2;pass++){
  a.equal(act(g,{type:'action',id:'boss:'+boss}),true);a.equal(g.run('isBattleActive'),true);const id=g.run('currentBattleSession.id');g.run('bossCurrentHp-=7;window.dispatchEvent?.({type:"pagehide"});');g.run('performPlayerAttack()');const hp=g.run('bossCurrentHp');
  g=game(Object.fromEntries(g.storage));a.equal(g.run('isBattleActive'),true);a.equal(g.run('currentBattleSession.id'),id);a.equal(g.run('bossCurrentHp'),hp);a.deepEqual(state(g).world,world);
  g.run('bossCurrentHp=0;handleVictory()');a.equal(g.run('bossKillsCount.'+boss),pass+1);const silver=g.run('stats.silver');g.run('handleVictory()');a.equal(g.run('stats.silver'),silver);
  g=game(Object.fromEntries(g.storage));a.equal(g.run('bossKillsCount.'+boss),pass+1);a.equal(g.run('stats.silver'),silver);a.equal(state(g).battle,null);a.deepEqual(state(g).world,world);
 }
});

function specializationRaid(kind) {
 const initial=game();
 const key=progressKey(initial);
 const saves=Object.fromEntries(initial.storage);
 const owner=initial.run('raidArchiveOwnerId');
 saves[key]=JSON.stringify({...state(initial),mode:'trip',room:'nurse',flags:{...state(initial).flags,unlockB:true}});
 saves.palata404_boss_kills=JSON.stringify({nurse:1});
 saves['palata404_combat_specialization:'+encodeURIComponent(owner)]=kind;
 const g=game(saves,{withSpecialization:true});
 a.equal(act(g,{type:'action',id:'boss:nurse'}),true);
 g.run('selectBattleWeapon("ranged"); Math.random=()=>0.5');
 return g;
}

const strikeFacts=g=>JSON.parse(g.run('JSON.stringify({hp:bossCurrentHp,ammo:battleWeaponAmmo,phase:currentBattleSession.specialization.phase,cooldown:attackCooldownEndsAt,turns:raidMembers[0].metrics.turns,counters:pendingBossCounters()})'));

for(const kind of ['assault','sniper'])test(kind+' charge and strike share one durable checkpoint',()=>{
 const g=specializationRaid(kind);
 if(kind==='assault')g.run('performPlayerAttack();startWeaponReload()');
 else {
  a.equal(g.run('window.PalataCombatSpecializationGame.use().ok'),true);
  g.advance(g.run('getBattleAttackProfile().cooldown')*1000);
 }
 const strike=()=>g.run(kind==='assault'?'window.PalataCombatSpecializationGame.use().ok':'performPlayerAttack()');
 const before=strikeFacts(g),key=progressKey(g);
 g.failedKeys.add(key);
 a.equal(strike(),false);
 a.deepEqual(strikeFacts(g),before);
 g.failedKeys.delete(key);
 let successfulWrites=0;
 const set=g.storage.set.bind(g.storage);
 g.storage.set=(name,value)=>{
  if(name===key&&successfulWrites++>0)throw new Error('Only the strike checkpoint can be written');
  return set(name,value);
 };
 a.equal(strike(),true);
 const after=strikeFacts(g);
 a.equal(after.phase,'spent');
 a.equal(after.turns,before.turns+1);
 a.ok(after.hp<before.hp);
 a.deepEqual(strikeFacts(game(Object.fromEntries(g.storage),{withSpecialization:true})),after);
});

test('a lethal specialized strike recovers one normal payout even if only its checkpoint was written',()=>{
 let g=specializationRaid('sniper');
 a.equal(g.run('window.PalataCombatSpecializationGame.use().ok'),true);
 g.advance(g.run('getBattleAttackProfile().cooldown')*1000);
 const key=progressKey(g),set=g.storage.set.bind(g.storage),silver=g.run('stats.silver');
 let checkpointWritten=false;
 g.storage.set=(name,value)=>{
  if(name!==key||checkpointWritten)throw new Error('Reward storage is unavailable until reload');
  checkpointWritten=true;
  return set(name,value);
 };
 a.equal(g.run('bossCurrentHp=1;performPlayerAttack()'),true);
 a.equal(JSON.parse(g.storage.get(key)).raid.hp,0);
 g=game(Object.fromEntries(g.storage),{withSpecialization:true});
 a.equal(g.run('bossKillsCount.nurse'),2);
 a.equal(g.run('stats.silver'),silver+g.run('lastBattleResult.payout.silver'));
 const paid=g.run('stats.silver');
 g=game(Object.fromEntries(g.storage),{withSpecialization:true});
 a.equal(g.run('stats.silver'),paid);
 a.equal(g.run('bossKillsCount.nurse'),2);
 a.equal(state(g).battle,null);
});

test('an armed Guard survives a minimized reload and weakens exactly its original hit',()=>{
 let g=specializationRaid('bulwark');
 g.run('window.PalataCombatSpecializationUI={warningVisible:()=>true};performPlayerAttack()');
 a.equal(g.run('window.PalataCombatSpecializationGame.use().ok'),true);
 g.run('minimizeNurseBattle()');
 const {triggerId,dueAt}=JSON.parse(g.run('JSON.stringify(currentBattleSession.specialization.warning)'));
 const health=g.run('stats.hp'),damage=g.run('Math.ceil(bossesDatabase.nurse.damage * 100 / (100 + stats.armor))');
 g=game(Object.fromEntries(g.storage),{withSpecialization:true});
 a.equal(g.run('currentBattleSession.specialization.phase'),'armed');
 a.deepEqual(JSON.parse(g.run('JSON.stringify(pendingBossCounters())')),[[triggerId,dueAt]]);
 g.advance(dueAt-g.run('Date.now()')-1);
 a.equal(g.run('stats.hp'),health);
 g.advance(1);
 const remaining=health-Math.ceil(damage/2);
 a.equal(g.run('stats.hp'),remaining);
 a.equal(g.run('currentBattleSession.specialization.phase'),'spent');
 g=game(Object.fromEntries(g.storage),{withSpecialization:true});
 g.advance(1000);
 a.equal(g.run('stats.hp'),remaining);
 a.equal(g.run('currentBattleSession.specialization.phase'),'spent');
 a.equal(g.run('pendingBossCounters().length'),0);
 a.equal(g.run('window.PalataCombatSpecializationGame.use().ok'),false);
});


test('Failed explicit bed start cannot remove the current bedding or persist an unstarted placement',()=>{
 const g=game();parcelForBed(g);const before=economicSnapshot(g);
 g.failedKeys.add(journalKey(g));a.equal(act(g,{type:'work',id:'job:deliver',op:'startBedPreparation'}),false);a.deepEqual(economicSnapshot(g),before);
 g.failedKeys.delete(journalKey(g));a.equal(act(g,{type:'work',id:'job:deliver',op:'selectPiece',value:'sheet'}),false);a.deepEqual(economicSnapshot(g),before);
 a.equal(act(g,{type:'work',id:'job:deliver',op:'startBedPreparation'}),true);a.equal(state(g).jobs.k2.work.preparationStarted,true);a.equal(g.run('stats.silver'),155);
});

for(const revision of [4,5])test('D1 revision '+revision+' call-cycle stages roll back a denied journal and resume before one payout',()=>{
 let g=revision===4?issueHistorical(game(),'d1',revision):game();
 if(revision===5)accept(g,'d1');
 a.equal(state(g).jobs.d1.revision,revision);
 if(revision===4)for(const room of ['ward407','ward408']){move(g,room);interaction(g,'job:bell'+room.slice(-3));}
 a.equal(act(g,{type:'action',id:'claim:d1'}),false);const phases=[];
 for(let i=0;i<8&&!E.ready(state(g),'d1');i++){
  const route=E.jobStage(state(g),'d1');a.ok(route?.action);move(g,route.room);const kind=board(g,route.action).kind;
  const final=untilSubmit(g,route.action),before=economicSnapshot(g);g.failedKeys.add(journalKey(g));
  a.equal(act(g,{type:'work',id:route.action,...final}),false);a.deepEqual(economicSnapshot(g),before);
  g.failedKeys.delete(journalKey(g));a.equal(act(g,{type:'work',id:route.action,...final}),true);
  phases.push(kind);const saved=state(g);g=game(Object.fromEntries(g.storage));for(const field of ['world','jobs','cargo','transaction','lastReceipt'])a.deepEqual(state(g)[field],saved[field],field+' must survive a phase reload');
  a.equal(g.run('stats.silver'),150);a.equal(g.run('stats.exp'),0);
 }
 const expected=['callService','callService','callRetest','callRetest'];
 if(revision===4)expected.push('callReview');
 else expected.push('diagnostic','diagnostic');
 a.deepEqual(phases.sort(),expected.sort());a.ok(E.ready(state(g),'d1'));
 move(g,'doctor');const before=economicSnapshot(g);g.failedKeys.add(journalKey(g));a.equal(act(g,{type:'action',id:'claim:d1'}),false);a.deepEqual(economicSnapshot(g),before);
 g.failedKeys.delete(journalKey(g));a.equal(act(g,{type:'action',id:'claim:d1'}),true);a.equal(g.run('stats.silver'),160);a.equal(g.run('stats.exp'),20);
 const physical=state(g).world.callEquipment;g=game(Object.fromEntries(g.storage));a.equal(act(g,{type:'action',id:'claim:d1'}),false);a.equal(g.run('stats.silver'),160);
 accept(g,'d1');a.deepEqual(state(g).world.callEquipment,physical);for(const room of ['ward407','ward408']){move(g,room);interaction(g,'job:bell'+room.slice(-3));a.equal(state(g).world.calls[room].report,'working');}
 finishCallCycle(g);move(g,'doctor');a.equal(act(g,{type:'action',id:'claim:d1'}),true);a.equal(g.run('stats.silver'),170);a.equal(g.run('stats.exp'),40);a.deepEqual(state(g).world.callEquipment,physical);
});


test('A mixed cached old engine and new work model cannot overwrite progress or apply a valid reward journal',()=>{
 for(const staleEngine of ['missingBedAPI','oldVersion']){
  let g=game();move(g,'collector');const before=JSON.parse(g.run('JSON.stringify({silver:stats.silver,pills:stats.pills,exp:stats.exp})'));
  g.failedKeys.add('palata404_stats');a.equal(act(g,{type:'action',id:'collect'}),true);
  const saves=Object.fromEntries(g.storage),floorKey=progressKey(g),rewardKey=journalKey(g),floorRaw=saves[floorKey],rewardRaw=saves[rewardKey];
  // The exact saved journal is recoverable with a complete current runtime.
  const normal=game(saves);a.equal(normal.run('stats.silver'),before.silver+15);a.equal(normal.storage.has(rewardKey),false);
  g=game(saves,{staleEngine});a.deepEqual(JSON.parse(g.run('JSON.stringify({silver:stats.silver,pills:stats.pills,exp:stats.exp})')),before);
  a.equal(g.storage.get(floorKey),floorRaw);a.equal(g.storage.get(rewardKey),rewardRaw);
  a.equal(act(g,{type:'action',id:'collect'}),false);move(g,'nurse');a.equal(act(g,{type:'action',id:'accept:k1'}),false);a.equal(act(g,{type:'action',id:'accept:k2'}),false);
  a.equal(g.storage.get(floorKey),floorRaw);a.equal(g.storage.get(rewardKey),rewardRaw);a.match(g.run('document.getElementById("quest-save").textContent'),/Не удалось загрузить рабочие листы/);
 }
});


test('current journal tracks actual observation, diagnosis and retest stages',()=>{
 const journal=(g,id,mode='patient')=>JSON.parse(g.run(
  'JSON.stringify(window.PalataQuestPrototype.journalForTest('+JSON.stringify(id)+','+JSON.stringify(mode)+'))'));
 const initial=game(),key=progressKey(initial),s=state(initial);
 s.flags.unlockB=s.flags.unlockC=true;
 s.world.linen406={order:'k2:1',delivered:true,prepared:true,mark:'М',items:[
  {type:'Простыня',measure:'150 × 215 см'},{type:'Наволочка',measure:'70 × 70 см'}],reviewed:true,revision:5};
 s.world.callEquipment.ward407={condition:'working',revision:1,verified:true};
 const optionalSaves={...Object.fromEntries(initial.storage),[key]:JSON.stringify(s)};
 for(const [subject,room,op] of [['bed406','ward406','lift'],['call407','ward407','call']]){
  const g=game(optionalSaves);accept(g,'d3');
  a.match(journal(g,'d3').detail,/Активно: 0\/2/);
  a.match(journal(g,'d3','trip').detail,/Выберите у врача предмет наблюдения/);
  a.equal(act(g,{type:'work',id:'job:baseline',op:'chooseSubject',value:subject}),true);
  move(g,room);
  a.equal(act(g,{type:'work',id:'job:baseline',op}),true);
  a.equal(act(g,{type:'work',id:'job:baseline',op:'record'}),true);
  const saved=state(g);
  a.match(journal(g,'d3').detail,/Активно: 1\/2/);
  const trip=journal(g,'d3','trip').detail;
  a.ok(trip.startsWith(E.rooms[room][1]));
  a.doesNotMatch(trip,/коридор.*A/i);
  a.deepEqual(state(g),saved,'reading the journal cannot advance the order');
  a.equal(act(g,{type:'switch'}),true);
  interaction(g,'job:difference');
  a.match(journal(g,'d3').detail,/Готово к сдаче/);
  a.match(journal(g,'d3','trip').detail,/Передайте карточку врачу/);
 }
 const g=game();accept(g,'d1');
 a.match(journal(g,'d1').detail,/Этап: Осмотрите подключение/);
 a.deepEqual(journal(g,'d1').stages,['Первичная проверка · Палата 407','Первичная проверка · Палата 408']);
 for(const room of ['ward407','ward408']){move(g,room);interaction(g,'job:bell'+room.slice(4));}
 a.match(journal(g,'d1').detail,/Этап: Техник ждёт/);
 a.doesNotMatch(journal(g,'d1').detail,/Активно: 2\/2/);
 interaction(g,'job:callService408');
 a.match(journal(g,'d1').detail,/Этап: Сделайте контрольный вызов/);
 a.ok(journal(g,'d1').stages.includes('Контрольный вызов · Палата 408'));
});

test('first diagnostic lead belongs to the first duo receipt, even if the profile write is interrupted',()=>{
 const options={withFloor09:true}, start=game({},options), key=progressKey(start);
 const saves=Object.fromEntries(start.storage);
 saves[key]=JSON.stringify({...state(start),room:'stairs',mode:'trip',flags:{unlockB:true,unlockC:true,route:true,doctorWon:true,exit:true}});
 let g=game(saves,options);
 a.equal(act(g,{type:'action',id:'descend'}),true);
 const run=code=>g.run('window.PalataQuestPrototype.'+code);
 const go=(...actions)=>actions.forEach(id=>a.equal(run("performFloor09Action('"+id+"')"),true,id));
 go('alarm','move:902','read-plan','move:903','record-exam','move:905','record-anchor',
    'move:A','clear-ab','test-ab','move:907','read-coordination','move:B','inspect-bc',
    'request-service','test-bc','move:908','record-activity','move:910','record-workshop',
    'move:911','record-household','move:901','alarm');
 // A deterministic combat fixture isolates the real settlement adapter.
 g.run('stats.baseDamage=1000;var prelude;PalataFloor09UI.renderDuoPrelude=(_host,actions)=>{prelude=actions;};');
 const hit=target=>run("floor09BattleAction({type:'attack',target:'"+target+"'})");
 for(const [room,id] of [['903','fixator'],['906','metronome'],['912','duo']]){
  go('move:'+room);
  a.equal(run("startFloor09Encounter('"+id+"')"),true);
  if(id==='duo'){
   a.equal(g.run('prelude.begin()'),true);
   a.equal(hit('metronome'),true);
   g.advance(4100);
   g.failedKeys.add('palata404_stats');
   a.equal(hit('fixator'),true);
  }else{
   a.equal(hit(id),true);
   a.equal(run("floor09BattleAction({type:'continue'})"),true);
   a.equal(state(g).diagnostic,undefined);
  }
 }
 for(let n=0;n<2;n++){
  g=game(Object.fromEntries(g.storage),options);
  a.equal(state(g).diagnostic,'filed');
  a.equal(state(g).floor09.clears.duo,true);
  a.equal(state(g).floor09Report.payout.silver,25);
  a.equal(g.run('stats.floor09BossesCounted'),3);
 }
});
