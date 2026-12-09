'use strict';
const {test}=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

// Reuse the existing actual-script VM fixture without registering its test suite.
// That fixture controls timeout timestamps; intervals are driven explicitly below
// at their real3.5s cadence. Browser checkpoint integration is tested separately.
const fixture=fs.readFileSync(path.join(__dirname,'game-logic.test.cjs'),'utf8');
const end=fixture.indexOf('\ntest(');
a.ok(end>0,'The shared game fixture must precede its test registrations');
const host={require,__dirname,console,URLSearchParams};
vm.runInNewContext(fixture.slice(0,end)+'\nglobalThis.makeGame=game;',host,{filename:'game-fixture.cjs'});
function game(boss='doctor'){
 const g=host.makeGame();
 g.run(`stats.baseArmor=40; recalculateEquipmentStats(); startBossFight(${JSON.stringify(boss)}); Math.random=()=>0.5;`);
 a.equal(g.run('stats.armor'),40);
 return g;
}
const read=g=>JSON.parse(g.run('JSON.stringify(pendingBossCounters())'));
const counters=g=>g.run('[...currentBattleSession.events].filter(id=>id.endsWith(":counter")).length');
function volley(g,count=3){g.run(`raidMembers.forEach(m=>{if(!m.isPlayer){m.called=false;m.active=false}});for(let i=1;i<=${count};i++){raidMembers[i].called=true;raidMembers[i].active=true;}friendsAutoAttackTick();`);}

// Doctor25damage reduced by the unchanged40armor formula is18HP.
test('three allies cause one real-time boss response per volley while their outgoing damage is unchanged',()=>{
 const g=game();g.advance(3500);volley(g);
 a.equal(g.run('bossCurrentHp'),226);a.equal(g.run('raidMembers[0].damage'),0);
 a.equal(g.run('raidMembers.filter(m=>!m.isPlayer).every(m=>m.damage===8&&m.metrics.turns===1)'),true);
 a.equal(read(g).length,1);a.equal(g.run('stats.hp'),100);g.advance(499);a.equal(g.run('stats.hp'),100);g.advance(1);
 a.equal(g.run('stats.hp'),82);a.equal(g.run('raidMembers[0].metrics.damageTaken'),18);a.equal(g.run('raidMembers[0].metrics.turns'),0);a.equal(counters(g),1);a.deepEqual(read(g),[]);
 g.advance(3000);volley(g);a.equal(g.run('bossCurrentHp'),202);g.advance(500);a.equal(g.run('stats.hp'),64);a.equal(counters(g),2);
});

test('one or three called allies create one response; an empty or inactive team creates none',()=>{
 for(const count of [1,3]){const g=game();g.advance(3500);volley(g,count);a.equal(read(g).length,1);a.equal(g.run('250-bossCurrentHp'),count*8);g.advance(500);a.equal(g.run('stats.hp'),82);a.equal(counters(g),1);}
 const g=game();g.advance(3500);volley(g,0);a.deepEqual(read(g),[]);g.advance(500);a.equal(g.run('stats.hp'),100);a.equal(counters(g),0);
 g.run('raidMembers[1].called=true;raidMembers[1].active=false;friendsAutoAttackTick()');a.deepEqual(read(g),[]);
});

test('player cooldown and500ms response remain intact with the original armor reduction',()=>{
 const g=game();g.run('performPlayerAttack();performPlayerAttack()');a.equal(g.run('bossCurrentHp'),240);a.equal(read(g).length,1);a.equal(g.run('raidMembers[0].metrics.turns'),1);
 g.advance(499);a.equal(g.run('stats.hp'),100);g.advance(1);a.equal(g.run('stats.hp'),82);a.equal(counters(g),1);
});

test('overlapping player and helper actions own two responses instead of losing or tripling timers',()=>{
 const g=game();g.run('performPlayerAttack()');g.advance(100);volley(g);
 a.equal(read(g).length,2);a.equal(g.run('bossCounterQueue.size'),2);a.equal(g.run('bossCurrentHp'),216);
 g.advance(400);a.equal(g.run('stats.hp'),82);a.equal(read(g).length,1);g.advance(100);a.equal(g.run('stats.hp'),64);a.equal(counters(g),2);a.equal(g.run('bossCounterQueue.size'),0);
});

