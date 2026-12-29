/* Lower wards use stable identifiers, integer basis points and one personal collection per boss. */
(function(root, factory) {
    'use strict';
    const catalog = factory();
    root.PalataLowerCatalog = catalog;
    if (typeof module === 'object' && module.exports) module.exports = catalog;
})(globalThis, function() {
    'use strict';
    const PITY_LIMIT = 48;
    const modes = {
        normal:    { name:'Звичайний', hp:100, damage:100, loot:100, pay:100, pity:2 },
        hard:      { name:'Посилений', hp:140, damage:125, loot:150, pay:125, pity:3, needs:'normal' },
        nightmare: { name:'Кошмар', hp:185, damage:155, loot:200, pay:150, pity:4, needs:'hard' }
    };
    const weights = [700,450,250,130,70];
    function freeze(value) {
        if (value && typeof value === 'object') {
            Object.values(value).forEach(freeze);
            Object.freeze(value);
        }
        return value;
    }
    // Production bundles share the same filenames. Drafts explicitly override
    // unavailable layers and identify the source painting used in their place.
    function bundle(id) {
        const match = /^(floor0[1-8])-([a-z]+(?:-[a-z]+)*)$/.exec(id);
        if (!match) throw Error('Invalid boss ID');
        const base = 'assets/lower/' + match[1] + '/' + match[2] + '/';
        const files = Object.fromEntries(['patient','portrait','sprite','background','trip'].map(k => [k,base+k+'.webp']));
        files.icons = weights.map((_,i) => base+'trophy-0'+(i+1)+'.webp');
        return files;
    }
    function defineBoss(data) {
        const { id, collectionId, trophies } = data;
        const {icons, ...layers} = bundle(id);
        const art = {...layers, ...data.art};
        if (!id.startsWith('floor0'+data.floor+'-') || !collectionId.startsWith(id+':v') ||
            trophies.length !== weights.length || !art.trip || !art.portrait || !art.source ||
            (!art.temporary && (!art.sprite || !art.background || !art.patient))) throw Error('Invalid boss manifest '+id);
        return { ...data, art, trophies:trophies.map(([name,story,image,temporary],slot) => ({
            id:collectionId+':'+(slot+1), name,story,image:image||icons[slot],temporary:!!temporary
        })) };
    }
    // PDF originals are full paintings. Optional production layers can replace the
    // fallback presentation without changing an encounter ID, art or drop logic.
    const bosses = [
        defineBoss({
            id:'floor08-negative', floor:'8', room:'805', mechanic:'projection', name:'Негатив',
            doctor:'Григорій Воронцов', profession:'Лікар-рентгенолог', quote:'Знімок не бреше. Підпис — іноді',
            story:'На другому знімку з’явився чужий силует. Григорій Воронцов підписав тільки перший. У світлі негатоскопа досі видно обидві проєкції.',
            hint:'Шукай рамку й тінь. Після спалаху лампа може змінити бік.',
            hp:360, damage:22, exp:70, silver:35, archiveNote:'На склі згаслого негатоскопа залишився номер 404. Контакт 805 замкнено.',
            art:{ trip:'assets/lower/floor08/negative/trip.webp', portrait:'assets/lower/floor08/negative/trip.webp',
                patient:'assets/lower/floor08/negative/patient.webp', sprite:null, background:null, source:'R9 №01 · с. 15', temporary:true },
            collectionId:'floor08-negative:v1', collectionName:'Друга проєкція', bonus:{damage:3},bonusText:'+3 шкоди',
            trophies:[
                ['Окуляри рентгенолога','Крізь мутну лінзу у срібній оправі другий силует зникає.','assets/lower/floor08/negative/trophy-01.jpg',true],
                ['Лупа для плівки','На держаку дві риски. Вони точно збігаються з краями обох знімків.','assets/lower/floor08/negative/trophy-02.jpg',true],
                ['Касета знімка','Затискач погнуто. Хтось намагався вкласти сюди відразу дві плівки.','assets/lower/floor08/negative/trophy-03.jpg',true],
                ['Старий конверт знімка','Зі старого конверта стирчить край плівки. На клапані тільки один підпис.','assets/lower/floor08/negative/trophy-04.jpg',true],
                ['Негатив із подвійним контуром','Друга тінь стоїть за плечем. Підпису під нею немає.','assets/lower/floor08/negative/trophy-05.jpg',true]
            ]
        }),
        defineBoss({
            id:'floor08-sleepless', floor:'8', room:'809', mechanic:'impulse', name:'Безсонна',
            doctor:'Лариса Мельник', profession:'Лікарка спостереження сну', quote:'Три секунди. Я весь час дивилась на годинник',
            story:'Тієї ночі Лариса Мельник мусила вибрати, до кого йти першою. Вона заснула біля ліжка. Її тінь досі стежить за трьома лампами.',
            hint:'Гаси імпульси або захищайся. Коли тінь завмре, бий. Далі стеж за двома відліками.',
            hp:540, damage:27, exp:100, silver:50, archiveNote:'Лінія 831. Наступний огляд 404 призначено заздалегідь. Копія запису біля сходів 812.',
            art:{ trip:'assets/lower/floor08/sleepless/trip.webp',portrait:'assets/lower/floor08/sleepless/trip.webp',
                patient:'assets/lower/floor08/sleepless/patient.webp', sprite:null, background:null, source:'R3 · с. 16', temporary:true },
            collectionId:'floor08-sleepless:v1', collectionName:'Недоспана ніч', bonus:{maxHp:8},bonusText:'+8 макс. HP',
            trophies:[
                ['Ложечка від нічного чаю','Потемніла ложечка ще тепла. У журналі чай розносили вчора.','assets/lower/floor08/sleepless/trophy-01.svg',true],
                ['Маска для сну','Фіолетова тканина зім’ята так, ніби її всю ніч стискали в руці.','assets/lower/floor08/sleepless/trophy-02.svg',true],
                ['Кнопка нічного індикатора','Усередині молочного скла пульсує слабкий зелений вогник.','assets/lower/floor08/sleepless/trophy-03.svg',true],
                ['Котушка реєстратора сну','Стрічка закінчується раніше, ніж стихає голос.','assets/lower/floor08/sleepless/trophy-04.svg',true],
                ['Лампа Безсонної','У скляному плафоні відбиваються два розплющені ока.','assets/lower/floor08/sleepless/trophy-05.svg',true]
            ]
        })
    ];
    const byId = Object.fromEntries(bosses.map(b=>[b.id,b]));
    if (Object.keys(byId).length!==bosses.length) throw Error('Duplicate boss ID');
    const emptyEntry = boss => ({ collectionId:boss.collectionId, wins:{normal:0,hard:0,nightmare:0}, owned:[], pityPoints:0 });
    const emptyLedger = () => Object.fromEntries(bosses.map(b=>[b.id,emptyEntry(b)]));
    const count = v => Number.isSafeInteger(v) && v >= 0;
    function validEntry(boss,entry) {
        if (entry?.collectionId !== boss.collectionId || !Array.isArray(entry.owned) ||
            !count(entry.pityPoints) || entry.pityPoints>=PITY_LIMIT || entry.owned.length===5 && entry.pityPoints ||
            !Object.keys(modes).every(k=>count(entry.wins?.[k])) || entry.wins.nightmare && !entry.wins.hard ||
            entry.wins.hard && !entry.wins.normal || new Set(entry.owned).size!==entry.owned.length) return false;
        return entry.owned.length<=wins(entry) && entry.owned.every(id=>boss.trophies.some(t=>t.id===id));
    }
    function wins(entry) { return entry.wins.normal+entry.wins.hard+entry.wins.nightmare; }
    function preview(boss,entry,difficulty) {
        if (!Object.hasOwn(modes,difficulty)) throw Error('Unknown difficulty');
        const m=modes[difficulty], first=!wins(entry);
        const unlocked=!m.needs || entry.wins[m.needs]>0;
        return {
            first, unlocked, reason:unlocked?'':'Спочатку переможи в режимі «'+modes[m.needs].name+'».',
            hp:Math.round(boss.hp*m.hp/100),damage:Math.round(boss.damage*m.damage/100),
            exp:Math.floor(boss.exp*(first?100:30)*m.pay/10000),
            silver:Math.floor(boss.silver*(first?100:35)*m.pay/10000),
            chances:weights.map((w,i)=>entry.owned.includes(boss.trophies[i].id)?0:w*m.loot/100),
            pityGain:m.pity
        };
    }
    // Each interval retains its original position. A hit on an owned slot is a miss.
    function victory(boss,entry,difficulty,roll) {
        const offer=preview(boss,entry,difficulty);
        if (!offer.unlocked) throw Error('Locked difficulty');
        const next={...entry,wins:{...entry.wins,[difficulty]:entry.wins[difficulty]+1}};
        if (entry.owned.length===5) return {next,offer,trophy:null};
        if (!count(roll)||roll>=10000) throw Error('Invalid roll');
        let boundary=0;
        const i=weights.findIndex(w=>(boundary+=w*modes[difficulty].loot/100)>roll);
        let trophy=boss.trophies[i];
        if (!trophy || entry.owned.includes(trophy.id)) {
            next.pityPoints+=offer.pityGain;
            trophy=next.pityPoints>=PITY_LIMIT ? boss.trophies.findLast(t=>!entry.owned.includes(t.id)) : null;
        }
        if (trophy) {
            next.owned=[...entry.owned,trophy.id];
            next.pityPoints=0;
        }
        return {next,offer,trophy};
    }
    function bonuses(ledger) {
        const result={damage:0,armor:0,maxHp:0,maxEnergy:0};
        for (const boss of bosses) {
            const entry=ledger?.[boss.id];
            if (entry?.owned?.length!==5 || !validEntry(boss,entry)) continue;
            for (const [key,n] of Object.entries(boss.bonus)) result[key]+=n;
        }
        return result;
    }
    return freeze({bundle,bosses,byId,modes,PITY_LIMIT,emptyEntry,emptyLedger,validEntry,wins,preview,victory,bonuses});
});
