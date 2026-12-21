/* Klara's working objects. Render the same boxes in the room and at arm's length.
   Discovery, reservations, mistakes and collection still belong to the job model. */
(function (root) {
    'use strict';
    const art = {
        boxes: 'assets/quest-scenes/rounds/crimp-cases.webp',
        untagged: 'assets/quest-scenes/rounds/crimp-bare.webp',
        cabinet: 'assets/quest-scenes/rounds/cabinet-front.webp'
    };
    const names = {Перевязочный:'Перев’язувальний', Диагностический:'Діагностичний', Осмотровой:'Оглядовий'};
    const stations = {
        'job:tag':     ['procedure','tray',16.7,58.5,24.4,30,'Оглянути контейнери під вікном'],
        'job:copies':  ['procedure','case46',72.2,70.6,14,14.5,'Звірити записи · № 46'],
        'job:linen':   ['linen','linen',51.1,49,31,33.4,'Відчинити шафу'],
        'job:pickupLinen': ['ward406','chair',36.8,57.65,13,15,'Забрати брудну постіль'],
        'job:laundry': ['linen','laundry',78.8,76.9,15,30,'Покласти білизну в кошик'],
        'job:deliver': ['ward406','bed',36,70,35,23,'Перестелити ліжко']
    };
    function el(tag, css, text) {
        const n = document.createElement(tag);
        n.className = css;
        if (text != null) n.textContent = text;
        return n;
    }
    function applies(room, mode, id) {
        return mode === 'patient' && stations[id]?.[0] === room;
    }
    function preload(room) {
        if (room==='ward406'||room==='linen') root.PalataQuestBedView?.preloadRoom(room);
        if (room==='linen') {
            for (const type of ['sheet','pillowcase']) {
                root.PalataQuestBedView?.createPiece(type)?.decode().catch(()=>{});
            }
        }
        if (room==='procedure') {
            for (const src of [root.PalataFloorArt.resolve(room, 'patient').background, ...Object.values(art)]) {
                const image=new Image();
                image.src=src;
                image.decode().catch(()=>{});
            }
        }
    }
    function handoff(scene, id, board={}, returnRequired=false) {
        if (id==='job:deliver' && board.kind==='bedmaking') return root.PalataQuestBedView.showMadeBed(scene,board,returnRequired);
        const [item, destination] = {
            'job:tag': ['Бирка · партія '+board.request?.lot, 'Віднеси Кларі на пост'],
            'job:linen': ['Чиста постіль', 'Віднеси в палату 406'],
            'job:pickupLinen': ['Брудна постіль', 'Віднеси в кошик у білизняній'],
            'job:laundry': ['Білизна в кошику', 'Повернись до Клари на пост'],
            'job:deliver': ['Постіль у 406-й', 'Повернись до Клари'],
            'job:copies': ['Запис перевірено', 'Розкажи Кларі про помилку']
        }[id];
        const result=el('div','round-result');
        result.setAttribute('role','status');
        result.tabIndex=-1;
        result.append(el('strong','',item),el('span','',destination));
        scene.append(result);
        result.focus({preventScroll:true});
    }
    function place(button, id) {
        const [,kind,x,y,w,h,label] = stations[id];
        Object.assign(button.style,{left:x+'%',top:y+'%',width:w+'%',height:h+'%'});
        return {kind,label};
    }
    function decorate(button, id, scene) {
        const {kind,label} = place(button,id);
        button.classList.add('painted-target','active-object','round-target');
        button.dataset.round = kind;
        button.dataset.objectKind = kind;
        button.setAttribute('aria-label',label);
        button.replaceChildren(el('span','round-label',label));
        scene.querySelector('.painted-prop[data-object-kind="'+kind+'"]')?.setAttribute('hidden','');
        return kind;
    }
    function box(index, item, empty=false) {
        const shell = el('div','round-box');
        shell.setAttribute('aria-hidden','true');
        shell.dataset.number = index + 1;
        const body = el('i','round-steel '+(item.torn?'broken':'intact'));
        if (empty) body.classList.add('untagged');
        if (item.held) shell.classList.add('is-held');
        shell.append(body,el('i','round-serial',String(index+1).padStart(2,'0')));
        return shell;
    }
    function tag(details) {
        const plate = el('div','round-ticket');
        // The crimp belongs to the latch. Its condition is an observation,
        // never part of the factory printing on the removable paper.
        plate.append(el('small','','Лікарня № 404'));
        if (!details) {
            plate.classList.add('is-back');
            plate.append(el('b','','Оглянути бирку'));
        } else {
            plate.append(el('b','',names[details.kit] || details.kit),el('strong','','Партія '+details.lot));
        }
        return plate;
    }
    function room(scene, state) {
        if (state.mode !== 'patient') return;
        root.PalataQuestBedView?.dressRoom(scene,state);
        // Keep the bed inspection below the chair, including after pickup
        // when the pointer is still resting over the now empty seat.
        if (state.room==='ward406' && scene.querySelector('[data-round=chair],.k2-carrying')) {
            const bed = scene.querySelector('.painted-target[data-object-kind=bed]');
            if (bed) Object.assign(bed.style, {top:'74%',height:'18%'});
        }
        const active = scene.querySelectorAll('.round-target');
        for (const target of active) {
            if (target.dataset.round === 'case46') {
                const file = el('img','round-docket');
                file.src = 'assets/quest-scenes/rounds/folio.webp';
                file.alt = '';
                file.draggable = false;
                target.prepend(file);
            }
            if (target.dataset.round === 'bed') {
                // Leave the foot of the bed free for a concurrent observation.
                const other = scene.querySelector('[data-action="job:baseline"]');
                if (other) Object.assign(other.style,{left:'57%',width:'13%'});
            }
        }
        if (state.room !== 'procedure') return;
        const first = state.jobs.k1;
        // Keep the same cabinet before the order and after handoff. The
        // ordinary room inspection still cannot collect a quest item.
        const passive = scene.querySelector('.painted-prop[data-object-kind=tray]:not([hidden])');
        if (passive) {
            place(passive,'job:tag');
            passive.setAttribute('aria-label','Оглянути полиці під вікном');
            passive.querySelector('span').textContent='Полиці з контейнерами';
        }
        const shelf = el('div','round-distance');
        shelf.setAttribute('aria-hidden','true');
        const done = first?.done?.tag || first?.count;
        const picked = first?.work?.selected?.[0];
        for (const [index,item] of root.PalataQuestJobModel.trolleyItems(first).entries()) {
            const empty = done && picked === item.id;
            // The patient takes the slip. Only the duty team collects the
            // matching sealed box, once Klara has checked the slip at the post.
            if (empty && !first.active && first.count) continue;
            const shell = box(index,item,empty);
            if (!empty) shell.append(tag(item.details));
            shelf.append(shell);
        }
        scene.append(shelf);
    }
    function inspection({board, section, heading, back, button, status, brief, runWork, transferObject, feedback, failed, fresh}) {
        const selected = board.selected[0];
        const current = board.items.find(item=>item.id===selected);
        section.lang = 'uk';
        const top = el('header','round-top');
        back.textContent = 'До кімнати';
        const kit=names[board.request.kit] || board.request.kit;
        heading.textContent = kit+' комплект для 406-ї';
        heading.append(el('small','','Партія '+board.request.lot+' · ціла пломба'));
        heading.className = 'round-order';
        top.append(back,heading);
        if (brief) {
            brief.querySelector('summary').textContent='Прохання';
            brief.setAttribute('aria-label','Прохання Клари');
            brief.append(el('p','',board.brief.purpose+' Вийми бирку із затискачів. Дріт на застібці має лишитись цілим.'));
            brief.querySelector('.workbench-brief-deliverable')?.remove();
            brief.addEventListener('keydown', e=>{
                if (e.key==='Escape' && brief.open) {e.stopPropagation();brief.open=false;}
            });
            section.addEventListener('pointerdown',e=>{
                if (brief.open && !brief.contains(e.target)) brief.open=false;
            });
            top.append(brief);
        }
        const tray=el('div','round-shelves');
        const footer=el('footer','round-foot');
        const receiving=el('div','round-receiver');
        receiving.setAttribute('aria-label','Вибрана бирка');
        const send=button('Зняти бирку','submit',undefined,'submit',{className:'round-take',disabled:!selected});
        let hint='Кларі потрібна лише бирка. Натисни на контейнер, щоб її прочитати.';
        if (current?.details) {
            receiving.textContent='Обрано № '+(board.items.indexOf(current)+1);
            hint=current.torn?'Пломба пошкоджена. Відклади цей контейнер і перевір інші.':
                'Звір назву й партію. Якщо підходять, зніми лише бирку.';
        } else if (board.inspected.length) hint='Натисни на прочитану бирку, щоб вибрати її.';
        if (fresh?.op==='inspect') {
            const item=board.items.find(x=>x.id===fresh.value);
            if (item?.torn) hint='Пломба зірвана. Бачиш обірваний дріт? Відклади цей контейнер.';
            else if (item?.details?.kit!==board.request.kit) hint='Номер партії збігається, але це інший комплект. Перевір назву.';
            else if (item?.details?.lot!==board.request.lot) hint='Назва підходить, але на бирці інший номер партії. Перевір інші.';
            else hint='Назва й партія збігаються. Натисни на цю бирку ще раз, щоб вибрати її.';
        }
        if (feedback && failed) {
            hint = feedback;
            if (feedback.startsWith('Комплект не соответствует') && current?.details) {
                const d=current.details;
                hint=d.seal!=='целая'?'Пломба пошкоджена. Відклади контейнер і знайди цілий.':
                    d.lot!==board.request.lot?'Інша партія. На бирці '+d.lot+', а потрібна '+board.request.lot+'.':
                    'Номер партії збігається, але потрібен '+kit.toLowerCase()+' комплект.';
            }
        }
        if (!failed && fresh?.op==='hold') hint='Контейнер відкладено для перевірки. Вибери бирку з іншого.';
        status.textContent=hint;
        footer.append(receiving,status,send);
        for (const [index,item] of board.items.entries()) {
            const details=item.details;
            const chosen=item.id===selected;
            const card=el('article','round-bin');
            card.dataset.workItem=item.id;
            const shell=box(index,item);
            const ticket=tag(details);
            const label=details?[item.name,names[details.kit],'партія '+details.lot,item.torn?'Пломба зірвана':'Пломба ціла'].join(' · '):
                'Оглянути бирку · '+item.name+(item.torn?' · дріт обірваний':' · дріт із пломбою');
            const op=details?'select':'inspect';
            const control=button('',op,item.id,op+':'+item.id,{
                className:'round-object',ariaLabel:item.held?label+' · Відкладено':label,disabled:item.held,pressed:details?chosen:undefined
            });
            if (fresh?.op==='inspect' && fresh.value===item.id) ticket.classList.add('just-turned');
            if (chosen) card.classList.add('is-chosen');
            if (item.torn) card.classList.add('is-broken');
            if (item.held) card.classList.add('is-held');
            if (details && item.torn) {
                if (item.held) shell.append(el('span','round-set-aside','Відкладено'));
                else shell.append(el('span','round-fray'));
            }
            control.append(ticket);
            card.append(shell,control);
            if (details && !item.held) {
                const grip=el('span','round-grip',details.lot);
                grip.setAttribute('aria-hidden','true');
                grip.title='Вибрати бирку за кільце';
                transferObject(grip,[{element:footer,drop:()=>{if(!chosen)runWork('select',item.id);}}],
                    ()=>control.click());
                card.append(grip);
                if (item.torn) card.append(button('Відкласти','hold',item.id,'hold:'+item.id,
                    {className:'round-hold',ariaLabel:'Відкласти пошкоджений контейнер'}));
            }
            tray.append(card);
        }
        section.append(top,tray,footer);
    }
    root.PalataKlaraProps=Object.freeze({applies,preload,decorate,room,inspection,handoff});
})(window);
