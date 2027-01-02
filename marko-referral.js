/* A physician's pass in Patient mode. The SVG is shared with the regular
   rehabilitation floor. Only this visit's destinations are on the slip. */
(function (root) {
    'use strict';
    const art = {
        '903':'assets/quest-living/marko/referral-903.webp',
        '906':'assets/quest-living/marko/referral-906.webp'
    };
    function el(tag,cls,copy) {
        const item=document.createElement(tag);
        if (cls) item.className=cls;
        if (copy) item.textContent=copy;
        return item;
    }
    function button(cls,label,perform) {
        const b=el('button',cls,label);
        b.type='button';
        b.onclick=perform;
        return b;
    }
    function stairs(scene,route,travel) {
        if (!route) return;
        scene.dataset.marko='stairs';
        const text='За направленням · 9-й поверх';
        const descent=button('round-target mk-target mr9-down','',travel);
        descent.dataset.markoTarget='referral';
        descent.setAttribute('aria-label',text);
        descent.append(el('span','round-label',text));
        scene.append(descent);
    }

    function render(host,floor,route,step,control,feedback) {
        const here=floor.room, next=route.target;
        const screen=el('section','mr9');
        screen.lang='uk';
        screen.tabIndex=-1;
        const destination={
            rounds:'Передай котушку Фіксатору в 903-й.',
            lights:'Звір обидві стрічки з Метрономом у 906-й.',
            callback:'Скористайся телефоном у залі 906.',
            answer:'Віднеси запис черговому на 10-й поверх.'
        }[step];
        const deny=id=>id==='913'?'913 · Службове вікно. Входу немає.':
            id==='906'||id==='B'?'Спершу покажи плівку Фіксатору в 903-й.':
            'За направленням можна відвідати лише 903 і 906.';
        function drawPlan() {
            screen.replaceChildren();
            delete screen.dataset.referralRoom;
            const table=el('div','mr9-table');
            const notice=el('p','mr9-message',feedback||destination);
            notice.setAttribute('role','status');
            function travel(id) {
                if (!route.rooms.includes(id)) {
                    notice.textContent=deny(id);
                    return;
                }
                if (id!==here) control.move(id);
                else if (art[here]) office();
                else notice.textContent=destination;
            }
            const rooms=floor.rooms.map(room=>{
                const available=room.available&&route.rooms.includes(room.id);
                return {...room,available,reason:available?null:deny(room.id)};
            });
            const map=root.PalataFloor09Map.render({
                ...floor,rooms,referral:true,
                gates:{AB:{open:route.rooms.includes('B')},BC:{open:false}}
            },{selectRoom:travel,selectGate:id=>{
                if(id==='BC')notice.textContent=deny('C');
                else travel(['B','906'].includes(here)?'A':'B');
            }});
            for (const id of ['901','903','906']) {
                const place=map.querySelector('[data-floor09-map-location="'+id+'"]');
                place.classList.add('mr9-place');
                if(id===next)place.classList.add('mr9-next');
                place.addEventListener('click',()=>travel(id));
            }
            const slip=el('aside','mr9-slip');
            slip.append(el('small','', '9-й поверх · Пацієнт'),el('h2','','Направлення'),
                el('p','mr9-sub','Центр реабілітації'));
            const jobs=el('nav','mr9-itinerary');
            jobs.setAttribute('aria-label','Маршрут за направленням');
            for(const [id,title] of [['903','Фіксатор'],['906','Метроном'],['901','Сходи']]){
                const stop=button('','',()=>travel(id));
                const done=id==='903'&&step!=='rounds'||id==='906'&&step==='answer';
                const mark=done?'✓':next===id?'→':'';
                stop.dataset.visitRoom=id;
                stop.setAttribute('aria-disabled',String(!route.rooms.includes(id)));
                if(next===id)stop.classList.add('mr9-current');
                stop.append(el('b','',id),el('span','',title),el('i','',mark));
                jobs.append(stop);
            }
            slip.append(jobs,notice);
            const back=button('mr9-return',here==='901'?'↑ На 10-й поверх':'До сходів · 901',
                here==='901'?control.leave:()=>travel('901'));
            if (here==='901')back.dataset.floor09Return='';
            slip.append(back);
            table.append(map,slip);
            screen.append(table);
            screen.focus({preventScroll:true});
        }
        function office() {
            const fixator=here==='903';
            const who=fixator?'Фіксатор':'Метроном';
            const session=here===next?step:fixator?(step==='answer'?'afterFixator':'afterRounds'):'afterCall';
            screen.replaceChildren();
            screen.dataset.referralRoom=here;
            const back=button('mr9-plan','‹  План',drawPlan);
            back.dataset.referralPlan='';
            const painting=el('img','mr9-painting');
            painting.alt=who+' · '+floor.roomName;
            painting.src=art[here];
            const target=button('mr9-npc','',()=>control.talk(screen,session));
            target.dataset.markoTarget=session;
            target.setAttribute('aria-haspopup','dialog');
            target.setAttribute('aria-label',session==='callback'?'Повернутися до телефону':('Поговорити · '+who));
            target.append(el('span','',session==='callback'?'Телефон':who));
            screen.append(painting,back,target);
            if (session.startsWith('after')) {
                back.textContent=next==='901'?'‹  До сходів · 901':'‹  Далі · 906';
                back.setAttribute('aria-label','Відкрити план · '+destination);
            }
            if (feedback) {
                const alert=el('p','mr9-alert',feedback);
                alert.setAttribute('role','alert');
                screen.append(alert);
            }
            // Only the phone remains an object interaction.
            if (session !== 'callback') control.talk(screen,session);
            else screen.focus({preventScroll:true});
        }
        host.replaceChildren(screen);
        if (art[here] && !control.plan)office();
        else drawPlan();
    }
    root.PalataReferral=Object.freeze({render,stairs});
})(window);