test('an actual lethal helper volley cancels an overlapping player response and awards victory only once',()=>{
 const g=game('nurse');
 g.run('var prematureTerminalSaves=[];window.CustomEvent=function(type){this.type=type};window.dispatchEvent=event=>{if(event.type==="raid-counter-state"&&currentBattleSession.finished&&!pendingBattleReward&&!lastBattleResult)prematureTerminalSaves.push(currentBattleSession.id)}');
 for(let i=0;i<4;i++){g.advance(i===0?3500:3000);volley(g);g.advance(500);}
 a.equal(g.run('bossCurrentHp'),24);a.equal(g.run('stats.hp'),64);a.equal(counters(g),4);
 g.advance(2900);g.run('performPlayerAttack()');a.equal(g.run('bossCurrentHp'),14);a.equal(read(g).length,1);
 g.advance(100);volley(g);a.equal(g.run('isBattleActive'),false);a.equal(g.run('bossCurrentHp'),0);a.deepEqual(read(g),[]);a.equal(g.run('bossCounterQueue.size'),0);
 a.equal(g.run('prematureTerminalSaves.length'),0,'Cleanup must not checkpoint a terminal raid before the result/reward commit');
 const result=g.run('JSON.stringify(lastBattleResult)'),silver=g.run('stats.silver');a.equal(g.run('stats.bossesKilled'),1);a.equal(g.run('lastBattleResult.totalDamage'),120);
 g.advance(1000);g.run('handleVictory()');a.equal(g.run('stats.hp'),64);a.equal(counters(g),4);a.equal(g.run('stats.bossesKilled'),1);a.equal(g.run('stats.silver'),silver);a.equal(g.run('JSON.stringify(lastBattleResult)'),result);
});

// Simulate the queue portion of a checkpoint restore using the exact stored
// session/event IDs and original absolute deadlines. Full page reload belongs to
// the prototype/browser tests, not to this isolated scheduler fixture.
test('restored pending counters retain the original deadline and duplicate restoration cannot double-hit',()=>{
 const g=game();g.advance(3500);volley(g);const pending=read(g);g.advance(200);
 g.run('var originalEnd=raidEndsAt;stopBattleTimers();isBattleActive=true;raidEndsAt=originalEnd;');
 a.equal(g.run(`restoreBossCounter(${JSON.stringify(pending[0][0])},${pending[0][1]})`),true);
 a.equal(g.run(`restoreBossCounter(${JSON.stringify(pending[0][0])},${pending[0][1]})`),false);a.deepEqual(read(g),pending);
 g.advance(299);a.equal(g.run('stats.hp'),100);g.advance(1);a.equal(g.run('stats.hp'),82);a.equal(counters(g),1);
 a.equal(g.run(`restoreBossCounter(${JSON.stringify(pending[0][0])},${pending[0][1]})`),false);g.advance(1000);a.equal(g.run('stats.hp'),82);a.equal(counters(g),1);
});

test('an overdue restored response resolves once without restarting its delay',()=>{
 const g=game();g.advance(3500);volley(g);const pending=read(g);g.advance(200);g.run('var originalEnd=raidEndsAt;isBattleActive=false;stopBattleTimers()');g.advance(1000);
 g.run('isBattleActive=true;raidEndsAt=originalEnd');a.equal(g.run(`restoreBossCounter(${JSON.stringify(pending[0][0])},${pending[0][1]})`),true);a.equal(g.run('stats.hp'),100);g.advance(0);a.equal(g.run('stats.hp'),82);a.equal(counters(g),1);a.deepEqual(read(g),[]);
});

