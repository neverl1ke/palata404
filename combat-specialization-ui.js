/* Presentation only. The game controller owns selections, actions and saves. */
(() => {
    'use strict';
    const ids=['assault','sniper','bulwark'];
    const labels={assault:['Штурмовик','Перехоплення','swords'],sniper:['Снайпер','Вивірений удар','eye'],bulwark:['Броненосець','Упор','shield']};
    let mounted=false,timer=0,choosing=false,using=false,wardKey='',renderedWarningAt=0,paintedWarningAt=0,announcedWarningAt=0,opener=null;
    const nodes={};
    const game=()=>globalThis.PalataCombatSpecializationGame;
    const text=value=>typeof value==='string'||typeof value==='number'?String(value):'';
    function element(tag,className,content){const node=document.createElement(tag);if(className)node.className=className;if(content!==undefined)node.textContent=text(content);return node;}
    function setText(node,value){const next=text(value);if(node.textContent!==next)node.textContent=next;}
    function setHidden(node,value){if(node.hidden!==value)node.hidden=value;}
    function icon(key){const image=element('img','combat-specialization-icon');image.alt='';image.draggable=false;image.src='assets/icons/'+key+'.svg';return image;}
    function definitions(){
        return ids.map(id=>{
            const definition=globalThis.PalataCombatSpecialization?.definitions?.[id];
            return {id,name:text(definition?.name)||labels[id][0],ability:text(definition?.ability)||labels[id][1],
                description:text(definition?.description),cost:text(definition?.cost)};
        });
    }
    function battleVisible(){
        const modal=nodes.raid;
        if(!modal||document.hidden||modal.hidden||modal.classList.contains('hidden')||!modal.getClientRects().length)return false;
        const style=getComputedStyle(modal);return style.display!=='none'&&style.visibility!=='hidden'&&Number(style.opacity)!==0;
    }
    function close(){
        if(!nodes.dialog?.open)return;
        nodes.dialog.close();
    }
    function open(trigger){
        if(!mounted||!game()?.ward||battleVisible())return false;
        const ward=game().ward();if(!ward?.inWard)return false;
        if(typeof closeOtherModals==='function'&&closeOtherModals([])===false)return false;
        opener=trigger||document.activeElement;setText(nodes.selectionResult,'');refreshWard(true);
        if(!nodes.dialog.open)nodes.dialog.showModal();refreshWard(true);nodes.entry.setAttribute('aria-expanded','true');nodes.close.focus({preventScroll:true});return true;
    }
    async function choose(id){
        if(choosing||!game()?.choose)return;
        choosing=true;setText(nodes.selectionResult,'');refreshWard(true);
        try{
            const result=await game().choose(id);
            setText(nodes.selectionResult,result?.ok?(id?'Спеціалізацію обрано.':'Спеціалізацію знято.'):result?.reason||'Зараз вибір недоступний.');
        }catch(_){setText(nodes.selectionResult,'Не вдалося зберегти вибір. Спробуйте ще раз.');}
        finally{choosing=false;refreshWard(true);refreshBattle();}
    }
    function refreshWard(force=false){
        const ward=game()?.ward?.();
        setHidden(nodes.entry,!ward?.inWard);nodes.entry.setAttribute('aria-expanded',String(nodes.dialog.open));
        if(nodes.dialog.open&&(!ward?.inWard||battleVisible()))close();
        if(!ward)return;
        const defs=definitions(),selected=defs.find(definition=>definition.id===ward.selected);
        setText(nodes.entryCurrent,selected?.name||'Не обрано');
        const chart=ward.unlocked && nodes.dialog.open ? game().chart(ward.selected) : null;
        const key=JSON.stringify([ward,defs,choosing,chart]);if(!force&&key===wardKey)return;wardKey=key;
        setText(nodes.wardReason,ward.reason||(selected?'Обрано: '+selected.name:'Оберіть напрям підготовки. Активна здатність має один заряд на рейд.'));
        for(const definition of defs){
            const card=nodes.cards[definition.id],active=ward.selected===definition.id;
            card.root.dataset.selected=String(active);setText(card.name,definition.name);
            setText(card.ability,definition.ability);setText(card.description,definition.description);setHidden(card.description,!definition.description);
            setText(card.cost,definition.cost||'Один заряд на рейд');setText(card.button,active?'Обрано':'Обрати');
            card.button.disabled=choosing||!ward.canChoose||active;card.button.setAttribute('aria-pressed',String(active));
            card.button.title=!ward.canChoose?text(ward.reason):'';
        }
        nodes.tree.hidden = !chart || !selected;
        if (chart && selected) {
            setText(nodes.balance, selected.name + ' · очок: ' + chart.points);
            for (const node of chart.nodes) {
                const button = nodes.lessons[node.key];
                button.dataset.path = node.path;
                button.disabled = !ward.canChoose || !node.available;
                const prerequisite = chart.nodes.find(parent => parent.key === node.requires);
                const status = node.owned ? 'Вивчено' : 'Ціна: ' + node.cost +
                    (!node.ready ? ' · Спершу: ' + prerequisite.name : '');
                setText(button, node.name + ' · ' + node.effect + ' · ' + status);
            }
        }
        nodes.none.disabled=choosing||!ward.canChoose||!ward.selected;nodes.none.setAttribute('aria-pressed',String(!ward.selected));
    }
    function warningVisible(dueAt){
        const deadline=Number(dueAt),warning=nodes.warning;
        if(!mounted||!Number.isFinite(deadline)||deadline<=Date.now()||deadline!==renderedWarningAt||deadline!==paintedWarningAt||warning.hidden||!battleVisible())return false;
        const rect=warning.getBoundingClientRect();
        if(rect.width<40||rect.height<20||rect.left<0||rect.top<0||rect.right>innerWidth+1||rect.bottom>innerHeight+1)return false;
        const style=getComputedStyle(warning);if(style.display==='none'||style.visibility==='hidden'||Number(style.opacity)===0)return false;
        const top=document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2);
        return Boolean(top&&(top===warning||warning.contains(top)));
    }
    function renderWarning(deadline,phase){
        const at=Number(deadline)||0;
        if(!at||at<=Date.now()||!battleVisible()){
            setHidden(nodes.warning,true);renderedWarningAt=0;paintedWarningAt=0;return;
        }
        setHidden(nodes.warning,false);
        if(at!==renderedWarningAt){
            renderedWarningAt=at;paintedWarningAt=0;nodes.warning.dataset.dueAt=String(at);nodes.warningTime.dateTime=new Date(at).toISOString();
            requestAnimationFrame(()=>requestAnimationFrame(()=>{if(renderedWarningAt===at&&!nodes.warning.hidden)paintedWarningAt=at;}));
        }
        const remaining=Math.max(0,Math.ceil((at-Date.now())/100)/10),seconds=remaining.toFixed(1).replace('.',',');
        setText(nodes.warningHelp,phase==='armed'?'Упор підготовлено до цього удару.':'Застосуйте «Упор» до удару.');
        setText(nodes.warningTime,seconds+' с');
        if(announcedWarningAt!==at&&warningVisible(at)){
            announcedWarningAt=at;
            setText(nodes.announcer,'Клара готує удар. До удару '+seconds+' с. '+(phase==='armed'?'Упор уже підготовлено.':'Можна застосувати «Упор».'));
        }
    }
    async function use(){
        if(using||!game()?.use)return;
        using=true;setText(nodes.battleResult,'');refreshBattle();
        try{const result=await game().use();if(!result?.ok)setText(nodes.battleResult,result?.reason||'Зараз здатність недоступна.');}
        catch(_){setText(nodes.battleResult,'Не вдалося виконати дію. Спробуйте ще раз.');}
        finally{using=false;refreshBattle();}
    }
    function refreshBattle(){
        const battle=game()?.battle?.(),shown=Boolean(battle&&battleVisible());
        setHidden(nodes.action, !shown);
        if(!shown){renderWarning(0);setText(nodes.battleResult,'');return;}
        nodes.action.dataset.specialization=text(battle.id);nodes.action.dataset.phase=text(battle.phase);const iconSource='assets/icons/'+(labels[battle.id]?.[2]||'shield')+'.svg';if(nodes.actionIcon.getAttribute('src')!==iconSource)nodes.actionIcon.src=iconSource;
        setText(nodes.actionName,text(battle.name)+' · '+text(battle.ability));setText(nodes.actionCost,battle.cost);setText(nodes.actionReason,battle.reason);
        const phase=['armed','active'].includes(battle.phase)?'Активовано':['used','spent'].includes(battle.phase)?'Використано':battle.available?'Доступно':'Недоступно';
        setText(nodes.actionState,phase);nodes.actionButton.disabled=using||!battle.available;nodes.actionButton.setAttribute('aria-disabled',String(nodes.actionButton.disabled));
        nodes.actionButton.title=text(battle.reason);renderWarning(battle.warningAt,battle.phase);
    }
    function refresh(){if(!mounted)return;refreshWard();refreshBattle();}
    function tick(){refresh();clearTimeout(timer);timer=setTimeout(tick,document.hidden?800:battleVisible()?100:400);}
    function mount(){
        if(mounted)return;
        const tabs=document.querySelector('.hospital-hud .hud-tabs'),arena=document.getElementById('battle-arena-screen'),raid=document.getElementById('nurse-battle-modal');
        if(!tabs||!arena||!raid)return;
        nodes.raid=raid;
        const entry=element('button','hud-menu-tab nav-icon-btn combat-specialization-entry');entry.type='button';entry.hidden=true;entry.dataset.combatSpecializationOpen='';entry.setAttribute('aria-haspopup','dialog');entry.setAttribute('aria-controls','combat-specialization-dialog');entry.setAttribute('aria-expanded','false');
        nodes.entryCurrent=element('small','combat-specialization-entry-current');entry.append(element('span','','Спеціалізація'),nodes.entryCurrent);entry.addEventListener('click',()=>open(entry));tabs.append(entry);nodes.entry=entry;
        const dialog=element('dialog','combat-specialization-dialog');dialog.id='combat-specialization-dialog';dialog.lang='uk';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','combat-specialization-title');
        const sheet=element('section','combat-specialization-sheet'),header=element('header','combat-specialization-header'),heading=element('div');heading.append(element('p','combat-specialization-kicker','Медична картка · Палата 404'));
        const title=element('h2','','Бойова спеціалізація');title.id='combat-specialization-title';heading.append(title);
        const closeButton=element('button','combat-specialization-close','×');closeButton.type='button';closeButton.setAttribute('aria-label','Закрити вибір спеціалізації');closeButton.addEventListener('click',close);header.append(heading,closeButton);sheet.append(header);nodes.close=closeButton;
        nodes.wardReason=element('p','combat-specialization-ward-reason');sheet.append(nodes.wardReason);
        const cards=element('div','combat-specialization-cards');nodes.cards={};
        for(const id of ids){
            const root=element('article','combat-specialization-card');root.dataset.specialization=id;
            const name=element('h3'),ability=element('strong','combat-specialization-ability'),description=element('p','combat-specialization-description'),cost=element('p','combat-specialization-cost'),button=element('button','combat-specialization-choice','Обрати');button.type='button';button.dataset.combatSpecializationChoice=id;button.addEventListener('click',()=>choose(id));
            root.append(icon(labels[id][2]),name,ability,description,cost,button);cards.append(root);nodes.cards[id]={root,name,ability,description,cost,button};
        }
        sheet.append(cards);
        nodes.tree=element('section','training-chart');
        nodes.balance=element('h3');
        nodes.tree.append(nodes.balance,element('p','','1 очко за кожен рівень після першого. Попередні рівні враховано. Вивчені вузли діють у рейдах обраної спеціалізації на 10-му поверсі.'));
        nodes.lessons={};
        for(const key of [...Object.keys(globalThis.PalataCombatSpecialization.lessons), 'mastery']){
            const button=element('button','combat-specialization-choice');
            button.type='button';
            button.addEventListener('click',()=>{
                const result=game().learn(button.dataset.path);
                setText(nodes.selectionResult,result.ok?'Вузол вивчено.':result.reason);
                refreshWard(true);
            });
            nodes.lessons[key]=button;
            nodes.tree.append(button);
        }
        sheet.append(nodes.tree);nodes.none=element('button','combat-specialization-none','Без спеціалізації');nodes.none.type='button';nodes.none.dataset.combatSpecializationChoice='none';nodes.none.addEventListener('click',()=>choose(null));sheet.append(nodes.none);
        nodes.selectionResult=element('p','combat-specialization-result');nodes.selectionResult.setAttribute('role','status');sheet.append(nodes.selectionResult);dialog.append(sheet);document.body.append(dialog);nodes.dialog=dialog;
        dialog.addEventListener('cancel',event=>{event.preventDefault();close();});dialog.addEventListener('close',()=>{entry.setAttribute('aria-expanded','false');if(!battleVisible()&&opener?.isConnected)opener.focus({preventScroll:true});opener=null;});
        dialog.addEventListener('click',event=>{const r=dialog.getBoundingClientRect();if(event.target===dialog&&(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom))close();});
        const action=element('section','combat-specialization-action');action.hidden=true;action.setAttribute('aria-label','Активна здатність спеціалізації');action.addEventListener('click',event=>event.stopPropagation());action.addEventListener('keydown',event=>{if([' ','Enter'].includes(event.key))event.stopPropagation();});
        const button=element('button','combat-specialization-use');button.type='button';button.dataset.combatSpecializationUse='';button.setAttribute('aria-describedby','combat-specialization-reason');nodes.actionIcon=icon('shield');const copy=element('span','combat-specialization-action-copy');nodes.actionName=element('strong');nodes.actionCost=element('small');copy.append(nodes.actionName,nodes.actionCost);nodes.actionState=element('span','combat-specialization-action-state');button.append(nodes.actionIcon,copy,nodes.actionState);button.addEventListener('click',event=>{event.stopPropagation();use();});nodes.actionButton=button;
        nodes.actionReason=element('p','combat-specialization-action-reason');nodes.actionReason.id='combat-specialization-reason';nodes.battleResult=element('p','combat-specialization-result');nodes.battleResult.setAttribute('role','status');action.append(button,nodes.actionReason,nodes.battleResult);arena.append(action);nodes.action=action;
        const warning=element('section','combat-specialization-warning');warning.hidden=true;warning.dataset.combatSpecializationWarning='';warning.addEventListener('click',event=>event.stopPropagation());const warningCopy=element('div');nodes.warningHelp=element('p','','Застосуйте «Упор» до удару.');warningCopy.append(element('strong','','Клара готує удар'),nodes.warningHelp);nodes.warningTime=element('time','combat-specialization-countdown');nodes.warningTime.dataset.combatSpecializationCountdown='';nodes.warningTime.setAttribute('aria-hidden','true');warning.append(warningCopy,nodes.warningTime);arena.append(warning);nodes.warning=warning;
        nodes.announcer=element('p','combat-specialization-announcer');nodes.announcer.setAttribute('role','alert');nodes.announcer.setAttribute('aria-atomic','true');document.body.append(nodes.announcer);
        new MutationObserver(records=>{
            if(records.some(record=>record.attributeName==='class'&&String(record.oldValue).split(/\s+/).includes('hidden')))setText(nodes.battleResult,'');
            if(battleVisible())close();refreshBattle();
        }).observe(raid,{attributes:true,attributeOldValue:true,attributeFilter:['class','hidden','style']});
        mounted=true;tick();
    }
    globalThis.PalataCombatSpecializationUI=Object.freeze({open,close,refresh,warningVisible});
    document.addEventListener('visibilitychange',()=>{paintedWarningAt=0;renderedWarningAt=0;refresh();});
    globalThis.addEventListener('pagehide',()=>{clearTimeout(timer);close();});globalThis.addEventListener('pageshow',()=>{if(mounted)tick();});
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
