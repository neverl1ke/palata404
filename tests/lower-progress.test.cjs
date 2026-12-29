'use strict';
const {test}=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const C=require('../lower-catalog.js');
const R=require('../lower-route.js');
const F=require('../lower-combat.js');
const P=require('../lower-progress.js');
const [negative,sleepless]=C.bosses;
const clone=s=>JSON.parse(JSON.stringify(s));
const change=['enter:801','mode'];
const fromRoom=['plan',...change];
const options={id:'session',hp:100,maxHp:100,armor:0,now:1000,profile:{damage:1000,cooldown:1}};
function play(s,mode,...actions){
    for(const action of actions){
        const r=P.move(s,mode,action);
        a.ok(r,action);mode=r.mode;s=clone(r.progress);a.ok(P.valid(s,mode));
    }
    return s;
}
function ready(){
    const s=P.enter(P.initial(),'8');
    return play(s,'patient','enter:802','envelope',...fromRoom,'gate:ab','frame',...fromRoom,'enter:805','deliver','negative',...fromRoom);
}
function terminal(s,boss,difficulty,roll){
    const active=P.begin(s,'trip',boss,difficulty,options);
    a.ok(P.valid(active,'trip'));
    const b=F.step(active.battle,{type:'attack',target:0},1001);
    a.equal(b.outcome,'victory');
    return {...active,battle:b,ticket:roll};
}
function commit(s){return P.settle(s,s.battle.id,'web:1','Test');}
test('both manifests have five unique personal items and all linked illustrations',()=>{
    const ids=new Set();
    for(const b of C.bosses){
        a.ok(R.floors[b.floor].rooms.some(r=>r.id===b.room));
        a.equal(b.trophies.length,5);
        for (const t of b.trophies){a.ok(!ids.has(t.id));ids.add(t.id);}
        for (const file of [b.art.trip,b.art.portrait,...b.trophies.map(t=>t.image)])a.ok(fs.existsSync(path.join(__dirname,'..',file)),file);
    }
});
test('one draw over fixed intervals, including collected mass, for all difficulties',()=>{
    const e=C.emptyEntry(negative);e.wins.normal=e.wins.hard=1;
    const counts=[[700,450,250,130,70],[1050,675,375,195,105],[1400,900,500,260,140]];
    for(const [index,mode] of Object.keys(C.modes).entries()){
        const slots=[0,0,0,0,0];
        for(let roll=0;roll<10000;roll++){
            const t=C.victory(negative,e,mode,roll).trophy;
            if(t)slots[negative.trophies.indexOf(t)]++;
        }
        a.deepEqual(slots,counts[index]);
    }
    const owned=C.victory(negative,e,'normal',0).next;
    a.equal(C.preview(negative,owned,'normal').chances[0],0);
    a.equal(C.victory(negative,owned,'normal',698).trophy,null);
    a.equal(C.victory(negative,owned,'normal',700).trophy.id,negative.trophies[1].id);
});
test('pity changes modes, grants rarest missing at 48 and stops permanently at 5/5',()=>{
    let e=C.emptyEntry(negative);
    for(let i=0;i<20;i++) e=C.victory(negative,e,'normal',9999).next;
    a.equal(e.pityPoints,40);
    e=C.victory(negative,e,'hard',9999).next;
    e=C.victory(negative,e,'nightmare',9999).next;
    a.equal(e.pityPoints,47);
    e=C.victory(negative,e,'normal',9999).next;
    a.equal(e.owned[0],negative.trophies[4].id);
    a.equal(e.pityPoints,0);
    for (const [mode,ceiling] of [['normal',120],['hard',80],['nightmare',60]]){
        e=C.emptyEntry(negative);e.wins.normal=e.wins.hard=1;
        for(let i=1;i<=ceiling;i++){
            a.ok(e.owned.length<5);
            e=C.victory(negative,e,mode,9999).next;
        }
        a.deepEqual(e.owned,negative.trophies.map(t=>t.id).reverse());
        const done=C.victory(negative,e,mode,null);
        a.equal(done.trophy,null);a.equal(done.next.pityPoints,0);
        a.deepEqual(C.preview(negative,e,mode).chances,[0,0,0,0,0]);
    }
});
test('combined flat bonuses derive from complete unique sets, without equipping or stacking',()=>{
    const l=C.emptyLedger();
    for(const b of C.bosses){
        for(let i=0;i<4;i++)l[b.id].owned.push(b.trophies[i].id);
        l[b.id].wins.normal=5;
    }
    a.equal(C.bonuses(l).damage,0);
    for(const b of C.bosses)l[b.id].owned.push(b.trophies[4].id);
    for(let i=0;i<8;i++)a.deepEqual(C.bonuses(clone(l)),{damage:3,maxHp:8,armor:0,maxEnergy:0});
    l[negative.id].owned[4]=l[negative.id].owned[2];
    a.equal(C.bonuses(l).damage,0);
    a.equal(C.bonuses(C.emptyLedger()).maxHp,0);
});
test('a terminal checkpoint retries exactly its own payout; no round-trip resets or duplicate awards',()=>{
    const s=ready();
    a.equal(P.begin(s,'trip',negative,'hard',options),null);
    a.equal(P.begin(s,'patient',negative,'normal',options),null);
    a.equal(P.begin(s,'trip',sleepless,'normal',options),null);
    const end=terminal(s,negative,'normal',700);
    a.equal(P.begin(end,'trip',negative,'normal',options),null);
    const result=commit(end);
    a.deepEqual(commit(clone(end)),result);
    a.equal(result.lastReport.payout.exp,70);a.equal(result.lastReport.payout.silver,35);
    a.equal(result.lastReport.trophyId,negative.trophies[1].id);
    a.equal(P.settle(result,end.battle.id,'web:1','Test'),null);
    a.equal(P.begin(result,'trip',negative,'nightmare',options),null);
    const again=terminal(result,negative,'hard',712);
    a.equal(P.settle(again,end.battle.id,'web:1','Test'),null);
    const next=commit(again);
    a.equal(next.lastReport.payout.exp,26);a.equal(next.lastReport.payout.silver,15);
    a.equal(next.lastReport.first,false);
    a.ok(C.preview(negative,next.ledger[negative.id],'nightmare').unlocked);
    const repeat=C.preview(negative,next.ledger[negative.id],'normal');
    a.equal(repeat.exp,21);a.equal(repeat.silver,12);
    a.equal(next.ledger[sleepless.id].pityPoints,0);
});
test('campaign, archive trace and exit need no dropped trophies',()=>{
    let s=commit(terminal(ready(),negative,'normal',9999));
    s=play(s,'trip',...change,'enter:807','compare','plan','enter:810','tape','plan','enter:809','sleepless',...fromRoom);
    s=commit(terminal(s,sleepless,'normal',9999));
    a.match(s.lastReport.boss.conclusion,/831/);
    a.equal(s.lastReport.payout.exp,100);a.equal(s.lastReport.payout.silver,50);
    s=play(s,'trip','enter:812','complete');
    a.ok(P.route(s).steps.complete);
    a.equal(Object.values(s.ledger).flatMap(e=>e.owned).length,0);
    a.equal(P.enter({...s,active:null},'7'),null);
    a.ok(P.enter({...s,active:null},'8').routes['8'].steps.complete);
});
test('old results and damaged checkpoints cannot unlock modes or replay a settlement',()=>{
    const s=P.begin(ready(),'trip',negative,'normal',options);
    const bad=clone(s);bad.battle.enemyMaxHp=42;
    a.equal(P.valid(bad,'trip'),false);
    a.equal(P.valid({...s,ticket:10000},'trip'),false);
    a.equal(P.valid({...s,minimized:true},'patient'),false);
    const unknown=clone(s);unknown.routes['7']=unknown.routes['8'];a.equal(P.valid(unknown,'trip'),false);
    const invalid=clone(s);invalid.ledger[negative.id].wins.hard=1;a.equal(P.valid(invalid,'trip'),false);
});
test('wins and pity require enough settlements and an accessible encounter on the saved route',()=>{
    const fresh=P.enter(P.initial(),'8');
    const impossible=clone(fresh);
    Object.assign(impossible.ledger[sleepless.id],{
        wins:{normal:5,hard:0,nightmare:0},owned:sleepless.trophies.map(t=>t.id)
    });
    a.equal(P.valid(impossible,'patient'),false);
    const prepared=ready();
    prepared.ledger[negative.id].wins.normal=1;
    a.equal(P.valid(prepared,'trip'),false);
    const win=commit(terminal(ready(),negative,'normal',9999));
    a.ok(P.valid(win,'trip'));
    a.equal(P.valid({...win,routes:fresh.routes},'trip'),false);
    a.equal(P.valid({...win,routes:{},active:null},'patient'),false);
    const invalidPity=clone(win);
    invalidPity.ledger[negative.id].pityPoints=47;
    a.equal(P.valid(invalidPity,'trip'),false);
    win.ledger[sleepless.id].pityPoints=2;
    a.equal(P.valid(win,'trip'),false);
});
test('a report must refer to its own sequence, difficulty, win and most recent trophy',()=>{
    const first=commit(terminal(ready(),negative,'normal',0));
    const second=commit(terminal(first,negative,'hard',1050));
    const r=second.lastReport;
    a.ok(P.valid(clone(second),'trip'));
    for(const patch of [
        {battleId:first.lastReport.battleId}, {difficulty:'nightmare'}, {first:true},
        {outcome:'fled'}, {trophyId:null}, {trophyId:first.lastReport.trophyId}, {extraRewards:[]}
    ])a.equal(P.valid({...second,lastReport:{...r,...patch}},'trip'),false,JSON.stringify(patch));
    const overcount=clone(second);
    overcount.ledger[negative.id].wins.normal++;
    a.equal(P.valid(overcount,'trip'),false);
    const noWin=clone(first);
    noWin.ledger=C.emptyLedger();
    a.equal(P.valid(noWin,'trip'),false);
    const entered=P.begin(second,'trip',negative,'nightmare',options);
    const fled=commit({...entered,battle:F.step(entered.battle,{type:'retreat'},1010)});
    a.ok(P.valid(clone(fled),'trip'));
    const stale=clone(fled);
    stale.ledger[negative.id].wins.nightmare=1;
    a.equal(P.valid(stale,'trip'),false);
    const away=play(fled,'trip',...change,'enter:801');
    a.ok(P.valid({...clone(away),active:null},'patient'));
});
test('completed collections remain valid after a repeat win without a ticket or pity',()=>{
    let s=ready();
    for(const roll of [0,700,1150,1400,1530,null]){
        s=clone(commit(terminal(s,negative,'normal',roll)));
        a.ok(P.valid(s,'trip'));
    }
    a.equal(s.lastReport.trophyId,null);
    a.equal(s.ledger[negative.id].owned.length,5);
});
test('retreat, defeat and timeout never grant a trophy or points',()=>{
    for(const outcome of ['fled','defeat','timeout']){
        const hp=outcome==='timeout'?10000:100;
        const s=P.begin(ready(),'trip',negative,'normal',{...options,hp,maxHp:hp});
        const battle=F.step(s.battle,{type:outcome==='fled'?'retreat':'tick'},outcome==='fled'?1200:301000);
        a.equal(battle.outcome,outcome);
        const result=commit({...s,battle,ticket:0});
        a.ok(P.valid(clone(result),'trip'));
        a.equal(result.lastReport.payout.silver,0);a.equal(result.lastReport.payout.exp,0);
        a.deepEqual(result.ledger,s.ledger);
    }
});

test('art bundle contract and ledger extension never rewrite a visited collection',()=>{
    const files=C.bundle(negative.id);
    a.equal(files.icons.length,5);
    a.equal(files.sprite,'assets/lower/floor08/negative/sprite.webp');
    a.equal(files.icons.at(-1),'assets/lower/floor08/negative/trophy-05.webp');
    a.throws(()=>C.bundle('floor08-../negative'));
    const old={...P.initial(),ledger:{}};
    a.deepEqual(P.restore(old,'patient'),P.initial());
    a.deepEqual(old.ledger,{});
    const partial=ready();
    delete partial.ledger[negative.id];
    a.equal(P.restore(partial,'trip'),null);
});