test('pending exports are detached and only recorded attack triggers and finite absolute restore times are accepted',()=>{
 const g=game();volley(g);const original=read(g);
 g.run('var exported=pendingBossCounters();exported[0][0]="fake";exported[0][1]=0;exported.push(["fake",0])');a.deepEqual(read(g),original);
 for(const expression of ['restoreBossCounter("fake",Date.now())','restoreBossCounter("fake",undefined)','restoreBossCounter("fake",NaN)','restoreBossCounter("fake",Infinity)','restoreBossCounter("fake",-1)','queueBossCounter("fake")'])a.equal(g.run(expression),false);
 g.run('var recoveryId=nextBattleEventId("recovery");recordBattleEvent(recoveryId,raidMembers[0],{healing:0})');a.equal(g.run('queueBossCounter(recoveryId)'),false);
 a.equal(g.run('queueBossCounter(pendingBossCounters()[0][0])'),false);a.equal(read(g).length,1);
});

test('a stale callback cannot delete a replacement entry with the same ID or affect a new generation',()=>{
 const g=game();volley(g);g.run('var id=pendingBossCounters()[0][0],due=pendingBossCounters()[0][1],old=bossCounterQueue.get(id),originalEnd=raidEndsAt;stopBattleTimers();isBattleActive=true;raidEndsAt=originalEnd;restoreBossCounter(id,due)');
 a.equal(g.run('resolveBossCounter(id,old)'),false);a.equal(read(g).length,1);g.advance(500);a.equal(g.run('stats.hp'),82);a.equal(counters(g),1);
 const other=game();volley(other);other.run('battleGeneration++');other.advance(500);a.equal(other.run('stats.hp'),100);a.equal(counters(other),0);a.equal(other.run('bossCounterQueue.size'),0);
});

test('flee, defeat, timeout and a new battle cancel all pending entries without post-combat damage',()=>{
 const fled=game();fled.run('performPlayerAttack()');volley(fled);a.equal(read(fled).length,2);fled.run('openFleeConfirmModal();startBossFight("nurse")');a.equal(fled.run('bossCounterQueue.size'),0);fled.advance(1000);a.equal(fled.run('stats.hp'),100);a.equal(counters(fled),0);a.equal(fled.run('stats.bossesKilled'),0);
 const lost=game();lost.run('stats.hp=1;performPlayerAttack()');volley(lost);lost.advance(500);a.equal(lost.run('isBattleActive'),false);a.equal(lost.run('stats.hp'),100);a.equal(lost.run('bossCounterQueue.size'),0);a.equal(counters(lost),1);a.equal(lost.run('raidMembers[0].metrics.damageTaken'),1);lost.advance(1000);a.equal(lost.run('stats.hp'),100);a.equal(lost.run('stats.bossesKilled'),0);
 const expired=game();volley(expired);expired.run('raidEndsAt=Date.now()+100');expired.advance(500);a.equal(expired.run('isBattleActive'),false);a.equal(expired.run('bossCounterQueue.size'),0);a.equal(expired.run('stats.hp'),100);a.equal(counters(expired),0);a.equal(expired.run('stats.bossesKilled'),0);
});

test('a saved counter event or a different live session cannot receive another response',()=>{
 const saved=game();volley(saved);saved.run('var id=pendingBossCounters()[0][0];recordBattleEvent(id+":counter",raidMembers[0],{damageTaken:18})');saved.advance(500);a.equal(saved.run('stats.hp'),100);a.equal(counters(saved),1);a.equal(saved.run('raidMembers[0].metrics.damageTaken'),18);a.deepEqual(read(saved),[]);
 const switched=game();volley(switched);switched.run('currentBattleSession={...currentBattleSession,id:"different-session",events:new Set()}');switched.advance(500);a.equal(switched.run('stats.hp'),100);a.equal(counters(switched),0);a.equal(switched.run('bossCounterQueue.size'),0);
});

test('queue changes emit the optional checkpoint event and remain safe without DOM event constructors',()=>{
 const g=game();g.run('var signals=0;window.CustomEvent=function(type){this.type=type};window.dispatchEvent=event=>{if(event.type==="raid-counter-state")signals++}');
 volley(g);a.equal(g.run('signals'),1);g.advance(500);a.equal(g.run('signals'),2);volley(g);a.equal(g.run('signals'),3);g.run('stopBattleTimers()');a.equal(g.run('signals'),4);
 const plain=game();volley(plain);plain.advance(500);a.equal(plain.run('stats.hp'),82);
});

