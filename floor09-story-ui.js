/* In-room observations only. The quest bridge owns discovery and persistence. */
(() => {
    'use strict';
    const supported=new Set(['903','907','912']);
    const knockRooms = {
        '905': { note: 'anchor', action: 'record-anchor', name: 'Записка під ліхтарем',
            image: 'assets/floor09/three-knocks/lantern.webp', alt: 'Ліхтар лежить на підвіконні. З-під нього виступає клаптик паперу.' },
        '911': { note: 'household', action: 'record-household', name: 'Записка під чашкою',
            image: 'assets/floor09/three-knocks/cups.webp', alt: 'На підносі дві емальовані чашки. З-під однієї визирає край записки.' }
    };
    const knockEndings = {
        sound: { label: 'Піти на звук', title: 'Два різні сліди',
            image: 'assets/floor09/three-knocks/footprints.webp', alt: 'На мокрій підлозі два різних ланцюжки слідів.',
            caption: 'Ви пішли на звук. На мокрій підлозі один слід ширший за другий. Біля дверей вони розходяться.' },
        window: { label: 'Зачекати біля вікна', title: 'Долоня на склі',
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

    function knockNote(info, note, action, handlers, expanded) {
        if (note) {
            const details = node('details', 'floor09-knocks-note');
            details.dataset.knocksNote = info.note;
            details.open = expanded;
            const summary = node('summary', '', info.name);
            summary.dataset.floor09Action = info.action;
            details.append(summary, node('p', '', note.text));
            return details;
        }
        const body = node('div', 'floor09-knocks-note');
        const open = node('button', 'floor09-knocks-read', 'Прочитати записку');
        open.type = 'button';
        open.dataset.floor09Action = info.action;
        open.setAttribute('aria-label', 'Прочитати: ' + info.name);
        open.disabled = !action?.enabled || typeof handlers.act !== 'function';
        open.addEventListener('click', () => handlers.act(info.action));
        body.append(node('h3', '', info.name), open);
        if (action?.reason) {
            const reason = node('p', 'floor09-knocks-reason', action.reason);
            reason.id = 'floor09-knocks-reason-' + (++serial);
            open.setAttribute('aria-describedby', reason.id);
            body.append(reason);
        }
        return body;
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

    function knockSignal(handlers) {
        const scene = node('section', 'floor09-knocks-signal');
        scene.dataset.knocksSignal = '';
        scene.setAttribute('aria-label', 'Три удари у вікно');
        const title = node('h3', '', 'Три удари у скло');
        const rhythm = node('span', 'floor09-knocks-rhythm');
        rhythm.setAttribute('aria-hidden', 'true');
        for (let i = 0; i < 3; i++) rhythm.append(node('i'));
        const heading = node('div', 'floor09-knocks-heading');
        heading.append(title, rhythm);
        const listen = node('button', 'floor09-knocks-listen', 'Послухати три удари');
        listen.type = 'button';
        listen.dataset.knocksListen = '';
        const audio = node('audio');
        audio.preload = 'none';
        audio.src = 'assets/floor09/three-knocks/knocks.wav';
        const status = node('span', 'floor09-story-sr-only');
        status.setAttribute('role', 'status');
        listen.addEventListener('click', () => {
            // Restart the three visible marks even if audio is muted or unavailable.
            const repeat = rhythm.cloneNode(true);
            heading.lastElementChild.replaceWith(repeat);
            audio.currentTime = 0;
            audio.play().catch(() => { status.textContent = 'Три короткі удари у скло.'; });
        });
        const choices = node('div', 'floor09-knocks-choices');
        for (const [id, ending] of Object.entries(knockEndings)) {
            const choose = node('button', '', ending.label);
            choose.type = 'button';
            choose.dataset.floor09StoryObject = 'knocks-' + id;
            choose.disabled = typeof handlers.inspect !== 'function';
            choose.addEventListener('click', () => {
                audio.pause();
                handlers.inspect('knocks-' + id);
            });
            choices.append(choose);
        }
        scene.append(heading, listen, audio, status, choices);
        return scene;
    }

    function renderKnockRoom(view, handlers) {
        const info = knockRooms[view.room];
        const notes = new Map((view.notes || []).map(note => [note.id, note]));
        const compare = notes.has('anchor') && notes.has('household');
        const anchor = view.room === '905' && view.threeKnocks?.available;
        const ending = anchor && knockEndings[view.threeKnocks.ending];
        const root = node('section', 'floor09-story floor09-knocks');
        root.dataset.floor09StoryRoom = view.room;
        root.setAttribute('aria-label', (anchor ? 'Три удари' : info.name) + ' · ' + view.room);
        const card = node('figure', 'floor09-knocks-photo');
        card.append(knockImage(ending || info));
        if (ending) {
            const caption = node('figcaption', 'floor09-knocks-ending');
            caption.dataset.floor09Ending = view.threeKnocks.ending;
            caption.tabIndex = -1;
            caption.append(node('h3', '', ending.title), node('p', '', ending.caption));
            card.append(caption);
        }
        const operation = (view.actions || []).find(action => action.id === info.action);
        const note = knockNote(info, notes.get(info.note), operation, handlers, !compare);
        const object = node('div', 'floor09-knocks-object');
        object.append(card);
        if (anchor && !ending) {
            object.append(knockSignal(handlers));
            root.append(object, note);
        } else {
            object.append(note);
            root.append(object);
        }
        if (compare) root.append(knockComparison(notes));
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
            const found=story.fixator===true,stage=node('div','floor09-story-stage floor09-story-exam');stage.append(crop('couch',view.mode,'Кушетка для функціонального огляду'));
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
            const stage=node('figure','floor09-story-stage floor09-story-paired');stage.append(crop('places',view.mode,'Два сусідні місця біля стіни'));
            const positions=node('div','floor09-story-positions');positions.setAttribute('aria-label','Два місця');
            for(const caption of ['Місце I','Місце II'])positions.append(node('span','floor09-story-position',caption));stage.append(positions);root.append(stage);
        }
        return root;
    }
    globalThis.PalataFloor09StoryUI=Object.freeze({renderRoom});
})();
