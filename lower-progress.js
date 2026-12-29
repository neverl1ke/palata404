/* Only unlocked wings have routes. The sequence number is an ordered payout
   journal: there is at most one live battle, always numbered settled + 1. */
(function(root,factory){
    const api = factory(root.PalataLowerCatalog, root.PalataLowerRoute, root.PalataLowerCombat);
    root.PalataLowerProgress=api;
    if(typeof module==='object' && module.exports) module.exports=api;
})(globalThis,function(C,R,F){
    'use strict';
    const bosses = floor => C.bosses.filter(b=>b.floor===floor);
    const initial = () => ({version:1,active:null,routes:{},ledger:C.emptyLedger(),settled:0,battle:null,
        ticket:null,lastReport:null,minimized:false});
    const clears = (s,floor=s.active) => Object.fromEntries(bosses(floor).map(b=>[b.room,s.ledger[b.id].wins.normal>0]));
    const current = s => R.floors[s.active];
    const route = s => s.routes[s.active];
    // A settled encounter may belong to a floor we have since left. Check its
    // permanent prerequisites on that floor, independently of the current view.
    function reached(s,boss){
        const r=s.routes[boss.floor];
        return !!r && R.canFight(R.floors[boss.floor],{...r,view:'plan'},'trip',clears(s,boss.floor),boss.room);
    }
    function validHistory(s){
        let victories=0;
        for(const boss of C.bosses){
            const entry=s.ledger[boss.id], count=C.wins(entry);
            victories+=count;
            if(victories>s.settled || (count && !reached(s,boss)))return false;
            if(entry.pityPoints){
                const maximum=Object.keys(C.modes).reduce((n,k)=>n+entry.wins[k]*C.modes[k].pity,0);
                if(count===entry.owned.length || entry.pityPoints>maximum)return false;
            }
        }
        const r=s.lastReport;
        if(!s.settled)return r===null;
        if(r?.sequence!==s.settled || typeof r.boss?.id!=='string' || !Object.hasOwn(C.byId,r.boss.id) ||
            typeof r.difficulty!=='string' || !Object.hasOwn(C.modes,r.difficulty) ||
            typeof r.battleId!=='string' || !r.battleId.startsWith(r.boss.id+':'+s.settled+':') ||
            !Array.isArray(r.extraRewards))return false;
        const boss=C.byId[r.boss.id], entry=s.ledger[boss.id], difficulty=r.difficulty;
        if(r.outcome!=='victory'){
            return ['fled','defeat','timeout'].includes(r.outcome) && victories<s.settled &&
                reached(s,boss) && C.preview(boss,entry,difficulty).unlocked &&
                r.first===false && r.trophyId===null && !r.extraRewards.length &&
                r.payout?.exp===0 && r.payout.silver===0;
        }
        if(!entry.wins[difficulty] || r.first!==(C.wins(entry)===1))return false;
        if(r.trophyId===null){
            return !r.extraRewards.length && C.wins(entry)>entry.owned.length &&
                (entry.owned.length===boss.trophies.length || entry.pityPoints>=C.modes[difficulty].pity);
        }
        return typeof r.trophyId==='string' && entry.owned.at(-1)===r.trophyId && !entry.pityPoints &&
            r.extraRewards.length===1 && r.extraRewards[0]?.type==='trophy' && r.extraRewards[0].granted===true;
    }
    // A later release can register additional wings. Fill only brand-new
    // collections on floors with no existing route. Never replace a damaged save.
    function restore(raw,mode) {
        if (!raw?.ledger || typeof raw.ledger !== 'object' || Array.isArray(raw.ledger) || !raw.routes) return null;
        const s = {...raw,ledger:{...raw.ledger}};
        for (const boss of C.bosses) {
            if (!Object.hasOwn(s.ledger,boss.id) && !Object.hasOwn(s.routes,boss.floor)) {
                s.ledger[boss.id] = C.emptyEntry(boss);
            }
        }
        return valid(s,mode) ? s : null;
    }
    function valid(s,mode){
        if (!s || s.version!==1 || !['patient','trip'].includes(mode) || !s.ledger || !s.routes ||
            typeof s.routes!=='object' || Array.isArray(s.routes) || !Number.isSafeInteger(s.settled) || s.settled<0 ||
            typeof s.minimized!=='boolean' || (s.active!==null && (!Object.hasOwn(R.floors,s.active)||!route(s))) ||
            !C.bosses.every(b=>C.validEntry(b,s.ledger[b.id])) ||
            !Object.entries(s.routes).every(([id,r])=>Object.hasOwn(R.floors,id)&&R.valid(R.floors[id],r,clears(s,id)))) return false;
        if (!validHistory(s)) return false;
        if (s.battle===null) return !s.minimized && s.ticket===null;
        const b=s.battle, boss=C.byId[b?.bossId];
        if(!boss || s.active!==boss.floor || mode!=='trip' || !F.valid(b,boss) ||
            !b.id.startsWith(boss.id+':'+(s.settled+1)+':') ||
            !R.canFight(current(s),route(s),mode,clears(s),boss.room))return false;
        const entry=s.ledger[boss.id], option=C.preview(boss,entry,b.difficulty);
        return option.unlocked && option.hp===b.enemyMaxHp && option.damage===b.enemyDamage &&
            (entry.owned.length===5?s.ticket===null:Number.isInteger(s.ticket)&&s.ticket>=0&&s.ticket<10000);
    }
    function enter(s,id){
        if (s.active || !Object.hasOwn(R.floors,id)) return null;
        const start=R.initial(R.floors[id]);
        return {...s,active:id,routes:{...s.routes,[id]:{...(s.routes[id]||start),room:start.room,view:start.view}}};
    }
    function move(s,mode,action){
        if(!s.active || s.battle) return null;
        const result=R.apply(current(s),route(s),mode,clears(s),action);
        if(!result)return null;
        return {mode:result.mode,progress:{...s,routes:{...s.routes,[s.active]:result.route}}};
    }
    function allowed(s,mode,boss){
        return !!boss && !s.battle && s.active===boss.floor && mode==='trip'
            && R.canFight(current(s),route(s),mode,clears(s),boss.room);
    }
    function begin(s,mode,boss,difficulty,options){
        if (!allowed(s,mode,boss)||!Object.hasOwn(C.modes,difficulty))return null;
        const entry=s.ledger[boss.id], option=C.preview(boss,entry,difficulty);
        if (!option.unlocked) return null;
        const id=boss.id+':'+(s.settled+1)+':'+options.id;
        const battle=F.start(boss,{...options,id,difficulty,enemyHp:option.hp,enemyDamage:option.damage});
        // Reserve the draw in the checkpoint. Only a victory consumes it.
        return battle ? {...s,battle,ticket:entry.owned.length===5?null:Math.floor(Math.random()*10000)} : null;
    }
    function settle(s,battleId,ownerId,playerName){
        const b=s.battle;
        if (!b?.outcome || b.id!==battleId || !valid(s,'trip')) return null;
        const boss=C.byId[b.bossId], entry=s.ledger[boss.id], won=b.outcome==='victory';
        const {next,offer,trophy}=won?C.victory(boss,entry,b.difficulty,s.ticket):{next:entry,offer:{exp:0,silver:0}};
        const totalDamage=b.enemyMaxHp-b.enemyHp, {exp,silver}=offer;
        const found=trophy?'Трофей «'+trophy.name+'». ':'';
        const collection=next.owned.length===5?'5/5 · '+boss.bonusText+' назавжди.':next.owned.length+'/5 · Гарантія '+next.pityPoints+'/'+C.PITY_LIMIT+'.';
        const conclusion=won ? [offer.first?boss.room+' стабілізовано.':'',offer.first?boss.archiveNote:'',found+collection].filter(Boolean).join(' ')
            : 'Стабілізацію не підтверджено. Винагороди немає. Шкала гарантії збережена.';
        const lastReport={
            schemaVersion:1,sequence:s.settled+1,ownerId,battleId,outcome:b.outcome,difficulty:b.difficulty,
            startedAt:b.startedAt,endedAt:b.now,totalDamage,mvpId:totalDamage?'player':null,
            boss:{id:boss.id,name:boss.name,registrationNumber:boss.room,dossierImage:boss.art.portrait,
                caseCode:boss.room+' · '+C.modes[b.difficulty].name,status:won?'Стабілізовано':'Рейд перервано',conclusion},
            payout:{exp,silver,baseExp:exp,baseSilver:silver,bonusExp:0,bonusSilver:0},
            participants:[{id:'player',name:playerName,isPlayer:true,isMvp:totalDamage>0,turns:b.turns,damage:totalDamage,
                damageShare:totalDamage?100:0,damageTaken:b.maxHp-b.hp,healing:0,
                madnessStart:100,madnessEnd:100,madnessDelta:0,rewards:{exp,silver}}],
            extraRewards:trophy?[{type:'trophy',name:trophy.name,icon:'clipboard',granted:true}]:[],
            trophyId:trophy?.id||null,first:!!offer.first
        };
        return {...s,settled:lastReport.sequence,ledger:{...s.ledger,[boss.id]:next},lastReport,battle:null,ticket:null,minimized:false};
    }
    return Object.freeze({initial,restore,valid,current,route,bosses,clears,enter,move,allowed,begin,settle});
});