function specializedGame(id, quarantine = false) {
 const g=host.makeGame();
 g.run(fs.readFileSync(path.join(__dirname,'..','combat-specialization.js'),'utf8'));
 g.run(`
  var specializationSaveAllowed = true;
  window.PalataQuestPrototype = {
   canChooseSpecialization: () => true,
   saveSpecializationRaid: () => specializationSaveAllowed
  };
  window.PalataCombatSpecializationUI = {warningVisible: () => true};
  currentRoom = {id: 'room_404'};
  bossKillsCount.nurse = 1;
  window.PalataCombatSpecializationGame.choose(${JSON.stringify(id)});
  stats.baseArmor = 28;
  recalculateEquipmentStats();
  startBossFight('nurse', ${quarantine});
  selectBattleWeapon('ranged');
  Math.random = () => 0.5;
 `);
 return g;
}

test('interception records one melee hit without replacing gun ammo or its reload deadline', () => {
 const g=specializedGame('assault');
 g.run('performPlayerAttack(); startWeaponReload()');
 const before=g.run('JSON.stringify([battleWeaponSlot,battleWeaponAmmo,weaponReloadEndsAt])');
 const hp=g.run('bossCurrentHp');
 const meleeDamage=g.run('battleWeaponSlots.melee.profile.damage');
 const afterShot=g.run('attackCooldownEndsAt');
 a.equal(g.run('window.PalataCombatSpecializationGame.use().ok'),true);
 a.equal(g.run('bossCurrentHp'),hp-meleeDamage);
 a.equal(g.run('JSON.stringify([battleWeaponSlot,battleWeaponAmmo,weaponReloadEndsAt])'),before);
 a.equal(g.run('attackCooldownEndsAt'),afterShot+g.run('battleWeaponSlots.melee.profile.cooldown')*1000);
 a.equal(g.run('window.PalataCombatSpecializationGame.use().ok'),false);
 a.equal(g.run('raidMembers[0].metrics.turns'),2);
});

test('an unavailable checkpoint keeps aim unspent and the action deadline unchanged', () => {
 const g=specializedGame('sniper');
 g.run('specializationSaveAllowed = false');
 a.equal(g.run('window.PalataCombatSpecializationGame.use().ok'),false);
 a.equal(g.run('currentBattleSession.specialization.phase'),'ready');
 a.equal(g.run('attackCooldownEndsAt'),0);

 g.run('specializationSaveAllowed = true');
 a.equal(g.run('window.PalataCombatSpecializationGame.use().ok'),true);
 a.equal(g.run('currentBattleSession.specialization.phase'),'armed');
 a.equal(g.run('raidMembers[0].metrics.turns'),0);
 g.advance(g.run('getBattleAttackProfile().cooldown')*1000);
 g.run('specializationSaveAllowed = false; performPlayerAttack()');
 a.equal(g.run('currentBattleSession.specialization.phase'),'armed');
 a.equal(g.run('raidMembers[0].metrics.turns'),0);
 a.equal(g.run('battleWeaponAmmo'),g.run('getBattleAttackProfile().capacity'));
});

test('guard matches only the warned Clara counter when a normal reply is also pending', () => {
 const g=specializedGame('bulwark');
 g.run('performPlayerAttack()');
 const warning=g.run('currentBattleSession.specialization.warning.dueAt');
 a.equal(warning-g.run('Date.now()'),2500);
 a.equal(g.run('window.PalataCombatSpecializationGame.use().ok'),true);
 g.advance(100);
 volley(g,1);
 g.advance(500);
 const damage=g.run('Math.ceil(bossesDatabase.nurse.damage * 100 / (100 + stats.armor))');
 a.equal(g.run('stats.hp'),100-damage);
 a.equal(g.run('currentBattleSession.specialization.phase'),'armed');
 g.advance(1900);
 a.equal(g.run('stats.hp'),100-damage-Math.ceil(damage/2));
 a.equal(g.run('currentBattleSession.specialization.phase'),'spent');
 a.equal(counters(g),2);
});

