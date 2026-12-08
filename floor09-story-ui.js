/* In-room observations only. The quest bridge owns discovery and persistence. */
(() => {
    'use strict';
    const supported=new Set(['903','907','912']);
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
    function renderRoom(view={},handlers={}){
        const room=String(view.room||'');if(!supported.has(room))return null;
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
