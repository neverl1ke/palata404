/* Hospital progression adapter for the current game profile. */
(function(){
'use strict';

const E=PalataQuestEngine,key='palata404_floor10_progress:'+encodeURIComponent(raidArchiveOwnerId),byId=id=>document.getElementById(id);
const Diagnostics=globalThis.PalataDiagnosticStory;
const F9=globalThis.PalataFloor09Progress, floor09View=globalThis.PalataFloor09UI, floor09Combat=globalThis.PalataFloor09Combat;
const navigation=window.PalataQuestNavigation,modelReady=typeof pendingBossCounters==='function'&&typeof restoreBossCounter==='function'&&typeof queueBossCounter==='function'&&typeof E.cargoName==='function'&&typeof E.bedPresentation==='function'&&E.initial().version===11&&typeof PalataQuestJobModel==='object'&&!!PalataQuestJobModel&&['make','restore','board','operate','supportsRevision','captureObservation'].every(name=>typeof PalataQuestJobModel[name]==='function')&&PalataQuestJobModel.supportsRevision('k3',3)&&PalataQuestJobModel.supportsRevision('k2',5)&&PalataQuestJobModel.supportsRevision('d1',5)&&PalataQuestJobModel.supportsRevision('d2',4)&&PalataQuestJobModel.supportsRevision('d3',4);
const guideFor=id=>navigation?navigation.guide(E,state,id):E.guide(state,id);
function supportsProgress(raw){
 if(!E.supportsSave?.(raw)||(raw.diagnostic!==undefined&&!Diagnostics?.valid(raw)))return false;
 if(raw.lower!==undefined){
  const report=raw.lower?.lastReport;
  if(raw.version!==12||!raw.floor09?.clears?.duo||!globalThis.PalataLowerGame||
     !PalataLowerProgress.restore(raw.lower,raw.mode)||
     (raw.lower.active&&(raw.floor09.active||raw.markoVisit||raw.raid||raw.battle||raw.floor09Battle))||
     (report&&(!normalizeBattleResult(report)||!ownsBattleResult(report))))return false;
 }
 if(raw.version!==12)return true;
 if(!F9||!floor09View||!floor09Combat)return false;
 const floor=F9.restore(raw.floor09);
 if(raw.floor09Battle){
  const battle=floor09Combat.restore(raw.floor09Battle);
  if(!battle.ok||!floor.active||raw.mode!=='trip'||floor.room!==battle.state.encounter)return false;
 }
 return !raw.floor09Report||!!(normalizeBattleResult(raw.floor09Report)&&ownsBattleResult(raw.floor09Report)
  &&raw.floor09Report.battleId.startsWith('floor09-'));
}
function restoreProgress(raw){
 const next=E.restore(raw);
 // An old test switch is not a permanent route unlock.
 if(next.allSectionsUnlocked){
  next.allSectionsUnlocked=false;
  if(!next.battle&&!E.accessible(next,E.rooms[next.room][0]))next.room='ward404';
 }
 if(next.floor09){
  next.floor09=F9.reconcileMode(next.floor09,next.mode).state;
  if(raw.diagnostic)next.diagnostic=raw.diagnostic;
  if(raw.lower)next.lower=PalataLowerProgress.restore(raw.lower,raw.mode);
  if(raw.floor09Battle)next.floor09Battle=floor09Combat?.restore(raw.floor09Battle).state||null;
  if(raw.floor09Report)next.floor09Report=normalizeBattleResult(raw.floor09Report);
 }
 return next;
}
let raw,protectedSave=false;
const stored=safeStorageGet(key);
try{raw=JSON.parse(stored);protectedSave=!modelReady||(!!raw&&!supportsProgress(raw));}
catch(_){protectedSave=stored!==null;}
let state=restoreProgress(protectedSave&&raw?.version===12?null:raw);
if(!stored)state.mode=stats.madness>=100?'trip':'patient';
let tab='story',taskMode=null,focusQuest=null,focusRoom=null,notice='',workNotice='',workFailed=false,locationView=false,interaction=null,travelling=false,saveFailed=false;
// Keep the existing collector and the approved first-test side-job payouts.
const collectorPayout=Object.freeze({silver:15,pills:1}),rewardKey='palata404_floor10_reward:'+encodeURIComponent(raidArchiveOwnerId);
const questKeyNotes=Object.freeze({'Ключ від блоку боса':'Служебный ключ Клары. К замку перехода B/C не подходит.','Ключ від ізолятора':'Ключ из кабинета врача. Лестничный выход требует отдельной проверки маршрута и замка.'});
let pendingQuestReward=null,rewardRecoveryError=false;
try{
 const journalText=safeStorageGet(rewardKey);
 if(journalText){const journal=JSON.parse(journalText);
  const collector=journal.receipt?.kind==='collector'&&Number.isSafeInteger(journal.progress?.collectorCount)&&journal.progress.collectorCount>0&&journal.receipt.id==='collector:'+journal.progress.collectorCount;
  const quest=journal.receipt?.kind==='quest'&&Number.isSafeInteger(journal.progress?.transaction)&&journal.progress.transaction>0&&journal.receipt.id==='transaction:'+journal.progress.transaction;
  const validInventory=Array.isArray(journal.inventory)&&journal.inventory.every(x=>x&&typeof x.name==='string'&&Number.isSafeInteger(x.count)&&x.count>0);
  if(!protectedSave&&[1,2].includes(journal.version)&&journal.owner===raidArchiveOwnerId&&(collector||journal.version===2&&quest)&&[3,4,5,6,7,8,9,10,11,12].includes(journal.progress?.version)&&modelReady&&supportsProgress(journal.progress)&&journal.stats&&['silver','pills','exp','level'].every(k=>Number.isSafeInteger(journal.stats[k])&&journal.stats[k]>=0)&&(journal.version===1||validInventory)){
   raw=journal.progress;state=restoreProgress(raw);Object.assign(stats,normalizeStats(journal.stats));if(journal.version===2)inventory=normalizeInventory(journal.inventory);pendingQuestReward=journal.receipt;
  }else rewardRecoveryError=true;
 }
}catch(_){rewardRecoveryError=true;}
if(state.bookmarkedJob){
 focusQuest=state.bookmarkedJob;
 tab=E.jobs[focusQuest].giver;
}
function syncCargo(){
 for(const item of inventory)if(item.category==='quest'&&questKeyNotes[item.name])item.desc=questKeyNotes[item.name];
 inventory=inventory.filter(x=>!x.questCargo);
 for(const id of state.cargo)inventory.push({...E.cargoCatalog[id],name:E.cargoName?.(state,id)||E.cargoCatalog[id].name,desc:E.cargoDescription?.(state,id)||E.cargoCatalog[id].desc,category:'quest',count:1,questCargo:id});
}
if(!protectedSave&&!rewardRecoveryError)syncCargo();
const originalSaveProgress=saveGameProgress;
saveGameProgress=function(){
 if(restoringRaid||!modelReady)return false;
 if(pendingQuestReward){
  // Keep the pending snapshot current on every ordinary game save, so spending,
  // combat or another update cannot be rolled back by an older reward journal.
  if(!safeStorageSet(rewardKey,JSON.stringify({version:2,owner:raidArchiveOwnerId,receipt:pendingQuestReward,stats,inventory,progress:state})))return false;
 }
 if(!originalSaveProgress())return false;
 if(pendingQuestReward){
  if(!safeStorageSet(key,JSON.stringify(state))||!safeStorageRemove(rewardKey))return false;
  pendingQuestReward=null;
 }
 return true;
};
window.PalataFloorArt.configureBosses(bossesDatabase);
for(const boss of Object.values(bossesDatabase))if(boss.questItem&&questKeyNotes[boss.questItem.name])boss.questItem.desc=questKeyNotes[boss.questItem.name];
const originalUpdate=updateUI,originalFight=startBossFight,originalVictory=handleVictory,originalUnrewarded=recordUnrewardedRaid;
const tasks=byId('tasks-modal').querySelector('.modal-content');tasks.classList.remove('tasks-placeholder');tasks.classList.add('quest-sheet');
const journal=window.PalataQuestJournal.mount(tasks);
const journalParts=[...tasks.children],dossier=document.createElement('section');dossier.className='quest-dossier hidden';tasks.append(dossier);let dossierId=null,dossierSelected=null,journalReturn=null;
const map=byId('map-floors-view');map.classList.add('quest-floor');byId('map-modal').querySelector('.map-clipboard-body').classList.add('quest-map-sheet');
const mapHome=byId('map-modal').querySelector('.map-clipboard-body');const locationScreen=document.createElement('main');locationScreen.id='quest-location-screen';locationScreen.classList.add('hidden');locationScreen.setAttribute('aria-label','Локация');document.body.append(locationScreen);
const floor09Screen=document.createElement('main');
floor09Screen.id='floor09-screen';
floor09Screen.className='floor09-screen hidden';
floor09Screen.tabIndex=-1;
document.body.append(floor09Screen);
let floor09Message='',floor09ShowingReport=false,floor09Prelude=false,floor09Timer=null;

const floor09Active=()=>state.floor09?.active===true||!!state.markoVisit;
// The referral uses the real ninth-floor plan, but it cannot grant its raid key,
// collect rewards or modify a previously explored floor.
function floor09Location(){
 if(!state.markoVisit)return F9.view(state.floor09,state.mode);
 return F9.view({...F9.initial(),active:true,room:state.markoVisit},'patient');
}
function visitRehab(room,departure=state){
 if(protectedSave||rewardRecoveryError||!modelReady||!floor09Ready()||!profileWritesAllowed()||
    wardrobeSession||travelling||isBattleActive||document.getElementById('marko-dialogue'))return false;
 const next={...departure};
 const result=E.apply(next,{type:'markoVisit',room});
 if(!result.ok)return floor09Feedback(result.message);
 const previous=state;
 state=next;
 if(!save()){
  state=previous;
  return floor09Feedback('Не вдалося зберегти перехід. Спробуй ще раз.');
 }
 closeOtherModals([]);
 locationView=!state.markoVisit;interaction=null;focusRoom=null;
 // A direct trip from the directory has no previous stair scene to inherit.
 if(locationView)roomInfoCollapsed=true;
 floor09Message='';floor09ShowingReport=false;
 refresh();
 return true;
}
const floor09Ready=()=>!!(F9&&floor09View&&floor09Combat);

// Reconstruct only victories still evidenced by this profile. Reopening the archive never pays currency.
function reconcileFloor09Counters(){
 if(!state.floor09||protectedSave||rewardRecoveryError||!profileWritesAllowed())return;
 const bouts={fixator:new Set(),metronome:new Set(),duo:new Set()};
 const records=typeof readRaidArchive==='function'?readRaidArchive():[];
 for(const report of [...records,state.floor09Report]){
  if(!report||report.outcome!=='victory'||!ownsBattleResult(report))continue;
  for(const id of Object.keys(bouts))if(report.boss?.id==='floor09-'+id)bouts[id].add(report.battleId);
 }
 let boutsKnown=0,enemiesKnown=0;
 for(const [id,ids] of Object.entries(bouts)){
  const count=Math.max(ids.size,state.floor09.clears[id]?1:0);
  boutsKnown+=count;enemiesKnown+=count*(id==='duo'?2:1);
 }
 for(const [total,marker,known] of [['bossesKilled','floor09BossesCounted',boutsKnown],['enemiesKilled','floor09EnemiesCounted',enemiesKnown]]){
  const counted=stats[marker]||0;
  if(known>counted){stats[total]=(stats[total]||0)+known-counted;stats[marker]=known;}
 }
}
reconcileFloor09Counters();

function commitFloor09(changes,reward=null,victory=null){
 if(protectedSave||rewardRecoveryError||!modelReady||!floor09Ready()||!profileWritesAllowed())return false;
 if((pendingQuestReward||pendingBattleReward||pendingStaffReward||readWeaponTransaction())&&!saveGameProgress())return false;
 const previous=state, priorAccess=stats.outfitAccess;
 const grant=reward==='olive-footwear'?PalataOutfitAccess.grant(priorAccess,'olive','floor09-support')
  :reward==='burgundy'?PalataOutfitAccess.grant(priorAccess,'burgundy','floor09-duo'):null;
 const next={...state,...changes,version:12};
 if(!grant&&!victory){
  if(!safeStorageSet(key,JSON.stringify(next)))return false;
  state=next;
  return true;
 }
 next.transaction++;
 const receipt={kind:'quest',id:'transaction:'+next.transaction};
 const beforeStats={...stats};
 state=next;
 if(grant)stats.outfitAccess=grant;
 let levels=[];
 if(victory){
  levels=addExperience(victory.payout.exp,false);
  stats.silver+=victory.payout.silver;
  const enemies=victory.floor09Enemies.length;
  stats.bossesKilled=(stats.bossesKilled||0)+1;
  stats.enemiesKilled=(stats.enemiesKilled||0)+enemies;
  stats.floor09BossesCounted=(stats.floor09BossesCounted||0)+1;
  stats.floor09EnemiesCounted=(stats.floor09EnemiesCounted||0)+enemies;
 }
 if(!safeStorageSet(rewardKey,JSON.stringify({version:2,owner:raidArchiveOwnerId,receipt,stats,inventory,progress:state}))){
  state=previous;Object.assign(stats,beforeStats);
  return false;
 }
 pendingQuestReward=receipt;
 saveGameProgress();
 if(Array.isArray(levels))levels.forEach(showLevelNotice);
 return true;
}

function floor09Feedback(message){
 floor09Message=message;
 if(floor09Active())renderFloor09();
 else showCustomToast(message);
 return false;
}

function enterFloor09(event,departure=state){
 if(protectedSave||rewardRecoveryError||wardrobeSession||!floor09Ready())return floor09Feedback('Не вдалося завантажити дев’ятий поверх або зберегти перехід.');
 if(E.referral(departure))return visitRehab('901',departure);
 const check=E.apply({...departure},event);
 if(!check.ok)return floor09Feedback(check.message);
 const result=F9.enter(departure.floor09||F9.initial(),departure.mode);
 if(!result.ok)return floor09Feedback(result.message);
 if(!commitFloor09({...departure,floor09:result.state}))return floor09Feedback('Не вдалося зберегти спуск. Ви залишилися на десятому поверсі.');
 closeOtherModals([]);
 locationView=false;interaction=null;focusQuest=state.bookmarkedJob||null;focusRoom=null;
 floor09Message=result.message;floor09ShowingReport=false;
 refresh();
 return true;
}

function diagnosticActions(){
 const label=Diagnostics?.action(state);
 if(!label)return {};
 const saved=state;
 return {label,inspect(){
  if(state!==saved)return;
  Diagnostics.inspect(saved,diagnostic=>{
   if(state!==saved||!commitFloor09({diagnostic}))return false;
   renderFloor09();
   return true;
  },()=>{
   if(state!==saved)return;
   const exit=F9.leave(state.floor09,state.mode);
   const lower=PalataLowerProgress.enter(state.lower||PalataLowerProgress.initial(),'8');
   if(!exit.ok||!lower||!PalataLowerProgress.valid(lower,state.mode)||
      !commitFloor09({floor09:exit.state,lower,diagnostic:'sealed'}))
    return floor09Feedback('Не вдалося зберегти спуск. Ви залишилися в 901.');
   floor09Screen.classList.add('hidden');
   floor09ShowingReport=false;floor09Message='';locationView=false;interaction=null;
   refresh();
   Diagnostics.stairs();
  });
 }};
}

function leaveFloor09(){
 if(state.markoVisit)return visitRehab('stairs');
 if(!floor09Active()||state.floor09Battle)return false;
 const result=F9.leave(state.floor09,state.mode);
 if(!result.ok)return floor09Feedback(result.message);
 if(!commitFloor09({floor09:result.state}))return floor09Feedback('Не вдалося зберегти повернення.');
 floor09Screen.classList.add('hidden');
 locationView=true;interaction=null;notice=result.message;
 floor09Message='';floor09ShowingReport=false;
 refresh();
 return true;
}

function leaveRehabDesk(reason){
 if(reason==='inspect')return;
 floor09Screen.querySelector('[data-floor09-panel=plan]')?.click();
}
function visitRehabDesk(id){
 if(state.mode!=='patient'||state.floor09.room!==id)return;
 if(id==='903')performFloor09Action('talk:fixator');
 if(id==='906')window.PalataQuestDialogues.openMetronome(
  window.PalataFloor09Commissions.voice(F9.view(state.floor09,state.mode),'metronome'),leaveRehabDesk);
}
function showFloor09Fixator(result,anchor){
 const dialogues=window.PalataQuestDialogues;
 if(!dialogues?.openFixator)return floor09Feedback('Не вдалося відкрити розмову. Оновіть сторінку й спробуйте ще раз.');
 const line=result.reaction?'Ти цього разу не відпустив':'Сідай. Підберемо опору й перевіримо рівновагу.';
 if(!dialogues.openFixator({line,anchor,quiet:result.reaction,onClose:leaveRehabDesk}))return false;
 if(result.reaction&&!commitFloor09({floor09:result.state})){
  dialogues.close();
  return floor09Feedback('Не вдалося зберегти розмову. Спробуйте ще раз.');
 }
 return true;
}

function performFloor09Action(action,anchor){
 if(!floor09Active()||state.floor09Battle||floor09Prelude)return false;
 const result=F9.apply(state.floor09,state.mode,action);
 if(!result.ok)return floor09Feedback(result.message);
 if(action==='talk:fixator')return showFloor09Fixator(result,anchor);
 const changes={floor09:result.state};
 if(result.mode){
  changes.mode=result.mode;
  changes.trip=state.trip+(result.mode==='trip'?1:0);
 }
 if(!commitFloor09(changes,result.reward))return floor09Feedback('Не вдалося зберегти дію. Спробуйте ще раз.');
 floor09Message=result.message;
 refresh();
 if(result.reward)renderWardrobe();
 return true;
}

const floor09Encounters=Object.freeze({fixator:'903',metronome:'906',duo:'912'});
const floor09Names=Object.freeze({fixator:'Фіксатор',metronome:'Метроном'});

function floor09EncounterId(room){
 return Object.keys(floor09Encounters).find(id=>floor09Encounters[id]===room);
}

function startFloor09Encounter(id,fromPrelude=false){
 if(!floor09Active()||state.floor09Battle||!Object.hasOwn(floor09Encounters,id)||fromPrelude!==floor09Prelude)return false;
 const visit=globalThis.PalataNightEncounters.visit(id,state,floor09Encounters);
 if(!visit.ok)return floor09Feedback(visit.message);
 const lastReport=state.floor09Report;
 if(lastReport&&pendingArchiveResults.has(lastReport.battleId)&&!saveRaidArchiveResult(lastReport))
  return floor09Feedback('Попередній звіт ще не записано до архіву. Спробуйте розпочати зустріч ще раз.');
 if(id==='duo'&&!state.floor09.story.preludeSeen&&!fromPrelude){
  floor09Prelude=true;
  floor09Message='';
  renderFloor09();
  return true;
 }
 const now=Date.now(),unique=window.crypto?.randomUUID?.()||now.toString(36)+'-'+Math.random().toString(36).slice(2);
 const result=floor09Combat.start(floor09Encounters[id],{
  id:'floor09-'+unique,hp:stats.maxHp,maxHp:stats.maxHp,armor:stats.armor,profile:getCombatWeaponStats(),now,
  preparation:{pad:state.floor09.commissions?.fixator===3,tempo:state.floor09.commissions?.metronome===3}
 });
 if(!result.ok)return floor09Feedback(result.message);
 const changes={floor09:visit.state,floor09Battle:result.state};
 if(fromPrelude){
  const prelude=F9.markPreludeSeen(visit.state,state.mode);
  if(!prelude.ok)return floor09Feedback(prelude.message);
  changes.floor09=prelude.state;
 }
 if(!commitFloor09(changes))return floor09Feedback('Не вдалося зберегти початок бою.');
 floor09ShowingReport=false;floor09Prelude=false;floor09Message='';
 renderFloor09();
 return true;
}

const floor09FirstPayout=Object.freeze({fixator:{exp:30,silver:10},metronome:{exp:40,silver:15},duo:{exp:65,silver:25}});
function makeFloor09Report(battle,outcome,reward,archiveNote){
 const view=floor09Combat.view(battle,Date.now());
 const id=floor09EncounterId(battle.encounter);
 const totalDamage=view.enemies.reduce((sum,enemy)=>sum+enemy.maxHp-enemy.hp,0);
 const granted=reward==='burgundy'&&PalataOutfitAccess.item('gear-burgundy-shirt')?.available===false;
 const isDuo=id==='duo';
 const {exp,silver}=outcome==='victory'&&!state.floor09.clears[id]?floor09FirstPayout[id]:{exp:0,silver:0};
 const keyEvents=isDuo?globalThis.PalataFloor09ReportEvents?.summarize(view.events,view.enemies):null;
 const conclusion=isDuo?(outcome==='victory'?'Обидві сестри вибули.':'Контакт з обома сестрами перервано.'):'';
 const note=archiveNote?' На звороті картки 912 стоять два підписи. Рядок третього удару лишився порожнім. Підкладка відстає. Оглянути в 901.':'';
 return {
  schemaVersion:1,ownerId:raidArchiveOwnerId,battleId:battle.id,outcome,
  startedAt:battle.startedAt,endedAt:battle.result?.at||Math.max(battle.now,Date.now()),totalDamage,
  mvpId:totalDamage?'player':null,
  boss:{id:'floor09-'+id,name:isDuo?'Фіксатор і Метроном':floor09Names[id],registrationNumber:battle.encounter,
   dossierImage:'assets/floor09/trip/'+(isDuo?'duo':id==='fixator'?'fixator-solo':'metronome-solo')+'.png',
   caseCode:'09-'+battle.encounter,status:outcome==='victory'?'Рейд завершено':'Рейд перервано',
   conclusion:conclusion+note},
  payout:{baseExp:exp,baseSilver:silver,bonusExp:0,bonusSilver:0,exp,silver},
  participants:[{id:'player',name:playerName,isPlayer:true,isMvp:totalDamage>0,damage:totalDamage,
   damageTaken:view.player.maxHp-view.player.hp,healing:0,turns:battle.player.turns??0,madnessStart:100,madnessEnd:100,madnessDelta:0,
   damageShare:totalDamage?100:0,rewards:{exp,silver}}],
  extraRewards:reward==='burgundy'?[{type:'item',name:'Комплект «Бордо»',icon:'shield',granted}]:[],
  ...(keyEvents?.length?{floor09KeyEvents:keyEvents}:{}),
  floor09Enemies:view.enemies.map(({name,hp,maxHp,alive})=>({name,hp,maxHp,alive})),
  floor09FirstReward:reward==='burgundy'?granted?'granted':'already-owned':null
 };
}

function finishFloor09Battle(battle,outcome){
 const win=outcome==='victory'?F9.recordWin(state.floor09,state.mode,floor09EncounterId(battle.encounter)):null;
 if(win&&!win.ok)return floor09Feedback(win.message);
 const report=makeFloor09Report(battle,outcome,win?.reward,win?.archiveNote);
 if(!normalizeBattleResult(report)||!commitFloor09({
  ...(!state.floor09.clears.duo&&win?.state.clears.duo?{diagnostic:'filed'}:{}),
  floor09:win?.state||state.floor09,floor09Battle:null,floor09Report:report
 },win?.reward,win?report:null))return floor09Feedback('Не вдалося зберегти результат дев’ятого поверху.');
 saveRaidArchiveResult(report);
 floor09ShowingReport=true;floor09Message=win?.message||'Результат бою збережено.';
 if(report.floor09FirstReward==='already-owned')floor09Message='Перша перемога збережена. Комплект «Бордо» вже є у гардеробі.';
 if(win?.invitation)floor09Message+=' '+win.invitation;
 renderFloor09();
 if(win?.reward)renderWardrobe();
 return true;
}

function commitFloor09Battle(result){
 if(!result.ok)return false;
 const battle=result.state,outcome=floor09Combat.view(battle,Date.now()).outcome;
 if(outcome)return finishFloor09Battle(battle,outcome);
 if(!commitFloor09({floor09Battle:battle}))return floor09Feedback('Стан бою не збережено. Спробуйте ще раз.');
 floor09Message=result.message||'';
 renderFloor09();
 return true;
}

function floor09BattleAction(action){
 if(!floor09Active())return false;
 if(action?.type==='continue'&&!state.floor09Battle){
  floor09ShowingReport=false;floor09Message='';renderFloor09();return true;
 }
 const battle=state.floor09Battle;
 if(!battle)return false;
 if(action?.type==='retreat')return finishFloor09Battle(battle,'fled');
 const now=Math.max(Date.now(),battle.now);
 if(action?.type==='brace')return commitFloor09Battle(floor09Combat.brace(battle,now));
 if(action?.type==='reload'&&floor09Combat.reload)
  return commitFloor09Battle(floor09Combat.reload(battle,now));
 if(action?.type!=='attack')return false;
 const result=floor09Combat.attack(battle,action.target,now,{hitRoll:Math.random(),criticalRoll:Math.random()});
 return result.ok?commitFloor09Battle(result):floor09Feedback(result.message);
}

function tickFloor09Battle(){
 floor09Timer=null;
 const battle=state.floor09Battle;
 if(!floor09Active()||!battle||protectedSave)return;
 const now=Math.max(Date.now(),battle.now),projection=floor09Combat.view(battle,now);
 if(projection.needsAdvance){
  commitFloor09Battle(floor09Combat.advance(battle,now));
 }else{
  floor09View.updateBattleClock?.(floor09Screen,projection);
 }
 if(state.floor09Battle&&floor09Timer===null)floor09Timer=setTimeout(tickFloor09Battle,100);
}

function renderFloor09(returnToPlan=false){
 if(!floor09Active())return;
 const entering=floor09Screen.classList.contains('hidden');
 locationScreen.classList.add('hidden');
 mapHome.append(map);
 byId('map-modal').classList.add('hidden');
 floor09Screen.classList.remove('hidden');
 if(entering)floor09Screen.focus?.({preventScroll:true});
 if(state.markoVisit){
  const message=floor09Message;
  floor09Message='';
  window.PalataReferral.render(floor09Screen,floor09Location(),E.referral(state),state.marko,{
   plan:returnToPlan===true,move:visitRehab,leave:leaveFloor09,
   talk:(scene,beat)=>{
    window.PalataMarko.talk(scene,beat,safeStorageGet(nicknameKey())||'',meetMarko,()=>renderFloor09(true));
    byId('marko-dialogue')?.addEventListener('close',()=>{
     floor09Screen.querySelector('[data-referral-plan]')?.click();
    },{once:true});
   }
  },message);
  return;
 }
 const battle=state.floor09Battle,report=state.floor09Report;
 if(battle){
  floor09View.renderBattle(floor09Screen,{...floor09Combat.view(battle,Date.now()),startedAt:battle.startedAt,message:floor09Message},{battleAction:floor09BattleAction});
  if(floor09Timer===null)floor09Timer=setTimeout(tickFloor09Battle,100);
  return;
 }
 if(floor09Timer!==null){clearTimeout(floor09Timer);floor09Timer=null;}
 if(floor09Prelude){
  floor09View.renderDuoPrelude(floor09Screen,{
   message:floor09Message,
   begin:()=>startFloor09Encounter('duo',true),
   back(){
    floor09Prelude=false;floor09Message='';renderFloor09();
    floor09Screen.querySelector('[data-floor09-start-encounter="duo"]')?.focus({preventScroll:true});
   }
  });
  return;
 }
 const outfit=report?.floor09FirstReward==='granted'?'Комплект «Бордо» відкрито'
  :report?.floor09FirstReward==='already-owned'?'Комплект «Бордо» вже доступний':'';
 const payment=report?.payout.exp?'+'+report.payout.exp+' досвіду · +'+report.payout.silver+' срібла':'';
 const reward=[payment,outfit].filter(Boolean).join(' · ');
 const summary=report?{
  title:report.boss.name,outcome:report.outcome,enemies:report.floor09Enemies,
  reward,message:report.boss.conclusion,floor09KeyEvents:report.floor09KeyEvents
 }:null;
 if(floor09ShowingReport&&summary){
  floor09View.renderBattle(floor09Screen,{encounter:report.boss.registrationNumber,outcome:report.outcome,report:summary,message:floor09Message},{battleAction:floor09BattleAction,diagnostic:diagnosticActions()});
  return;
 }
 floor09View.render(floor09Screen,{...F9.view(state.floor09,state.mode),firstPayouts:floor09FirstPayout,encounterPackageReady:true,artPackageReady:true,
  lastReport:summary,message:floor09Message},{
  diagnostic:diagnosticActions(),act:performFloor09Action,visitDesk:visitRehabDesk,returnTo10:leaveFloor09,startEncounter:id=>globalThis.PalataNightEncounters.open(id,state,floor09Encounters,floor09FirstPayout,startFloor09Encounter,floor09Feedback,performFloor09Action),
  showReport(){floor09ShowingReport=true;renderFloor09();}
 });
}
const quartermasterStock = [
 {id:'small-medkit', medicine:MEDICAL_ITEMS.hp_10},
 {id:'large-medkit', medicine:MEDICAL_ITEMS.hp_full}
].map(({id,medicine})=>({id,medicine,name:medicine.name,description:medicine.effectDesc,icon:medicine.icon,cost:medicine.cost}));
quartermasterStock.push({
 id:'equipment-part', name:'Деталь спорядження', description:'Для поліпшення зброї та встановлення модулів', icon:'gear', cost:60
});

// Section A trades only the listed class I–III vests. Existing inventory has its own equipment rules.
const quartermasterVestOffers = Object.freeze({
 'armor-br2':{visualId:'gear-br2',cost:100,armorBonus:36,origin:'З поста біля ліфта. На бирці — «Нічна зміна».'},
 'armor-br3':{visualId:'gear-br3',cost:160,armorBonus:46,origin:'«З приймальні. Ремінь я сам перешив». — Степан'}
});
const quartermasterGearOffers = {
 ...quartermasterVestOffers,
 'helmet-br3':{visualId:'gear-helmet-br3',cost:65,armorBonus:16}
};
for(const [id,{visualId,cost,armorBonus,origin}] of Object.entries(quartermasterGearOffers)){
 const visual=PAPER_DOLL_ITEMS.find(item=>item.id===visualId);
 if(!visual?.inventoryName||!['armor','helmet'].includes(visual.inventoryCategory))continue;
 const equipment={
  name:visual.inventoryName, icon:visual.icon, category:visual.inventoryCategory,
  armorBonus, count:1, desc:'Спорядження зі складу Степана. Дає захист у бою після надягання.'
 };
 quartermasterStock.push({
  id, name:equipment.name, icon:equipment.icon, image:visual.thumbnail,
  category:equipment.category==='helmet'?'helmets':'armor',
  description:`+${armorBonus} до броні`, origin, cost, equipment,
  comparison:()=>{
   const worn=getEquippedItem(equipment.category);
   const delta=armorBonus-(worn?.armorBonus||0);
   return worn?`Надягнуто: ${worn.name} · різниця ${delta>0?'+':''}${delta}`:`Слот вільний · +${armorBonus}`;
  },
  owned:()=>inventory.some(item=>item.category===equipment.category&&item.name===equipment.name&&item.count>0)
 });
}

const sandShirt=PAPER_DOLL_ITEMS.find(item=>item.id==='gear-sand-shirt');
const pendingOutfitRewardMessage='Спершу відновіть збереження попередньої нагороди.';
if(sandShirt&&window.PalataOutfitAccess){
 quartermasterStock.push({
  id:'colorway-sand', name:'Комплект «Пісок»', icon:sandShirt.icon, image:sandShirt.thumbnailByGender?.male,
  description:'Розмальовка для сорочки, штанів і кросівок. Колір без бонусів.',
  category:'clothing', cost:60, colorway:'sand',
  owned:()=>PalataOutfitAccess.item(sandShirt.id).available,
  ownedLabel:()=>PalataOutfitAccess.item(sandShirt.id).state==='legacy'?'У гардеробі':'Придбано'
 });
}

function isQuartermasterRoom(room){
 return room==='quartermaster' && state.mode==='trip';
}

function canTradeWithQuartermaster(){
 return isQuartermasterRoom(state.room) && locationView && !travelling && !isBattleActive;
}

function purchaseQuartermasterItem(id){
 if(!canTradeWithQuartermaster())return {ok:false,message:'Степан торгує у своїй коморі в Трипі.'};
 if(protectedSave||rewardRecoveryError)return {ok:false,message:'Збереження потребує відновлення. Срібло залишилося в профілі.'};
 if(typeof id==='string'&&id.startsWith('armor-')&&!Object.hasOwn(quartermasterVestOffers,id)){
  return {ok:false,message:'Степан продає лише зазначені в каталозі бронежилети I–III класів.'};
 }
 const item=quartermasterStock.find(entry=>entry.id===id);
 if(!item)return {ok:false,message:'Цього товару немає.'};
 if(item.colorway&&pendingQuestReward&&!saveGameProgress())return {ok:false,message:pendingOutfitRewardMessage};
 const result=weaponTransaction(()=>{
  if(item.owned?.())return {ok:false,error:item.colorway?'Ця розмальовка вже доступна в гардеробі.':'Цей предмет уже є в інвентарі.'};
  if(!canAffordWeaponCost({silver:item.cost}))return {ok:false,error:'Бракує срібла.'};
  if(item.colorway){
   const access=PalataOutfitAccess.grant(stats.outfitAccess,item.colorway,'stepan');
   if(!access)return {ok:false,error:'Ця розмальовка недоступна для покупки.'};
   stats.outfitAccess=access;
  }else if(item.medicine)addMedicalItemToInventory(item.medicine);
  else if(item.equipment)inventory.push({...item.equipment});
  else stats.equipmentParts+=1;
  stats.silver-=item.cost;
  return {ok:true};
 });
 if(!result.ok)return {ok:false,message:result.error};
 if(item.medicine||item.equipment)renderMinecraftStash();
 return {ok:true,message:`Придбано: ${item.name}.`};
}

function canIssueFirstOutfit(){
 return state.room==='collector'&&state.mode==='patient'&&locationView&&!interaction&&!travelling&&!isBattleActive
  &&!protectedSave&&!rewardRecoveryError&&window.PalataOutfitAccess?.item('gear-slate-shirt')?.state==='locked';
}

function issueFirstOutfit(){
 if(!canIssueFirstOutfit())return;
 if(pendingQuestReward&&!saveGameProgress()){
  showCustomToast(pendingOutfitRewardMessage);
  return;
 }
 const result=weaponTransaction(()=>{
  const access=PalataOutfitAccess.grant(stats.outfitAccess,'slate','first-equipment-issue');
  if(!access)return {ok:false,error:'Комплект уже видано.'};
  stats.outfitAccess=access;
  return {ok:true};
 });
 showCustomToast(result.ok?'Комплект «Сланець» доступний у гардеробі.':result.error);
}

const quartermaster = window.PalataQuartermaster?.mount({
 canTrade:canTradeWithQuartermaster,
 purchase:purchaseQuartermasterItem,
 balance:()=>stats.silver,
 stock:quartermasterStock,
 restoreFocus:previous=>{
  const actor=previous?.hasAttribute('data-quartermaster-character')&&locationScreen.querySelector('[data-quartermaster-character]');
  return actor||locationScreen.querySelector('[data-quartermaster-open]');
 }
});

function makeQuartermasterButton(){
 const trade=button('Степан · торгівля',()=>{
  if(canTradeWithQuartermaster()&&closeOtherModals(['quartermaster-modal']))quartermaster.open(trade);
 });
 trade.lang='uk';
 trade.setAttribute('aria-haspopup','dialog');
 trade.setAttribute('aria-controls','quartermaster-modal');
 return trade;
}

function renderQuartermasterScene(scene,tools){
 if(!quartermaster||!canTradeWithQuartermaster())return;
 const shortcut=makeQuartermasterButton();
 shortcut.dataset.quartermasterOpen='';
 tools.append(shortcut);

 const actor=makeQuartermasterButton();
 actor.dataset.quartermasterCharacter='';
 const label=document.createElement('span');
 label.textContent=actor.textContent;
 actor.replaceChildren(label);
 scene.append(actor);
}
const officialHeader=document.createElement('div');officialHeader.className='quest-official-header';officialHeader.innerHTML='<document-header variant="left" department="ПЛАН ДЕСЯТОГО ЭТАЖА" scale="compact"></document-header><document-stamp type="service" rotate="-5"></document-stamp><document-stamp type="seal" rotate="8"></document-stamp>';byId('map-modal').querySelector('.map-clipboard-header').append(officialHeader);byId('map-modal').setAttribute('aria-label','Карта этажей');byId('map-modal').querySelector('.btn-close-map').setAttribute('aria-label','Закрыть окно');
// A single quest checkpoint holds position and the live raid together. Production
// payouts remain exclusively owned by handleVictory's durable reward journal.
let restoringRaid=false,collectorWake=null;
function checkpoint(){
 if(!state.battle||!currentBattleSession)return null;
 return {version:1,owner:raidArchiveOwnerId,boss:currentBossKey,hp:bossCurrentHp,maxHp:bossMaxHp,playerHp:stats.hp,
  endsAt:raidEndsAt,cooldown:attackCooldownEndsAt,ammo:battleWeaponAmmo,reloadAt:weaponReloadEndsAt,
  weapons:typeof battleWeaponSnapshot==='function'?battleWeaponSnapshot():null,
  profile:{...getBattleAttackProfile()},session:{...currentBattleSession,events:[...currentBattleSession.events]},
  members:JSON.parse(JSON.stringify(raidMembers)),inventory:JSON.parse(JSON.stringify(inventory)),
  counters:pendingBossCounters()};
}
// Checkpoint inventories bypass the normal profile loader. Reject the whole
// malformed checkpoint instead of replacing a valid profile with partial data.
function raidInventorySnapshot(items){
 if(!Array.isArray(items))return null;
 const result=[];
 for(const item of items){
  if(!item||typeof item!=='object'||Array.isArray(item)||typeof item.name!=='string'||!item.name.trim())return null;
  const count=item.count===undefined?1:(typeof item.count==='number'||typeof item.count==='string'?Number(item.count):NaN);
  if(!Number.isSafeInteger(count)||count<=0)return null;
  result.push({...item,count});
 }
 return result;
}
function raidMembersSnapshot(members,medicRaid){
 if(!Array.isArray(members))return null;
 const ids=new Set(),restored=[];
 for(const member of members){
  if(!member||ids.has(member.id)||!raidMembers.some(known=>known.id===member.id)
   ||!Number.isFinite(member.damage)||member.damage<0||!member.metrics
   ||!['damageTaken','healing','turns','madnessStart'].every(key=>{
    const value=member.metrics[key];return value===null||(Number.isFinite(value)&&value>=0);
   }))return null;
  ids.add(member.id);
  if(member.id==='player'||typeof raidAllyMaxHp==='undefined'){
   restored.push(member);
   continue;
  }
  const maxHp=raidAllyMaxHp[member.id];
  // Checkpoints predating ally health have neither field. Zero HP is an actual knockout.
  const legacy=member.hp===undefined&&member.maxHp===undefined;
  if(!legacy&&(!Number.isSafeInteger(member.hp)||member.hp<0||member.hp>maxHp||member.maxHp!==maxHp))return null;
  const hp=legacy?maxHp:member.hp;
  const metrics=medicRaid&&member.called&&member.metrics.damageTaken===null
   ?{...member.metrics,damageTaken:0}:member.metrics;
  restored.push({...member,hp,maxHp,metrics,active:hp===0?false:member.active});
 }
 return restored;
}
function validSavedCounter(row,session,members){
 if(!Array.isArray(row)||typeof row[0]!=='string'||!row[0].startsWith(session.id+':')
  ||!Number.isFinite(row[1])||row[1]<0)return false;
 if(row.length===2)return true;
 if(row.length!==3||session.specialization?.id!=='medic')return false;
 return row[2]==='player'||members.some(member=>member.id===row[2]&&member.called===true);
}
function prepareSpecializationRaid(){
 if(!isBattleActive||state.battle!==currentBossKey||protectedSave||rewardRecoveryError||restoringRaid)return false;
 const pending=()=>pendingQuestReward||pendingBattleReward||pendingStaffReward||readWeaponTransaction();
 return !pending()||(saveGameProgress()&&!pending());
}
function resumeRaid(r){
 if(!state.battle)return;
 if(!modelReady){notice='Не удалось загрузить актуальные файлы боя. Обновите страницу; сохранение не заменено.';return;}
 const completed=r?.session?.id&&(lastBattleResult?.battleId===r.session.id?lastBattleResult:readRaidArchive().find(x=>x.battleId===r.session.id));
 if(completed){if(completed.outcome==='victory'&&state.battle==='doctor')state.flags.doctorWon=true;if(completed.outcome!=='victory')state.room='ward404';state.battle=null;return;}
 if(r?.session?.specialization&&(!globalThis.PalataCombatSpecialization
  ||(r.session.specialization.id==='medic'&&(!PalataCombatSpecialization.definitions?.medic||typeof raidAllyMaxHp==='undefined')))){
  protectedSave=true;notice='Не вдалося завантажити бойову спеціалізацію. Оновіть сторінку, щоб продовжити рейд.';
  return;
 }
 const finite=n=>Number.isFinite(n)&&n>=0;
 const savedInventory=raidInventorySnapshot(r?.inventory);
 const savedMembers=raidMembersSnapshot(r?.members,r?.session?.specialization?.id==='medic');
 const invalidMedic=r?.session?.specialization?.id==='medic'&&!PalataCombatSpecialization.restore(r.session.specialization,[]);
 const invalidQuarantine=r?.session?.quarantine!==undefined
  && (r.session.quarantine!==true||r.boss!=='nurse'||!hasClaraVictory());
 if(!r||invalidMedic||invalidQuarantine||r.version!==1||r.owner!==raidArchiveOwnerId||r.boss!==state.battle||r.session?.bossKey!==r.boss||typeof r.session?.id!=='string'||r.session.finished||!Array.isArray(r.session.events)||!savedMembers||!savedInventory||![r.hp,r.maxHp,r.playerHp,r.endsAt,r.cooldown,r.ammo,r.reloadAt].every(finite)||!r.profile||!finite(r.profile.cooldown)||!finite(r.profile.capacity)||!Number.isSafeInteger(r.session.serial)||r.session.serial<0||!r.session.events.every(x=>typeof x==='string'&&x.startsWith(r.session.id+':'))||!Array.isArray(r.counters)||!r.counters.every(row=>validSavedCounter(row,r.session,savedMembers))||r.hp>r.maxHp||r.maxHp<=0||!['damage','reload','critical','miss','criticalMultiplier'].every(k=>finite(r.profile[k]))){
  // Keep the original bytes available before migrating a legacy/incomplete battle.
  if(stored&&!safeStorageSet(key+':recovery',stored)){protectedSave=true;saveFailed=true;}
  state.battle=null;state.room='ward404';notice='Старый рейд не содержит контрольной точки. Копия сохранения оставлена для восстановления.';return;
 }
 // Starting restores only arena UI and timers; overwrite its new metrics before input.
 restoringRaid=true;originalFight(r.boss,r.session.quarantine===true);stopBattleTimers();isBattleActive=true;
 currentBossKey=r.boss;bossCurrentHp=r.hp;bossMaxHp=r.maxHp;stats.hp=Math.min(stats.maxHp,r.playerHp);
 inventory=savedInventory;currentBattleSession={...r.session,events:new Set(r.session.events)};
 const pendingCounters=r.counters.filter(([id])=>!currentBattleSession.events.has(id+':counter'));
 const specialization=globalThis.PalataCombatSpecialization?.restore(r.session.specialization,pendingCounters);
 if(specialization)currentBattleSession.specialization=specialization;
 else delete currentBattleSession.specialization;
 for(const member of raidMembers){const prior=savedMembers.find(x=>x.id===member.id);if(prior)Object.assign(member,prior);}
 battleWeaponProfile=r.profile;battleWeaponAmmo=r.ammo;raidEndsAt=r.endsAt;attackCooldownEndsAt=r.cooldown;
 playerAttackCooldown=Date.now()<r.cooldown;
 weaponReloadEndsAt=r.reloadAt;
 if(typeof restoreBattleWeapons==='function')restoreBattleWeapons(r.weapons,r);
 else if(r.reloadAt){const generation=battleGeneration;const finish=()=>{if(!isBattleActive||generation!==battleGeneration)return;battleWeaponAmmo=r.profile.capacity;weaponReloadEndsAt=0;renderWeaponBattleState();save();};if(r.reloadAt<=Date.now())finish();else weaponReloadTimer=setTimeout(finish,r.reloadAt-Date.now());}
 for(const [id,at,targetId] of pendingCounters)restoreBossCounter(id,at,targetId);
 if(bossCurrentHp===0){restoringRaid=false;handleVictory();return;}
 raidTimerInterval=setInterval(updateRaidTimerTick,1000);friendAttackInterval=setInterval(friendsAutoAttackTick,3500);
 restoringRaid=false;updateRaidTimerTick();if(isBattleActive){updateBattleUI();updateRaidListUI();reopenNurseBattle();}
}
const attack=performPlayerAttack;performPlayerAttack=function(){const result=attack.apply(this,arguments);save();return result;};
const helpers=friendsAutoAttackTick;friendsAutoAttackTick=function(){const r=helpers.apply(this,arguments);save();return r;};
const reload=startWeaponReload;startWeaponReload=function(){const r=reload.apply(this,arguments);save();return r;};
window.addEventListener('pagehide',save);
window.addEventListener('raid-weapon-state',save);
window.addEventListener('raid-counter-state',save);
function save(){if(restoringRaid)return false;if(protectedSave||!modelReady){saveFailed=true;return false;}state.raid=checkpoint();saveFailed=rewardRecoveryError||(pendingQuestReward?!saveGameProgress():!safeStorageSet(key,JSON.stringify(state)));return !saveFailed;}
function sync(){
 stats.madness=state.mode==='trip'?100:0;
 if(!wardrobeSession)paperDollState.activeViewMode=state.mode==='trip'?'combat':'patient';
 if(floor09Active()){
  const floor=floor09Location(),room=floor.rooms.find(entry=>entry.current);
  currentRoom={id:'floor09-'+floor.room,name:floor.roomName,desc:'9-й поверх · секція '+room.section};
  return;
 }
 currentRoom={id:state.room==='ward404'?'room_404':state.room,name:E.rooms[state.room][1],desc:'10-й этаж · секция '+E.rooms[state.room][0]};
}
function renderTasks(){
 const list=journal.list,mode=taskMode||state.mode,openNotes=new Set([...list.querySelectorAll('details[data-quest-notes][open]')].map(note=>note.dataset.questNotes));list.replaceChildren();
 const shift=tab==='nurse'&&mode==='patient'?E.klaraStory(state):null;
 const rows=tab==='story'?(navigation?navigation.story(E,state):E.story(state)).filter(r=>r.mode===mode):Object.entries(E.jobs).filter(([,j])=>j.giver===tab).filter(([id])=>mode==='patient'||id==='d3').map(([id,j])=>{
  const p=state.jobs[id],tripStep=mode==='trip';
  if(shift){
   const ready=E.ready(state,id),active=!!p?.active,done=!!p?.count&&!active;
   const blocked=E.klaraBlock(state,id),order=window.PalataKlara?.order(id,p?.revision,p?.work?.returnRequired);
   const number=shift.ids.indexOf(id)+1;
   const status=blocked?'Закрито':done?'Виконано':ready?'Готово до здачі':active?'У роботі':'Можна взяти';
   const title=blocked?(number===shift.total?'Останнє доручення':'Наступне доручення'):order?.title||j.title;
   const prerequisite=blocked&&(window.PalataKlara?.order(blocked.prerequisite)?.title||E.jobs[blocked.prerequisite].title);
   const detail=blocked?'Спочатку здай Кларі «'+prerequisite+'».':status+' · '+order?.task;
   return {id,title,number:'0'+number,status,detail,active,done,ready,locked:!!blocked,order};
  }
  let detail,progress;
  if(tripStep){
   if(!p?.active)detail=p?.count?'Предыдущая карточка сдана. Новое поручение можно получить у врача в Пациенте.':'Сначала получите поручение у врача.';
   else if(p.done.difference)detail='Наблюдение записано. Передайте карточку врачу в Пациенте.';
   else if(p.revision===4){
    const stage=E.jobStage(state,id);
    const place=E.rooms[stage?.room]?.[1];
    detail=(place?place+'. ':'')+(stage?.text||'Проверьте доступное действие для выбранного предмета.');
   }else if([2,3].includes(p.revision)&&!p.work.baselineCaptured){
    detail='Сначала запишите первичные показания коридора A в Пациенте.';
   }else detail='Сравните карточку с новым наблюдением в коридоре A.';
  }else{
   const hasBaseline=id==='d3'&&[2,3,4].includes(p?.revision);
   const count=hasBaseline?Number(!!p.work.baselineCaptured)+Number(!!p.done.difference):j.steps.filter(x=>p?.done[x]).length;
   const total=hasBaseline?2:j.steps.length;
   progress=count+'/'+total;
   const callStage=id==='d1'&&p?.active&&[4,5].includes(p.revision)?E.jobStage(state,id):null;
   const active=E.ready(state,id)?'Готово к сдаче':callStage?'Этап: '+callStage.text:'Активно: '+progress;
   const status=p?.active?active:!j.repeat&&p?.count?'Поручение выполнено':'Взять у '+(tab==='nurse'?'Клары (B)':'врача (C)');
   detail=`${j.repeat?'Повторяемое':'Разовое'} · ${status} · Сдано: ${p?.count||0}. Награда: ${E.rewardText(id)}.`;
  }
  return {id,title:j.title+(id==='d3'?(tripStep?' · наблюдение':' · карточка и сдача'):''),done:!!p?.count&&!p.active,detail,repeat:j.repeat,active:!!p?.active,progress};
 });
 const ordered=journal.prepare(tab,mode,rows,focusQuest,shift,state);
 ordered.forEach((r,index)=>{
  const body=document.createElement('div');body.className='quest-journal-order';
  if(r.locked){
   const reason=document.createElement('p');reason.className='quest-shift-reason';reason.textContent=r.detail;body.append(reason);
   journal.append(r,body,r.show);
   return;
  }
  const detail=document.createElement('details'),summary=document.createElement('summary');
  detail.className='quest-journal-conditions';summary.textContent=shift?'Умови доручення':'Условия поручения';detail.append(summary);
  const p=document.createElement('p');p.textContent=r.detail;detail.append(p);
  const brief=E.jobBrief?.(r.id,state.jobs[r.id]?.revision,state.jobs[r.id]?.work?.returnRequired);
  if(brief){
   const purpose=document.createElement('p');purpose.className='quest-order-purpose';purpose.textContent=brief.giver+': '+brief.purpose;
   const proof=document.createElement('p');proof.className='quest-order-deliverable';
   proof.textContent=(shift?'Клара чекає на ':'Подтверждение для сдачи: ')+brief.deliverable;
   detail.append(purpose,proof);
  }
  if(r.pending||r.done&&!r.repeat){const stateText=document.createElement('p');stateText.textContent=shift?'Доручення здано. Повторна видача закрита.':r.pending?'Продолжение пока недоступно. Текущие поручения можно завершить на десятом этаже.':'Завершено. Повторять эти действия не нужно.';detail.append(stateText);}

  const actions=document.createElement('div');actions.className='quest-journal-actions';
  const more=document.createElement('div');more.className='quest-journal-more';
  if(!r.pending&&(!r.done||r.repeat)){
   const g=guideFor(r.id);
   if(shift&&r.order){
    const place={nurse:'Медпункт',procedure:'Процедурна',linen:'Білизняна',ward406:'Палата 406'};
    const text=r.ready?r.order.proof+' Повернися до Клари.':r.active?g.text:'Поговори з Кларою в медпункті, щоб узяти доручення.';
    body.append(window.PalataQuestJournal.nextStep({...g,text},place[g.room]||E.rooms[g.room]?.[1],true));
   }else body.append(window.PalataQuestJournal.nextStep(g,E.rooms[g.room]?.[1]||'продолжение маршрута'));
   if(g.room){
    const activeJob=Boolean(state.jobs[r.id]?.active);
    const control=button(shift?'Показати на плані':'Показать на карте',()=>showQuestTarget(r.id,activeJob));control.className='quest-journal-primary';
    if(activeJob)control.title=shift?'Закріпити доручення й показати наступну точку.':'Сохранить закладку и показать текущую точку поручения.';
    const icon=document.createElement('img');icon.src='assets/icons/map.svg';icon.alt='';control.prepend(icon);actions.append(control);
    if(r.id===state.bookmarkedJob){
     const unpin=button(shift?'Зняти закладку':'Снять закладку',()=>{
      if(!saveJobBookmark(null)){showCustomToast('Не удалось сохранить изменение закладки.');return;}
      if(focusQuest===r.id)focusQuest=null;
      renderTasks();
      journal.list.querySelector('[data-quest-id="'+r.id+'"] .quest-journal-toggle')?.focus({preventScroll:true});
     });
     unpin.dataset.questUnpin=r.id;
     unpin.className='quest-dossier-launch';
     actions.append(unpin);
    }
   }
   if(g.needsModeChange){const change=document.createElement('div');change.className='quest-journal-mode-change';switchHint(change,g);more.append(change);}
   if(g.hint){const hint=document.createElement('details'),label=document.createElement('summary'),text=document.createElement('p');label.textContent=shift?'Підказка':'Дополнительная подсказка';text.textContent=g.hint;hint.append(label,text);more.append(hint);}
  }
  if(r.id==='d1')appendCallPlan(more);
  if(!r.pending)appendCollectedNotes(more,r.id,openNotes.has(r.id),r.done);
  const materials=more.querySelector('[data-open-dossier]');
  if(materials){materials.textContent=shift?'Матеріали справи':'Материалы дела';actions.append(materials);}
  more.append(detail);
  if(shift&&r.order)body.append(window.PalataKlara.rewardLine(E.payouts[r.id],r.done));
  body.append(actions,more);
  const status=shift?r.status:r.pending?'Продолжение':r.done?'Поручение выполнено':r.active&&E.ready(state,r.id)?'Готово к сдаче':r.active&&r.progress?'В работе · '+r.progress:r.active||tab==='story'?'В работе':'Можно взять';
  journal.append({...r,status:r.id===state.bookmarkedJob?'Закладка · '+status:status},body,r.show??(index===0&&!r.done&&!r.pending));
 });
 tasks.querySelectorAll('[data-quest-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.questTab===tab)));
 tasks.querySelectorAll('[data-task-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.taskMode===mode)));
 if(Diagnostics&&tab==='story'&&state.floor09?.clears.duo)list.prepend(Diagnostics.journal(Diagnostics.context(state).notes));
 if(!list.children.length)list.textContent='В этом режиме нет поручений этой категории. Просмотр другого режима не переключает игру.';
 byId('quest-save').textContent=!modelReady?'Не удалось загрузить рабочие листы. Обновите страницу.':saveFailed?'Сохранение недоступно или формат новее этой версии. Исходные данные не заменяются.':'';
 if(dossierId)renderDossier();
}

function appendCollectedNotes(host,id,open,complete){
 const projection=window.PalataQuestNotes;
 if(!projection)return;
 const records=projection.forQuest(E,window.PalataQuestJobModel,state,id);
 const launch=button('Дело поручения · '+records.length,()=>openDossier(id));launch.dataset.openDossier=id;launch.className='quest-dossier-launch';host.append(launch);
 const detail=document.createElement('details'),summary=document.createElement('summary');
 detail.dataset.questNotes=id;detail.open=open;
 const nurse=E.jobs[id]?.giver==='nurse';
 summary.textContent=(nurse?'Зібрані записи · ':'Собранные записи · ')+records.length;detail.append(summary);
 const scope=document.createElement('p');scope.textContent=nurse?'Копії оглядів та актів за цим дорученням.':'Копии сохранённых осмотров и актов. Текущая или последняя заявка.';detail.append(scope);
 if(!records.length){const empty=document.createElement('p');empty.textContent=nurse?(complete?'Доручення закрито. У цьому збереженні немає окремих записів.':'Записи з’являться після огляду предмета чи роботи з документами.'):complete?'Подробные источники в этом сохранении не зафиксированы. Отметка о выполнении остаётся в журнале.':'Записи появятся после осмотра предмета или работы с документом.';detail.append(empty);}
 for(const record of records){
  const entry=document.createElement('section');entry.dataset.questNote=record.id;
  const title=document.createElement('h4');title.textContent=record.title;
  const origin=document.createElement('p');origin.textContent=record.source+' · '+({draft:'Черновик',recorded:'Записано',confirmed:'Подтверждено'}[record.status]||'Записано');
  entry.append(title,origin);
  if(record.text){const text=document.createElement('p');text.textContent=record.text;entry.append(text);}
  for(const field of record.fields){const line=document.createElement('p'),label=document.createElement('strong');label.textContent=field.label+': ';line.append(label,document.createTextNode(field.value));entry.append(line);}
  detail.append(entry);
 }
 host.append(detail);
}

function appendCallPlan(host){
 const plan=E.jobStage?.(state,'d1')?.plan;
 if(!Array.isArray(plan)||!plan.length)return;
 const detail=document.createElement('details');detail.dataset.callPlan='d1';
 const summary=document.createElement('summary');summary.textContent='План проверки · '+plan.length;
 const steps=document.createElement('ol');
 const labels={diagnosis:'Первичная проверка',service:'Обслуживание',retest:'Контрольный вызов'};
 for(const step of plan){
  const row=document.createElement('li');row.dataset.callStop=step.action;
  const place=document.createElement('strong');place.textContent=(labels[step.phase]||'Проверка')+' · '+E.rooms[step.room][1];
  row.append(place,document.createElement('br'),document.createTextNode(step.text));steps.append(row);
 }
 const note=document.createElement('p');note.textContent='После обслуживания соответствующего узла в плане появится контрольный вызов. Проверки выполняются в палатах.';
 detail.append(summary,steps,note);host.append(detail);
}

function markoGuide(){
 const stage=E.markoStage(state);
 if(!stage?.room||!window.PalataMarko)return null;
 const pinned=focusQuest||state.bookmarkedJob;
 // Keep the bookmark. Only the blocked patient visit needs a temporary detour.
 const away=E.doctorAway(state);
 const other=pinned&&away?guideFor(pinned):null;
 const detour=away&&(focusRoom==='doctor'||other?.room==='doctor'&&other.mode!=='trip');
 if((pinned||focusRoom)&&!detour)return null;
 const note=window.PalataMarko.note(stage.step,state.markoWords);
 return {room:stage.room,mode:'patient',text:detour?doctorClosed+' '+note:note};
}
function earlyStoryGuide(){
 if(state.flags.unlockB||state.flags.exit||focusRoom||(focusQuest&&focusQuest!=='С1'))return null;
 return guideFor(state.flags.doorKnown&&state.flags.reserveKnown?'С2':'С1');
}
function centerMapTarget(keyboard=false){
 requestAnimationFrame(()=>{
  if(byId('map-modal').classList.contains('hidden'))return;
  const pin=map.querySelector('.quest-map-pin.is-target');
  pin?.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
  if(keyboard)pin?.focus({preventScroll:true});
 });
}
function centerGuidedTarget(keyboard=false){if(markoGuide()||earlyStoryGuide()||state.bookmarkedJob)centerMapTarget(keyboard);}
function visitVerifiedRoom(id){
 if(travelling||isBattleActive||!E.roomAvailable(state,id)||!E.destinations(state).includes(id))return;
 leaveRoomForMap();
 return travel(id);
}
function leaveRoomForMap(){
 const keyboard=document.activeElement?.matches(':focus-visible');
 interaction=null;locationView=false;renderMap();centerGuidedTarget(keyboard);
}
function saveJobBookmark(id){
 if(protectedSave||rewardRecoveryError||!modelReady||!profileWritesAllowed()||restoringRaid)return false;
 if(id!==null&&!state.jobs[id]?.active)return false;
 if((state.bookmarkedJob||null)===id)return true;
 if(pendingQuestReward&&!saveGameProgress())return false;
 const next={...state,raid:checkpoint()};
 if(id===null)delete next.bookmarkedJob;else next.bookmarkedJob=id;
 if(!safeStorageSet(key,JSON.stringify(next)))return false;
 state=next;
 return true;
}
function showQuestTarget(id,bookmark=false){
 const keyboard=document.activeElement?.matches(':focus-visible');
 focusQuest=id;focusRoom=null;
 notice=bookmark?(saveJobBookmark(id)?'Поручение закреплено в журнале. ':'Не удалось сохранить закладку. '):'Точка задания подсвечена. ';
 toggleMapModal(true);
 centerMapTarget(keyboard);
}
function openDossier(id){
 journalReturn={top:journal.scroll.scrollTop,id};dossierId=id;dossierSelected=null;
 tasks.classList.add('has-dossier');journalParts.forEach(part=>part.classList.add('quest-journal-hidden'));
 dossier.classList.remove('hidden');tasks.scrollTop=0;
 byId('tasks-modal').setAttribute('aria-labelledby','quest-dossier-title');
 renderDossier();dossier.querySelector('[data-dossier-heading]')?.focus({preventScroll:true});
}
function closeDossier(restoreFocus=true){
 dossierId=null;dossierSelected=null;dossier.classList.add('hidden');tasks.classList.remove('has-dossier');
 journalParts.forEach(part=>part.classList.remove('quest-journal-hidden'));
 byId('tasks-modal').setAttribute('aria-labelledby','tasks-title');
 if(journalReturn){
  const view=journalReturn;journal.scroll.scrollTop=view.top;
  if(restoreFocus)requestAnimationFrame(()=>{
   if(dossierId||byId('tasks-modal').classList.contains('hidden'))return;
   [...tasks.querySelectorAll('[data-open-dossier]')].find(control=>control.dataset.openDossier===view.id)?.focus({preventScroll:true});journal.scroll.scrollTop=view.top;
   requestAnimationFrame(()=>{if(!dossierId&&!byId('tasks-modal').classList.contains('hidden'))journal.scroll.scrollTop=view.top;});
  });
 }
}
function renderDossier(){
 const id=dossierId;if(!id)return;
 const records=window.PalataQuestNotes?.forQuest(E,window.PalataQuestJobModel,state,id)||[],previous=dossier.querySelector('.quest-dossier-body'),top=previous?.scrollTop||0;
 const oldFocus=dossier.contains(document.activeElement)?document.activeElement?.dataset.dossierRecord:null;
 const selected=records.find(record=>record.id===dossierSelected)||records[0];dossierSelected=selected?.id||null;
 dossier.replaceChildren();dossier.dataset.questDossier=id;
 const toolbar=document.createElement('nav');toolbar.className='quest-dossier-toolbar';toolbar.setAttribute('aria-label','Навигация по делу');
 const back=button('← К журналу',()=>closeDossier());back.dataset.dossierBack='true';
 const label=document.createElement('span');label.textContent='Дело '+id+' · 10-й этаж · '+(state.mode==='trip'?'Трип':'Пациент');
 const cue=document.createElement('small');cue.className='quest-dossier-scroll-cue';cue.textContent='Лист прокручивается ↓';label.append(cue);
 const close=button('✕',()=>{closeDossier(false);closeTasks();});close.setAttribute('aria-label','Закрыть задания');close.dataset.dossierClose='true';toolbar.append(back,label,close);
 const body=document.createElement('div');body.className='quest-dossier-body';
 const masthead=document.createElement('div');masthead.className='quest-dossier-masthead';
 const header=document.createElement('document-header');header.setAttribute('variant','left');header.setAttribute('department','МАТЕРИАЛЫ ПОРУЧЕНИЯ');header.setAttribute('scale','compact');
 const g=guideFor(id),job=state.jobs[id],complete=job&&!job.active&&job.count>0||g.complete;
 const status=document.createElement('span');status.className='quest-dossier-status';status.textContent=complete?'ПОРУЧЕНИЕ СДАНО':job&&E.ready(state,id)?'ГОТОВО К СДАЧЕ':'В РАБОТЕ';masthead.append(header,status);
 const heading=document.createElement('h3');heading.id='quest-dossier-title';heading.dataset.dossierHeading='true';heading.tabIndex=-1;
 heading.textContent=E.jobs[id]?.title||((navigation?navigation.story(E,state):E.story(state)).find(row=>row.id===id)?.title)||'Сохранённые осмотры';
 const scope=document.createElement('p');scope.className='quest-dossier-scope';scope.textContent='Копии полученных источников и оформленных актов · текущая или последняя заявка';
 body.append(masthead,heading,scope);
 const columns=document.createElement('div');columns.className='quest-dossier-columns';
 const sources=document.createElement('nav');sources.className='quest-dossier-sources';sources.setAttribute('aria-label','Материалы дела');
 const sourceTitle=document.createElement('h4');sourceTitle.textContent='МАТЕРИАЛЫ ДЕЛА';sources.append(sourceTitle);
 for(const record of records){
  const control=button(record.title,()=>{dossierSelected=record.id;renderDossier();const content=dossier.querySelector('.quest-dossier-document');content?.focus({preventScroll:true});if(matchMedia('(pointer:coarse)').matches)content?.scrollIntoView({block:'start'});});
  control.dataset.dossierRecord=record.id;control.setAttribute('aria-pressed',String(record.id===selected?.id));
  const provenance=document.createElement('small');provenance.textContent=record.status==='draft'?'Черновик · не подтверждён':record.status==='confirmed'?'Подтверждённый акт':'Сохранённый источник';control.append(provenance);sources.append(control);
 }
 if(id==='d1')appendCallPlan(sources);
 const documentCopy=document.createElement('article');documentCopy.className='quest-dossier-document';documentCopy.tabIndex=-1;documentCopy.setAttribute('aria-label','Копия выбранного материала');
 if(selected){
  documentCopy.dataset.dossierNote=selected.id;
  const title=document.createElement('h4');title.textContent=selected.title;
  const provenance=document.createElement('p');provenance.className='quest-dossier-origin';provenance.textContent=selected.source+' · '+({draft:'Черновик',recorded:'Записано',confirmed:'Подтверждено'}[selected.status]||'Записано');documentCopy.append(title,provenance);
  if(selected.text){const text=document.createElement('p');text.textContent=selected.text;documentCopy.append(text);}
  const facts=document.createElement('dl');for(const field of selected.fields){const label=document.createElement('dt'),value=document.createElement('dd');label.textContent=field.label;value.textContent=field.value;facts.append(label,value);}documentCopy.append(facts);
  const note=document.createElement('p');note.className='quest-dossier-copy-note';note.textContent=selected.status==='draft'?'Это сохранённый выбор, а не подтверждённый результат. Проверка выполняется в рабочем листе.':'Это копия уже полученных сведений. Осмотр и проверку выполняют у предмета.';documentCopy.append(note);
 }else{
  const title=document.createElement('h4');title.textContent='Сохранённых материалов пока нет';const text=document.createElement('p');
  text.textContent=complete?'В этом сохранении подробные источники не фиксировались. Отметка о выполнении остаётся в журнале.':id==='k3'&&job?.revision!==3?'В старом листе здесь сохраняются пометки и итог. Исходные записи находятся в процедурной.':'Материалы появятся после осмотра предмета или получения документа.';documentCopy.append(title,text);
 }
 columns.append(sources,documentCopy);body.append(columns);
 const footer=document.createElement('footer');footer.className='quest-dossier-footer';
 const next=document.createElement('p');const nextTitle=document.createElement('strong');nextTitle.textContent=g.complete?'Поручение завершено':'Следующий шаг · '+(E.rooms[g.room]?.[1]||'Журнал')+(g.mode?' · '+(g.mode==='trip'?'Трип':'Пациент'):'');next.append(nextTitle,document.createElement('br'),document.createTextNode(g.text));footer.append(next);
 if(g.room&&!g.complete){const target=button('Показать на карте →',()=>showQuestTarget(id));target.dataset.dossierMap='true';footer.append(target);}
 dossier.append(toolbar,body,footer);body.scrollTop=top;
 if(oldFocus)[...sources.querySelectorAll('[data-dossier-record]')].find(control=>control.dataset.dossierRecord===oldFocus)?.focus({preventScroll:true});
}
tasks.addEventListener('keydown',event=>{if(event.key==='Escape'&&dossierId){event.preventDefault();event.stopPropagation();closeDossier();}});

function callPhase(){
 return E.callPhase(state);
}
function answerWardCall(){
 if(protectedSave||rewardRecoveryError||!profileWritesAllowed()||floor09Active()||isBattleActive||travelling||wardrobeSession)return;
 window.PalataNightCall.connect(callPhase(),stage=>{
  if(stage!==callPhase()||floor09Active()||isBattleActive||travelling||wardrobeSession)return;
  if(stage==='ringing'){
   if(state.room!=='ward404'&&!dispatch({type:'move',room:'ward404'}))return;
   switchMode(false,true);
  }else{
   const id=stage==='door'?'A':'collector';
   toggleMapModal(true);
   openRoom(id);
  }
 });
}
function showWardSwitch(){if(closeOtherModals([])===false)return;locationView=false;interaction=null;locationScreen.classList.add('hidden');mapHome.append(map);byId('map-modal').classList.add('hidden');if(callPhase()==='ringing')return answerWardCall();requestAnimationFrame(()=>{const target=document.querySelector('.room-trip-switch');if(target?.getClientRects().length&&!document.body.classList.contains('modal-open'))target.focus({preventScroll:true});});}
function switchHint(host,g){
 if(!g?.needsModeChange)return;
 const text=document.createElement('p');text.className='quest-mode-requirement';text.textContent='Следующий шаг доступен в состоянии «'+(g.mode==='trip'?'Трип':'Пациент')+'». ';
 const control=button(callPhase()==='known'?'До кнопки виклику':'До палати 404',showWardSwitch);host.append(text,control);
}

function button(label,fn,disabled=false){const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=disabled;b.addEventListener('click',fn);return b;}
const roomDescriptions={
 ward404:'Палата пацієнта. Біля дверей — кнопка виклику медсестри.',ward405:'Соседняя палата с кроватью, стулом и документом.',collector:'Ординаторская: шкаф с хозяйственным резервом и припасами.',quartermaster:'Комора Степана: він торгує припасами для тих, хто заходить у Трип.',gym:'Зал реабилитации со скакалкой, турником, скамьёй для жима и матом.',toilet:'Уборная с умывальником и шкафчиком.',A:'Коридор секции A. Здесь находится механизм прохода в секцию B.',B:'Коридор секции B с проходом и замком в секцию C.',C:'Коридор секции C у кабинета врача и лестницы.',nurse:'Медпункт Клары: лоток, документы и медицинский шкаф.',procedure:'Процедурная с кроватью, лотком и документами.',technical:'Техническое помещение с оборудованием и служебной дверью.',linen:'Бельевая: шкафы и комплекты больничного белья.',ward406:'Палата 406 с местом для передачи белья.',ward407:'Палата 407 с кнопкой вызова у кровати.',ward408:'Палата 408 с кнопкой вызова и документом.',doctor:'Кабинет врача с документами, шкафом и креслом.',stairs:'Лестничная площадка десятого этажа.'
};
const doorIcon='<svg viewBox="0 0 24 30" aria-hidden="true"><path d="M3 28V2h18v26M1 28h22" fill="none" stroke="currentColor" stroke-width="2"/><path d="M6 27V5l12-2v24Z" fill="currentColor" fill-opacity=".25" stroke="currentColor" stroke-width="1.5"/><circle cx="15" cy="16" r="1.3" fill="currentColor"/></svg>';
let selectedRoom=null,roomInfoCollapsed=state.room==='gym'||isKlaraRoom(),planScrollLeft=0,planScrollTop=0,paperPlacement={key:null,side:'right'};
const doctorClosed='Кабінет зачинено. Черговий лікар на огляді. Сьогодні прийому немає.';
function showRoomPreview(id,{focus=false}={}){
 if(!E.rooms[id]||!roomShownOnMap(id))return;selectedRoom=id;
 const sidebar=map.querySelector('.quest-map-sidebar');if(!sidebar)return;
 sidebar.querySelector('.quest-room-preview')?.remove();
 const card=document.createElement('section');card.id='quest-room-preview';card.className='quest-room-preview';card.setAttribute('aria-live','polite');
 const away=id==='doctor'&&E.doctorAway(state);
 const title=document.createElement('h4');title.textContent=away?'Кабінет лікаря':E.rooms[id][1];title.tabIndex=-1;
 const description=document.createElement('p');
 description.textContent=away?doctorClosed:roomDescriptions[id];
 const gate=navigation?.blocked(E,state,E.rooms[id][0]);const locked=!E.roomAvailable(state,id);
 const heading=document.createElement('h5');heading.textContent=away?'Що робити далі':'Доступные задания и действия';
 const list=document.createElement('ul');
 for(const action of locked?[]:E.actions({...state,room:id})){const row=document.createElement('li');row.textContent=action.label;list.append(row);}
 if(!list.childNodes.length){const row=document.createElement('li');row.textContent=away?window.PalataMarko.note(state.marko):locked?(gate?.text||'Проход пока закрыт.'):'Сейчас нет новых поручений. Комнату можно осмотреть.';list.append(row);}
 const enter=button(away?'Двері зачинено':locked?'Дверь пока закрыта':'Открыть дверь',()=>openRoom(id),locked);enter.dataset.enterRoom=id;
 card.append(title,description);const outcomes=window.PalataQuestStateView?.forRoom(E,state,id)||[];if(outcomes.length){const section=document.createElement('section');section.className='quest-room-outcomes';section.setAttribute('aria-label','Подтверждённые изменения');for(const outcome of outcomes){const row=document.createElement('p');row.dataset.roomOutcome=outcome.id;row.dataset.outcomeStatus=outcome.status;const label=document.createElement('strong');label.textContent=outcome.label;const detail=document.createElement('span');detail.textContent=outcome.text;row.append(label,detail);section.append(row);}card.append(section);}card.append(heading,list,enter);if(locked&&gate)switchHint(card,gate);sidebar.prepend(card);sidebar.scrollTop=0;
 map.querySelectorAll('[data-preview-room]').forEach(control=>control.setAttribute('aria-expanded',String(control.dataset.previewRoom===id)));
 window.PalataCompactUI?.previewOpened();
 if(focus)requestAnimationFrame(()=>{if(card.isConnected&&card.getClientRects().length){if(matchMedia('(max-width:900px)').matches)card.scrollIntoView({block:'nearest'});title.focus({preventScroll:true});}});
}
function roomShownOnMap(id){
 return id!=='quartermaster'||E.roomAvailable(state,id);
}
function renderQuartermasterPlan(figure){
 if(!roomShownOnMap('quartermaster'))return;
 const annex=document.createElement('div');
 annex.className='quest-quartermaster-plan';
 annex.setAttribute('aria-hidden','true');
 annex.innerHTML='<svg viewBox="70 280 1610 850" preserveAspectRatio="none"><path class="quest-quartermaster-passage" d="M100 740H85V390H110"/><rect class="quest-quartermaster-room" x="110" y="300" width="205" height="118"/><path class="quest-quartermaster-door" d="M110 371V408m0 -37h35a35 35 0 0 1 -35 35"/></svg>';
 figure.append(annex);
}
function renderRoomDescriptions(host){
 const details=document.createElement('details');details.className='quest-map-descriptions';
 const summary=document.createElement('summary');summary.textContent='Описи приміщень';
 const list=document.createElement('div');list.className='quest-map-description-list';
 for(const [id,room] of Object.entries(E.rooms)){
  if(!roomShownOnMap(id))continue;
  const control=button(room[1],()=>showRoomPreview(id,{focus:true}));
  control.dataset.previewRoom=id;control.setAttribute('aria-expanded',String(selectedRoom===id));
  control.setAttribute('aria-controls','quest-room-preview');list.append(control);
 }
 details.append(summary,list);host.append(details);
}
function openRoom(id,visitOnly=false){
 if(!E.rooms[id]||travelling)return;
 if(isBattleActive){reopenNurseBattle();return;}
 if(!E.roomAvailable(state,id)){showRoomPreview(id,{focus:true});return;}
 if(!visitOnly&&state.mode==='trip'&&(id==='nurse'||id==='doctor'))return openBossDossier(id);
 if(id==='ward404'&&!markoHere(id)&&callPhase()==='ringing'){
  if(state.room===id)return showWardSwitch();
  return travel(id).then(()=>{if(state.room===id)showWardSwitch();});
 }
 // Decode the medpoint during the walk, without delaying navigation.
 if(isKlaraRoom(id))window.PalataKlara.preload();
 if(hasKlaraStation(id))window.PalataKlaraProps.preload(id);
 if(markoHere(id)){
  // A fast return from another room must not label Marko's scene with the previous location.
  if(byId('toast-message')?.textContent.trim()===E.rooms[state.room][1])
   byId('custom-toast-notification')?.classList.add('hidden');
  window.PalataMarko.preload(E.markoStage(state),id);
 }
 if(id==='nurse'&&state.mode==='patient'&&id!==state.room){
  const art=window.PalataFloorArt.resolve(id,state.mode);
  for(const src of [art.background,art.sprite]){
   const preload=new Image();
   preload.src=src;
   preload.decode().catch(()=>{}); // The room still requests the original on arrival.
  }
 }
 selectedRoom=null;roomInfoCollapsed=initialRoomPaperCollapsed(id);interaction=null;
 if(id===state.room){
  const keyboard=document.activeElement?.matches(':focus-visible');
  locationView=true;renderMap();if(!visitPatient(id)&&keyboard)focusRoomArrival();
 }else travel(id);
}
// Run only on arrival, never on quest refresh, map redraw or closing a dialog.
function visitPatient(id){
 if(state.mode!=='patient'||state.room!==id||!locationView||interaction||state.battle)return false;
 if(isKlaraRoom()){ talkToKlara();return true; }
 if(id==='doctor'&&E.doctorAway(state))return false;
 if(id==='ward406'||id==='doctor'){
  const target=locationScreen.querySelector('[data-marko-target][aria-haspopup=dialog]');
  // A newspaper, an empty bed and a puzzle still need an explicit inspection.
  if(target&&['proof','delivery','missing','puzzle1','puzzle2','puzzle3','lastPaper','medical'].includes(target.dataset.markoTarget))return false;
  if(target){
   target.click();
   const dialogue=byId('marko-dialogue');
   if(dialogue){
    dialogue.addEventListener('close',()=>{if(locationView&&state.room===id)leaveRoomForMap();},{once:true});
    return true;
   }
  }
 }
 if(id==='doctor'){
  return window.PalataQuestDialogues.openDoctor(E.actions(state),talkToStaff,reason=>{
   if(reason!=='inspect')leaveRoomForMap();
  });
 }
 return false;
}
function selectRoomDoor(id){openRoom(id);}

function isKlaraRoom(room=state.room){
 return room==='nurse'&&state.mode==='patient'&&!!window.PalataKlara;
}
function meetMarko(step,ids,evidence){
 if(protectedSave||!modelReady||rewardRecoveryError||!profileWritesAllowed())return false;
 const before=state.marko,words=state.markoWords,testimony=state.markoTestimony;
 if(!E.apply(state,ids?{type:'markoWord',step,ids}:{type:'marko',step,evidence}).ok)return false;
 if(save())return true;
 if(before)state.marko=before;else delete state.marko;
 if(words)state.markoWords=words;else delete state.markoWords;
 if(testimony)state.markoTestimony=testimony;else delete state.markoTestimony;
 return false;
}
function markoHere(room){
 const stage=E.markoStage(state);
 return window.PalataMarko&&stage&&(room==='ward406'||stage.room===room&&room!=='nurse');
}
function rememberKlara(step){
 if(protectedSave||!modelReady||rewardRecoveryError||!profileWritesAllowed())return false;
 const before=state.klara,returns=state.klaraReturns,tea=state.klaraTea;
 if(!E.apply(state,{type:'klara',step}).ok)return false;
 if(save())return true;
 state.klara=before;state.klaraReturns=returns;state.klaraTea=tea;
 return false;
}
// The room can be redrawn while a request is open. Remember the control, not its DOM node.
let klaraReturnTarget='[data-klara-talk]';
function mountKlara(scene,message){
 const figure=scene.querySelector('.medpoint-figure');
 if(!figure)return;
 message.textContent='Натисни на Клару або сядь за стіл, щоб поговорити з нею.';
 const approach=event=>{
  klaraReturnTarget=event.currentTarget===seat?'[data-klara-seat]':'[data-klara-talk]';
  talkToKlara();
 };
 const talk=button('',approach);
 talk.dataset.klaraTalk='';
 talk.setAttribute('aria-label','Поговорити з Кларою');
 talk.setAttribute('aria-haspopup','dialog');
 figure.append(talk);
 const seat=button('',approach);
 seat.dataset.klaraSeat='';
 seat.setAttribute('aria-label','Сісти за стіл і поговорити з Кларою');
 seat.setAttribute('aria-haspopup','dialog');
 scene.append(seat);
}

function talkToKlara(startJobs=false){
 window.PalataKlara.open({
  onLeave:leaveRoomForMap,memory:state.klara,returns:state.klaraReturns,remember:rememberKlara,actions:()=>E.actions(state),
  marko:window.PalataMarko?.klara(E.markoStage(state),meetMarko),
  tea:state.klaraTea,returnRequired:state.jobs.k2?.work?.returnRequired,
  nickname:safeStorageGet(nicknameKey())||'',saveNickname:savePlayerNickname,
  priority:focusQuest,onAction:beginAction,startJobs,story:E.klaraStory(state)
 });
}
function talkToStaff(action){
 const [verb,id]=action.split(':');
 const job=E.jobs[id];
 if(!job||!E.actions(state).some(candidate=>candidate.id===action))return;
 if(!window.PalataQuestDialogues?.open){showCustomToast('Разговор не загрузился. Обновите страницу и повторите.');return;}
 const phase=verb==='accept'?'offer':verb==='claim'?'ready':'active';
 const stage=()=>E.jobStage(state,id)||guideFor(id);
 const outcome=()=>{
  const order=state.jobs[id];
  return {story:job.giver==='nurse'?E.klaraStory(state):null,payout:E.payouts[id],
          returnRequired:order?.work?.returnRequired,
          result:verb==='claim'&&order?.active===false?state.lastReceipt:'',
          reward:E.rewardText(id)};
 };
 const selector='[data-scene-action="'+action+'"],[data-action="'+action+'"]';
 window.PalataQuestDialogues?.open({
  id,phase,revision:state.jobs[id]?.revision||PalataQuestJobModel.make(id,state.jobs[id]?.count||0,state.world.callEquipment,state).revision,
  stage:stage(),getStage:stage,outcome:outcome(),getOutcome:outcome,
  anchor:document.activeElement,
  onClose:reason=>{if(reason!=='continue'&&reason!=='inspect')leaveRoomForMap();},
  onPlan:()=>showQuestTarget(id),
  onNext:()=>talkToKlara(true),
  restoreFocus:()=>Array.from(locationScreen.querySelectorAll(selector)).find(el=>el.getClientRects().length)||
    locationScreen.querySelector(klaraReturnTarget)||locationScreen.querySelector('.quest-room-tools button'),
  onConfirm:()=>{
   const previous=focusQuest;
   if(verb==='accept')focusQuest=state.bookmarkedJob||id;
   else if(verb==='claim'&&focusQuest===id)focusQuest=state.bookmarkedJob===id?null:state.bookmarkedJob||null;
   const ok=dispatch({type:'action',id:action});
   if(!ok)focusQuest=previous;
   return ok?{ok:true}:{ok:false,message:job.giver==='nurse'?'Доручення не збережено. Перевір збереження й спробуй ще раз.':'Действие не подтверждено. Проверьте сообщение о сохранении и повторите.'};
  }
 });
}
function c1ActionInRoom(room=state.room){
 if(state.mode==='trip'){
  if(room==='collector'&&state.flags.reserveKnown)return 'takeHandle';
  if(room==='A'&&state.flags.doorKnown&&state.flags.reserveKnown&&(state.flags.tripHandle||state.flags.unlockB))return 'unlockB';
  return null;
 }
 if(room==='A')return 'inspectDoor';
 return room==='collector'?'supplyNote':null;
}
function hasKlaraStation(room){
 return ['procedure','linen','ward406'].includes(room) && state.mode==='patient' &&
  E.actions({...state,room}).some(({id})=>window.PalataKlaraProps?.applies(room,state.mode,id));
}
function initialRoomPaperCollapsed(room){
 if(hasKlaraStation(room)||markoHere(room))return true;
 if(isKlaraRoom(room)||quartermaster&&isQuartermasterRoom(room))return true;
 const c1Action=c1ActionInRoom(room);
 return room==='gym'||!!c1Action&&E.actions({...state,room}).some(action=>action.id===c1Action);
}
function focusRoomArrival(){
 const primary=locationScreen.querySelector('.round-target,[data-klara-talk],[data-marko-target],.painted-target[data-c1-direct]')||locationScreen.querySelector('[data-quartermaster-character]');
 (primary||locationScreen.querySelector('[data-room-info-toggle]'))?.focus({preventScroll:true});
}
function isC1Inspection(id){return !!id&&id===c1ActionInRoom();}
function c1PaperSide(){
 const id=c1ActionInRoom();
 if(!id||(interaction&&interaction!==id)||(!interaction&&!E.actions(state).some(action=>action.id===id)))return null;
 return id==='inspectDoor'||id==='unlockB'?'left':'right';
}
function focusC1Control(part){
 const inspection=locationScreen.querySelector('[data-c1-inspection]');
 if(inspection?.classList.contains('reserve-search')){
  const target=inspection.querySelector('[data-reserve-next]')||inspection.querySelector('.reserve-title');
  if(target){if(target.tagName==='H3')target.tabIndex=-1;target.focus({preventScroll:true});}
  return;
 }
 const control=(part&&inspection?.querySelector('[data-latch-part="'+part+'"]'))||
  inspection?.querySelector('[data-latch-next], [data-choice]:not(:disabled)')||inspection?.querySelector('[data-c1-close]');
 control?.focus({preventScroll:true});
}
function beginC1Inspection(id){
 if(!E.actions(state).some(action=>action.id===id))return;
 if(byId('toast-message')?.textContent.trim()===E.rooms[state.room][1])
  byId('custom-toast-notification')?.classList.add('hidden');
 const step=state.interactions[id]||0;
 interaction=id;locationView=true;
 if(step>=E.interactions[id].steps.length){
  if(!dispatch({type:'action',id})){interaction=null;renderMap();return;}
 }else if(id==='supplyNote'&&step===0){
  if(!dispatch({type:'interact',id,choice:'cabinet'})){interaction=null;renderMap();return;}
 }else renderMap();
 focusC1Control();
}
function renderC1Inspection(scene){
 const id=interaction;
 if(!isC1Inspection(id)||!window.PalataQuestScenes?.renderC1)return;
 const stage=state.interactions[id]||0;
 const steps=E.interactions[id].steps;
 const nextRoom=id==='unlockB'?'B':id==='takeHandle'||!state.flags.doorKnown?'A':state.flags.reserveKnown?'ward404':'collector';
 window.PalataQuestScenes.renderC1(scene,{
  id,stage,button,
  stepText:id==='supplyNote'&&stage===steps.length?steps[1].text:'',
  incomingCall:callPhase()==='ringing',
  nextLabel:nextRoom==='B'?'Войти в секцию B →':nextRoom==='A'?'К двери A/B →':nextRoom==='collector'?'К резервному шкафу →':callPhase()==='known'?'До кнопки в 404 →':'Повернутися в 404 →',
  async onNext(){
   leaveRoomForMap();await travel(nextRoom);
   if(id==='takeHandle'&&nextRoom===state.room&&isC1Inspection('unlockB')){beginC1Inspection('unlockB');}
   if(nextRoom==='ward404'&&state.room===nextRoom&&!locationScreen.classList.contains('hidden')){
    showWardSwitch();
   }
  },
  onChoice(choice,part,dragged){
   if(!dispatch({type:'interact',id,choice}))return;
   if(typeof part==='string'&&!dragged){
    const board=locationScreen.querySelector('[data-latch-inspection]');
    if(board)board.dataset.latchMoved=part;
   }
   focusC1Control(typeof part==='string'?part:null);
  },
  onClose(){interaction=null;renderMap();locationScreen.querySelector('.painted-target[data-action="'+id+'"], .painted-prop[data-object-kind="'+(['inspectDoor','unlockB'].includes(id)?'door':'cabinet')+'"]:not([hidden])')?.focus({preventScroll:true});}
 });
}
function beginAction(id,cabinetOpen=false){
 if(id.startsWith('boss:'))return openBossDossier(id.slice(5));
 if(id==='job:linen'&&!cabinetOpen&&locationView){
  const door=locationScreen.querySelector('.round-target[data-round=linen]');
  if(door&&window.PalataQuestBedView?.openCabinet(door,()=>{
   if(door.isConnected&&locationView&&!interaction&&state.room==='linen'&&!locationScreen.classList.contains('hidden'))beginAction(id,true);
  }))return;
 }
 if(locationView&&(id==='job:laundry'||id==='job:pickupLinen')){
  if(!dispatch({type:'action',id}))return false;
  window.PalataKlaraProps.handoff(locationScreen.querySelector('.painted-room'),id);
  return true;
 }
 if(isC1Inspection(id)&&window.PalataQuestScenes?.renderC1)return beginC1Inspection(id);
 if(/^(accept:|claim:|talk:)/.test(id))return talkToStaff(id);
 workNotice='';workFailed=false;if(E.workbench?.(state,id)){
 const owner=PalataQuestJobModel.owner?.[id.slice(4)];
 if(owner)focusQuest=state.bookmarkedJob||owner;
 interaction=id;locationView=true;renderMap();const opened=E.workbench(state,id);if(opened?.kind==='caseCompare'&&!opened.sourcesRead&&locationScreen.querySelector('[data-work-kind=caseCompare]'))dispatch({type:'work',id,op:'readSources'});locationScreen.querySelector('[data-work-heading]')?.focus({preventScroll:true});return;}if(!E.interactions[id])return dispatch({type:'action',id});if(id==='unlockB'&&(!state.flags.doorKnown||!state.flags.reserveKnown||!state.flags.tripHandle)){focusQuest='lockB';notice='Нужны знание исправного механизма и аварийная рукоять из ординаторской A. ';locationView=false;renderMap();return;}if(id==='unlockC'&&(!state.flags.cKeyKnown||!state.flags.cLockKnown)){focusQuest='lockC';notice='Нужны опись хранения ключа в процедурной и памятка о замке у врача. ';locationView=false;renderMap();return;}interaction=id;locationView=true;renderMap();}
function renderInteraction(host){if(isC1Inspection(interaction)&&window.PalataQuestScenes?.renderC1)return;const board=E.workbench?.(state,interaction);if(board){const note=document.createElement('p');note.textContent=board.title||'Рабочий лист';host.append(note);return;}const spec=E.interactions[interaction];if(!spec){interaction=null;return;}const index=state.interactions[interaction]||0,step=spec.steps[index];if(!step){interaction=null;return;}const h=document.createElement('h4');h.textContent=spec.title+' · шаг '+(index+1)+'/'+spec.steps.length;const p=document.createElement('p');p.textContent=step.text;host.append(h,p);if(step.hint&&state.interactions.inspectDoor>=E.interactions.inspectDoor.steps.length){const hint=document.createElement('details'),summary=document.createElement('summary'),text=document.createElement('p');hint.dataset.interactionHint=interaction;summary.textContent='Вспомнить запись осмотра';text.textContent=step.hint;hint.append(summary,text);host.append(hint);}for(const [choice,label] of step.choices){const b=button(label,()=>{const id=interaction;const ok=dispatch({type:'interact',id,choice});if(ok){if((state.interactions[id]||0)===spec.steps.length||id==='exercise'&&state.interactions.exercise===0)interaction=null;renderMap();}else b.setAttribute('aria-invalid','true');});b.dataset.choice=choice;if(window.PalataQuestScenes)PalataQuestScenes.decorateChoice(b,choice);host.append(b);}const feedback=document.createElement('p');feedback.className='interaction-feedback';feedback.setAttribute('role','status');host.append(feedback,button('Отложить осмотр',()=>{interaction=null;renderMap();}));}

// Keep the requested handoff ahead of unrelated offers; preserve its real handler.
function prioritizeRoomTask(info){
 if(interaction)return;
 const actions=E.actions(state),requested=focusQuest&&actions.find(a=>a.id==='accept:'+focusQuest||a.id==='claim:'+focusQuest);
 const priority=(requested||actions.find(a=>a.id.startsWith('claim:')))?.id;
 const control=id=>info.querySelector('[data-action="'+id+'"],[data-scene-action="'+id+'"]');
 const raise=(target,container)=>{
  const previous=target.closest('.scene-document-actions');
  container.append(target);
  if(previous&&!previous.querySelector('button'))previous.remove();
 };
 if(document.documentElement.dataset.touchUi==='true'){
  const start=info.querySelector(':scope > p');
  if(state.room==='doctor'){
   const observation=actions.find(({id})=>['accept:d3','job:baseline','claim:d3'].includes(id));
   if(observation){
    const chosenWork=focusQuest&&actions.find(({id})=>id.startsWith('job:')&&PalataQuestJobModel.owner?.[id.slice(4)]===focusQuest);
    const other=focusQuest==='d3'?null:requested?.id||chosenWork?.id||priority;
    const shortcuts=document.createElement('section');
    shortcuts.className='scene-document-actions';shortcuts.dataset.doctorPriority='true';
    shortcuts.setAttribute('aria-label','Поручения врача');
    for(const id of new Set([other,observation.id])){
     const target=id&&control(id);
     if(target)raise(target,shortcuts);
    }
    if(shortcuts.childElementCount){start.after(shortcuts);return;}
   }
  }else if(state.jobs.d3?.revision===4&&['ward406','ward407'].includes(state.room)){
   const observation=actions.find(({id})=>id==='job:baseline'||id==='job:difference');
   const target=observation&&control(observation.id);
   if(target){
    const previous=target.closest('.scene-document-actions');
    start.after(target);
    if(previous&&!previous.querySelector('button'))previous.remove();
   }
  }
 }
 if(!priority)return;
 const target=control(priority);
 if(!target)return;
 const group=target.closest('.scene-document-actions');
 if(group){const heading=group.querySelector('h4');if(heading)heading.after(target);}
 const block=group||target,first=info.querySelector('.scene-instruction,.scene-document-actions');
 if(first&&first!==block)info.insertBefore(block,first);
}
function renderGiverBriefs(info,scene){
 if(interaction||state.mode!=='patient')return;
 const seen=new Set();
 for(const action of info.querySelectorAll('[data-scene-action^="accept:"],[data-action^="accept:"]')){
  const id=(action.dataset.sceneAction||action.dataset.action).slice(7),brief=E.jobBrief?.(id);
  if(!brief||seen.has(id))continue;seen.add(id);
  const note=document.createElement('p');note.className='quest-order-preview';note.id='quest-offer-'+id;
  const purpose=document.createElement('span');purpose.textContent=brief.purpose;
  const proof=document.createElement('small');proof.textContent='Передать: '+brief.deliverable;
  note.append(purpose,proof);
  const shortcuts=action.closest('[data-doctor-priority]');
  if(shortcuts)shortcuts.append(note);else action.after(note);
  action.setAttribute('aria-describedby',note.id);scene.querySelector('[data-action="accept:'+id+'"]')?.setAttribute('aria-describedby',note.id);
 }
}

function renderRoomContinuation(host){
 const next=navigation?.continuation?.(E,state,focusQuest);
 if(!next||next.questId==='С1'||next.room===state.room&&!next.needsModeChange)return false;
 if(next.questId==='С2'&&c1ActionInRoom()&&(!focusQuest||focusQuest==='С1'))return false;
 const section=document.createElement('section');section.className='quest-room-next';section.dataset.roomNext=next.questId;
 const title=document.createElement('h4');title.textContent='Следующий шаг';
 const text=document.createElement('p');text.textContent=(E.rooms[next.room]?.[1]||'Следующая точка')+'. '+next.text;
 const control=button('Показать следующую точку',()=>showQuestTarget(next.questId));control.dataset.roomNextTarget=next.questId;
 control.className='scene-paper-action';
 section.append(title,text,control);switchHint(section,next);host.append(section);return true;
}
function roomActions(host){if(interaction){renderInteraction(host);return;}if(isKlaraRoom())return;for(const a of E.actions(state)){const b=button(a.label,()=>beginAction(a.id));b.dataset.action=a.id;if(window.PalataQuestScenes)PalataQuestScenes.decorate(b,a.id);host.append(b);}if(state.room==='ward404')host.append(button(callPhase()==='known'?(state.mode==='trip'?'Вийти з Трипу':'Повернутися у Трип'):'Викликати сестру',()=>switchMode(true)));if(state.mode==='patient'&&state.room==='procedure'){const shop=button('Медицинский шкаф · купить препараты',openProcedureRoom);shop.className='scene-paper-action';shop.dataset.medicalShop='true';host.append(shop);}
 if(canIssueFirstOutfit()){
  const issue=button('Отримати спорядження · «Сланець»',issueFirstOutfit);
  issue.className='scene-paper-action';
  issue.dataset.action='issue:outfit';
  host.append(issue);
 }
 if(state.room==='collector'){const p=document.createElement('p');p.textContent='Сборщик: 15 серебра и 1 таблетка в ваш профиль. Следующая выдача через '+Math.max(0,Math.ceil((state.collectorAt+60000-Date.now())/1000))+' с. Частота выдачи пока тестовая; запас за время отсутствия не накапливается.';host.append(p);}const continued=renderRoomContinuation(host);if(!host.children.length&&!continued&&markoHere(state.room)){
  host.textContent=window.PalataMarko.note(E.markoStage(state).step,state.markoWords);return;
 }
 if(!host.children.length&&!continued)host.textContent='Сейчас тут нет новых действий. Открытые записи и поручения доступны в журнале.';}
// Choose the less obstructive side using actual rendered hit regions. The
// remembered side belongs to this room/interaction only and never enters saves.
function positionRoomPaper(scene,info){
 const action=interaction,key=state.room+':'+state.mode+':'+action;
 if(c1PaperSide()){info.dataset.paperPosition='c1';return;}
 if(typeof requestAnimationFrame!=='function')return;
 info.dataset.paperPosition='pending';
 requestAnimationFrame(()=>{
  if(action!==interaction||!scene.isConnected||!info.isConnected||info.inert||info.classList.contains('is-collapsed')){info.dataset.paperPosition='inactive';return;}
  const roomActions=scene.querySelector('.painted-target[data-action]:not([hidden])');
  const selector=action?'.painted-target.choice-object,.scene-key-object.choice-object'
   :roomActions?'.painted-target[data-action],.weapon-find':'.painted-target,.weapon-find,[data-marko-target],[data-klara-talk],[data-klara-seat]';
  const targets=[...scene.querySelectorAll(selector)]
   .filter(target=>!target.hidden&&target.getClientRects().length).map(target=>target.getBoundingClientRect());
  if(!targets.length){info.dataset.paperPosition='no-targets';return;}
  const score=box=>targets.reduce((sum,target)=>{
   const width=Math.max(0,Math.min(box.right,target.right)-Math.max(box.left,target.left));
   const height=Math.max(0,Math.min(box.bottom,target.bottom)-Math.max(box.top,target.top));
   const x=(target.left+target.right)/2,y=(target.top+target.bottom)/2;
   return sum+width*height/Math.max(1,target.width*target.height)+(x>=box.left&&x<=box.right&&y>=box.top&&y<=box.bottom?2:0);
  },0);
  const current=paperPlacement.key===key?paperPlacement.side:'right',paper=info.getBoundingClientRect(),area=scene.getBoundingClientRect();
  // Both candidates share size/top. Construct their horizontal bounds directly;
  // changing an attribute and immediately measuring it can reuse stale style.
  const touch=document.documentElement.dataset.touchUi==='true';
  const scale=paper.width/(parseFloat(getComputedStyle(info).width)||paper.width);
  const margin=touch?8*scale:16;
  const left=area.left+margin,right=area.right-margin;
  const scores={left:score({left,right:left+paper.width,top:paper.top,bottom:paper.bottom}),
   right:score({left:right-paper.width,right,top:paper.top,bottom:paper.bottom})};
  const other=current==='right'?'left':'right';
  // The nurse and the seat occupy the centre and right even before the
  // portrait finishes decoding. Never place the card across the seat.
  const side=isKlaraRoom()?'left':scores[other]+.01<scores[current]?other:current;
  info.dataset.paperSide=side;info.dataset.paperPosition='ready';info.dataset.paperScores=JSON.stringify(scores);paperPlacement={key,side};
  const closeup=scene.querySelector('.scene-key-detail');
  if(closeup){
   const edge=side==='left'?left+paper.width:right-paper.width;
   const freeLeft=side==='left'?edge+margin:area.left+margin;
   const freeRight=side==='left'?area.right-margin:edge-margin;
   const width=Math.max(1,Math.min(area.width*.52,freeRight-freeLeft));
   closeup.style.boxSizing='border-box';closeup.style.width=width+'px';
   closeup.style.left=(freeLeft-area.left+(freeRight-freeLeft-width)/2)+'px';
   closeup.dataset.paperDocked=side==='left'?'right':'left';
  }

 });
}

function renderLocation(){if(interaction&&!isC1Inspection(interaction)&&!E.actions(state).some(a=>a.id===interaction))interaction=null;locationScreen.classList.remove('hidden');locationScreen.append(map);byId('map-modal').classList.add('hidden');map.replaceChildren();map.classList.add('quest-location');const info=document.createElement('section');info.className='scene-paper document-paper';info.dataset.paperInteraction=String(!!interaction);info.dataset.paperSide=c1PaperSide()||(paperPlacement.key===state.room+':'+state.mode+':'+interaction?paperPlacement.side:'right');info.addEventListener('scroll',()=>info.style.setProperty('--scene-paper-scroll',info.scrollTop+'px'),{passive:true});const header=document.createElement('document-header');header.setAttribute('variant','left');header.setAttribute('department','КАРТОЧКА ЛОКАЦИИ');header.setAttribute('scale','compact');const title=document.createElement('h3');title.textContent=E.rooms[state.room][1];const mode=document.createElement('p');mode.textContent=(state.mode==='trip'?'Трип':'Пациент')+' · секция '+E.rooms[state.room][0];const message=document.createElement('p');message.className='quest-note';message.setAttribute('role','status');message.textContent=matchMedia('(pointer:coarse)').matches?'Коснитесь предмета. Действия — ниже, лист прокручивается ↓':'Выберите предмет. Enter или пробел активируют выбранную цель. Прогресс сохраняется после каждого шага.';const seal=document.createElement('document-stamp');seal.setAttribute('type','seal');seal.setAttribute('rotate','-8');info.append(header,title,mode,message,seal,button('Вернуться к карте',leaveRoomForMap),button('Открыть задания',openTasks));const bag=document.createElement('section');bag.className='quest-cargo-panel';bag.setAttribute('aria-label','Предметы поручений');const bagTitle=document.createElement('h4');bagTitle.textContent='При себе · инвентарь';bag.append(bagTitle);for(const item of inventory.filter(x=>x.questCargo)){const row=document.createElement('p');row.dataset.cargo=item.questCargo;row.textContent=item.name+' ×'+item.count;bag.append(row);}if(!inventory.some(x=>x.questCargo)){const empty=document.createElement('p');empty.textContent='Предметов поручений пока нет.';bag.append(empty);}const receipt=document.createElement('p');receipt.className='quest-receipt';receipt.setAttribute('role','status');receipt.textContent=state.lastReceipt||'Собирайте предметы в комнатах и используйте их по поручению.';bag.append(receipt,button('Открыть инвентарь',openInventory));const balance=document.createElement('p');balance.textContent='Уровень '+stats.level+' · EXP '+stats.exp+'/'+stats.nextLvlExp+' · Серебро '+stats.silver;bag.append(balance);info.append(bag);window.PalataFloorArt.renderPortrait(info,state.room,state.mode);const scene=document.createElement('section');if(window.PalataQuestScenes)PalataQuestScenes.render(scene,state.room,state.mode,text=>{message.textContent=text;},state.flags.exit);const acts=document.createElement('div');acts.className='quest-actions scene-actions';roomActions(acts);scene.append(acts);if(window.PalataQuestScenes?.renderCargo)PalataQuestScenes.renderCargo(scene,state,interaction);if(window.PalataQuestScenes?.finish)PalataQuestScenes.finish(scene,info,interaction,state.interactions[interaction]||0);renderC1Inspection(scene);prioritizeRoomTask(info);renderGiverBriefs(info,scene);window.PalataQuestWorldView?.render(scene,info,state,visitVerifiedRoom);if(state.room==='gym'&&!interaction&&window.PalataRehabUI)PalataRehabUI.render(info,{
 mode:state.mode,
 practiceMat:()=>beginAction('exercise'),
 matCount:state.exerciseCount,
 reveal:()=>{roomInfoCollapsed=false;renderMap();},
 allowed:()=>!protectedSave&&!rewardRecoveryError&&state.room==='gym'&&locationView&&!locationScreen.classList.contains('hidden')&&!interaction&&!isBattleActive&&!travelling&&!wardrobeSession,
 refresh:()=>renderMap()
});const tools=document.createElement('nav');tools.className='quest-room-tools';tools.setAttribute('aria-label','Управление комнатой');
const rounds=isKlaraRoom()||markoHere(state.room)||state.mode==='patient'&&(['procedure','linen','ward406'].includes(state.room)||state.room==='B'&&E.markoStage(state));
const back=button(rounds?'До плану':'К карте',leaveRoomForMap);
if(state.mode==='trip'&&!interaction)window.PalataNightCall?.room(info,message,state.room);
if(isKlaraRoom())mountKlara(scene,message);
window.PalataKlaraProps?.room(scene,state);
if(!interaction&&markoHere(state.room)){
 if(state.room==='stairs')window.PalataReferral.stairs(scene,E.referral(state),()=>visitRehab('901'));
 else window.PalataMarko.room(scene,state.room,E.markoStage(state),safeStorageGet(nicknameKey())||'',meetMarko,()=>state.marko==='space'?leaveRoomForMap():renderMap(),state.markoWords,state.markoTestimony);
}
// Required answers must not remain hidden after an interaction advances.
if(interaction && info.querySelector('[data-choice],.scene-document-actions'))roomInfoCollapsed=false;
info.classList.toggle('is-collapsed',roomInfoCollapsed);
const expandedLabel=rounds?'Згорнути':'Свернуть описание';
const collapsedLabel=rounds?'Картка':state.room==='gym'?'Карта восстановления':'Описание и задания';
const toggle=button(roomInfoCollapsed?collapsedLabel:expandedLabel,()=>{const collapsed=info.classList.toggle('is-collapsed');roomInfoCollapsed=collapsed;toggle.textContent=collapsed?collapsedLabel:expandedLabel;toggle.setAttribute('aria-expanded',String(!collapsed));if(!collapsed)positionRoomPaper(scene,info);});toggle.setAttribute('aria-expanded',String(!roomInfoCollapsed));toggle.dataset.roomInfoToggle='true';
tools.append(back);
if(state.room==='nurse'&&state.mode==='trip'&&hasClaraVictory()){
 const archive=button('Архів рейдів',openRaidArchive);archive.dataset.quarantineRoomArchive='';tools.append(archive);
}
renderQuartermasterScene(scene,tools);renderWeaponFind(scene);tools.append(toggle);map.append(scene,info,tools);mountWorkbench(scene,info);positionRoomPaper(scene,info);}


function workbenchKeyboardContinuation(current,kind,{op,value},previousFocus){
 if(!current||!previousFocus)return null;
 if(kind==='inspection'&&op==='inspect')return current.querySelector('[data-work-op="select"][data-work-value="'+value+'"]');
 if(kind==='diagnostic'&&op==='inspect')return current.querySelector('[data-work-focus="test"]:not(:disabled)');
 if((kind==='diagnostic'||kind==='callRetest')&&op==='test')return current.querySelector('[data-work-focus="call-observation"]');
 if(kind==='callService'&&op==='inspectEvidence')return current.querySelector('[data-work-focus="service-evidence"]');
 if(kind!=='timeline'||current.dataset.timelineMap!=='true')return null;
 if(op==='place'){
  const peerSelector=previousFocus.startsWith('route:')?'.workbench-route-point':'.workbench-place-slip';
  const peers=[...current.querySelectorAll(peerSelector)];
  const position=peers.findIndex(control=>control.dataset.workFocus===previousFocus);
  return peers.slice(position+1).find(control=>!control.disabled)||peers.find(control=>!control.disabled)||
   current.querySelector('.workbench-read-reverse:not(:disabled), [data-work-focus="route-order"]');
 }
 if(op==='move')return [...current.querySelectorAll('[data-ordered-slip]')].find(row=>row.dataset.orderedSlip===value?.id);
 if(op==='remove')return [...current.querySelectorAll('.workbench-place-slip:not(:disabled)')].find(control=>control.dataset.workValue===value);
 return null;
}

function mountWorkbench(scene,info){
 const id=interaction,board=id&&E.workbench?.(state,id);
 if(!board||!window.PalataQuestWorkbench)return;
 if(board.kind==='bedmaking'||board.subjectId==='bed406')board.referenceImage=window.PalataFloorArt.resolve('ward406',state.mode).background;
 const host=document.createElement('div');host.className='quest-workbench-host';map.append(host);scene.inert=true;info.inert=true;const tools=map.querySelector('.quest-room-tools');if(tools)tools.inert=true;
 PalataQuestWorkbench.render(host,{board,feedback:workNotice,failed:workFailed,act:payload=>{
  const active=document.activeElement,focus=active?.dataset.workFocus;
  const keyboard=active?.matches(':focus-visible');
  const ok=dispatch({type:'work',id,op:payload.op,value:payload.value});
  if(ok&&!E.workbench(state,id)){
   interaction=null;
   const physical=window.PalataKlaraProps?.applies(state.room,state.mode,id);
   roomInfoCollapsed=isKlaraRoom()||physical;
   renderMap();
   if(physical){
    window.PalataKlaraProps.handoff(locationScreen.querySelector('.painted-room'),id,board,state.jobs.k2?.work?.returnRequired);
    return ok;
   }
   const effectId=id==='job:callReview'?'doctorReview':/^job:callRetest40[78]$/.test(id)?'call:ward'+id.slice(-3):id==='job:deliver'?'linen406':null;const outcome=(effectId&&locationScreen.querySelector('[data-world-effect="'+effectId+'"]'))||locationScreen.querySelector('.quest-receipt');if(outcome&&outcome.getClientRects().length){outcome.tabIndex=-1;outcome.focus({preventScroll:true});outcome.scrollIntoView({block:'nearest'});}else locationScreen.querySelector('[data-room-info-toggle]')?.focus({preventScroll:true});}
  else{
   if(!ok)renderMap();
   const current=locationScreen.querySelector('.quest-workbench');
   const restored=[...(current?.querySelectorAll('[data-work-focus]')||[])].find(e=>e.dataset.workFocus===focus&&!e.disabled);
   const continuation=ok&&keyboard&&!restored&&workbenchKeyboardContinuation(current,board.kind,payload,focus);
   if(continuation){
    // The replacement sheet restores its previous scroll first.
    queueMicrotask(()=>{if(continuation.isConnected)continuation.focus();});
   }else (restored||current?.querySelector('[data-work-heading]'))?.focus({preventScroll:true});
  }
  return ok;
 },close:()=>{workNotice='';interaction=null;renderMap();const candidates=[klaraReturnTarget,'[data-scene-action="'+id+'"]','[data-action="'+id+'"]','[data-room-info-toggle]'].flatMap(selector=>[...locationScreen.querySelectorAll(selector)]);candidates.find(e=>e.getClientRects().length&&!e.closest('[inert]'))?.focus({preventScroll:true});}});
}

async function travel(id){if(travelling||isBattleActive)return;const keyboard=document.activeElement?.matches('.quest-map-pin:focus-visible,[data-enter-room]:focus-visible');const points=E.routePoints(state,id);if(!points.length)return;travelling=true;const figure=map.querySelector('.quest-blueprint'),marker=document.createElement('span');marker.className='quest-traveller';marker.textContent='●';marker.setAttribute('aria-label','Движение персонажа');figure.append(marker);map.setAttribute('aria-busy','true');const keyframes=points.map(p=>({left:((p[0]-70)/1610*100)+'%',top:((p[1]-280)/850*100)+'%'}));try{if(marker.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){await marker.animate(keyframes,{duration:Math.max(700,Math.min(2400,points.length*230)),fill:'forwards',easing:'linear'}).finished;}}catch(_){}finally{travelling=false;map.setAttribute('aria-busy','false');}interaction=null;roomInfoCollapsed=initialRoomPaperCollapsed(id);locationView=true;if(dispatch({type:'move',room:id})&&!visitPatient(id)&&keyboard)focusRoomArrival();}

function renderWeaponFind(scene) {
 if(interaction||floor09Active())return;
 window.PalataWeaponFinds?.render(scene,state,stats.weaponFinds,(find,stage)=>{
  if(protectedSave||rewardRecoveryError||isBattleActive||travelling||wardrobeSession||interaction||!locationView)return;
  const result=actOnWeaponFind(find.id,state,stage);
  if(result.ok)renderMap();
  const message=result.ok
   ? (stage==='collect'?(result.weaponGranted?find.scene.received:'Ця зброя вже є у спорядженні.'):find.scene.clue)
   : result.error;
  if(message)showCustomToast(message);
 });
}
function renderWorkLocation(){
 const previous=locationScreen.querySelector('.quest-workbench'),id=previous?.dataset.workAction;
 const scroller=previous?.querySelector('.workbench-scroll'),active=previous?.contains(document.activeElement)?document.activeElement:null;
 const view=id&&id===interaction?{top:scroller?.scrollTop||0,briefOpen:previous.querySelector('.workbench-brief')?.open,focus:active?.dataset.workFocus,heading:active?.hasAttribute('data-work-heading'),summary:active?.matches('summary'),scrollFocused:active===scroller}:null;
 renderLocation();
 const current=locationScreen.querySelector('.quest-workbench');if(!view||current?.dataset.workAction!==id)return;
 const brief=current.querySelector('.workbench-brief');if(brief&&view.briefOpen!==undefined)brief.open=view.briefOpen;
 const target=view.focus?[...current.querySelectorAll('[data-work-focus]')].find(e=>e.dataset.workFocus===view.focus&&!e.disabled):view.heading?current.querySelector('[data-work-heading]'):view.summary?current.querySelector('.workbench-brief-summary'):view.scrollFocused?current.querySelector('.workbench-scroll'):null;
 target?.focus({preventScroll:true});const nextScroll=current.querySelector('.workbench-scroll');if(nextScroll)nextScroll.scrollTop=view.top;
}

function renderMap(){if(travelling)return;if(floor09Active()){renderFloor09();return;}if(locationView){renderWorkLocation();return;}const previousPlan=map.querySelector('.quest-blueprint-viewport'),planFocused=document.activeElement===previousPlan,mapTop=map.scrollTop;if(previousPlan?.getClientRects().length){planScrollLeft=previousPlan.scrollLeft;planScrollTop=previousPlan.scrollTop;}const planLeft=planScrollLeft,planTop=planScrollTop;if(!locationScreen.classList.contains('hidden')){mapHome.append(map);locationScreen.classList.add('hidden');byId('map-modal').classList.remove('hidden');window.PalataCompactUI?.setMapView('plan');}map.classList.remove('quest-location');byId('map-title-text').textContent='10-Й ЭТАЖ';byId('map-floors-view').classList.remove('hidden');byId('map-single-floor-view').classList.add('hidden');map.replaceChildren();const status=document.createElement('h3');status.textContent=`${state.mode==='trip'?'Трип':'Пациент'} · ${E.rooms[state.room][1]}`;map.append(status);const note=document.createElement('p');note.textContent=(state.allSectionsUnlocked?'Все секции открыты отдельной кнопкой. ':'')+(state.mode==='patient'?'Пациент: штриховки нет, все секции доступны. ':'Трип: B '+(E.accessible(state,'B')?'открыта':'закрыта: требуется осмотреть переход A/B')+'; C '+(E.accessible(state,'C')?'открыта':'закрыта: требуется проверить замок B/C')+'. ')+(E.referral(state)?'Спуск у 901 за направленням. Трип: ':'Пациент: A–B–C, без спуска. Трип: ')+['A','B','C'].filter(x=>E.accessible({...state,mode:'trip'},x)).join('–')+'. '+(callPhase()==='known'?'Червона кнопка у 404 змінює стан. ':'')+'Серебро: '+stats.silver+' · Таблетки: '+stats.pills+(state.materials?' · Архив старых тестовых материалов: '+state.materials:'')+'.';map.append(note);const figure=document.createElement('figure');figure.className='quest-blueprint';figure.setAttribute('aria-label','План десятого этажа редакции 04 с интерактивными точками');
const img=document.createElement('img');img.src='quest-plan.svg';img.alt='Общий план Пациента и Трипа: секции A, B, C; палаты 404–408, медпункт, процедурная, кабинет врача и лестница.';img.className='quest-blueprint-image';figure.append(img);renderQuartermasterPlan(figure);
for(const [id,spec] of Object.entries(E.mapLabels)){const [l,t,r,b]=spec.box;const label=document.createElement('span');label.className='quest-plan-label';label.dataset.labelRoom=id;label.lang='ru';label.textContent=spec.text;label.title=spec.full;label.setAttribute('aria-label',spec.full);label.style.left=((l-70)/1610*100)+'%';label.style.top=((t-280)/850*100)+'%';label.style.width=((r-l)/1610*100)+'%';label.style.height=((b-t)/850*100)+'%';figure.append(label);}const origin=document.createElement('span');origin.className='quest-plan-origin-mask';origin.setAttribute('aria-hidden','true');figure.append(origin);
for(const sec of ['B','C'])if(!E.accessible(state,sec)){const shade=document.createElement('div');shade.className='quest-locked-zone';shade.dataset.section=sec;shade.style.clipPath='polygon('+E.sectionPolygons[sec].map(p=>((p[0]-70)/1610*100)+'% '+((p[1]-280)/850*100)+'%').join(',')+')';shade.setAttribute('aria-label','Секция '+sec+' закрыта');figure.append(shade);}
const reachable=E.destinations(state),guidance=markoGuide()||earlyStoryGuide()||(focusQuest?guideFor(focusQuest):null),target=guidance?.room||focusRoom;

for(const [id,point] of Object.entries(E.pins)){
 if(!roomShownOnMap(id))continue;
 const current=id===state.room,locked=!E.roomAvailable(state,id),available=reachable.includes(id);
 const label=locked?'×':id==='A'||id==='B'||id==='C'?id:id.startsWith('ward')?id.slice(4):id==='stairs'?'↓':'•';
 const pin=button('',()=>selectRoomDoor(id),false);pin.innerHTML=doorIcon;pin.dataset.room=id;
 pin.className='quest-map-pin'+(current?' is-current':locked?' is-locked':available?' is-reachable':' is-distant');
 if(id===target){pin.classList.add('is-target');pin.dataset.goalName=E.rooms[id][1];pin.setAttribute('aria-description','Цель задания');}pin.style.left=((point[0]-70)/1610*100)+'%';pin.style.top=((point[1]-280)/850*100)+'%';
 pin.title=E.rooms[id][1]+(current?' · вы тут':locked&&id==='doctor'&&E.doctorAway(state)?' · '+doctorClosed:locked?' · секция закрыта в Трипе':available?' · перейти':' · сначала перейдите в коридор');
 const outcomes=window.PalataQuestStateView?.forRoom(E,state,id)||[];if(outcomes.length){const outcome=outcomes[0],mark=document.createElement('span');mark.className='quest-map-outcome';mark.dataset.roomOutcome=outcome.id;mark.dataset.outcomeStatus=outcome.status;mark.setAttribute('aria-hidden','true');mark.textContent=outcome.mark;pin.append(mark);pin.title+=' · '+outcomes.map(item=>item.label).join('; ');}
 pin.setAttribute('aria-label',pin.title);if(current)pin.setAttribute('aria-current','location');figure.append(pin);
}
for(const [sec,x] of [['A',16],['B',49],['C',81]]){const label=document.createElement('span');label.className='plan-section-caption';label.textContent='СЕКЦИЯ '+sec;label.style.left=x+'%';figure.append(label);}const planViewport=document.createElement('div');planViewport.className='quest-blueprint-viewport';planViewport.setAttribute('role','region');planViewport.setAttribute('aria-label','План этажа · прокрутка по горизонтали и вертикали');planViewport.tabIndex=0;planViewport.addEventListener('scroll',()=>{if(planViewport.getClientRects().length){planScrollLeft=planViewport.scrollLeft;planScrollTop=planViewport.scrollTop;}},{passive:true});planViewport.append(figure);map.append(planViewport);planViewport.scrollLeft=planLeft;planViewport.scrollTop=planTop;if(planFocused)planViewport.focus({preventScroll:true});const legend=document.createElement('p');legend.className='quest-map-legend';const sidebar=document.createElement('aside');sidebar.className='quest-map-sidebar';sidebar.setAttribute('aria-label','Действия и подсказка карты');sidebar.tabIndex=0;const names=document.createElement('p');names.className='quest-room-key';names.textContent='КОМНАТЫ\n'+Object.entries(E.mapLabels).filter(([id])=>roomShownOnMap(id)).map(([,x])=>x.text+' — '+x.full).join('\n');sidebar.append(legend);renderRoomDescriptions(sidebar);map.append(sidebar);
const heading=document.createElement('h4');heading.textContent='Дії в цій кімнаті';sidebar.append(heading);const acts=document.createElement('div');acts.className='quest-actions';for(const a of isKlaraRoom()?[]:E.actions(state)){const b=button(a.label,()=>beginAction(a.id));b.dataset.action=a.id;acts.append(b);}acts.append(button('Увійти до кімнати',()=>{
 if(markoHere(state.room)||hasKlaraStation(state.room)||quartermaster&&isQuartermasterRoom(state.room)){openRoom(state.room);return;}
 locationView=true;renderMap();
}));if(state.room==='collector'){const p=document.createElement('p');const seconds=Math.max(0,Math.ceil((state.collectorAt+60000-Date.now())/1000));p.textContent='Сборщик: 15 серебра и 1 таблетка за выдачу. '+(seconds?'До следующего сбора: '+seconds+' с. Обновите карту.':'Нажмите «Получить припасы сборщика».')+' Частота — тестовая: раз в минуту, без накопления.';acts.append(p);}if(!acts.children.length)acts.textContent=state.room==='ward404'?'Закройте карту и нажмите красный переключатель в палате 404.':'Нет новых действий. Журнал подскажет следующий шаг.';sidebar.append(acts,button('Відкрити завдання',openTasks));const history=document.createElement('p');history.className='quest-note';history.setAttribute('role','status');history.textContent=notice+(guidance?guidance.text+' '+E.directions(state,guidance.room):focusRoom?E.directions(state,focusRoom):(navigation?navigation.mapHint(E,state):E.mapHint(state)));sidebar.append(history,names);if(guidance)switchHint(sidebar,guidance);if(selectedRoom)showRoomPreview(selectedRoom);map.scrollTop=mapTop;window.PalataCompactUI?.mapRendered();window.PalataMapNavigation?.render(map,{floor:10,mode:state.mode,rooms:E.rooms,current:state.room});}
function scheduleCollector(){clearTimeout(collectorWake);const remaining=state.collectorAt+60000-Date.now();if(remaining>0)collectorWake=setTimeout(()=>{if(state.room==='collector'&&!interaction&&!travelling&&!isBattleActive)renderMap();},remaining);}
const trailInvite=byId('room-trail-invite');
function trailDestination(){
 if(protectedSave||rewardRecoveryError||floor09Active()||isBattleActive||state.bookmarkedJob
   ||!['ward404','A','collector'].includes(state.room)||state.flags.unlockB)return null;
 if(state.mode==='trip'){
  if(!state.flags.doorKnown||!state.flags.reserveKnown)return null;
  return state.flags.tripHandle?'A':'collector';
 }
 if(!state.flags.doorKnown)return 'A';
 return state.flags.reserveKnown?null:'collector';
}
function updateTrailInvite(){
 const hud=trailInvite?.closest?.('.hospital-hud');
 if(!hud)return;
 const destination=trailDestination();
 trailInvite.hidden=!destination;
 hud.dataset.firstTrail=String(Boolean(destination));
 hud.dataset.switchClue=String(!destination&&state.room==='ward404'&&state.mode==='patient'&&!floor09Active()
  &&state.flags.doorKnown&&state.flags.reserveKnown&&!state.flags.unlockB&&!isBattleActive&&!state.bookmarkedJob);
 if(!destination)return;
 const cabinet=destination==='collector';
 trailInvite.querySelector('.trail-place').textContent=cabinet?'ОРДИНАТОРСКАЯ':'КОРИДОР A';
 trailInvite.querySelector('.trail-verb').textContent=state.mode==='trip'?(cabinet?'Забрать рукоять':'Открыть секцию B')
  :cabinet?'Найти рукоять':state.room==='A'?'Проверить дверь':'Пойти по следам';
}
trailInvite?.addEventListener('click',async()=>{
 const destination=trailDestination();
 if(!destination||travelling||trailInvite.disabled)return;
 trailInvite.disabled=true;
 try{
  toggleMapModal(true);
  if(byId('map-modal').classList.contains('hidden'))return;
  if(state.room!==destination)await travel(destination);
  if(state.room===destination&&(!byId('map-modal').classList.contains('hidden')||!locationScreen.classList.contains('hidden')))
   beginC1Inspection(c1ActionInRoom());
 }finally{trailInvite.disabled=false;}
});
function refresh(){
 if(state.lower?.active){
  clearTimeout(collectorWake);
  sync();
  saveGameProgress();
  if(!byId('lower-screen').open)lowerGame.render();
  return;
 }
 sync();originalUpdate();save();
 updateTrailInvite();
 byId('current-location-name').textContent=currentRoom.name;
 byId('current-location-desc').textContent=floor09Active()?currentRoom.desc:(state.mode==='trip'?'Трип':'Пациент')+' · секция '+E.rooms[state.room][0];
 const b=document.querySelector('.room-trip-switch'), trip=state.mode==='trip', label=trip?'Вийти з Трипу':callPhase()==='known'?'Повернутись у Трип':callPhase()==='ringing'?'Відповісти посту':'Викликати сестру';
 b.disabled=false;b.setAttribute('aria-pressed',String(trip));b.setAttribute('aria-label',label);
 b.querySelector('.room-action-label').textContent=label;b.dataset.mode=state.mode;
 document.querySelector('.hospital-hud').dataset.roomMode=state.mode;
 // Prepare the same landing for the ward door and the stair scene before hover.
 const landing=window.PalataFloorArt.resolve('stairs',state.mode,state.flags.exit).background;
 if(directory.dataset.landing!==landing){
  directory.dataset.mode=state.mode;
  directory.dataset.landing=landing;
  directory.querySelector('.directory-landing').style.backgroundImage='url("'+landing+'")';
 }
 if(floor09Active()){clearTimeout(collectorWake);renderFloor09();return;}
 floor09Screen.classList.add('hidden');
 renderTasks();renderMap();scheduleCollector();
}
function claraQuarantineBlock(){
 if(!hasClaraVictory())return 'Спершу переможіть Клару у звичайному рейді.';
 if(!modelReady||protectedSave||rewardRecoveryError||!profileWritesAllowed())return 'Спершу відновіть актуальне збереження.';
 if(isBattleActive||state.battle)return 'Спершу завершіть поточний рейд.';
 if(travelling||wardrobeSession)return 'Завершіть перехід або примірку.';
 if(floor09Active()||!E.actions(state).some(action=>action.id==='boss:nurse'))
  return 'Для початку випробування зайдіть до медпункту Клари в Трипі на 10-му поверсі.';
 return '';
}
function dispatch(event){
 if(event.type==='unlockAll')return false;
 const workHasSurface=()=>event.type==='work'&&!!locationScreen.querySelector('.quest-workbench');
 const deny=message=>{if(event.type==='work'){workNotice=message;workFailed=true;}if(!workHasSurface())showCustomToast(message);return false;};
 if(typeof profileWritesAllowed==='function'&&!profileWritesAllowed())return deny('Загрузите актуальную игровую сессию; сохранение не изменено.');
 if(event.quarantine===true){
  if(event.type!=='action'||event.id!=='boss:nurse')return false;
  const reason=claraQuarantineBlock();
  if(reason)return deny(reason);
 }
 if(travelling)return deny('Дождитесь прибытия.');
 if(state.lower?.active)return false;
 if(floor09Active())return deny('Зараз ви на дев’ятому поверсі.');
 if(!modelReady&&event.type==='action'&&event.id?.startsWith('boss:'))return deny('Не удалось загрузить актуальные файлы боя. Обновите страницу.');
 if(isBattleActive&&event.type!=='battleEnd')return deny('Завершите рейд.');
 if(event.type==='action'&&event.id==='descend')return enterFloor09(event);
 const economic=(event.type==='action'||event.type==='interact'||event.type==='work')&&(event.id==='collect'||/^(accept:|claim:|job:)/.test(event.id));
 if(economic&&(protectedSave||rewardRecoveryError||pendingQuestReward&&!saveGameProgress()))return deny('Действие приостановлено: сначала восстановите сохранение предметов и награды.');
 // Consumers require the actual inventory item as well as quest progress.
 const needed=event.id==='job:deliver'?['linen']:event.id==='job:laundry'?['dirtyLinen']:event.id==='job:difference'?['baseline']:event.id?.startsWith('claim:')?E.requiredCargo[event.id.slice(6)]:[];
 if(economic&&needed?.some(id=>!inventory.some(x=>x.questCargo===id&&x.count>0)))return deny('Нужного предмета нет в инвентаре. Получите его в указанной комнате.');
 const before=economic?{state:JSON.parse(JSON.stringify(state)),stats:JSON.parse(JSON.stringify(stats)),inventory:JSON.parse(JSON.stringify(inventory))}:null;
 let reachedLevels=[];
 // Inspecting a door is read-only. Validate the move again on Start and
 // publish it together with the fight, never while the sheet is open.
 let target=state;
 if(event.dossierRoom){
  if(!canViewCase(event.dossierRoom)||event.id!=='boss:'+event.dossierRoom)return deny('Зустріч зараз недоступна.');
  target=structuredClone(state);
  if(target.room!==event.dossierRoom){
   const move=E.apply(target,{type:'move',room:event.dossierRoom});
   if(!move.ok)return deny(move.message);
  }
 }
 const result=E.apply(target,event);
 if(result.ok)state=target;
 if(event.type==='work'){workNotice=result.message||'';workFailed=!result.ok;}
 if(result.ok){
  if(economic){
   syncCargo();
   if(result.reward?.kind==='collector')for(const [currency,amount] of Object.entries(collectorPayout))stats[currency]+=amount;
   if(result.reward?.kind==='job'){
    stats.silver+=result.reward.silver;reachedLevels=addExperience(result.reward.exp,false);
    if(result.reward.medical)addMedicalItemToInventory(MEDICAL_ITEMS[result.reward.medical]);
   }
   state.transaction++;if(event.type!=='work'||result.completed)state.lastReceipt=result.message;
   const receipt=result.reward?.kind==='collector'?result.reward:{kind:'quest',id:'transaction:'+state.transaction};
   // Write the complete result before any profile/progress write. Recovery applies
   // the snapshot, never repeats addExperience or adds the items a second time.
   if(!safeStorageSet(rewardKey,JSON.stringify({version:2,owner:raidArchiveOwnerId,receipt,stats,inventory,progress:state}))){
    state=before.state;Object.assign(stats,before.stats);inventory=before.inventory;return deny('Не удалось сохранить: предметы и награда не изменены. Повторите действие.');
   }
   pendingQuestReward=receipt;
  }
  save();refresh();
  reachedLevels.forEach(showLevelNotice);
  if(event.type==='action'&&event.id.startsWith('boss:')){originalFight(state.battle,event.quarantine===true);
   if(isBattleActive && locationView){
    locationView=false;
    renderMap();
    byId('map-modal').classList.add('hidden');
   }
   save();if(!isBattleActive){state.battle=null;save();refresh();}}
 }
 if(result.ok&&event.type==='interact'&&isC1Inspection(event.id))return true;
 // Keep the view clear of location notices when hands-on work is available.
 if(result.ok&&event.type==='move'&&locationView&&(hasKlaraStation(event.room)||markoHere(event.room)))return true;
 if(result.ok&&event.type==='move'&&event.room==='nurse'&&state.mode==='patient'&&locationView&&result.message===E.rooms.nurse[1])return true;
 if(result.ok&&locationView&&(event.id==='job:laundry'||event.id==='job:pickupLinen'))return true;
 if(result.ok&&event.type==='move'&&event.room==='ward404'&&callPhase()==='ringing')return true;
 if(result.ok&&event.type==='switch'){
  window.PalataNightCall?.transition(state,event.story===true);
  return true;
 }
 if(result.ok&&event.type==='battleEnd'&&event.victory)return true;
 if(result.ok&&event.type==='action'&&event.id.startsWith('boss:')&&isBattleActive)return true;
 if(result.ok&&event.type==='move'&&locationView&&state.mode==='trip'&&['nurse','doctor'].includes(state.room))return true;
 // The signed slip already displays acceptance or the actual hand-in reward.
 if(result.ok&&isKlaraRoom()&&event.type==='action'&&/^(accept|claim):k[123]$/.test(event.id))return true;
 if(event.type!=='work'||!locationView){const accepted=result.ok&&event.type==='action'&&event.id?.startsWith('accept:');showCustomToast(accepted?'Поручение принято: '+E.jobs[event.id.slice(7)].title+'. Подробности — в журнале и рабочем листе.':result.message);}return result.ok;
}

updateUI=refresh;
openTasks=function(section){if(travelling)return false;if(floor09Active()){renderFloor09();return true;}if(closeOtherModals(['tasks-modal'])===false)return false;if(dossierId)closeDossier(false);
 const pinned=state.bookmarkedJob;
 if(section==='nurse'){
  tab='nurse';
  taskMode='patient';
  journal.openBookmarked(null);
 }else if(pinned){
  tab=E.jobs[pinned].giver;
  taskMode=pinned==='d3'?guideFor(pinned).mode:'patient';
  focusQuest=pinned;
  journal.openBookmarked(pinned);
 }else taskMode=state.mode;
 renderTasks();byId('tasks-modal').classList.remove('hidden');return true;};
// Only the painted ward door opens the directory. Journal links, the trail and
// the HUD already have destinations on the plan and must not lose their target.
const directory=byId('floor-directory'),mapModal=byId('map-modal');
const ninthFloor=directory.querySelector('[data-floor="9"]');
const floorList=byId('floor-list'),floorSlider=directory.querySelector('.directory-slider');
const floorNote=byId('floor-directory-note');
// The quest checkpoint owns the lower-floor ledger. The existing write-ahead
// reward journal commits the full ledger, receipt, character and report together.
function applyCollectionStats(){
 const bonus=PalataLowerCatalog.bonuses(state.lower?.ledger);
 globalThis.PalataCollectionBonus=Object.freeze(bonus);
 for(const [limit,current,key] of [['maxHp','hp','collectionMaxHp'],['maxEnergy','energy','collectionMaxEnergy']]){
  const base=Math.max(1,stats[limit]-(stats[key]||0));
  stats[limit]=base+bonus[limit];
  stats[current]=Math.min(stats[current],stats[limit]);
  if(bonus[limit])stats[key]=bonus[limit];else delete stats[key];
 }
 recalculateEquipmentStats();
}
function lowerBlock(floor){
 if(!lowerGame||protectedSave||rewardRecoveryError||!modelReady||!profileWritesAllowed())return 'Потрібне актуальне збереження.';
 if(isBattleActive||travelling||wardrobeSession||floor09Active())return 'Завершіть поточну дію.';
 if(floor.id==='8'&&Diagnostics?.directoryBlocked(state))return 'Заберіть направлення в 901 у режимі «Пацієнт».';
 if(floor.id==='8')return state.floor09?.clears.duo?'':'Потрібна перемога в 912';
 return state.lower?.routes[Number(floor.id)+1]?.steps.complete?'':'Перевірте сходи поверхом вище.';
}
function commitLower(progress,mode,settle){
 if(protectedSave||rewardRecoveryError||!profileWritesAllowed()||!modelReady||!state.floor09?.clears.duo||
    floor09Active()||isBattleActive||!PalataLowerProgress.valid(progress,mode))return false;
 if((pendingQuestReward||pendingBattleReward||pendingStaffReward||readWeaponTransaction())&&!saveGameProgress())return false;
 const next={...state,mode,lower:progress,diagnostic:'sealed'};
 if(mode==='trip'&&state.mode!==mode)next.trip++;
 if(settle && (progress.lastReport?.battleId!==state.lower?.battle?.id||progress.settled!==state.lower.settled+1))return false;
 if(!settle||progress.lastReport.outcome!=='victory'){
  if(!safeStorageSet(key,JSON.stringify(next)))return false;
  const changed=state.mode!==mode;
  state=next;
  if(changed){sync();originalUpdate();}
  return true;
 }
 const snapshot=structuredClone(stats), prior=state, bonus=globalThis.PalataCollectionBonus;
 const receipt={kind:'quest',id:'transaction:'+(++next.transaction)};
 const {exp,silver}=progress.lastReport.payout;
 const levels=addExperience(exp,false);
 stats.silver+=silver;
 stats.bossesKilled++;
 stats.enemiesKilled++;
 state=next;
 applyCollectionStats();
 if(!safeStorageSet(rewardKey,JSON.stringify({version:2,owner:raidArchiveOwnerId,receipt,stats,inventory,progress:next}))){
  state=prior;
  stats=snapshot;
  globalThis.PalataCollectionBonus=bonus;
  return false;
 }
 pendingQuestReward=receipt;
 saveGameProgress();
 levels.forEach(showLevelNotice);
 return true;
}
const lowerGame=globalThis.PalataLowerGame?.create({
 story:()=>Diagnostics.context(state),state:()=>state.lower,mode:()=>state.mode,owner:raidArchiveOwnerId,player:()=>playerName,
 commit:commitLower,archive:saveRaidArchiveResult,
 options:()=>({id:globalThis.crypto?.randomUUID?.()||String(Date.now()),now:Date.now(),
  hp:stats.maxHp,maxHp:stats.maxHp,armor:stats.armor,profile:getCombatWeaponStats()}),
 arrive(){hideDirectory();closeOtherModals([]);locationView=false;interaction=null;clearTimeout(collectorWake);},
 up(){refresh();toggleMapModal(true,'floors');}
});
if(lowerGame&&!protectedSave&&!rewardRecoveryError){
 applyCollectionStats();
 const trophies=byId('lower-trophies');
 trophies.hidden=false;
 trophies.onclick=()=>lowerGame.album();
}
// Unreleased floors remain inert and outside the keyboard sequence.

for(let level=8;level>=1;level--){
 const plate=document.createElement('button');
 plate.type='button';
 const lower=globalThis.PalataLowerRoute?.floors[level];
 if(!lower)plate.tabIndex=-1;
 plate.dataset.floor=String(level);
 plate.className=lower?'directory-lower':'directory-vacant';
 plate.setAttribute('aria-disabled','true');
 plate.innerHTML='<span class="directory-number">'+level+'<small>Поверх</small></span>'+
  '<span class="directory-copy"><strong>Недоступний</strong></span>';
 if(lower){
  plate.querySelector('strong').textContent=lower.name;
  plate.querySelector('.directory-copy').append(document.createElement('span'));
  plate.setAttribute('aria-describedby','floor-directory-note');
  plate.addEventListener('click',()=>{
   if(directory.hidden||mapModal.classList.contains('hidden')||state.lower?.active)return;
   const reason=lowerBlock(lower);
   if(reason)floorNote.textContent=reason;
   else if(!lowerGame.enter(lower.id))floorNote.textContent='Не вдалося зберегти перехід. Ви залишилися на місці.';
  });
 }else plate.addEventListener('click',()=>{floorNote.textContent='Поверх '+level+' поки недоступний.';});
 floorList.append(plate);
}
// Each stop aligns two whole plates. The native range, wheel, keyboard and
// touch scrolling share one position, including when the shell is rescaled.
floorSlider.max=String(floorList.children.length-2);
function syncFloorSlider(){
 const extent=floorList.scrollHeight-floorList.clientHeight;
 if(extent<=0)return;
 const progress=Math.max(0,Math.min(1,floorList.scrollTop/extent));
 const index=Math.round(progress*floorSlider.max);
 floorSlider.value=String(index);
 const upper=floorList.children[index],lower=floorList.children[index+1];
 floorSlider.setAttribute('aria-valuetext','Поверхи '+upper.dataset.floor+' і '+lower.dataset.floor);
 const landing=[upper,lower].find(p=>p.classList.contains('directory-lower'));
 const floor=landing && PalataLowerRoute.floors[landing.dataset.floor];
 const message=floor ? lowerBlock(floor)||('Перемикач стану в холі '+floor.start+'.')
   :upper.classList.contains('directory-vacant')?'Нижчі поверхи поки недоступні.':floorNote.dataset.route;
 if(floorNote.textContent!==message)floorNote.textContent=message;
}
floorList.addEventListener('scroll',syncFloorSlider,{passive:true});
floorSlider.addEventListener('input',()=>{
 floorList.scrollTop=(floorList.scrollHeight-floorList.clientHeight)*floorSlider.value/floorSlider.max;
 syncFloorSlider();
});
function hideDirectory(){
 directory.hidden=true;
 mapModal.removeAttribute('aria-labelledby');
}
function descentBlock(){
 if(protectedSave||rewardRecoveryError||!modelReady||!floor09Ready()||!profileWritesAllowed())
  return 'Для переходу потрібне актуальне збереження. Оновіть гру.';
 if(E.referral(state))return '';
 if(!state.flags.exit){
  if(!state.allSectionsUnlocked){
   if(!state.flags.unlockB)return 'На 10-му поверсі відкрийте прохід A/B у Трипі.';
   if(!state.flags.unlockC)return 'У Трипі відкрийте прохід B/C. Сходи в кінці секції C.';
  }
  if(!state.flags.doctorWon)return 'Переможіть Лікаря у Трипі, щоб відкрити сходи секції C.';
  if(!state.flags.route)return 'У режимі «Пацієнт» пройдіть секції A, B і C та огляньте сходи.';
  return 'У Трипі перевірте замок на сходах секції C десятого поверху.';
 }
 if(state.mode!=='trip')return 'Спуск лише у Трипі. Натисніть червону кнопку в палаті 404.';
 if(state.room!=='stairs'&&!E.destinations(state).includes('stairs'))return 'До сходів немає проходу. Перевірте двері секції C.';
 return '';
}
function renderDirectory(){
 for(const plate of floorList.querySelectorAll('.directory-lower')){
  const floor=PalataLowerRoute.floors[plate.dataset.floor];
  const blocked=lowerBlock(floor);
  plate.style.setProperty('--photo','url("'+floor.directory[state.mode]+'")');
  plate.setAttribute('aria-disabled',String(!!blocked));
  plate.querySelector('.directory-copy span').textContent=blocked||('Спуститися до '+floor.start);
 }
 const reason=descentBlock();
 directory.querySelector('.directory-mode').textContent=state.mode==='trip'?'Трип':'Пацієнт';
 ninthFloor.setAttribute('aria-disabled',String(!!reason));
 ninthFloor.querySelector('[data-floor-status]').textContent=!reason?(E.referral(state)?'За направленням · 901':'Спуститися до 901'):
  state.mode==='patient'?'Спуск лише у Трипі':'Спуск зачинено';
 floorNote.dataset.route=reason||(E.referral(state)?window.PalataMarko.note(state.marko):
  'Сходи секції C відкриті. Повернутися можна через майданчик 901.');
 floorNote.textContent=floorNote.dataset.route;
}
directory.querySelector('[data-floor-close]').addEventListener('click',()=>toggleMapModal(false));
directory.querySelector('[data-floor="10"]').addEventListener('click',()=>{
 toggleMapModal(true);
 map.querySelector('.quest-blueprint-viewport')?.focus({preventScroll:true});
});
ninthFloor.addEventListener('click',()=>{
 if(directory.hidden||mapModal.classList.contains('hidden')||floor09Active()||travelling||isBattleActive||wardrobeSession)return;
 if(descentBlock()){
  renderDirectory();
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
   directory.querySelector('.directory-slip').animate([{translate:'0 -4px'},{translate:'0 0'}],{duration:260});
  return;
 }
 // Stage the walk on a copy. Commit both legs together so a failed descent
 // never leaves the player at the stairs or announces an intermediate stop.
 const departure=JSON.parse(JSON.stringify(state));
 if(departure.room!=='stairs'){
  const walk=E.apply(departure,{type:'move',room:'stairs'});
  if(!walk.ok)return floor09Feedback(walk.message);
 }
 if(enterFloor09({type:'action',id:'descend'},departure))hideDirectory();
});
toggleMapModal=function(show,view='plan'){
 if(floor09Active()){if(show)renderFloor09();return;}
 if(travelling){showCustomToast('Дождитесь прибытия.');return;}
 if(show){
  interaction=null;locationView=false;
  if(isBattleActive){reopenNurseBattle();return;}
  if(closeOtherModals(['map-modal'])===false)return;
  if(view!=='floors'){
   hideDirectory();
   renderMap();
   window.PalataCompactUI?.setMapView('plan');
  }else{
   directory.hidden=false;
   mapModal.setAttribute('aria-labelledby','floor-directory-title');
   renderDirectory();
  }
 }else hideDirectory();
 mapModal.classList.toggle('hidden',!show);
 if(!show&&callPhase()==='ringing'&&!locationView)return showWardSwitch();
 if(show&&!directory.hidden){
  floorList.scrollTop=0;
  syncFloorSlider();
 }
 if(show&&directory.hidden)centerGuidedTarget();
};
showFloorsList=()=>toggleMapModal(true,'floors');openFloorMap=()=>toggleMapModal(true);handleLocationClick=()=>toggleMapModal(true);openMedicalHub=()=>toggleMapModal(true);handleNodeClick=()=>toggleMapModal(true);
// Legacy medical navigation cannot teleport the prototype's authoritative position.
selectRoom=()=>toggleMapModal(true);
openProcedureRoom=function(){
 if(state.mode!=='patient'||state.room!=='procedure'||isBattleActive||travelling)return toggleMapModal(true);
 if(closeOtherModals(['procedure-room-modal'])===false)return false;
 // Reuse the existing medicine shop in the actual room, without legacy teleport.
 locationView=true;renderMap();
 const modal=byId('procedure-room-modal');
 // This adapter owns mode changes, so its legacy madness medicine is unusable.
 // Keep saved pills intact and explain the disabled purchase instead of selling it.
 const modePills=modal.querySelector('[onclick^="buyMedicalItem(\'madness_pills\'"]');
 if(modePills){const description=modePills.previousElementSibling?.lastElementChild;modePills.disabled=true;if(description){description.id='procedure-mode-note';description.setAttribute('role','status');description.textContent='У цій версії режим змінюється червоним перемикачем.';modePills.setAttribute('aria-describedby',description.id);}}
 modal.style.setProperty('z-index','850','important');modal.classList.remove('hidden');return true;
};
startBossFight=function(boss){if(isBattleActive){reopenNurseBattle();return;}dispatch({type:'action',id:'boss:'+boss});};
function canViewCase(id){
 return ['nurse','doctor'].includes(id)&&modelReady&&!floor09Active()&&!state.markoVisit&&state.mode==='trip'
  &&!travelling&&!wardrobeSession&&!isBattleActive&&!state.battle&&E.roomAvailable(state,id)
  &&(state.room===id||E.destinations(state).includes(id))
  &&E.actions({...state,room:id}).some(a=>a.id==='boss:'+id);
}
openBossDossier=function(id){
 if(!canViewCase(id)){showCustomToast('Зустріч доступна у Трипі після відкриття секції.');return false;}
 return window.PalataEncounterSheet.tenth(id,
  ()=>dispatch({type:'action',id:'boss:'+id,dossierRoom:id}),
  locationView?null:()=>{if(canViewCase(id))openRoom(id,true);});
};
handleVictory=function(){const active=isBattleActive,battle=currentBattleSession?.id;originalVictory();if(active&&lastBattleResult?.battleId===battle&&state.battle)dispatch({type:'battleEnd',victory:true});};
recordUnrewardedRaid=function(){const result=originalUnrewarded.apply(this,arguments);if(state.battle){E.apply(state,{type:'battleEnd',victory:false});save();sync();}return result;};
const consume=consumeMedicalItem;consumeMedicalItem=function(item){if(item?.effectType==='madness'){showCustomToast('Используйте красный переключатель режима.');return false;}return consume(item);};devSetMadness=()=>showCustomToast('Используйте красный переключатель режима.');
// Replace only this page's listener so the shared room-scene code stays untouched.
const oldButton=document.querySelector('.room-trip-switch'),newButton=oldButton.cloneNode(true);oldButton.replaceWith(newButton);newButton.addEventListener('click',()=>switchMode(true));
function switchMode(fromRoom=false,story=false){
 if(floor09Active())return false;
 if(isBattleActive){showCustomToast('Сначала завершите рейд.');return;}
 if(travelling){showCustomToast('Дождитесь прибытия.');return;}
 if(wardrobeSession){showCustomToast('Сначала примените или отмените примерку.');return;}
 if(fromRoom===true){
  if(closeOtherModals([])===false)return;
  // The wall switch changes mode directly; refreshing a saved location must
  // not reopen its location screen or the map as a side effect.
  locationView=false;locationScreen.classList.add('hidden');mapHome.append(map);
 }
 interaction=null;
 if(!story&&callPhase()!=='known')return answerWardCall();
 if(story&&callPhase()!=='ringing')return;
 if(dispatch({type:'switch',story})){taskMode=state.mode;setPaperDollView(state.mode==='trip'?'combat':'patient');refresh();}
}

const priorRoom=window.PalataRoom;window.PalataRoom=Object.freeze({...priorRoom,toggleTrip:()=>newButton.click()});
tasks.addEventListener('click',e=>{if(e.target.dataset.taskMode){taskMode=e.target.dataset.taskMode;renderTasks();}if(e.target.dataset.questTab){tab=e.target.dataset.questTab;renderTasks();}});
document.querySelectorAll('[data-nav-modal="tasks-modal"]').forEach(b=>{b.setAttribute('aria-label','Задания');b.querySelector('span').textContent='Задания';});const taskLabel=document.querySelector('.hud-task span');if(taskLabel)taskLabel.textContent='Задания';

// Restore durable progress, not a transient room or arena overlay. The saved
// location still belongs to the quest; a live raid continues minimized.
if(!protectedSave&&state.floor09Report)saveRaidArchiveResult(state.floor09Report);
if(!protectedSave&&state.lower?.lastReport)saveRaidArchiveResult(state.lower.lastReport);
resumeRaid(raw?.raid);if(isBattleActive)minimizeNurseBattle();save();refresh();
if(callPhase()==='ringing'&&state.room==='ward404'&&!markoHere('ward404'))answerWardCall();
window.PalataQuestPrototype=Object.freeze({
 snapshot:()=>JSON.parse(JSON.stringify(state)),
 claraQuarantineBlock,
 startClaraQuarantine:()=>dispatch({type:'action',id:'boss:nurse',quarantine:true}),
 canChooseSpecialization:()=>modelReady&&!protectedSave&&!rewardRecoveryError&&!travelling&&!isBattleActive&&state.room==='ward404',
 prepareSpecializationRaid,
 saveSpecializationRaid(){
  if(!prepareSpecializationRaid())return false;
  const previous=state.raid;
  if(save())return true;
  state.raid=previous;
  return false;
 }
});
})();
