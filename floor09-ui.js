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
    function health(target,hp,maxHp){const current=Math.max(0,Number(hp)||0),max=Math.max(1,Number(maxHp)||1);put(target.caption,current+' / '+max+' HP');target.bar.max=max;target.bar.value=Math.min(current,max);}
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
        const strikes = (view.events || []).filter(e => e.type === 'attack' || e.type === 'enemy-attack').slice(-3);
        state.history.hidden = !strikes.length;
        if (state.lastStrike === strikes.at(-1)?.id) return;
        state.lastStrike = strikes.at(-1)?.id;
        state.history.replaceChildren(node('strong', '', 'Останні удари'));
        for (const strike of strikes) {
            const row = node('div');
            const incoming = strike.type === 'enemy-attack';
            const opponent = encounterNames[incoming ? strike.actor : strike.target];
            const action = incoming ? opponent + ' → ви' : 'Ви → ' + opponent;
            const effect = strike.hit === false ? 'Промах' : '−' + strike.damage + ' HP';
            row.append(node('span', '', action), node('b', '', effect));
            state.history.append(row);
        }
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
            impact.append(node('span', '', miss ? 'Промах' : label + '−' + event.damage + ' HP'));
            state.art.append(impact);
            // Also remove the static number if the user prefers reduced motion.
            setTimeout(() => impact.remove(), 950);
        }
    }

    function renderBattle(host,view={},handlers={}){
        if(!host?.replaceChildren)throw new TypeError('Floor09 battle UI requires a host element.');
        const encounter = view.encounter || view.report?.encounter;
        const duo = encounter === '912' || encounter === 'duo';
        let state=battles.get(host);
        if(!state||!host.contains(state.root)||state.id!==view.id){
            removeGateScroll(states.get(host));
            const root=node('section','floor09-ui floor09-battle');root.dataset.floor09Battle='';root.dataset.duo=String(duo);root.setAttribute('aria-label','Бій на дев’ятому поверсі');
            state={root,id:view.id,view,handlers,selected:null,enemyNodes:new Map(),artPath:null};battles.set(host,state);
            const header=node('header','floor09-header'),identity=node('div','floor09-identity');identity.append(node('p','floor09-kicker','Палата 404 · 9-й поверх · Трип'));state.title=node('h1');identity.append(state.title);header.append(identity);state.player=meter('Здоров’я гравця');header.append(state.player.box);root.append(header);
            const body=node('div','floor09-battle-body'),art=node('figure','floor09-battle-art');state.image=document.createElement('img');state.image.draggable=false;state.image.decoding='async';state.artMissing=reason('Погоджений образ зустрічі недоступний.','floor09-package-note');state.artMissing.hidden=true;state.image.addEventListener('error',()=>{state.image.hidden=true;state.artMissing.hidden=false;});art.append(state.image,state.artMissing);
            state.art=art;
            const arena=encounterRoomIds[encounter]||encounter;
            if(Object.hasOwn(encounterRooms,arena)){
                art.dataset.arena=arena;art.prepend(roomBackdrop(arena,'trip',true));
            }
            if(duo)addDuoArtTargets(art,state,host);
            body.append(art);
            const controls=node('section','floor09-battle-controls');controls.setAttribute('aria-label','Стан бою та дії');const scroll=node('div','floor09-battle-scroll');
            state.cue=node('section','floor09-cue');state.cue.dataset.floor09Cue='';state.cue.setAttribute('aria-label','Сигнал суперника');state.cueName=node('strong');state.countdown=node('time','floor09-cue-countdown');state.countdown.dataset.floor09Countdown='';state.countdown.setAttribute('aria-hidden','true');state.cueHelp=reason('');state.cue.append(state.cueName,state.countdown,state.cueHelp);scroll.append(state.cue);
            state.support=reason('','floor09-support');scroll.append(state.support);
            state.brace=button('Упертися',()=>{if(state.view.canBrace)state.handlers.battleAction?.({type:'brace'});},{floor09BattleAction:'brace'});
            state.brace.hidden=true;state.braceLabel=node('span','','Упертися');
            state.brace.replaceChildren(state.braceLabel,node('small','','½ шкоди · +2 с'));
            state.brace.title='Під час натиску Фіксатора зменшує шкоду вдвічі. Наступна атака — за 2 с після контакту.';
            state.cueHelp.id='floor09-brace-hint-'+(++serial);
            state.brace.setAttribute('aria-describedby',state.cueHelp.id);
            const enemies=node('div','floor09-targets');enemies.setAttribute('role','group');enemies.setAttribute('aria-label','Оберіть ціль');state.enemies=enemies;scroll.append(enemies);
            if (duo) scroll.append(state.cue);
            state.status=reason('','floor09-battle-status');state.status.setAttribute('role','status');state.status.setAttribute('aria-live','polite');scroll.append(state.status);
            state.history=node('section','floor09-battle-history');
            state.history.hidden=true;
            scroll.append(state.history);
            state.result=node('section','floor09-battle-result');state.result.setAttribute('role','status');scroll.append(state.result);controls.append(scroll);
            state.readiness=reason('','floor09-battle-readiness');controls.append(state.readiness);
            const footer=node('footer','floor09-battle-actions');state.attack=button('Атакувати',()=>{const latest=state.view;if(latest.attackAvailable&&state.selected&&latest.enemies?.some(enemy=>enemy.id===state.selected&&enemy.alive))state.handlers.battleAction?.({type:'attack',target:state.selected});},{floor09BattleAction:'attack'});state.attack.classList.add('floor09-primary');
            state.reload=button('Зарядити',()=>{if(state.view.reloadAvailable)state.handlers.battleAction?.({type:'reload'});},{floor09BattleAction:'reload'});state.reload.hidden=true;
            state.retreat=button('Відступити',()=>state.handlers.battleAction?.({type:state.ended?'continue':'retreat'}),{floor09BattleAction:'retreat'});footer.append(state.attack,state.brace,state.reload,state.retreat);controls.append(footer);body.append(controls);root.append(body);state.announcer=node('p','floor09-announcer');state.announcer.setAttribute('role','alert');state.announcer.setAttribute('aria-atomic','true');root.append(state.announcer);host.replaceChildren(root);
        }
        state.view=view;state.handlers=handlers;
        const ended=Boolean(view.report||view.result||view.outcome),victory=(view.report?.outcome||view.result?.outcome||view.outcome)==='victory';state.ended=ended;state.root.dataset.phase=text(view.phase);state.root.dataset.outcome=ended?(victory?'victory':'defeat'):'';
        put(state.title,encounterNames[encounter]||'Зустріч на дев’ятому поверсі');state.player.box.hidden=!view.player;if(view.player)health(state.player,view.player.hp,view.player.maxHp);
        const artPath=battleArt[encounter];if(state.artPath!==artPath){state.artPath=artPath;state.image.hidden=!artPath;state.artMissing.hidden=Boolean(artPath);if(artPath){state.image.src=artPath;state.image.alt=encounterNames[encounter]+' · погоджений образ';}}
        const enemies=Array.isArray(view.enemies)?view.enemies:[],living=enemies.filter(enemy=>enemy.alive);
        if (artPath && !state.figure) {
            state.figure = globalThis.PalataBattleStage?.mount(state.image,encounterRooms[state.art.dataset.arena]);
        }
        state.figure?.setLiving(ended ? [] : living.map(enemy => enemy.id));
        if(!living.some(enemy=>enemy.id===state.selected))state.selected=living[0]?.id||null;
        for (const [id, entry] of state.enemyNodes) {
            if (enemies.some(enemy => enemy.id === id)) continue;
            entry.container.remove();
            state.enemyNodes.delete(id);
        }
        for (const enemy of enemies) {
            let entry = state.enemyNodes.get(enemy.id);
            if (!entry) {
                const target = button('', () => {
                    state.selected = enemy.id;
                    renderBattle(host, state.view, state.handlers);
                }, { floor09Target: enemy.id });
                const name = node('strong');
                const hp = meter('Здоров’я: ' + text(enemy.name));
                const status = node('span', 'floor09-target-state');
                target.classList.add('floor09-target');
                target.append(name, hp.box, status);
                const note = duo ? makeDuoNote(enemy.id) : null;
                const container = note ? node('div', 'floor09-duo-target') : target;
                if (note) container.append(target, note.box);
                state.enemies.append(container);
                entry = { button: target, container, name, hp, status, note };
                state.enemyNodes.set(enemy.id, entry);
            }
            put(entry.name, enemy.name);
            health(entry.hp, enemy.hp, enemy.maxHp);
            entry.button.disabled = !enemy.alive || ended;
            entry.button.setAttribute('aria-pressed', String(state.selected === enemy.id));
            const figure=state.figureTargets?.get(enemy.id);
            if(figure){
                figure.hidden=ended||!enemy.alive;
                figure.setAttribute('aria-pressed',String(state.selected===enemy.id));
            }
            const stance = enemy.guarded ? 'Захищена стійка' : 'Відкрита ціль';
            const strike = duo ? 'влучання' : 'звичайне влучання';
            put(entry.status, !enemy.alive ? 'Подолано' : stance + ' · ' + strike + ': −' + enemy.normalHit + '\u00a0HP');
            entry.button.dataset.guarded = String(Boolean(enemy.guarded));
        }
        const cue = view.cue;
        const now = Number.isFinite(view.now) ? view.now : Date.now();
        const warning = duo && !ended && cue?.kind === 'signal' && cue.supportOnly;
        const boosted = duo && !ended && view.supportReady;
        // Defeats and reloads can follow an interrupt in the same turn.
        const latestMove = duo && !ended && view.phase === 'recovery' && view.events?.findLast(event =>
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

        state.cue.hidden = !cue || ended || warning;
        if (!state.cue.hidden) {
            state.cue.dataset.kind = text(cue.kind);
            state.cue.dataset.interruptible = String(Boolean(cue.interruptible));
            const title = cue.name || (cue.kind === 'press' ? 'Фіксатор готує натиск' : 'Метроном подає сигнал');
            put(state.cueName, title);
            put(state.cueHelp, cue.interruptible ? 'Влучіть у Метронома до завершення сигналу, щоб перервати його.'
                : 'Упор удвічі зменшує шкоду від натиску. Наступна атака — за 2 с після контакту.');
            if (cue.dueAt > now) {
                const boostNotice = duo && cue.boosted ? duoNotes.boosted.label + '. ' : '';
                announceBattleCue(state, cue.id, title + '. ' + boostNotice + state.cueHelp.textContent);
            }
        }
        state.support.hidden = duo || !view.supportReady || ended;
        state.brace.hidden=ended||!enemies.some(enemy=>enemy.id==='fixator'&&enemy.alive);
        state.brace.disabled=!view.canBrace||typeof handlers.battleAction!=='function';
        put(state.braceLabel,cue?.braced?'Упор утримано':'Упертися');
        put(state.support, 'Підсилення готове: наступний натиск Фіксатора буде сильнішим.');
        const message = view.message || view.lastEvent?.message || (!ended && !view.attackAvailable && view.cooldownMs > 0
            ? 'До наступної атаки: ' + Math.ceil(view.cooldownMs / 100) / 10 + ' с.' : '');
        const duplicate = duo && cue && view.lastEvent?.type === 'cue'
            || interrupted && view.lastEvent?.type === 'interrupt'
            || boosted && view.lastEvent?.type === 'support';
        put(state.status, duplicate && message === view.lastEvent.message ? '' : message);
        const target=enemies.find(enemy=>enemy.id===state.selected);put(state.attack,target?'Атакувати: '+text(target.name):'Атакувати');state.attack.disabled=ended||view.attackAvailable!==true||!target||typeof handlers.battleAction!=='function';
        put(state.readiness,ended?'':view.attackAvailable?'Атака готова':view.cooldownMs>0?'До наступної атаки: '+(Math.ceil(view.cooldownMs/100)/10).toFixed(1).replace('.',',')+' с.':'Атака зараз недоступна.');state.readiness.hidden=ended;state.readiness.dataset.ready=String(Boolean(view.attackAvailable));
        put(state.retreat,ended?'Повернутися до поверху':'Відступити');state.retreat.dataset.floor09BattleAction=ended?'continue':'retreat';state.retreat.disabled=typeof handlers.battleAction!=='function';state.attack.hidden=ended;
        state.result.hidden=!ended;
        if (ended) {
            const report = view.report || view.result || {};
            const named = Array.isArray(report.enemies) ? report.enemies : enemies;
            const roster = named.map(enemy => typeof enemy === 'string' ? enemy
                : text(enemy.name) + ': ' + (enemy.alive ? 'залишилася в бою' : 'подолано'));
            state.result.replaceChildren(
                node('h2', '', report.title || (victory ? 'Перемога' : 'Бій завершено')),
                node('p', '', roster.join(' · '))
            );
            if (report.reward) state.result.append(node('p','floor09-result-reward',report.reward));
            const receipt = view.receipt || report.receipt;
            if (receipt) state.result.append(node('p', 'floor09-receipt', 'Відзнака: ' + text(receipt)));
            if (report.message) state.result.append(node('p', '', report.message));
            const keyEvents = duo ? globalThis.buildFloor09KeyEvents?.(report.floor09KeyEvents) : null;
            if (keyEvents) state.result.append(keyEvents);
        }
        if (!ended) {
            showBattleImpacts(state, view);
            showBattleHistory(state, view);
        } else {
            state.history.hidden = true;
        }
        updateBattleClock(host,view);
        return state.root;
    }
    function updateBattleClock(host,projection={}){
        const state=battles.get(host);if(!state||!host.contains(state.root))return false;
        const view={...state.view,...projection};state.view=view;
        const now=Number.isFinite(view.now)?view.now:Date.now(),target=view.enemies?.find(enemy=>enemy.id===state.selected&&enemy.alive);
        state.attack.disabled=state.ended||view.attackAvailable!==true||!target||typeof state.handlers.battleAction!=='function';
        state.brace.disabled=state.ended||!view.canBrace||typeof state.handlers.battleAction!=='function';
        const ranged=Number(view.player?.maxAmmo)>0;state.reload.hidden=!ranged||state.ended;state.reload.disabled=view.reloadAvailable!==true||typeof state.handlers.battleAction!=='function';
        put(state.reload,view.reloadMs>0?'Заряджання '+(Math.ceil(view.reloadMs/100)/10).toFixed(1).replace('.',',')+' с':'Зарядити');
        let readiness=state.ended?'':view.reloadMs>0?'Перезаряджання: '+(Math.ceil(view.reloadMs/100)/10).toFixed(1).replace('.',',')+' с.':view.attackAvailable?'Атака готова':view.cooldownMs>0?'До наступної атаки: '+(Math.ceil(view.cooldownMs/100)/10).toFixed(1).replace('.',',')+' с.':'Атака зараз недоступна.';
        if(ranged&&!state.ended)readiness='Набої: '+text(view.player.ammo)+' / '+text(view.player.maxAmmo)+' · '+readiness;
        put(state.readiness,readiness);state.readiness.hidden=state.ended;state.readiness.dataset.ready=String(Boolean(view.attackAvailable));
        if (view.cue && !state.ended) {
            const note = state.enemyNodes.get('metronome')?.note;
            if (note?.box.dataset.floor09DuoState === 'warning') countdown(note.countdown, view.cue, now);
            else if (!state.cue.hidden) countdown(state.countdown, view.cue, now);
        }
        return true;
    }
    globalThis.PalataFloor09UI=Object.freeze({render,renderDuoPrelude,renderBattle,updateBattleClock});
})();