function medicGame(quarantine = false) {
 const g = specializedGame('medic', quarantine);
 g.run('var medic = window.PalataCombatSpecializationGame;');
 return g;
}

function inviteMary(g) {
 // The VM has no checkbox layout. Supply the selected DOM value and run the real invitation.
 g.run(`{
  const savedQuery = document.querySelectorAll;
  document.querySelectorAll = selector => selector === '.friend-checkbox:checked'
    ? [{value:'friend_2'}] : savedQuery.call(document, selector);
  try { callSelectedFriends(); } finally { document.querySelectorAll = savedQuery; }
 }`);
}

function teamMember(g, id) {
 return g.run(`medic.raidTeam().members.find(member => member.id === ${JSON.stringify(id)})`);
}

function bandage(g, targetId, expectedCharges) {
 return g.run(`medic.use({targetId:${JSON.stringify(targetId)},expectedCharges:${expectedCharges},battleId:medic.raidTeam().battleId}).ok`);
}

test('solo medic sees the announced strike, caps self-healing, spends a normal action and rejects stale charges', () => {
 const g = medicGame();
 const initialHp = teamMember(g, 'player').hp;
 a.equal(g.run('medic.battle().charges'), 2);
 a.equal(bandage(g, 'player', 2), false);
 a.equal(bandage(g, 'friend_2', 2), false);
 a.equal(g.run('attackCooldownEndsAt'), 0);
 for (const remaining of [2,1]) {
  g.run('performPlayerAttack()');
  const threat = g.run('medic.raidTeam().threat');
  a.equal(threat.targetId, 'player');
  a.equal(threat.dueAt - g.run('Date.now()'), 5000);
  g.advance(4999);
  a.equal(teamMember(g, 'player').hp, initialHp);
  g.advance(1);
  const woundedHp = teamMember(g, 'player').hp;
  a.ok(woundedHp < initialHp);
  const turnsBefore = g.run('raidMembers[0].metrics.turns');
  const healingBefore = g.run('raidMembers[0].metrics.healing');
  a.equal(g.run(`medic.use({targetId:'player',expectedCharges:${remaining},battleId:'stale-raid'}).ok`), false);
  a.equal(bandage(g, 'friend_2', remaining), false);
  if (remaining === 1) a.equal(bandage(g, 'player', 2), false);
  a.equal(bandage(g, 'player', remaining), true);
  const recoveredHp = teamMember(g, 'player').hp;
  a.equal(recoveredHp, Math.min(initialHp, woundedHp + 12));
  a.equal(g.run('raidMembers[0].metrics.turns'), turnsBefore + 1);
  a.equal(g.run('raidMembers[0].metrics.healing'), healingBefore + recoveredHp - woundedHp);
  a.equal(g.run('medic.battle().charges'), remaining - 1);
  const cooldown = g.run('getBattleAttackProfile().cooldown * 1000');
  a.equal(g.run('attackCooldownEndsAt - Date.now()'), cooldown);
  const bossHp = g.run('bossCurrentHp');
  g.run('performPlayerAttack()');
  a.equal(g.run('bossCurrentHp'), bossHp);
  g.advance(cooldown);
 }
 g.run('performPlayerAttack()');
 g.advance(5000);
 a.equal(bandage(g, 'player', 0), false);
});

test('overlapping ally volleys keep their announced targets, damage no bystanders and allow a heal before impact', () => {
 const g = medicGame();
 g.run('callAllFriends(); friendsAutoAttackTick()');
 const allies = g.run('medic.raidTeam().members.filter(m => !m.isPlayer).map(m => m.id)');
 const first = g.run('medic.raidTeam().threat');
 a.ok(allies.includes(first.targetId));
 const before = Object.fromEntries(allies.map(id => [id, teamMember(g,id).hp]));
 const playerHp = teamMember(g, 'player').hp;
 g.advance(3500);
 g.run('friendsAutoAttackTick()');
 a.equal(g.run('medic.raidTeam().threat.targetId'), first.targetId);
 g.advance(1500);
 const second = g.run('medic.raidTeam().threat');
 a.ok(allies.includes(second.targetId));
 a.notEqual(second.targetId, first.targetId);
 for (const id of allies) {
  if (id === first.targetId) a.ok(teamMember(g,id).hp < before[id]);
  else a.equal(teamMember(g,id).hp, before[id]);
 }
 a.equal(bandage(g, first.targetId, 2), true);
 const recovered = teamMember(g, first.targetId).hp;
 g.advance(3500);
 a.ok(teamMember(g, second.targetId).hp < before[second.targetId]);
 a.equal(teamMember(g, first.targetId).hp, recovered);
 a.equal(teamMember(g, 'player').hp, playerHp);
 a.equal(g.run('medic.raidTeam().threat'), null);
});

