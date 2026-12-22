/* One published storage location. Finding the crank in the Patient ward
   records where it belongs. Its existing Trip pickup owns the inventory item. */
(() => {
    'use strict';
    const compartments = [
        { key: 'cloth', name: 'Перевязочный материал', feedback: 'Только ткань. Для привода нужно что-то твёрдое.' },
        { key: 'crank', name: 'Металлическая рукоять', feedback: '' },
        { key: 'stamps', name: 'Аптечные банки', feedback: 'В банках осел порошок. Здесь нет ничего, чем можно повернуть засов.' }
    ];
    function node(tag, cls, content){
        const item=document.createElement(tag);
        item.className=cls;
        if(content)item.textContent=content;
        return item;
    }
    function render(section, {id, stage, onChoice, onClose, onNext, nextLabel, incomingCall}){
        const found=stage>=2;
        const trip=id==='takeHandle';
        section.classList.add('reserve-search');
        section.setAttribute('aria-label','Поиск аварийной рукояти в резервном шкафу');
        const header=node('header','reserve-head');
        const title=node('h3','reserve-title',found?(trip?'Рукоять у вас':'Рукоять найдена'):'Резервный шкаф');
        const back=node('button','reserve-back','В комнату');
        back.type='button';
        back.dataset.c1Close='';
        back.addEventListener('click',onClose);
        header.append(title,back);
        const picture=node('div','reserve-board');
        const image=node('img','reserve-painting');
        image.src=trip?(found?'assets/quest-scenes/first-reserve-empty.webp':'assets/quest-scenes/first-reserve-trip.webp'):'assets/quest-scenes/first-reserve.webp';
        image.alt=trip&&found?'В среднем отсеке остались два пустых крючка.':'Открытый шкаф с тремя отсеками: полотно, металлическая оснастка и аптечные банки.';
        image.draggable=false;
        picture.append(image);
        const info=node('footer','reserve-foot');
        const patientHint=found?(incomingCall?'З динаміка кличуть до палати 404. Звідти надійшов виклик.':'Рукоять на місці. Треба перевірити двері A/B.'): 'Найдите в шкафу аварийную рукоять для двери A/B.';
        const tripHint=['Рукоять закреплена шнурком с биркой. Освободите её.','Крепление свободно. Снимите рукоять с крючков.','Пустые крючки. Теперь рукоять можно вставить в привод двери A/B.'];
        const goal=node('p','reserve-feedback',trip?tripHint[stage]:patientHint);
        goal.setAttribute('role','status');
        info.append(goal);
        for(const entry of compartments){
            if(found){
                if(entry.key==='crank'&&!trip){
                    const mark=node('span','reserve-located','A/B');
                    mark.setAttribute('aria-label','Место рукояти отмечено');
                    picture.append(mark);
                }
                continue;
            }
            const target=node('button','reserve-target');
            target.type='button';
            target.dataset.compartment=entry.key;
            const crank=entry.key==='crank';
            const binding=crank&&trip&&stage===0;
            const title=crank&&trip?(binding?'Освободить шнурок':'Снять рукоять'):entry.name;
            target.setAttribute('aria-label',crank&&trip?title:'Осмотреть: '+title);
            if(binding)target.classList.add('reserve-binding');
            const label=node('span','reserve-name',title);
            target.append(label);
            if(entry.key==='crank')target.dataset.choice='cabinet';
            target.addEventListener('click',()=>{
                if(entry.key==='crank'){onChoice('cabinet');return;}
                goal.textContent=entry.feedback;
                target.classList.add('searched');
                if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
                    target.animate([{transform:'translateY(0)'},{transform:'translateY(-4px)'},{transform:'translateY(0)'}],{duration:240});
                }
            });
            picture.append(target);
        }
        if(found){
            const next=node('button','reserve-next',nextLabel);
            next.type='button';
            next.dataset.reserveNext='';
            next.addEventListener('click',onNext);
            info.append(next);
        }
        section.append(header,picture,info);
    }
    window.PalataReserveShelf=Object.freeze({render});
})();
