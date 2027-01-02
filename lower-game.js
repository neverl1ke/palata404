/* Browser coordinator for the wings below rehabilitation. The save adapter owns
   the profile, this controller owns one surface and one live clock. */
globalThis.PalataLowerGame = (() => {
    'use strict';
    const P=PalataLowerProgress,C=PalataLowerCatalog,R=PalataLowerRoute,F=PalataLowerCombat,D=PalataLowerDossier;
    function create(adapter) {
        const screen=document.createElement('dialog');
        screen.id='lower-screen';
        screen.setAttribute('aria-label','Нижні поверхи лікарні');
        screen.innerHTML='<main id="lower-floor" lang="uk"><div class="lower-body"></div><div class="lower-layer" hidden></div><button type="button" class="lower-error" role="alert" hidden></button></main>';
        const host=screen.querySelector('.lower-body'), layer=screen.querySelector('.lower-layer'), retry=screen.querySelector('.lower-error');
        screen.addEventListener('cancel',e=>e.preventDefault());
        screen.addEventListener('keydown',e=>e.stopPropagation());
        document.body.append(screen);
        let timer,reportOpen=false,origin=null;
        const {state,mode}=adapter;
        const resize=()=>screen.style.setProperty('--layout',Math.min(innerWidth/1200,innerHeight/675));
        window.addEventListener('resize',resize);
        function show(){
            if(!screen.open){resize();screen.showModal();}
        }
        function closeLayer(){
            layer.hidden=true;
            host.inert=false;
            layer.replaceChildren();
            if(!state()?.active) screen.close();
            if(origin?.isConnected) origin.focus({preventScroll:true});
            origin=null;
        }
        function overlay(){
            show();
            origin=document.activeElement;
            host.inert=true;
            layer.hidden=false;
        }
        function album(){
            overlay();
            D.trophies(layer,C.bosses,state()?.ledger||C.emptyLedger(),{close:closeLayer});
        }
        function showError(repeat){
            clearTimeout(timer);
            host.inert=true;
            layer.inert=true;
            retry.textContent='Не вдалося зберегти. Повторити запис';
            retry.hidden=false;
            retry.focus();
            retry.onclick=()=>{
                retry.hidden=true;
                layer.inert=false;
                host.inert=!layer.hidden;
                retry.onclick=null;
                repeat();
            };
        }
        // Bind the exact immutable candidate to Retry, not the original attack
        // or a second draw. A terminal checkpoint can also resume after reload.
        function save(next,after,atMode=mode(),settlement=false){
            if (!adapter.commit(next,atMode,settlement)) {
                showError(()=>save(next,after,atMode,settlement));
                return;
            }
            after();
        }
        function dossier(room){
            const s=state(), boss=P.bosses(s.active).find(b=>b.room===room);
            if(!P.allowed(s,mode(),boss))return;
            overlay();
            D.open(layer,boss,s.ledger[boss.id],{close:closeLayer,start:function begin(difficulty){
                if(s!==state()||layer.hidden||!retry.hidden)return;
                if(s.lastReport&&!adapter.archive(s.lastReport))return showError(()=>begin(difficulty));
                const next=P.begin(s,mode(),boss,difficulty,adapter.options());
                if(!next)return;
                save(next,()=>{closeLayer();render();});
            }});
        }
        function report(s) {
            const r=s.lastReport, boss=C.byId[r.boss.id], won=r.outcome==='victory';
            const found=boss.trophies.find(item=>item.id===r.trophyId);
            const stamp=({victory:'Стабілізовано',fled:'Відступ',timeout:'Час вичерпано',defeat:'Поразка'})[r.outcome];
            const finish=document.createElement('article');
            finish.className='lower-report';
            finish.innerHTML=`
                <div class="lr-frame"><img alt=""><b></b></div>
                <section>
                    <header>ЛІКАРНЯ №404　 /　 ПРОТОКОЛ　 <span></span></header>
                    <h2></h2><div class="lr-record"></div>
                    <p class="lr-note"></p><div class="lr-pay"></div>
                    <button type="button" data-lower-continue>Повернутися на план</button>
                </section>`;
            const el=q=>finish.querySelector(q);
            el('img').src=boss.art.trip;
            el('b').textContent=stamp;
            el('span').textContent='№ '+boss.room+' · '+String(r.sequence).padStart(3,'0');
            el('h2').textContent=boss.name;
            el('.lr-record').textContent=C.modes[r.difficulty].name+'　/　'+Math.floor((r.endedAt-r.startedAt)/1000)+' с　/　'+r.totalDamage+' шкоди';
            el('.lr-note').textContent=r.boss.conclusion;
            el('.lr-pay').textContent=won?'+'+r.payout.exp+' EXP　　+'+r.payout.silver+' срібла':'Без виплати';
            if(found){
                const img=new Image();img.src=found.image;img.alt=found.name;el('.lr-note').prepend(img);
            }
            el('button').onclick=()=>{reportOpen=false;render();};
            host.replaceChildren(finish);
            el('button').focus({preventScroll:true});
        }
        function settle(s){
            const next=P.settle(s,s.battle.id,adapter.owner,adapter.player());
            if(!next)throw Error('Invalid lower floor result');
            save(next,()=>{
                adapter.archive(next.lastReport);
                if(!layer.hidden)closeLayer();
                reportOpen=true;
                render();
            },mode(),true);
        }
        function clock(action={type:'tick'}){
            clearTimeout(timer);
            const s=state();
            if(!s?.battle||!retry.hidden)return;
            const now=Math.max(s.battle.now,Date.now());
            const b=F.step(s.battle,action,now);
            function paint(){
                if(b.outcome)return settle(state());
                if(!s.minimized)F.render(host,C.byId[b.bossId],b,now,{
                    action:a=>{if(state().battle===b)clock(a);},
                    minimize:()=>{if(state().battle===b)save({...state(),minimized:true},render);}
                });
                timer=setTimeout(clock,100);
            }
            if(b===s.battle)paint();
            else save({...s,battle:b},paint);
        }
        function render(previousAction){
            clearTimeout(timer);
            const s=state();
            if(!s?.active)return;
            show();
            if(reportOpen&&s.lastReport)return report(s);
            if(s.battle&&!s.minimized)return clock();
            const floor=P.current(s);
            R.render(host,{floor,story:adapter.story?.(),route:P.route(s),mode:mode(),clears:P.clears(s),bosses:P.bosses(s.active)},{
                trophies:album,dossier,
                action(a){
                    if(state()!==s||!layer.hidden)return;
                    const change=P.move(s,mode(),a);
                    if(change)save(change.progress,()=>render(a),change.mode);
                },
                up(){
                    if(s.battle||P.route(s).room!==floor.start)return;
                    save({...s,active:null},()=>{screen.close();host.replaceChildren();adapter.up();});
                },
                resume:s.battle ? ()=>save({...state(),minimized:false},render) : null,
                report:s.lastReport&&!s.battle ? ()=>{reportOpen=true;render();} : null
            },previousAction);
            if(s.battle)clock();
        }
        function enter(id){
            const next=P.enter(state()||P.initial(),id);
            if(!next || !adapter.commit(next,mode(),false))return false;
            adapter.arrive();
            render();
            return true;
        }
        return Object.freeze({render,album,enter});
    }
    return Object.freeze({create});
})();