test('a medic can save the wounded Mary before the next strike; zero HP prevents both attack and repeat hire', () => {
 const g = medicGame();
 inviteMary(g);
 a.equal(teamMember(g, 'friend_2').maxHp, 40);
 g.run('friendsAutoAttackTick()');
 a.equal(g.run('medic.raidTeam().threat.targetId'), 'friend_2');
 g.advance(5000);
 const hit = 40 - teamMember(g, 'friend_2').hp;
 a.ok(hit > 0 && hit < 40);
 for (let strike = 1; strike < Math.ceil(40 / hit) - 1; strike++) {
  g.run('friendsAutoAttackTick()'); g.advance(5000);
 }
 const before = teamMember(g, 'friend_2').hp;
 a.ok(before > 0 && before <= hit);
 g.run('friendsAutoAttackTick()');
 a.equal(g.run('medic.raidTeam().threat.targetId'), 'friend_2');
 a.equal(bandage(g, 'friend_2', 2), true);
 g.advance(5000);
 a.equal(teamMember(g, 'friend_2').hp, Math.min(40, before + 12) - hit);
 a.ok(teamMember(g, 'friend_2').hp > 0);
 const remainingStrikes = Math.ceil(teamMember(g, 'friend_2').hp / hit);
 for (let strike = 0; strike < remainingStrikes; strike++) {
  g.run('friendsAutoAttackTick()'); g.advance(5000);
 }
 a.equal(teamMember(g, 'friend_2').active, false);
 a.equal(bandage(g, 'friend_2', 1), false);
 a.equal(g.run('medic.battle().charges'), 1);
 const bossHp = g.run('bossCurrentHp');
 inviteMary(g);
 g.run('friendsAutoAttackTick()');
 a.equal(teamMember(g, 'friend_2').hp, 0);
 a.equal(g.run('bossCurrentHp'), bossHp);
 a.equal(g.run('medic.raidTeam().threat'), null);
 g.run('callAllFriends()');
 a.equal(teamMember(g, 'friend_2').active, false);
 a.equal(teamMember(g, 'friend_2').hp, 0);
});

test('a rejected medic checkpoint restores HP, event history, charges and action deadline before a valid retry', () => {
 const g = medicGame();
 inviteMary(g);
 g.run('friendsAutoAttackTick()');
 g.advance(5000);
 const snapshot = () => g.run(`JSON.stringify({
  members: medic.raidTeam().members, charges: medic.battle().charges, statsHp: stats.hp,
  cooldown: attackCooldownEndsAt, events: [...currentBattleSession.events], metrics: raidMembers[0].metrics
 })`);
 const before = snapshot();
 g.run('specializationSaveAllowed = false');
 a.equal(bandage(g, 'friend_2', 2), false);
 a.equal(snapshot(), before);
 g.run('specializationSaveAllowed = true');
 a.equal(bandage(g, 'friend_2', 2), true);
 const after = snapshot();
 a.equal(bandage(g, 'friend_2', 2), false);
 a.equal(snapshot(), after);
});

