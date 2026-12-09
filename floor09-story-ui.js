/* In-room observations only. The quest bridge owns discovery and persistence. */
(() => {
    'use strict';
    const supported=new Set(['903','907','912']);
    const knockRooms = {
        '905': {
            note: 'anchor', action: 'record-anchor', name: 'Записка під ліхтарем', prop: 'lantern',
            image: 'assets/floor09/three-knocks/lantern.webp', alt: 'На підвіконні лежить ліхтар, ліворуч стоїть вазон.',
            movedImage: 'assets/floor09/three-knocks/lantern-moved.webp', movedAlt: 'Ліхтар відсунуто, на підвіконні відкрився складений папір.',
            move: 'Відсунути ліхтар', moveAt: [56, 53, 40, 41], noteAt: [64, 71, 25, 22],
            wrong: 'Оглянути вазон', wrongAt: [6, 48, 12, 37],
            clue: 'З-під ліхтаря виступає білий край.', wrongHint: 'У вазоні лише суха земля. Спробуйте відсунути ліхтар.',
            response: 'Метал шкребе по дереву. Під ліхтарем лежав складений клаптик.'
        },
        '911': {
            note: 'household', action: 'record-household', name: 'Записка під чашкою', prop: 'cup',
            image: 'assets/floor09/three-knocks/cups.webp', alt: 'На підносі стоять дві емальовані чашки. Під правою видніє папір.',
            movedImage: 'assets/floor09/three-knocks/cups-moved.webp', movedAlt: 'Праву чашку зсунуто на край підноса, папір відкритий.',
            move: 'Посунути чашку', moveAt: [68, 48, 23, 36], noteAt: [61, 63, 25, 25],
            wrong: 'Зазирнути в ліву чашку', wrongAt: [36, 48, 22, 36],
            clue: 'Під однією з чашок затиснуто папір.', wrongHint: 'Ліва чашка порожня. Край паперу видно під правою.',
            response: 'Чашка дзенькнула об піднос. Там, де вона стояла, видно згин паперу.'
        }
    };
    const knockEndings = {
        sound: { title: 'Два різні сліди',
            image: 'assets/floor09/three-knocks/footprints.webp', alt: 'На мокрій підлозі два різних ланцюжки слідів.',
            caption: 'Ви пішли на звук. На мокрій підлозі один слід ширший за другий. Біля дверей вони розходяться.' },
        window: { title: 'Долоня на склі',
            image: 'assets/floor09/three-knocks/handprint.webp', alt: 'На запітнілому віконному склі залишився відбиток однієї долоні.',
            caption: 'Ви залишилися біля вікна. На запітнілому склі проступила долоня. За склом нікого не видно.' }
    };
    const sources={
        couch:{patient:'assets/quest-scenes/procedure-patient-pilot.webp',trip:'assets/quest-scenes/procedure.webp',width:1536,height:1024,rect:[910,345,530,288]},
        table:{patient:'assets/floor09/hall-patient.png',trip:'assets/floor09/hall-trip.png',width:1672,height:941,rect:[1280,500,392,307]},
        places:{patient:'assets/floor09/hall-patient.png',trip:'assets/floor09/hall-trip.png',width:1672,height:941,rect:[965,445,220,200]}
    };
    let serial=0;
    function node(tag,className,text){const element=document.createElement(tag);if(className)element.className=className;if(text!==undefined)element.textContent=text;return element;}
    function crop(kind,mode,alt){
        const source=sources[kind],[x,y,width,height]=source.rect;
        const frame=node('div','floor09-story-detail'),image=document.createElement('img');
        frame.style.aspectRatio=width+' / '+height;
        image.src=source[mode==='trip'?'trip':'patient'];image.alt=alt;image.draggable=false;
        image.style.width=(source.width/width*100)+'%';image.style.left=(-x/width*100)+'%';image.style.top=(-y/height*100)+'%';
        frame.append(image);return frame;
    }
    function objectButton(id,label,found,patient,handlers,descriptionId){
        const button=node('button','floor09-story-object');button.type='button';button.dataset.floor09StoryObject=id;
        button.setAttribute('aria-label',label);button.setAttribute('aria-describedby',descriptionId);button.setAttribute('aria-pressed',String(found));
        button.disabled=found||!patient||typeof handlers.inspect!=='function';button.dataset.found=String(found);
        button.addEventListener('click',()=>{if(!button.disabled)handlers.inspect(id);});
        return button;
    }
    function finding(kind,content){
        const record=node('section','floor09-story-finding');record.dataset.floor09StoryFinding=kind;record.setAttribute('role','status');
        record.append(node('p','floor09-story-record-heading','ЗАПИС ОГЛЯДУ'),node(kind==='fixator'?'blockquote':'p','floor09-story-record-text',content));
        return record;
    }
    function knockImage(source) {
        const image = node('img', 'floor09-knocks-image');
        image.src = source.image;
        image.alt = source.alt;
        image.draggable = false;
        return image;
    }

    function hotspot(label, position, callback) {
        const hit = node('button', 'floor09-scene-hit');
        hit.type = 'button';
        const [x, y, width, height] = position;
        for (const [name, value] of Object.entries({ x, y, width, height })) {
            hit.style.setProperty('--hit-' + name, value + '%');
        }
        const pin = node('span', 'floor09-scene-pin');
        pin.setAttribute('aria-hidden', 'true');
        hit.append(pin, node('span', 'floor09-scene-label', label));
        hit.addEventListener('click', callback);
        return hit;
    }

    function noteInHand(note, info, close) {
        const card = node('section', 'floor09-note-in-hand');
        card.dataset.knocksNote = info.note;
        card.tabIndex = -1;
        card.setAttribute('aria-label', info.name);
        const words = note.text.match(/«([^»]+)»/u)?.[1] || note.text;
        const fold = node('button', 'floor09-note-fold', 'Згорнути');
        fold.type = 'button';
        fold.addEventListener('click', close);
        card.append(node('h3', '', info.name), node('blockquote', '', words), fold);
        return card;
    }

    function evidenceScene(root, info, note, operation, handlers, visit) {
        const frame = node('div', 'floor09-object-stage');
        const feedback = node('p', 'floor09-scene-feedback');
        feedback.dataset.sceneFeedback = '';
        feedback.setAttribute('role', 'status');
        root.append(frame, feedback);

        function draw(focus) {
            const moved = Boolean(note || visit.moved);
            const open = Boolean(note && visit.read);
            frame.dataset.step = open ? 'reading' : note ? 'found' : moved ? 'uncovered' : 'search';
            frame.replaceChildren(knockImage(moved ? { image: info.movedImage, alt: info.movedAlt } : info));
            const blocked = !note && !operation?.enabled;
            feedback.hidden = open;
            feedback.textContent = blocked && moved ? operation?.reason || 'Запис зараз недоступний.'
                : open ? 'Ви розгорнули клаптик.' : note ? 'Клаптик можна розгорнути знову.' : moved ? info.response : info.clue;
            function react() {
                feedback.textContent = blocked && moved ? operation?.reason || 'Запис зараз недоступний.'
                    : note ? 'Розгорніть папір по лінії згину.' : moved ? 'Підніміть клаптик за край.' : info.wrongHint;
            }
            frame.firstChild.addEventListener('click', react);
            if (open) {
                const card = noteInHand(note, info, () => { visit.read = false; draw(true); });
                frame.append(card);
                if (focus) card.focus({preventScroll: true});
                return;
            }
            const primary = hotspot(note ? 'Розгорнути клаптик' : moved ? 'Підняти клаптик' : info.move,
                moved ? info.noteAt : info.moveAt, () => {
                    if (!moved) { visit.moved = true; draw(true); }
                    else if (note) { visit.read = true; draw(true); }
                    else if (operation?.enabled && typeof handlers.act === 'function') {
                        visit.read = true;
                        handlers.act(info.action);
                    }
                });
            if (moved) {
                primary.dataset.floor09Action = info.action;
                primary.dataset.roomNotePickup = '';
                primary.disabled = !note && (blocked || typeof handlers.act !== 'function');
            } else {
                primary.dataset.roomProp = info.prop;
            }
            if (!moved) {
                const other = hotspot(info.wrong, info.wrongAt, react);
                other.dataset.roomWrong = '';
                frame.append(other);
            }
            frame.append(primary);
            if (focus) {
                if (primary.disabled) { feedback.tabIndex = -1; feedback.focus({preventScroll: true}); }
                else primary.focus({preventScroll: true});
            }
        }
        draw(false);
    }

    function knockComparison(notes) {
        const comparison = node('section', 'floor09-knocks-comparison');
        comparison.dataset.knocksComparison = '';
        comparison.setAttribute('aria-label', 'Останні рядки двох записок');
        for (const [room, info] of Object.entries(knockRooms)) {
            const slip = node('figure', 'floor09-knocks-slip');
            const quote = node('blockquote');
            const line = notes.get(info.note).text.match(/(Почуєш три удари — )([^»]+)/u);
            if (line) quote.append(line[1], node('strong', '', line[2]));
            else quote.textContent = notes.get(info.note).text;
            slip.append(node('figcaption', '', room + ' · ' + info.name), quote);
            comparison.append(slip);
        }
        return comparison;
    }

    function knockSignal(root, handlers) {
        const frame = node('div', 'floor09-object-stage floor09-listening-room');
        frame.dataset.knocksSignal = '';
        frame.setAttribute('aria-label', 'Двері й вікно тихої кімнати');
        frame.append(knockImage({ image: 'assets/floor09/three-knocks/listening-room.webp',
            alt: 'Тиха кімната. Ліворуч двері в коридор, праворуч велике запітніле вікно.' }));
        const feedback = node('p', 'floor09-scene-feedback', 'Три удари у скло. За дверима чути кроки, біля вікна тихо.');
        feedback.dataset.sceneFeedback = '';
        feedback.setAttribute('role', 'status');
        const audio = node('audio');
        audio.preload = 'none';
        audio.src = 'assets/floor09/three-knocks/knocks.wav';
        const listen = node('button', 'floor09-knocks-listen');
        listen.type = 'button';
        listen.dataset.knocksListen = '';
        const rhythm = node('span', 'floor09-knocks-rhythm');
        rhythm.setAttribute('aria-hidden', 'true');
        for (let i = 0; i < 3; i++) rhythm.append(node('i'));
        listen.append(rhythm, node('span', '', 'Послухати три удари'));
        listen.addEventListener('click', () => {
            listen.firstElementChild.replaceWith(rhythm.cloneNode(true));
            feedback.textContent = 'Тук. Тук. Тук. За останнім ударом чути кроки біля дверей.';
            audio.currentTime = 0;
            audio.play().catch(() => { feedback.textContent = 'Три короткі удари. За дверима чути кроки.'; });
        });
        const choices = [
            ['sound', 'Піти на звук', [24, 49, 24, 43]],
            ['window', 'Залишитися біля вікна', [75, 39, 29, 44]]
        ];
        for (const [id, label, position] of choices) {
            const choice = hotspot(label, position, () => { audio.pause(); handlers.inspect('knocks-' + id); });
            choice.dataset.floor09StoryObject = 'knocks-' + id;
            choice.disabled = typeof handlers.inspect !== 'function';
            frame.append(choice);
        }
        frame.append(listen, audio);
        root.append(frame, feedback);
    }

    function renderKnockRoom(view, handlers) {
        const info = knockRooms[view.room];
        const notes = new Map((view.notes || []).map(note => [note.id, note]));
        const signal = view.room === '905' && view.threeKnocks?.available;
        const ending = signal && knockEndings[view.threeKnocks.ending];
        const root = node('section', 'floor09-story floor09-knocks');
        root.dataset.floor09StoryRoom = view.room;
        root.dataset.handledFloor09Action = info.action;
        root.setAttribute('aria-label', (signal ? 'Три удари' : info.name) + ' · ' + view.room);
        if (ending) {
            const figure = node('figure', 'floor09-ending-scene');
            const frame = node('div', 'floor09-object-stage');
            frame.append(knockImage(ending));
            const caption = node('figcaption', 'floor09-ending-caption');
            caption.dataset.floor09Ending = view.threeKnocks.ending;
            caption.tabIndex = -1;
            caption.append(node('h3', '', ending.title), node('p', '', ending.caption));
            figure.append(frame, caption); root.append(figure);
        } else if (signal) {
            knockSignal(root, handlers);
        } else {
            const operation = (view.actions || []).find(action => action.id === info.action);
            evidenceScene(root, info, notes.get(info.note), operation, handlers, handlers.visit || {});
        }
        if (notes.has('anchor') && notes.has('household')) {
            const drawer = node('details', 'floor09-evidence-drawer');
            drawer.append(node('summary', '', 'Зіставити два клаптики'), knockComparison(notes));
            root.append(drawer);
        }
        return root;
    }
    function renderRoom(view={},handlers={}){
        const room=String(view.room||'');
        if (Object.hasOwn(knockRooms, room)) return renderKnockRoom(view, handlers);
        if(!supported.has(room))return null;
        const root=node('section','floor09-story');root.dataset.floor09StoryRoom=room;root.dataset.mode=view.mode==='trip'?'trip':'patient';
        root.setAttribute('aria-label',room==='903'?'Кушетка та картка огляду':room==='907'?'Стіл і картка вправи':'Два місця в кабінеті апаратної терапії');
        const patient=view.mode==='patient',story=view.story||{},descriptionId='floor09-story-description-'+(++serial);
        if(room==='903'){
            const found=story.fixator===true,stage=node('div','floor09-story-stage floor09-story-exam');
            if(!handlers.roomPainting)stage.append(crop('couch',view.mode,'Кушетка для функціонального огляду'));
            const card=objectButton('exam-couch','Оглянути картку біля кушетки',found,patient,handlers,descriptionId);
            card.append(node('span','floor09-story-card-index','903 / ФУНКЦІОНАЛЬНИЙ ОГЛЯД'),node('strong','floor09-story-card-name','Картка Фіксатора'),node('span','floor09-story-card-rule'),node('span','floor09-story-card-verb',found?'Оглянуто':'Оглянути запис'));
            stage.append(card);root.append(stage);
            const description=node('p','floor09-story-sr-only',found?'Запис збережено.':patient?'Огляньте картку біля кушетки.':'Картку можна оглянути у стані Пацієнта.');description.id=descriptionId;root.append(description);
            if(found)root.append(finding('fixator','Не відпускай, поки не почуєш третій удар'));
        }else if(room==='907'){
            const found=story.metronome===true,stage=node('div','floor09-story-stage floor09-story-coordination');stage.append(crop('table',view.mode,'Стіл із паперовими записами'));
            const card=objectButton('rhythm-card','Оглянути картку вправи з трьома позначками',found,patient,handlers,descriptionId);
            card.append(node('span','floor09-story-card-index','907 / КООРДИНАЦІЯ'),node('strong','floor09-story-card-name','Картка вправи'));
            const rhythm=node('span','floor09-story-rhythm');rhythm.setAttribute('aria-hidden','true');
            for(let i=1;i<=3;i++){const mark=node('span','floor09-story-rhythm-mark');mark.dataset.mark=String(i);if(i===3)mark.classList.add('is-crossed');rhythm.append(mark);}card.append(rhythm,node('span','floor09-story-card-verb',found?'Оглянуто':'Оглянути позначки'));
            stage.append(card);root.append(stage);
            const description=node('p','floor09-story-sr-only',found?'Запис збережено.':patient?'Огляньте позначки на картці вправи.':'Картку вправи можна оглянути у стані Пацієнта.');description.id=descriptionId;root.append(description);
            if(found)root.append(finding('metronome','Три ритмічні позначки. Третю перекреслено навскіс.'));
        }else{
            const stage=node('figure','floor09-story-stage floor09-story-paired');
            if(!handlers.roomPainting)stage.append(crop('places',view.mode,'Два сусідні місця біля стіни'));
            const positions=node('div','floor09-story-positions');positions.setAttribute('aria-label','Два місця');
            for(const caption of ['Місце I','Місце II'])positions.append(node('span','floor09-story-position',caption));stage.append(positions);root.append(stage);
        }
        return root;
    }
    globalThis.PalataFloor09StoryUI=Object.freeze({renderRoom,
        clueAction: room => knockRooms[room]?.action
    });
})();
