/* Production view over the archived floor-nine geometry. No travel or progress writes. */
(() => {
    'use strict';
    const NS='http://www.w3.org/2000/svg';
    // review/floor9-concept/index.html DATA.geometry/rooms, without its demo rules.
    const rooms=[
        {id:'901',section:'A',box:[1080,520,240,240],door:['W',1080,616,48],lines:['Сходи на','10-й поверх']},
        {id:'902',section:'A',box:[1160,248,160,192],door:['W',1160,382,38],lines:['Пост','реабілітації']},
        {id:'903',section:'A',box:[920,248,160,96],door:['E',1080,300,38],lines:['Функціональний','огляд']},
        {id:'904',section:'A',box:[880,520,120,120],door:['E',1000,572,38],lines:['Роздягальня']},
        {id:'905',section:'A',box:[920,344,160,96],door:['E',1080,388,38],lines:['Тиха кімната']},
        {id:'906',section:'B',box:[480,248,280,192],door:['S',624,440,38],lines:['Відновлення','ходьби']},
        {id:'907',section:'B',box:[760,248,160,192],door:['S',840,440,38],lines:['Координація']},
        {id:'908',section:'B',box:[530,520,270,130],door:['E',800,584,38],lines:['Дозована','активність']},
        {id:'909',section:'B',box:[530,650,270,110],door:['E',800,704,38],lines:['Засоби опори']},
        {id:'910',section:'C',box:[80,344,200,176],door:['S',184,520,38],lines:['Майстерня','трудотерапії']},
        {id:'911',section:'C',box:[280,344,200,176],polygon:'280,344 480,344 480,440 400,440 400,520 280,520',door:['S',340,520,38],lines:['Побутовий','тренінг'],label:[354,372]},
        {id:'912',section:'C',box:[80,600,240,240],door:['N',204,600,38],lines:['Апаратна','терапія']},
        {id:'913',section:'B',box:[320,600,160,240],lines:['Службове','приміщення','Входу немає'],staffOnly:true},
        {id:'914',section:'A',box:[880,640,120,120],door:['E',1000,696,38],lines:['Санвузол']}
    ];
    const corridors=[
        ['A',1080,248,80,192],['A',920,440,400,80],['A',1000,520,80,240],
        ['B',480,440,440,80],['B',480,520,50,240],['B',480,760,400,80],['B',800,520,80,240],
        ['C',400,440,80,80],['C',80,520,400,80]
    ];
    const corridorPoints={A:[1120,480],B:[700,480],C:[280,560]},gatePoints={AB:[920,480],BC:[480,480]};
    let serial=0;
    function svg(tag,attrs={},text){const element=document.createElementNS(NS,tag);for(const [key,value]of Object.entries(attrs))element.setAttribute(key,String(value));if(text!==undefined)element.textContent=text;return element;}
    function html(tag,className,text){const element=document.createElement(tag);if(className)element.className=className;if(text!==undefined)element.textContent=text;return element;}
    function label(parent,x,y,text,className='floor09-map-label'){parent.append(svg('text',{x,y,class:className,'text-anchor':'middle'},text));}
    function point(id){if(id==='913')return[480,672];const room=rooms.find(room=>room.id===String(id));return room?.door?[room.door[1],room.door[2]]:corridorPoints[id];}
    function lock(parent,x,y){parent.append(svg('rect',{x:x-7,y:y-1,width:14,height:12,rx:2,class:'floor09-map-lock-body'}),svg('path',{d:'M'+(x-4)+' '+(y-1)+'v-5a4 4 0 0 1 8 0v5',class:'floor09-map-lock-shackle'}));}
    function target(parent,{id,gate,x,y,available,selected,current,reason,name,callback}){
        const group=svg('g',{class:'floor09-map-target','data-available':available,'data-selected':selected,'data-current':current,role:'button',tabindex:'0',focusable:'true','aria-pressed':selected,'aria-label':name+(reason?' · '+reason:'')});
        if(gate)group.setAttribute('data-floor09-map-gate',id);else{group.setAttribute('data-floor09-room',id);group.setAttribute('data-floor09-map-room',id);}
        if(current)group.setAttribute('aria-current','location');
        group.append(svg('title',{},name+(reason?' · '+reason:'')),svg('rect',{x:x-29,y:y-29,width:58,height:58,rx:4,class:'floor09-map-hit','data-floor09-map-hit':'','data-center-x':x,'data-center-y':y}));
        const activate=event=>{event.stopPropagation();callback?.(id);};group.addEventListener('click',activate);group.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();activate(event);}});parent.append(group);return group;
    }
    function door(parent,room){
        const [side,x,y,length]=room.door,half=length/2,vertical=side==='W'||side==='E';
        parent.append(svg('path',{d:vertical?'M'+x+' '+(y-half)+'V'+(y+half):'M'+(x-half)+' '+y+'H'+(x+half),class:'floor09-map-door-gap'}));
        let path;
        if(side==='W')path='M'+x+' '+(y-half)+'h-'+length+'M'+(x-length)+' '+(y-half)+'a'+length+' '+length+' 0 0 1 '+length+' '+length;
        if(side==='E')path='M'+x+' '+(y-half)+'h'+length+'M'+(x+length)+' '+(y-half)+'a'+length+' '+length+' 0 0 0 -'+length+' '+length;
        if(side==='S')path='M'+(x-half)+' '+y+'v'+length+'M'+(x-half)+' '+(y+length)+'a'+length+' '+length+' 0 0 1 '+length+' -'+length;
        if(side==='N')path='M'+(x-half)+' '+y+'v-'+length+'M'+(x-half)+' '+(y-length)+'a'+length+' '+length+' 0 0 0 '+length+' '+length;
        parent.append(svg('path',{d:path,class:'floor09-map-door-leaf'}));
    }
    function marker(parent,x,y){const group=svg('g',{class:'floor09-map-current','aria-hidden':'true'});group.append(svg('rect',{x:x-43,y:y-12,width:86,height:24,rx:3}),svg('circle',{cx:x-31,cy:y,r:4}));label(group,x+5,y+5,'Ви тут','floor09-map-current-text');parent.append(group);}
    function render(view={},handlers={}){
        const prefix='floor09-map-'+(++serial),wrapper=html('figure','floor09-map-view'),viewport=html('div','floor09-map-viewport');viewport.tabIndex=0;viewport.setAttribute('role','region');viewport.setAttribute('aria-label','План дев’ятого поверху · прокрутка карти');
        const plan=svg('svg',{viewBox:'20 190 1340 710',width:1340,height:710,'data-floor09-map':'','data-mode':view.mode==='trip'?'trip':'patient',role:'group','aria-labelledby':prefix+'-title '+prefix+'-description'});
        plan.append(svg('title',{id:prefix+'-title'},'План евакуації · 9-й поверх'),svg('desc',{id:prefix+'-description'},'Секція C ліворуч, B посередині, A праворуч. Єдині міжсекційні проходи A/B та B/C. Сходи 901 ведуть на десятий поверх. Службове вікно 913 виходить лише до B; входу в 913 немає.'));
        const defs=svg('defs'),hatch=svg('pattern',{id:prefix+'-hatch',width:10,height:10,patternUnits:'userSpaceOnUse',patternTransform:'rotate(35)'});hatch.append(svg('path',{d:'M0 0V10',stroke:'#9b7c66','stroke-width':2,opacity:.35}));defs.append(hatch);plan.append(defs);
        const architecture=svg('g',{'aria-hidden':'true',class:'floor09-map-architecture'});plan.append(architecture);
        architecture.append(svg('path',{d:'M80 344H480V248H1320V760H880V840H80Z',class:'floor09-map-building'}));
        const entries=Array.isArray(view.rooms)?view.rooms:[],lookup=new Map(entries.map(room=>[String(room.id),room]));
        for(const [section,x,y,width,height]of corridors)architecture.append(svg('rect',{x,y,width,height,class:'floor09-map-corridor','data-section':section}));
        for(const room of rooms){
            const info=lookup.get(room.id),[x,y,width,height]=room.box,current=String(view.room)===room.id,selected=String(view.selectedRoom)===room.id;
            const available=info?.available===true&&!room.staffOnly,group=svg('g',{'data-floor09-map-location':room.id,'data-section':room.section,'data-current':current,'data-selected':selected,'data-available':available,class:'floor09-map-room'});
            group.append(room.polygon?svg('polygon',{points:room.polygon,class:'floor09-map-room-shape'}):svg('rect',{x,y,width,height,class:'floor09-map-room-shape'}));
            if(!available&&(view.mode==='trip'||room.staffOnly))group.append(room.polygon?svg('polygon',{points:room.polygon,fill:'url(#'+prefix+'-hatch)'}):svg('rect',{x,y,width,height,fill:'url(#'+prefix+'-hatch)'}));
            const small=height<=100,[lx,ly]=room.label||[x+width/2,y+(small?27:39)];label(group,lx,ly,room.id,'floor09-map-number');
            const lines=current&&small?room.lines.slice(0,1):room.lines;for(let i=0;i<lines.length;i++)label(group,lx,ly+25+i*21,lines[i]);
            if(room.id==='901'){
                const stairs=svg('g',{class:'floor09-map-stairs'});for(let i=0;i<7;i++)stairs.append(svg('path',{d:'M1106 '+(641+i*12)+'h62'}));stairs.append(svg('path',{d:'M1140 714V634m-10 11 10-11 10 11'}));group.append(stairs);
            }
            if(current){const location=room.id==='901'?[1216,680]:room.id==='911'?[340,478]:[x+width/2,y+height-21];marker(group,...location);}
            architecture.append(group);
        }
        // This wall is essential: B's service loop never creates a shortcut into C.
        architecture.append(svg('path',{d:'M480 520V600',class:'floor09-map-wall','data-floor09-map-solid-wall':'B-C-service'}),svg('path',{d:'M80 344H480V248H1320V760H880V840H80Z',class:'floor09-map-perimeter'}));
        architecture.append(svg('path',{d:'M120 344h115M535 248h160M798 248h80M1200 248h80M105 840h130M600 840h130M1320 294v100',class:'floor09-map-windows'}));
        label(architecture,170,225,'ПЛАН ЕВАКУАЦІЇ','floor09-map-document-title');label(architecture,170,253,'9-й поверх','floor09-map-document-subtitle');
        for(const [letter,x,y]of [['A',1120,221],['B',700,221],['C',260,317]])label(architecture,x,y,'СЕКЦІЯ '+letter,'floor09-map-section');
        const doors=svg('g',{class:'floor09-map-doors'});plan.append(doors);
        for(const room of rooms){
            if(!room.door)continue;const info=lookup.get(room.id),[x,y]=point(room.id),available=info?.available===true;
            const control=target(doors,{id:room.id,x,y,available,selected:String(view.selectedRoom)===room.id,current:String(view.room)===room.id,name:room.id+' · '+(info?.name||room.lines.join(' ')),reason:!available?(info?.reason||'Доступ обмежено — показати умови'):'',callback:handlers.selectRoom});
            door(control,room);if(!available)lock(control,x,y);
        }
        for(const id of ['A','B','C']){
            const info=lookup.get(id),[x,y]=corridorPoints[id],control=target(doors,{id,x,y,available:info?.available===true,selected:view.selectedRoom===id,current:view.room===id,name:'Коридор '+id,reason:info?.reason||'',callback:handlers.selectRoom});
            control.append(svg('rect',{x:x-27,y:y-27,width:54,height:54,rx:2,class:'floor09-map-corridor-sign'}));label(control,x,y-5,'КОР.','floor09-map-corridor-word');label(control,x,y+18,id,'floor09-map-corridor-letter');
            if(view.room===id)marker(architecture,x,y+42);
        }
        for(const id of ['AB','BC']){
            const [x,y]=gatePoints[id],available=(view.mode==='patient'&&!view.referral)||view.gates?.[id]?.open===true,gate=view.gates?.[id],name=id==='AB'?'Прохід A/B':'Прохід B/C';
            architecture.append(svg('path',{d:'M'+x+' 440V520',class:'floor09-map-gate-divider'}));
            const control=target(doors,{id,gate:true,x,y,available,selected:view.selectedGate===id,current:false,name:name+' · '+(available?'відкрито':'зачинено — показати умови'),reason:!available?(gate?.missing||[]).join('; '):'',callback:handlers.selectGate});
            control.setAttribute('data-open',String(available));control.append(svg('path',{d:available?'M'+x+' 448l-28 28M'+x+' 512l28-28':'M'+x+' 448V512',class:'floor09-map-gate-leaf'}));if(!available)lock(control,x,y);
            label(architecture,x,y-48,id==='AB'?'A/B':'B/C','floor09-map-gate-label');
        }
        // No door arc or wall opening at 913, including the archive's obsolete (480,792) door.
        const staff=lookup.get('913'),service=target(doors,{id:'913',x:480,y:672,available:false,selected:String(view.selectedRoom)==='913',current:false,name:'913 · зовнішнє службове вікно з B; входу немає',reason:staff?.reason||'',callback:handlers.selectRoom});
        service.setAttribute('data-floor09-map-service-window','');service.append(svg('path',{d:'M477 652V692M483 652V692M474 652H486M474 692H486',class:'floor09-map-service-window'}));label(architecture,411,787,'Вікно → B','floor09-map-service-caption');
        viewport.append(plan);wrapper.append(viewport);
        const legend=html('figcaption','floor09-map-legend');legend.append(html('span','floor09-map-key-current','Ви тут'),html('span','floor09-map-key-door','Двері'),html('span','floor09-map-key-lock','Замкнено'),html('span','floor09-map-key-window','913 · вікно без входу'));wrapper.append(legend);
        return wrapper;
    }
    globalThis.PalataFloor09Map=Object.freeze({render});
})();