test('Clara quarantine seals the inventory medkit while a medic can still spend a class bandage', () => {
 const g = medicGame(true);
 a.equal(g.run('isQuarantineRaid()'), true);
 g.run('addMedicalItemToInventory(MEDICAL_ITEMS.hp_10); performPlayerAttack()');
 const count = () => g.run('inventory.find(item => item.effectType === "hp_10").count');
 a.equal(count(), 1);
 g.advance(5000);
 const wounded = teamMember(g, 'player');
 a.ok(wounded.hp < wounded.maxHp);
 g.run('useBattleMedkit("small")');
 a.equal(teamMember(g, 'player').hp, wounded.hp);
 a.equal(count(), 1);
 a.equal(g.run('medic.battle().charges'), 2);
 a.equal(bandage(g, 'player', 2), true);
 a.equal(teamMember(g, 'player').hp, Math.min(wounded.maxHp, wounded.hp + 12));
 a.equal(g.run('medic.battle().charges'), 1);
 a.equal(count(), 1);
});

test('reading bandage previews preserves raid and save state and predicts capped and shared healing', () => {
 const g = medicGame();
 g.run(`
  stats.level = 6;
  safeStorageSet(combatSpecializationKey() + ':training',
   JSON.stringify(['medic/drill', 'medic/cover', 'medic/alternate']));
 `);
 inviteMary(g);
 const targets = () => JSON.parse(g.run('JSON.stringify(medic.battle().targets)'));
 a.ok(targets().every(target => !target.available && target.preview === null));
 g.run('performPlayerAttack(); friendsAutoAttackTick()');
 g.advance(5000);
 const player = teamMember(g, 'player');
 const mary = teamMember(g, 'friend_2');
 const missingMary = mary.maxHp - mary.hp;
 a.ok(missingMary > 0 && missingMary < 18, 'Mary is missing less than the trained 18 HP bandage');
 a.ok(player.maxHp - player.hp > 4, 'the medic can receive all four points of shared healing');

 let storageWrites = 0;
 for (const method of ['set', 'delete', 'clear']) {
  const original = g.storage[method].bind(g.storage);
  g.storage[method] = (...args) => { storageWrites++; return original(...args); };
 }
 g.run(`
  var previewCheckpoints = 0;
  window.PalataQuestPrototype.prepareSpecializationRaid = () => { previewCheckpoints++; return true; };
  window.PalataQuestPrototype.saveSpecializationRaid = () => { previewCheckpoints++; return true; };
  currentBattleSession.log = ['Рейд розпочато'];
 `);
 const raidState = () => g.run(`JSON.stringify({
  playerHp:stats.hp, members:raidMembers, session:currentBattleSession, events:[...currentBattleSession.events],
  cooldown:attackCooldownEndsAt, queued:pendingBossCounters(), checkpoints:previewCheckpoints
 })`);
 const before = raidState();
 const saved = [...g.storage.entries()];
 for (let i = 0; i < 3; i++) {
  const choices = targets();
  const ally = choices.find(target => target.id === 'friend_2');
  a.equal(ally.available, true);
  a.deepEqual(ally.preview, {targetHealing:missingMary, selfHealing:4});
  const self = choices.find(target => target.id === 'player');
  a.equal(self.available, true);
  a.deepEqual(self.preview, {targetHealing:player.maxHp - player.hp, selfHealing:0});
 }
 a.equal(raidState(), before);
 a.deepEqual([...g.storage.entries()], saved);
 a.equal(storageWrites, 0);

 const allyPreview = targets().find(target => target.id === 'friend_2').preview;
 a.equal(bandage(g, 'friend_2', 2), true);
 a.equal(teamMember(g, 'friend_2').hp - mary.hp, allyPreview.targetHealing);
 a.equal(teamMember(g, 'player').hp - player.hp, allyPreview.selfHealing);
 a.ok(targets().every(target => !target.available && target.preview === null), 'action cooldown suppresses previews');
 g.advance(g.run('attackCooldownEndsAt - Date.now()'));
 const choices = targets();
 a.equal(choices.find(target => target.id === 'friend_2').preview, null);
 const selfPreview = choices.find(target => target.id === 'player').preview;
 const wounded = teamMember(g, 'player');
 a.deepEqual(selfPreview, {targetHealing:wounded.maxHp - wounded.hp, selfHealing:0});
 a.equal(bandage(g, 'player', 1), true);
 a.equal(teamMember(g, 'player').hp - wounded.hp, selfPreview.targetHealing);
});
