/* Floor 09 presentation. Progress, travel, mode and battles belong to the controller. */
(() => {
    'use strict';
    const gateSides={AB:['A','B'],BC:['B','C']};
    const states=new WeakMap(),battles=new WeakMap();
    const objectRoom = id => id === '905' || id === '911';
    const encounterRooms = { '903':'fixator', '906':'metronome', '912':'duo' };
    const encounterRoomIds = { fixator:'903', metronome:'906', duo:'912' };
    const startsInRoom = id => objectRoom(id) || Object.hasOwn(encounterRooms,id);
    let serial=0;
    const text=value=>typeof value==='string'||typeof value==='number'?String(value):'';
    function node(tag,className,content){const el=document.createElement(tag);if(className)el.className=className;if(content!==undefined)el.textContent=text(content);return el;}
    function button(label,callback,data){const el=node('button','floor09-button',label);el.type='button';if(data)for(const [key,value]of Object.entries(data))el.dataset[key]=value;el.addEventListener('click',callback);return el;}
    function reason(content,className='floor09-reason'){return node('p',className,content);}
    function act(state,id,anchor){if(typeof state.handlers.act==='function')return state.handlers.act(id,anchor);}
    function packageReady(view,encounter){return encounter.packageReady===true||view.encounterPackageReady===true;}
    function roomFor(view,id){return (Array.isArray(view.rooms)?view.rooms:[]).find(room=>String(room.id)===String(id));}
    function rememberMapScroll(state){
        const viewport=state.root.querySelector('.floor09-map-viewport');
        if(viewport?.getClientRects().length){
            state.mapScrollLeft=viewport.scrollLeft;
            state.mapScrollTop=viewport.scrollTop;
            state.planScrollTop=viewport.closest('.floor09-plan').scrollTop;
        }
    }
    function removeGateScroll(state) {
        if (!state) return;
        state.gateScrollObserver?.disconnect();
        state.gateScrollObserver = null;
        state.updateGateScroll = null;
    }
    function attachGateScroll(state, paper) {
        const lastCondition = paper.querySelector('.floor09-gate-missing > li:last-child');
        if (!lastCondition) return;

        const track = node('div', 'floor09-gate-scroll');
        const thumb = node('span', 'floor09-gate-scroll-thumb');
        track.dataset.floor09GateScroll = '';
        track.setAttribute('aria-hidden', 'true');
        track.hidden = true;
        track.append(thumb);
        paper.after(track);

        const update = () => {
            const { clientHeight, clientTop, offsetHeight, scrollHeight, scrollTop } = paper;
            const range = scrollHeight - clientHeight;
            const bounds = paper.getBoundingClientRect();
            if (!clientHeight || !bounds.height || range <= 1) {
                track.hidden = true;
                return;
            }
            // The shell scales the floor. Compare the last condition to the pane in layout pixels.
            const scale = bounds.height / offsetHeight;
            const listEnd = (lastCondition.getBoundingClientRect().bottom - bounds.top) / scale
                + scrollTop - clientTop;
            track.hidden = listEnd <= clientHeight + 1;
            if (track.hidden) return;
            const thumbSize = Math.max(.2, clientHeight / scrollHeight);
            const progress = Math.max(0, Math.min(1, scrollTop / range));
            thumb.style.height = (thumbSize * 100) + '%';
            thumb.style.top = (progress * (1 - thumbSize) * 100) + '%';
        };
        state.updateGateScroll = update;
        paper.addEventListener('scroll', update, { passive: true });
        if (typeof ResizeObserver === 'function') {
            state.gateScrollObserver = new ResizeObserver(update);
            state.gateScrollObserver.observe(paper);
            state.gateScrollObserver.observe(lastCondition.parentElement);
        }
    }
    function setPanel(state,panel){
        state.panel=panel;state.root.dataset.panel=panel;
        for(const tab of state.root.querySelectorAll('[data-floor09-panel]')){
            const active=tab.dataset.floor09Panel===panel;
            tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;
        }
        state.updateGateScroll?.();
        const viewport=state.root.querySelector('.floor09-map-viewport');
        if(!viewport?.getClientRects().length)return;
        const plan=viewport.closest('.floor09-plan');
        if(state.mapScrollLeft!==undefined){
            viewport.scrollLeft=state.mapScrollLeft;
            viewport.scrollTop=state.mapScrollTop;
            plan.scrollTop=state.planScrollTop;
            return;
        }
        const target=viewport.querySelector('[data-floor09-room="'+state.view.room+'"]');
        if(!target)return;
        const marker=target.getBoundingClientRect(),frame=viewport.getBoundingClientRect();
        const scale=frame.width/viewport.offsetWidth;
        if(viewport.scrollWidth>viewport.clientWidth)viewport.scrollLeft+=(marker.left+marker.width/2-frame.left-frame.width/2)/scale;
        if(viewport.scrollHeight>viewport.clientHeight)viewport.scrollTop+=(marker.top+marker.height/2-frame.top-frame.height/2)/scale;
    }
    function selectPanel(state,panel){rememberMapScroll(state);setPanel(state,panel);}
    function focusRoomTitle(state){state.root.querySelector('.floor09-room-title')?.focus({preventScroll:true});}
    function selectRoom(state,id){
        state.selected=String(id);state.selectedGate=null;state.resetScroll=true;state.panel='room';
        draw(state);focusRoomTitle(state);
    }
    function selectMapRoom(state,id){
        const room=roomFor(state.view,id);
        if(!room)return;
        // Do not change the active tab, selection or scroll for a preview.
        if (state.view.mode === 'trip' && room.available && Object.hasOwn(encounterRooms, id)) {
            state.handlers.startEncounter?.(encounterRooms[id]);
            return;
        }
        if(!room.available||room.staffOnly||room.current){selectRoom(state,id);return;}
        state.selected=String(id);state.selectedGate=null;state.resetScroll=true;state.panel='room';
        if(act(state,'move:'+id))focusRoomTitle(state);
        else selectRoom(state,id);
    }
    function gateOpen(view,id){return view.mode==='patient'||view.gates?.[id]?.open===true;}
    function selectMapGate(state,id){
        if(!Object.hasOwn(gateSides,id))return;
        const [near,far]=gateSides[id],from=roomFor(state.view,state.view.room)?.section;
        const destination=from===far||from==='C'?near:far;
        if(gateOpen(state.view,id)&&roomFor(state.view,destination)?.available){
            selectMapRoom(state,destination);
            return;
        }
        state.selectedGate=id;state.resetScroll=true;state.panel='room';
        draw(state);focusRoomTitle(state);
    }
    function gateReason(view,id){
        const gate=node('div','floor09-gate-detail');
        gate.dataset.floor09GateReason=id;
        const label=gateSides[id].join('/');
        const open=gateOpen(view,id);
        const entry = view.gates?.[id];
        let status = 'Двері ' + label + (open ? ' відчинені.' : ' зачинені.');
        if (!open && id === 'BC' && !gateOpen(view, 'AB')) status += ' У Трипі спершу відкрийте A/B.';
        else if (!open && entry?.prepared === false) status += ' Підготовка в «Пацієнті». Тривожна кнопка в 901.';
        gate.append(reason(status));
        const missing = entry?.missing;
        if(!open&&missing?.length){
            const list=node('ul','floor09-gate-missing');
            for(const item of missing)list.append(node('li','',item));
            gate.append(list);
        }
        return gate;
    }
    function drawPlan(state){
        const {view}=state,plan=node('section','floor09-plan');
        plan.id=state.prefix+'-plan';plan.setAttribute('role','tabpanel');plan.setAttribute('aria-labelledby',state.prefix+'-tab-plan');
        const map=globalThis.PalataFloor09Map?.render({
            ...view,selectedRoom:state.selectedGate?null:state.selected,selectedGate:state.selectedGate
        },{
            selectRoom:id=>selectMapRoom(state,id),selectGate:id=>selectMapGate(state,id)
        });
        plan.append(map||reason('План поверху не завантажився.'));
        return plan;
    }
    function drawLocationArt(view){
        const location=node('figure','floor09-location-art'),image=document.createElement('img');
        const patient=view.mode!=='trip';
        image.src='assets/floor09/hall-'+(patient?'patient':'trip')+'.png';
        image.alt='Реабілітаційна зала · '+(patient?'Пацієнт':'Трип');
        image.draggable=false;
        const caption=node('figcaption','','Ви тут: '+text(view.room)+' · '+text(roomFor(view,view.room)?.name));
        location.append(image,caption);
        return location;
    }
    function roomBackdrop(id, mode, battle = false) {
        const image=node('img','floor09-room-backdrop');
        const file=id+'-'+mode+'.webp';
        if (battle) image.addEventListener('error', () => {
            image.src='assets/floor09/rooms/'+file;
        }, {once:true});
        image.src='assets/floor09/'+(battle?'arenas/':'rooms/')+file;
        image.alt='';
        image.draggable=false;
        return image;
    }
    function drawEncounterRoom(view, scene) {
        const room=String(view.room), encounter=encounterRooms[room], trip=view.mode==='trip';
        const stage=node('div','floor09-room-stage');
        stage.dataset.floor09RoomStage=room;
        stage.setAttribute('role','group');
        stage.setAttribute('aria-label',roomFor(view,room)?.name || room);
        stage.append(roomBackdrop(room,trip?'trip':'patient'));
        if(trip) {
            const actor=node('img','floor09-room-actor');
            actor.src=battleArt[encounter];actor.alt=encounterNames[encounter];actor.draggable=false;
            stage.append(actor);
        } else if(encounter!=='duo') {
            const portrait=node('figure','floor09-patient-photo'), image=node('img');
            image.src='assets/floor09/patient/'+encounter+'.png';
            image.alt=encounterNames[encounter]+' · звичайний образ';
            image.draggable=false;
            portrait.append(image,node('figcaption','',encounterNames[encounter]));
            stage.append(portrait);
        }
        // Keep the story's original interactive element and its accessible description.
        if(scene)stage.append(scene);
        return stage;
    }
    function appendActions(state,host,actions){
        for(const action of actions){
            const row=node('div','floor09-action-row'),b=button(action.label,()=>act(state,action.id),{floor09Action:text(action.id)});
            if(action.id==='alarm')b.classList.add('floor09-alarm');
            b.disabled=action.enabled!==true||typeof state.handlers.act!=='function';row.append(b);
            if(action.reason){const p=reason(action.reason);p.id=state.prefix+'-reason-'+state.reasonSerial++;b.setAttribute('aria-describedby',p.id);row.append(p);}host.append(row);
        }
    }
    function drawRoom(state){
        const {view}=state,current=roomFor(view,view.room),selected=roomFor(view,state.selected)||current;
        const sheet=node('section','floor09-paper');sheet.id=state.prefix+'-room';sheet.setAttribute('role','tabpanel');sheet.setAttribute('aria-labelledby',state.prefix+'-tab-room');sheet.tabIndex=0;
        const here=!state.selectedGate&&selected?.current;
        const heading=node('header','floor09-section-heading');
        const label=state.selectedGate?'Перехід '+gateSides[state.selectedGate].join('/')
            :selected?.staffOnly?'913 · Службове вікно'
            :selected?selected.id+' · '+text(selected.name):'Кімната '+text(view.room);
        if(!state.selectedGate){
            const staged=here&&Object.hasOwn(encounterRooms,String(view.room));
            heading.append(node('p','floor09-kicker',staged?(view.mode==='trip'?'Трип':'Пацієнт'):here?'Ви тут':'Огляд кімнати'));
        }
        const title=node('h2','floor09-room-title',label);title.tabIndex=-1;heading.append(title);sheet.append(heading);
        if(state.selectedGate){
            sheet.append(gateReason(view,state.selectedGate),button('До поточної кімнати '+text(view.room),
                ()=>selectRoom(state,view.room),{floor09Current:''}));
            return sheet;
        }
        let scene,stage;
        if(here){
            scene=globalThis.PalataFloor09StoryUI?.renderRoom(view,{inspect:id=>act(state,'story:'+id),act:id=>act(state,id),visit:state.sceneVisit,roomPainting:Object.hasOwn(encounterRooms,String(view.room))});
            if(Object.hasOwn(encounterRooms,String(view.room))){
                const finding=scene?.querySelector('.floor09-story-finding');
                stage=drawEncounterRoom(view,scene);
                sheet.prepend(stage);
                if(view.mode==='patient'){
                    const commission=globalThis.PalataFloor09Commissions?.render(view,{act:(id,anchor)=>act(state,id,anchor)});
                    if(commission)sheet.append(commission);
                }
                if(finding)sheet.append(finding);
            } else if(scene)sheet.append(scene);
        }
        if(selected&&!here){
            if(selected.staffOnly){
                const windowNote=reason('Службове вікно 913 доступне з коридору B. Вхід відсутній.');
                windowNote.dataset.floor09ServiceReason='';
                sheet.append(windowNote);
            }else{
                const gate=!selected.available&&view.mode==='trip'&&selected.section!=='A'
                    ?gateOpen(view,'AB')?'BC':'AB':null;
                if(gate)sheet.append(gateReason(view,gate));
                const move=(view.actions||[]).find(action=>action.id==='move:'+selected.id)||{
                    id:'move:'+selected.id,label:'Перейти: '+text(selected.id)+' · '+text(selected.name),
                    enabled:selected.available===true,reason:gate?null:selected.reason
                };
                appendActions(state,sheet,[move]);
            }
            sheet.append(button('До поточної кімнати '+text(view.room),()=>selectRoom(state,view.room),{floor09Current:''}));
        }
        const referral=state.handlers.diagnostic;
        if(here && referral?.inspect)sheet.append(button(referral.label,referral.inspect,{floor09Diagnostic:''}));
        if(view.lastReport){const summary=node('section','floor09-last-report');summary.append(node('h3','',view.lastReport.title||'Остання зустріч'),reason(view.lastReport.outcome==='victory'?'Перемогу збережено.':'Результат зустрічі збережено.'));if(view.lastReport.reward)summary.append(reason(view.lastReport.reward));if(typeof state.handlers.showReport==='function')summary.append(button('Переглянути звіт',()=>state.handlers.showReport(),{floor09ShowReport:''}));sheet.append(summary);}
        const tasks=node('section','floor09-current-actions');tasks.append(node('h3','','Дії · '+text(view.room)));
        const canTalk=String(selected?.id)===String(view.room)&&view.canTalkFixator;
        if(canTalk){
            const row=node('div','floor09-action-row');
            const talk=button('Поговорити з Фіксатором',()=>act(state,'talk:fixator',talk),{floor09TalkFixator:''});
            talk.setAttribute('aria-haspopup','dialog');
            row.append(talk);tasks.append(row);
        }
        const sceneActions=new Set(Array.from(scene?.querySelectorAll('[data-floor09-action]')||[],el=>el.dataset.floor09Action));
        if(stage && String(view.room)==='912' && view.mode==='patient'){
            const recording=view.actions?.find(action=>action.id==='record-apparatus');
            if(recording?.enabled && typeof state.handlers.act==='function'){
                const read=button(recording.label,()=>act(state,recording.id),{floor09Action:recording.id});
                read.classList.add('floor09-recorder-action');
                stage.append(read);sceneActions.add(recording.id);
            }
        }
        // Previewing a locked door from the map must not expose the current room's hidden clue.
        const clueAction = globalThis.PalataFloor09StoryUI?.clueAction(view.room);
        if(clueAction)sceneActions.add(clueAction);
        const actions=(Array.isArray(view.actions)?view.actions:[]).filter(action=>
            !sceneActions.has(action.id)&&!String(action.id).startsWith('move:')&&(action.id!=='alarm'||String(selected?.id)==='901'));
        if(actions.length)appendActions(state,tasks,actions);else if(!canTalk&&!sceneActions.size)tasks.append(reason('У цій кімнаті немає нових дій.'));
        if(actions.length||canTalk||!sceneActions.size)sheet.append(tasks);
        const moves=(Array.isArray(view.actions)?view.actions:[]).filter(action=>String(action.id).startsWith('move:'));
        if(moves.length){const travel=node('section','floor09-travel');travel.append(node('h3','','Двері та переходи'));appendActions(state,travel,moves);sheet.append(travel);}
        const encounters=(Array.isArray(view.encounters)?view.encounters:[]).filter(encounter=>String(encounter.room)===String(selected?.id||view.room));
        for(const encounter of encounters){
            const card=node('section','floor09-encounter');card.dataset.floor09Encounter=text(encounter.id);card.append(node('h3','',encounter.name));
            const ready=packageReady(view,encounter),isHere=String(encounter.room)===String(view.room),b=button(view.mode==='trip'?'Відкрити досьє':'Почати зустріч',()=>state.handlers.startEncounter?.(encounter.id),{floor09StartEncounter:text(encounter.id)});
            b.disabled=encounter.available!==true||!ready||!isHere||typeof state.handlers.startEncounter!=='function';card.append(b);
            const purse=view.firstPayouts?.[encounter.id];
            if(purse){
                card.append(reason(view.clears?.[encounter.id]?'Повторна зустріч · без виплати досвіду й срібла.'
                    :'Перша перемога: +'+purse.exp+' досвіду · +'+purse.silver+' срібла.','floor09-payout'));
            }
            if(isHere&&encounter.id==='duo'&&view.mode==='trip'&&view.commissions?.duo===3){
                card.append(reason('Розшифрована стрічка: на перший натиск Фіксатора — упертися. На наступний сигнал — влучити у Метронома, поки вона не підсилила напарницю.','floor09-recording-hint'));
            }
            if(encounter.reason)card.append(reason(encounter.reason));if(!isHere)card.append(reason('Потрібно перейти до кімнати '+text(encounter.room)+'.'));
            if(!ready)card.append(reason('Погоджений пакет бою ще не підключено.','floor09-package-note'));sheet.append(card);
        }
        if(view.room==='901'||String(view.room)==='901'){
            const back=button('↑ Повернутися на 10-й поверх',()=>state.handlers.returnTo10?.(),{floor09Return:''});back.classList.add('floor09-return');back.disabled=view.canLeave!==true||typeof state.handlers.returnTo10!=='function';sheet.append(back);
            if(!view.canLeave&&view.leaveReason)sheet.append(reason(view.leaveReason));
        }
        if(here&&!stage&&!scene?.dataset.handledFloor09Action)sheet.append(drawLocationArt(view));
        const notes=[...(Array.isArray(view.notes)?view.notes:[]),...(globalThis.PalataFloor09Commissions?.journal(view)||[])];
        if(notes.length){
            const secondary=Boolean(stage||scene?.dataset.handledFloor09Action);
            const section=node(secondary?'details':'section','floor09-notes');
            section.append(node(secondary?'summary':'h3','',secondary?'Записи поверху ('+notes.length+')':'Записи'));
            const list=node('ul');
            for(const entry of notes){const li=node('li','',typeof entry==='string'?entry:entry.text);if(entry?.id)li.dataset.floor09Note=entry.id;list.append(li);}
            section.append(list);sheet.append(section);
        }
        if(stage){
            const ledger=node('div','floor09-room-ledger');
            sheet.tabIndex=-1;
            ledger.setAttribute('role','region');
            ledger.setAttribute('aria-label','Дії та записи кімнати');
            ledger.tabIndex=0;
            for(const child of [...sheet.children])if(child!==stage)ledger.append(child);
            const encounterCard=ledger.querySelector('.floor09-encounter');
            if(view.mode==='trip'&&encounterCard)heading.after(encounterCard);
            sheet.append(ledger);
        }
        return sheet;
    }
    function draw(state){
        const old=state.root.querySelector('.floor09-paper'),scrollTop=state.resetScroll?0:old?.scrollTop||0;
        const ledgerTop=state.resetScroll?0:old?.querySelector('.floor09-room-ledger')?.scrollTop||0;
        const focused=state.root.contains(document.activeElement)?document.activeElement.dataset:{};
        const focusedAction=focused.floor09Action,focusedStoryObject=focused.floor09StoryObject;
        state.reasonSerial=0;state.resetScroll=false;
        rememberMapScroll(state);
        removeGateScroll(state);
        const body = state.root.querySelector('.floor09-body');
        const paper = drawRoom(state);
        state.root.toggleAttribute('data-object-room', Boolean(paper.querySelector('.floor09-knocks')));
        state.root.toggleAttribute('data-staged-room',Boolean(paper.querySelector('[data-floor09-room-stage]')));
        body.replaceChildren(drawPlan(state), paper);
        paper.scrollTop = scrollTop;
        const ledger=paper.querySelector('.floor09-room-ledger');
        if(ledger)ledger.scrollTop=ledgerTop;
        attachGateScroll(state, paper);
        setPanel(state, state.panel);
        if(focusedAction && body.querySelector('.floor09-note-in-hand')) {
            body.querySelector('.floor09-note-in-hand').focus({preventScroll:true});
        } else if(focusedAction){const target=[...body.querySelectorAll('[data-floor09-action]')].find(el=>el.dataset.floor09Action===focusedAction&&!el.disabled);(target||body.querySelector('.floor09-room-title'))?.focus({preventScroll:true});}
        if(focusedStoryObject){
            const finding=focusedStoryObject==='exam-couch'?'fixator':'metronome';
            if(focusedStoryObject==='knocks-sound'||focusedStoryObject==='knocks-window'){
                const ending=body.querySelector('[data-floor09-ending]');
                (ending||body.querySelector('[data-floor09-story-object="'+focusedStoryObject+'"]'))?.focus({preventScroll:true});
                return;
            }
            const target=body.querySelector('[data-floor09-story-finding="'+finding+'"]');
            if(target){target.tabIndex=-1;target.focus({preventScroll:true});}
        }
    }
    function render(host,view={},handlers={}){
        if(!host?.replaceChildren)throw new TypeError('Floor09 UI requires a host element.');
        let state=states.get(host);
        if(!state||!host.contains(state.root)){
            removeGateScroll(state);
            const root=node('section','floor09-ui');root.setAttribute('aria-label','Дев’ятий поверх');root.dataset.floor09Ui='';
            state={root,host,view,handlers,prefix:'floor09-'+(++serial),selected:String(view.room||'901'),panel:startsInRoom(String(view.room))?'room':'plan',sceneVisit:{},reasonSerial:0};states.set(host,state);
            const header=node('header','floor09-header'),identity=node('div','floor09-identity');identity.append(node('p','floor09-kicker','Палата 404 · план відділення'),node('h1','','9-й поверх'));state.location=node('p','floor09-location');identity.append(state.location);header.append(identity);
            root.append(header);
            const tabs=node('nav','floor09-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','План і кімната');for(const [id,label]of [['plan','План'],['room','Кімната й дії']]){const tab=button(label,()=>selectPanel(state,id),{floor09Panel:id});tab.id=state.prefix+'-tab-'+id;tab.setAttribute('role','tab');tab.setAttribute('aria-controls',state.prefix+'-'+id);tabs.append(tab);}tabs.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const panel=event.key==='Home'?'plan':event.key==='End'?'room':state.panel==='plan'?'room':'plan';selectPanel(state,panel);tabs.querySelector('[data-floor09-panel="'+panel+'"]').focus();});root.append(tabs,node('div','floor09-body'));state.message=reason('','floor09-message');state.message.setAttribute('role','status');state.message.setAttribute('aria-live','polite');root.append(state.message);host.replaceChildren(root);
        }
        const changed=String(state.view.room)!==String(view.room);state.view=view;state.handlers=handlers;
        if(changed){state.sceneVisit={};if(startsInRoom(String(view.room)))state.panel='room';}
        if(changed||!roomFor(view,state.selected)){state.selected=String(view.room||'901');state.selectedGate=null;state.resetScroll=true;}
        state.root.dataset.mode=view.mode==='trip'?'trip':'patient';state.root.dataset.active=String(view.active!==false);
        const current=roomFor(view,view.room);state.location.textContent=(view.mode==='trip'?'Трип':'Пацієнт')+' · '+text(view.room)+(current?.name?' · '+current.name:'');
        const message=text(view.message);
        const locationOnly=startsInRoom(String(view.room)) && message===text(current?.name)+'.';
        state.message.textContent=locationOnly?'':message;state.message.hidden=locationOnly||!message;
        draw(state);return state.root;
    }
    const battleArt={fixator:'assets/floor09/trip/fixator-solo.png',metronome:'assets/floor09/trip/metronome-solo.png',duo:'assets/floor09/trip/duo.png','903':'assets/floor09/trip/fixator-solo.png','906':'assets/floor09/trip/metronome-solo.png','912':'assets/floor09/trip/duo.png'};
    const encounterNames={fixator:'Фіксатор',metronome:'Метроном',duo:'Фіксатор і Метроном','903':'Фіксатор','906':'Метроном','912':'Фіксатор і Метроном'};
    function renderDuoPrelude(host,{message,begin,back}){
        const root=node('section','floor09-ui floor09-duo-prelude');
        root.dataset.floor09DuoPrelude='';
        root.setAttribute('aria-label','Перед зустріччю в залі 912');
        const header=node('header','floor09-header');
        const identity=node('div','floor09-identity');
        const title=node('h1','','Фіксатор і Метроном');
        title.tabIndex=-1;
        identity.append(node('p','floor09-kicker','Зала 912 · Трип'),title);
        header.append(identity);

        const body=node('div','floor09-duo-prelude-body');
        const scene=node('figure','floor09-duo-prelude-scene');
        const sisters=node('img');
        sisters.src=battleArt.duo;
        sisters.alt='Фіксатор і Метроном простягають руки одне до одного';
        sisters.draggable=false;
        scene.append(roomBackdrop('912','trip'),sisters);

        const moment=node('div','floor09-duo-prelude-moment');
        const hands=node('figure','floor09-duo-prelude-hands');
        const detail=node('img');
        detail.src=battleArt.duo;
        detail.alt='Зчеплені руки сестер';
        detail.draggable=false;
        hands.append(detail);
        moment.append(hands,node('p','floor09-duo-prelude-line','Вони знаходять руки одна одної. Пальці змикаються.'));
        if(message){const status=reason(message);status.setAttribute('role','status');moment.append(status);}
        const actions=node('div','floor09-duo-prelude-actions');
        actions.append(button('Почати бій',begin,{floor09DuoStart:''}),
            button('Назад',back,{floor09DuoBack:''}));
        moment.append(actions);
        body.append(scene,moment);
        root.append(header,body);
        root.addEventListener('keydown',event=>{if(event.key==='Escape')back();});
        removeGateScroll(states.get(host));
        host.replaceChildren(root);
        title.focus({preventScroll:true});
        return root;
    }
    function put(el,value){const next=text(value);if(el.textContent!==next)el.textContent=next;}
    function meter(label){const box=node('div','floor09-health'),caption=node('span'),bar=document.createElement('meter');bar.min=0;bar.setAttribute('aria-label',label);box.append(caption,bar);return{box,caption,bar};}
    function health(target,hp,maxHp){const current=Math.max(0,Number(hp)||0),max=Math.max(1,Number(maxHp)||1);put(target.caption,'HP '+current+' / '+max);target.bar.max=max;target.bar.value=Math.min(current,max);}
    const duoNotes = {
        warning: { icon: 'bell', label: 'Посилить Фіксатора', hint: 'Влуч у Метронома, щоб перервати' },
        interrupted: { icon: 'check', label: 'Сигнал зірвано' },
        boosted: { icon: 'lightning', label: 'Наступний удар посилено' }
    };

    function makeDuoNote(enemyId) {
        const box = node('div', 'floor09-duo-note');
        box.id = 'floor09-duo-feedback-' + enemyId;
        box.dataset.floor09DuoNote = enemyId;
        box.hidden = true;
        const icon = node('img', 'floor09-duo-note-icon');
        icon.alt = '';
        icon.setAttribute('aria-hidden', 'true');
        icon.draggable = false;
        const label = node('strong');
        const countdown = node('time', 'floor09-duo-countdown');
        countdown.dataset.floor09DuoCountdown = '';
        countdown.setAttribute('role', 'timer');
        const hint = node('p', 'floor09-duo-hint');
        box.append(icon, label, countdown, hint);
        return { box, icon, label, countdown, hint };
    }

    function showDuoNote(entry, kind) {
        const note = entry?.note;
        if (!note) return;
        note.box.hidden = !kind;
        if (kind) entry.button.setAttribute('aria-describedby', note.box.id);
        else entry.button.removeAttribute('aria-describedby');
        if (!kind) {
            delete note.box.dataset.floor09DuoState;
            return;
        }
        const copy = duoNotes[kind];
        if (note.box.dataset.floor09DuoState !== kind) {
            note.box.dataset.floor09DuoState = kind;
            note.icon.src = 'assets/icons/' + copy.icon + '.svg';
            put(note.label, copy.label);
            put(note.hint, copy.hint);
        }
        note.countdown.hidden = kind !== 'warning';
        note.hint.hidden = !copy.hint;
    }

    function announceBattleCue(state, id, message) {
        if (state.announcedCue === id) return;
        state.announcedCue = id;
        state.announcer.replaceChildren(document.createTextNode(message));
    }

    function countdown(time, cue, now) {
        const remaining = Math.max(0, (cue.dueAt - now) / 1000);
        put(time, remaining.toFixed(1).replace('.', ',') + ' с');
        if (Number.isFinite(cue.dueAt)) time.dateTime = new Date(cue.dueAt).toISOString();
    }
    function addDuoArtTargets(art,state,host){
        const pair=node('div','floor09-pair-figures');
        pair.setAttribute('role','group');
        pair.setAttribute('aria-label','Оберіть суперника на зображенні');
        state.figureTargets=new Map();
        for(const id of ['fixator','metronome']){
            const hit=button('',()=>{
                state.selected=id;
                renderBattle(host,state.view,state.handlers);
            },{floor09ActorTarget:id});
            hit.setAttribute('aria-label','Обрати на зображенні: '+encounterNames[id]);
            hit.append(node('span','',encounterNames[id]));
            state.figureTargets.set(id,hit);pair.append(hit);
        }
        art.append(pair);
    }

    function showBattleHistory(state, view) {
        const entries=view.events||[];
        if(state.lastJournalEvent===entries.at(-1)?.id && state.log.childElementCount)return;
        state.lastJournalEvent=entries.at(-1)?.id;
        // While the cue is live it owns the pinned row. Keep its original
        // timestamp in the history once it resolves, without a second copy.
        const rows=entries.filter(e=>!(e.type==='cue' && e.at===view.cue?.startedAt));
        state.log.replaceChildren(...rows.reverse().map(event=>{
            const seconds=Math.max(0,Math.floor((event.at-view.startedAt)/1000));
            const stamp='+'+String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
            const row=node('li');
            row.dataset.kind=event.type==='enemy-attack'?'counter':event.type;
            row.append(node('time','',stamp),node('span','raid-log-copy',event.message));
            return row;
        }));
        if(!rows.length)state.log.append(node('li','','Початок бою'));
    }

    function showJournalCue(state,cue,now){
        const current=state.preparation;
        current.hidden=!cue || cue.dueAt<=now;
        if(current.hidden)return;
        const press=cue.kind==='press';
        current.dataset.kind=press?'heavy':'signal';
        put(current.querySelector('strong'),press
            ?cue.boosted?'Фіксатор готує посилений натиск':cue.name
            :cue.supportOnly?'Метроном посилить Фіксатора':'Метроном готує сигнал');
        put(current.querySelector('small'),press
            ?cue.braced?'Упор утримано':'Упертися · −50% шкоди'
            :duoNotes.warning.hint);
        countdown(current.querySelector('time'),cue,now);
    }

    // Consume only new journal entries. Repainting the same target or loading a
    // fight in progress must not replay the impact that preceded the save.
    function showBattleImpacts(state, view) {
        const last = state.shownEvent;
        state.shownEvent = view.lastEvent?.id ?? null;
        if (last === undefined || state.shownEvent === last || !view.events) return;
        const first = view.events.findIndex(event => event.id === last) + 1;
        for (const event of view.events.slice(first)) {
            if (event.type !== 'attack' && event.type !== 'enemy-attack') continue;
            if (view.now - event.at > 1000) continue;
            const incoming = event.type === 'enemy-attack';
            const miss = !incoming && !event.hit;
            const impact = node('div', 'floor09-impact');
            impact.dataset.effect = miss ? 'miss' : incoming ? 'counter' : 'hit';
            impact.dataset.actor = incoming ? event.actor : event.target;
            impact.setAttribute('aria-hidden', 'true');
            const label = incoming ? 'Вам ' : event.critical ? 'Крит. ' : '';
            const kind = incoming ? 'counter' : miss ? 'miss' : event.critical ? 'critical' : 'hit';
            impact.append(node('span', 'raid-float ' + kind, miss ? 'Промах' : label + '−' + event.damage + ' HP'));
            state.art.append(impact);
            // Also remove the static number if the user prefers reduced motion.
            setTimeout(() => impact.remove(), 950);
        }
    }

    // The header, clock, journal, identification card and actions are registered
    // to the same painted 1200 × 675 frame as the raids on the tenth floor.
    function makeArena(host,view,handlers) {
        const root=document.getElementById('floor09-arena').content.firstElementChild.cloneNode(true);
        const get=selector=>root.querySelector(selector);
        const action=id=>get('[data-floor09-battle-action="'+id+'"]');
        const room=encounterRoomIds[view.encounter] || view.encounter;
        const duo=room==='912';
        const state={
            root, id:view.id, view, handlers, selected:null, enemyNodes:new Map(),
            art:get('.floor09-battle-art'), image:get('.floor09-actor'), enemies:get('.floor09-targets'),
            cue:get('.floor09-cue'), cueName:get('.floor09-cue strong'), cueHelp:get('.floor09-cue p'),
            countdown:get('[data-floor09-countdown]'), elapsed:get('.raid-clock time'),
            attack:action('attack'), brace:action('brace'), reload:action('reload'), retreat:action('retreat'),
            braceLabel:get('.raid-brace span'), attackLabel:get('.raid-strike-target'),
            player:meter('Здоров’я гравця'), ammo:get('.raid-weapon-caption'), readiness:get('.floor09-battle-readiness'),
            announcer:get('.floor09-announcer'), preparation:get('.raid-preparation'), status:get('.floor09-battle-status'),
            focus:get('[data-opponent]'), stance:get('.raid-stance'), damage:get('[data-impact]'), log:get('#floor09-hit-log')
        };
        root.dataset.duo=String(duo);
        root.dataset.outcome='';
        put(get('.raid-room b'),room);
        put(get('.raid-boss-tag'),duo?'ДУЕТ':'БОС');
        state.art.dataset.arena=room;
        state.art.prepend(roomBackdrop(room,'trip',true));
        state.image.src=battleArt[view.encounter];
        state.image.alt=encounterNames[view.encounter];
        state.image.addEventListener('error',()=>{
            state.image.hidden=true;
            get('.floor09-package-note').hidden=false;
        });
        if(duo)addDuoArtTargets(state.art,state,host);
        const frame=document.getElementById('battle-arena-screen');
        state.art.after(frame.querySelector('.raid-hud-art').cloneNode(true));
        get('.raid-journal').prepend(frame.querySelector('.raid-journal-header').cloneNode(true));
        get('.raid-player').append(state.player.box);
        put(get('.raid-player h2'),playerName);
        put(get('.raid-protection b'),view.player.armor);
        renderPaperDollAt(get('.character-paperdoll'),'floor09-portrait-');

        const loadout=globalThis.PalataRaidHUD;
        const item=getEquippedItem('weapon');
        const ranged=view.player.maxAmmo>0;
        const armed=item && raidWeaponKind(item)===(ranged?'ranged':'melee');
        const descriptor=armed && PAPER_DOLL_ITEMS.find(i=>i.id===item.paperDollId);
        const source=loadout?.weaponImage(descriptor);
        const title=get('.raid-loadout-name');
        put(title,armed && loadout ? loadout.weaponLabel(item,true) : ranged?'Вогнепальна зброя':'Без зброї');
        if (armed && loadout) title.title=loadout.weaponLabel(item);
        get('.weapon-icon-frame').innerHTML=source && loadout ? loadout.weaponThumbnail(source) : iconHTML(armed?item.icon:(ranged?'pistol':'boxing'),'large');
        state.preparation.querySelector('small').id='floor09-brace-hint-'+(++serial);
        state.brace.title='Упор зменшує шкоду вдвічі. Наступна атака — за 2 с після контакту.';
        state.brace.onclick=()=>{if(state.view.canBrace)state.handlers.battleAction?.({type:'brace'});};
        state.attack.onclick=()=>{
            if(state.view.attackAvailable && state.view.enemies.some(enemy=>enemy.alive && enemy.id===state.selected))
                state.handlers.battleAction?.({type:'attack',target:state.selected});
        };
        state.reload.onclick=()=>{if(state.view.reloadAvailable)state.handlers.battleAction?.({type:'reload'});};
        state.retreat.onclick=()=>state.handlers.battleAction?.({type:'retreat'});
        const toggle=get('.raid-log-toggle');
        const drawer=get('#floor09-log-drawer');
        toggle.onclick=()=>{
            drawer.hidden=!drawer.hidden;
            toggle.setAttribute('aria-expanded',String(!drawer.hidden));
        };
        host.replaceChildren(root);
        loadout?.fitField(get('.raid-player h2'),19,10.5);
        loadout?.fitField(get('.raid-loadout-name'),18,12);
        state.figure=globalThis.PalataBattleStage?.mount(state.image,encounterRooms[room]);
        return state;
    }

    function battleTarget(state,host,enemy,duo) {
        const target=button('',()=>{
            state.selected=enemy.id;
            renderBattle(host,state.view,state.handlers);
        },{floor09Target:enemy.id});
        const name=node('strong'), hp=meter('Здоров’я: '+text(enemy.name));
        target.classList.add('floor09-target');
        target.append(name,hp.box);
        const note=duo?makeDuoNote(enemy.id):null;
        if(note)state.root.querySelector('.raid-alerts').append(note.box);
        state.enemies.append(target);
        const entry={button:target,name,hp,note};
        state.enemyNodes.set(enemy.id,entry);
        return entry;
    }

    function renderReport(host,view,handlers) {
        const report=view.report||view.result||{};
        const room=encounterRoomIds[view.encounter]||view.encounter;
        const root=node('section','floor09-ui floor09-battle');
        root.dataset.floor09Battle='';
        root.dataset.outcome=report.outcome||view.outcome||'finished';
        root.dataset.duo=String(room==='912');
        root.setAttribute('aria-label','Післябойовий протокол');
        const header=node('header','floor09-header');
        const identity=node('div','floor09-identity');
        identity.append(node('p','floor09-kicker','Палата 404 · 9-й поверх · Трип'),node('h1','',encounterNames[room]));
        header.append(identity);
        const body=node('div','floor09-battle-body'), art=node('figure','floor09-battle-art');
        art.dataset.arena=room;
        const image=node('img');
        image.src=battleArt[room];
        image.alt=encounterNames[room];
        art.append(roomBackdrop(room,'trip',true),image);
        const controls=node('section','floor09-battle-controls'),scroll=node('div','floor09-battle-scroll');
        const result=node('section','floor09-battle-result');
        result.setAttribute('role','status');
        const roster=(report.enemies||view.enemies||[]).map(enemy=>typeof enemy==='string' ? enemy
            : text(enemy.name)+': '+(enemy.alive?'залишилася в бою':'подолано'));
        result.append(node('h2','',report.title||(root.dataset.outcome==='victory'?'Перемога':'Бій завершено')),reason(roster.join(' · '),''));
        if(room==='912' && report.outcome==='victory' && handlers.diagnostic?.inspect)
            result.append(button(handlers.diagnostic.label,handlers.diagnostic.inspect,{floor09Diagnostic:''}));
        if(report.reward)result.append(reason(report.reward,'floor09-result-reward'));
        const receipt=view.receipt||report.receipt;
        if(receipt)result.append(reason('Відзнака: '+text(receipt),'floor09-receipt'));
        if(report.message)result.append(reason(report.message,''));
        const events=room==='912' && globalThis.buildFloor09KeyEvents?.(report.floor09KeyEvents);
        if(events)result.append(events);
        if(view.message)scroll.append(reason(view.message,'floor09-battle-status'));
        scroll.append(result);
        const footer=node('footer','floor09-battle-actions');
        footer.append(button('Повернутися до поверху',()=>handlers.battleAction?.({type:'continue'}),{floor09BattleAction:'continue'}));
        controls.append(scroll,footer);
        body.append(art,controls);
        root.append(header,body);
        host.replaceChildren(root);
        battles.delete(host);
        globalThis.PalataBattleStage?.mount(image,encounterRooms[room])?.setLiving([]);
        return root;
    }

    function renderBattle(host,view={},handlers={}){
        if(!host?.replaceChildren)throw new TypeError('Floor09 battle UI requires a host element.');
        if(view.report||view.result||view.outcome)return renderReport(host,view,handlers);
        let state=battles.get(host);
        if(!state||!host.contains(state.root)||state.id!==view.id){
            removeGateScroll(states.get(host));
            state=makeArena(host,view,handlers);
            battles.set(host,state);
        }
        state.view=view;
        state.handlers=handlers;
        const duo=state.root.dataset.duo==='true';
        const enemies=view.enemies,living=enemies.filter(enemy=>enemy.alive);
        health(state.player,view.player.hp,view.player.maxHp);
        state.figure?.setLiving(living.map(enemy=>enemy.id));
        if(!living.some(enemy=>enemy.id===state.selected))state.selected=living[0]?.id||null;
        for(const enemy of enemies){
            const entry=state.enemyNodes.get(enemy.id)||battleTarget(state,host,enemy,duo);
            put(entry.name,enemy.name);
            health(entry.hp,enemy.hp,enemy.maxHp);
            entry.button.disabled=!enemy.alive;
            entry.button.setAttribute('aria-pressed',String(state.selected===enemy.id));
            entry.button.dataset.guarded=String(Boolean(enemy.guarded));
            const figure=state.figureTargets?.get(enemy.id);
            if(figure){
                figure.hidden=!enemy.alive;
                figure.setAttribute('aria-pressed',String(state.selected===enemy.id));
            }
        }
        const target=living.find(enemy=>enemy.id===state.selected);
        if(target) {
            put(state.focus,target.name);
            put(state.stance,target.guarded?'Захищена стійка':'Відкрита ціль');
            put(state.damage,'Влучання   −'+target.normalHit+' HP');
            put(state.attackLabel,target.name);
        }
        const cue = view.cue;
        const now = Number.isFinite(view.now) ? view.now : Date.now();
        const warning = duo && cue?.kind === 'signal' && cue.supportOnly;
        const boosted = duo && view.supportReady;
        // Defeats and reloads can follow an interrupt in the same turn.
        const latestMove = duo && view.phase === 'recovery' && view.events?.findLast(event =>
            ['attack', 'interrupt', 'enemy-attack', 'support', 'cue'].includes(event.type));
        const interrupted = latestMove?.type === 'interrupt' && latestMove.target === 'metronome';
        if (duo) {
            showDuoNote(state.enemyNodes.get('metronome'), warning ? 'warning' : interrupted ? 'interrupted' : null);
            showDuoNote(state.enemyNodes.get('fixator'), boosted ? 'boosted' : null);
            if (warning && cue.dueAt > now) {
                announceBattleCue(state, cue.id, 'Метроном. ' + duoNotes.warning.label + '. ' + duoNotes.warning.hint + '.');
            } else if (interrupted) {
                announceBattleCue(state, latestMove.id, duoNotes.interrupted.label + '.');
            } else if (boosted && !state.duoBoosted) {
                announceBattleCue(state, view.lastEvent?.id, 'Фіксатор. ' + duoNotes.boosted.label + '.');
            }
            state.duoBoosted = boosted;
        }

        // The press countdown belongs to the journal, even when its drawer is closed.
        const press = cue?.kind === 'press';
        state.cue.hidden = cue?.kind !== 'signal' || warning;
        if (!state.cue.hidden) {
            state.cue.dataset.kind = text(cue.kind);
            state.cue.dataset.interruptible = String(Boolean(cue.interruptible));
            const title = cue.name || 'Метроном подає сигнал';
            put(state.cueName, title);
            put(state.cueHelp, duoNotes.warning.hint);
            if (cue.dueAt > now) announceBattleCue(state, cue.id, title + '. ' + state.cueHelp.textContent);
        }
        if (press) {
            state.brace.setAttribute('aria-describedby',state.preparation.querySelector('small').id);
            if (cue.dueAt > now) {
                const hint = cue.braced ? 'Упор зменшить шкоду вдвічі' : 'Натисни «Упертися», щоб зменшити шкоду вдвічі';
                announceBattleCue(state, cue.id, cue.name + '. ' + (cue.boosted ? duoNotes.boosted.label + '. ' : '') + hint);
            }
        } else state.brace.removeAttribute('aria-describedby');
        state.brace.hidden=!living.some(enemy=>enemy.id==='fixator');
        put(state.braceLabel,cue?.braced?'Упор утримано':'Упертися');
        state.retreat.disabled=typeof handlers.battleAction!=='function';
        const last=view.lastEvent;
        const duplicate=last?.type==='cue'||interrupted&&last?.type==='interrupt'||boosted&&last?.type==='support';
        const message=view.message||last?.message;
        put(state.status,duplicate && message===last.message ? '' : message);
        showBattleImpacts(state,view);
        showBattleHistory(state,view);
        updateBattleClock(host,view);
        return state.root;
    }

    function updateBattleClock(host,projection={}){
        const state=battles.get(host);
        if(!state||!host.contains(state.root))return false;
        const view={...state.view,...projection};
        state.view=view;
        const now=Number.isFinite(view.now)?view.now:Date.now();
        const elapsed=Math.max(0,Math.floor((now-(view.startedAt??now))/1000));
        put(state.elapsed,String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(elapsed%60).padStart(2,'0'));
        globalThis.PalataRaidHUD?.setDial?.(state.elapsed,elapsed);
        const target=view.enemies?.find(enemy=>enemy.id===state.selected && enemy.alive);
        const inactive=typeof state.handlers.battleAction!=='function';
        state.attack.disabled=inactive||!view.attackAvailable||!target;
        state.brace.disabled=inactive||!view.canBrace;
        state.reload.hidden=!view.player.maxAmmo;
        state.reload.disabled=inactive||!view.reloadAvailable;
        const seconds=ms=>(Math.ceil(ms/100)/10).toFixed(1).replace('.',',')+' с';
        put(state.ammo,view.player.maxAmmo?'Набої '+view.player.ammo+' / '+view.player.maxAmmo:'Ближній бій');
        put(state.reload,view.reloadMs>0?'Зарядка…':'Зарядити');
        const readiness=view.reloadMs>0?'Зарядка · '+seconds(view.reloadMs)
            :view.attackAvailable?'Атака готова':view.cooldownMs>0?'За '+seconds(view.cooldownMs):'Очікування';
        put(state.readiness,readiness);
        state.readiness.dataset.ready=String(Boolean(view.attackAvailable));
        showJournalCue(state,view.cue,now);
        if (view.cue) {
            const note = state.enemyNodes.get('metronome')?.note;
            if (note?.box.dataset.floor09DuoState === 'warning') countdown(note.countdown, view.cue, now);
            else if (!state.cue.hidden) countdown(state.countdown, view.cue, now);
        }
        return true;
    }
    globalThis.PalataFloor09UI=Object.freeze({render,renderDuoPrelude,renderBattle,updateBattleClock});
})();
