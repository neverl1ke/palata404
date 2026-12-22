/* Prototype rules, isolated from legacy floor flags and staff archive lore. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./quest-job-model.js'):root.PalataQuestJobModel);if(typeof module==='object')module.exports=api;else root.PalataQuestEngine=api;})(globalThis,function(Work){
'use strict';
const rooms={ward404:['A','Палата 404'],ward405:['A','Палата 405'],collector:['A','Ординаторская'],quartermaster:['A','Комора Степана'],gym:['A','Реабилитация'],toilet:['A','Туалет'],A:['A','Коридор A'],B:['B','Коридор B'],nurse:['B','Медпункт Клары'],procedure:['B','Процедурная'],technical:['B','Техническая'],linen:['B','Бельевая'],ward406:['B','Палата 406'],C:['C','Коридор C'],doctor:['C','Кабинет врача'],ward407:['C','Палата 407'],ward408:['C','Палата 408'],stairs:['C','Лестница']};
// Marker coordinates on the unchanged 2200 x 1400 revision 04 plan.
const pins={"ward404": [265, 650], "ward405": [465, 650], "collector": [244, 960], "quartermaster": [210, 390], "gym": [424, 960], "toilet": [550, 1020], "A": [400, 740], "B": [800, 740], "nurse": [794, 520], "procedure": [994, 520], "technical": [690, 610], "linen": [725, 950], "ward406": [1000, 920], "C": [1300, 600], "ward407": [1174, 500], "doctor": [1475, 520], "ward408": [1174, 830], "stairs": [1520, 850]};
// Room rectangles come from quest-plan.svg, converted to its top-down coordinates.
// Text boxes are separate from navigation pins: no offsets guessed from a pin.
const roomBounds={ward404:[100,430,330,690],ward405:[330,430,600,690],collector:[100,790,320,1050],quartermaster:[110,300,315,418],gym:[320,790,500,1050],toilet:[500,790,600,1050],nurse:[600,310,850,550],procedure:[850,310,1100,550],technical:[600,550,750,690],linen:[600,790,850,1050],ward406:[850,650,1100,1050],ward407:[1100,310,1250,550],doctor:[1250,310,1650,550],ward408:[1100,650,1250,950],stairs:[1350,650,1650,950]};
const labelNames={ward404:'404',ward405:'405',collector:'Ординат.',quartermaster:'Комора',gym:'Реабил.',toilet:'Туалет',nurse:'Медпункт',procedure:'Процед.',technical:'Тех.',linen:'Бельевая',ward406:'406',ward407:'407',doctor:'Врач',ward408:'408',stairs:'Лестница'};
const mapLabels=Object.fromEntries(Object.entries(roomBounds).map(([id,[l,t,r,b]])=>[id,{text:labelNames[id],full:rooms[id][1],box:id==='toilet'?[l+20,t+25,r-20,t+145]:id==='technical'?[l+20,640,r-20,680]:[l+20,t+25,r-20,t+85]}]));
const jobs={k1:{giver:'nurse',title:'Сверить комплект процедурной',steps:['tag'],repeat:false},k2:{giver:'nurse',title:'Чиста постіль для 406-ї',steps:['linen','deliver'],repeat:false},k3:{giver:'nurse',title:'Сверить медицинские записи',steps:['copies'],repeat:false},d1:{giver:'doctor',title:'Проверить вызовы палат',steps:['bell407','bell408'],repeat:true},d2:{giver:'doctor',title:'Упорядочить журнал обхода',steps:['log'],repeat:false},d3:{giver:'doctor',title:'Повторное наблюдение',steps:['difference'],repeat:true}};
const klaraIds=Object.freeze(['k1','k2','k3']);
function klaraStory(s){
 // Old profiles can hold concurrent orders and an unfinished repeat of K2.
 // Only the hand-in count proves completion, regardless of the work revision.
 const active=klaraIds.filter(id=>s.jobs[id]?.active);
 const outstanding=klaraIds.filter(id=>!s.jobs[id]?.count);
 return {ids:klaraIds,completed:klaraIds.length-outstanding.length,total:klaraIds.length,active,
  next:active.length?null:outstanding[0]||null,finished:!active.length&&!outstanding.length};
}
// Named steps double as save points. An issue number enables writing in the paper.
const markoRoute={
 arrival:['B','warning'], warning:['nurse','first'], first:['ward406','space'],
 space:['nurse','paper'], paper:['B','delivery'], delivery:['ward406','pause'],
 pause:['nurse','carrying'], carrying:['ward406','puzzle1'], puzzle1:['ward406','friends',1],
 friends:['ward406','bench'], bench:['B','seat'], seat:['B','signal'], signal:['B','missed'],
 missed:['B','where'], where:['nurse','absence'], absence:['B','dazed'],
 dazed:['ward406','tea'], tea:['B','ease'], ease:['ward406','issue'],
 issue:['nurse','second'], second:['ward406','puzzle2'], puzzle2:['ward406','reply',2],
 reply:['ward406','walk'], walk:['B','trust'], trust:['ward406','tomorrow'], tomorrow:['B','lastPaper'],
 lastPaper:['ward406','puzzle3'], puzzle3:['ward406','puzzled',3], puzzled:['ward406','askWord'],
 askWord:['nurse','bargain'], bargain:['doctor','errand'], errand:['collector','dispatch'],
 dispatch:['doctor','rounds'], rounds:['903','lights'], lights:['906','callback'], callback:['906','answer'],
 answer:['doctor','medical'], medical:['doctor','missing',3],
 missing:['ward406','overnight'], overnight:['ward404','asking'], asking:['nurse','gone'], gone:[null,null]
};
// The third paper travels with the player. Only the doctor's answer unlocks its last entry.
const carriesPaper=new Set(['puzzled','askWord','bargain','errand','dispatch','rounds','lights','callback','answer','medical']);
const markoWordCount=step=>step==='medical'?5:4;
const testimonies=new Set(['name','silent','sound']);
function correctEvidence(step,evidence){
 switch(step){
  case 'errand': return evidence?.clue==='quarters';
  case 'rounds': return evidence?.rubbing===63;
  case 'lights': return evidence?.offset===0&&evidence.source==='406';
  case 'callback': return evidence?.line==='831'&&evidence?.beat==='..|.';
  case 'answer': return testimonies.has(evidence?.testimony);
  default: return true;
 }
}
function validMarkoWords(ids,step){
 const limit=markoWordCount(step);
 if(!Array.isArray(ids)||ids.length>limit)return false;
 const unique=new Set(ids);
 return unique.size===ids.length&&[...unique].every(id=>Number.isInteger(id)&&id>=1&&id<=limit)
  &&(step!=='medical'||[1,2,3,4].every(id=>unique.has(id)));
}
// A patient referral is a round trip, independent of the combat stair key.
const referralSteps=new Set(['rounds','lights','callback']);
function referral(s){
 if(s.mode!=='patient'||s.battle||s.floor09?.active||s.floor09Battle||!klaraStory(s).finished)return null;
 const returning=s.marko==='answer'&&s.markoVisit;
 if(!returning&&!referralSteps.has(s.marko))return null;
 const target=returning?'901':markoRoute[s.marko][0];
 const rooms=['901','A','903'];
 if(s.marko!=='rounds')rooms.push('B','906');
 return {target,rooms};
}
function moveOnReferral(s,to){
 const route=referral(s),here=s.markoVisit;
 if(!route||s.room!=='stairs'||(!here&&to!=='901')||to===here)
  return {ok:false,message:'Потрібне направлення чергового лікаря.'};
 if(here==='901'&&to==='stairs')delete s.markoVisit;
 else if(route.rooms.includes(to))s.markoVisit=to;
 else return {ok:false,message:to==='906'?'Спершу звернися до Фіксатора в 903-й.':'Цих дверей немає в направленні.'};
 return {ok:true,message:''};
}
function markoStage(s){
 if(s.mode!=='patient'||s.battle||s.floor09?.active||!klaraStory(s).finished)return null;
 const step=s.marko||'arrival';
 if(!Object.hasOwn(markoRoute,step))return null;
 const [room,next,issue]=markoRoute[step];
 if(!s.markoVisit&&referralSteps.has(step))return {step,room:'stairs',next};
 return issue?{step,room,next,issue}:{step,room,next};
}
function klaraBlock(s,id){
 if(jobs[id]?.giver!=='nurse'||s.jobs[id]?.active||s.jobs[id]?.count)return null;
 const {active,next}=klaraStory(s);
 if(next===id)return null;
 const prerequisite=active.find(key=>ready(s,key))||active[0]||next;
 return {prerequisite,text:'Спершу здайте Кларі доручення «'+jobs[prerequisite].title+'».'};
}
const interactions={
 inspectDoor:{title:'Как устроена дверь A/B',steps:[
  {text:'Пациент · коридор A. Дверь исправна. Нажмите ручку и осмотрите механизм: обычная ручка убирает язычок, но при заевшем доводчике створку удерживает отдельный засов.',choices:[['door','Осмотреть ручку и засов'],['bench','Осмотреть скамью']],answer:'door',failure:'Скамья не связана с дверным приводом. На исправной двери видны ручка и отдельный засов.'},
  {text:'На внутренней планке порядок аварийного открытия: сначала прижать створку, чтобы снять нагрузку с засова; затем повернуть аварийную рукоять; только после щелчка тянуть дверь. Это механический привод, ему не нужно электричество.',choices:[['door','Проверить ход створки и запомнить порядок']],answer:'door',failure:'Порядок аварийного открытия указан на внутренней планке двери. Проверка механизма ещё не завершена.'}
 ]},
 supplyNote:{title:'Резерв для дверей изолятора',steps:[
  {text:'Пациент · ординаторская A. На дверце шкафа — опись хозяйственного резерва. Откройте её.',choices:[['cabinet','Открыть шкаф'],['clock','Осмотреть часы']],answer:'cabinet',failure:'На часах нет описи хозяйственного резерва. Она закреплена на дверце шкафа.'},
  {text:'У відсіку лежить аварійна рукоять A/B. Поки двері справні, залишу її тут.',choices:[['cabinet','Осмотреть отсек с аварийной рукоятью']],answer:'cabinet',failure:'Осмотр резерва ещё не завершён: отсек с аварийной рукоятью находится в шкафу.'}
 ]},
 takeHandle:{title:'Аварийная рукоять',steps:[
  {text:'Трип · ординаторская A. Шкаф заржавел, но резервный отсек цел. Откройте именно тот шкаф, который осмотрели в Пациенте.',choices:[['cabinet','Открыть резервный отсек'],['tray','Осмотреть лоток']],answer:'cabinet',failure:'Лоток не относится к резервному отсеку шкафа, который вы осмотрели в Пациенте.'},
  {text:'Аварийная рукоять на месте. Возьмите её для привода двери A/B. Это инструмент для двери, не валюта и не награда.',choices:[['cabinet','Взять аварийную рукоять']],answer:'cabinet',failure:'Рукоять всё ещё лежит в резервном отсеке. Привод A/B остаётся без неё.'}
 ]},
 unlockB:{title:'Заевший привод A/B',steps:[
  {text:'Трип · переход A/B. Обычная ручка свободно ходит, но засов зажат перекошенной створкой. Под нагрузкой он не сдвигается.',hint:'Порядок аварийного открытия сохранён в записи осмотра исправной двери в Пациенте.',choices:[['door','Прижать створку к коробке'],['pull','Сразу потянуть дверь']],answer:'door',failure:'Засов остаётся зажат перекошенной створкой. Пока на него давит дверь, он удерживает проход.'},
  {text:'Створка подалась, засов разгружен, но всё ещё держит дверь. Аварийная рукоять из резервного шкафа пока не установлена в привод.',hint:'Следующий шаг можно сверить с записью осмотра исправного механизма двери A/B в Пациенте.',choices:[['handle','Вставить и повернуть аварийную рукоять'],['pull','Потянуть дверь до освобождения засова']],answer:'handle',failure:'Створка больше не давит на засов, но он ещё выдвинут: аварийный привод пока не сработал.'},
  {text:'Щелчок: засов ушёл в корпус. Теперь потяните дверь. Проход откроется потому, что механизм освобождён, а не из-за записи в журнале.',choices:[['door','Потянуть свободную створку']],answer:'door',failure:'Засов уже убран, створка свободна. Осталось проверить проход через дверь.'}
 ]},
 exercise:{title:'Координация на мате',steps:[
  {text:'Здесь можно привыкнуть к подсказкам и темпу без затрат энергии. Коснитесь левого края мата. С клавиатуры выберите край клавишей Tab и нажмите Enter или пробел.',choices:[['L','Левый край мата'],['R','Правый край мата'],['M','Центр мата']],answer:'L'},
  {text:'Левый край отмечен. Перейдите к правому. В рейде тоже ждите визуального сигнала: кольцо у оружия исчезает, когда можно атаковать снова.',choices:[['L','Левый край мата'],['R','Правый край мата'],['M','Центр мата']],answer:'R'},
  {text:'Оба края отмечены. Завершите движение в центре. Если в рейде кончились патроны, перезарядите оружие кнопкой на карточке или клавишей R.',choices:[['L','Левый край мата'],['R','Правый край мата'],['M','Центр мата']],answer:'M'}
 ]}
};

// Object-level sequences for room tasks. Narrative labels remain provisional.
Object.assign(interactions,{
 record:{title:'Где хранится ключ C',steps:[{text:'В процедурной на столе — опись служебных вещей. Откройте запись о переходе B/C.',choices:[['record','Открыть опись на столе'],['blank','Пустой бланк']],answer:'record'},{text:'Опись: «Резерв перехода B/C хранить отдельно от лекарств: сухая низкая ёмкость с крышкой, служебная тележка справа от перехода». На тележке есть и высокая бутылка — её трогать не нужно. Сохраните описание места, а не догадку о коде.',choices:[['copy','Запомнить место хранения ключа']],answer:'copy'}]},
 observation:{title:'Как открыть переход C',steps:[{text:'Врач показывает памятку на столе: у перехода B/C обычный замок, отличный от засовного механизма A/B. Прочитайте порядок открытия.',choices:[['document','Прочитать памятку о замке C'],['chair','Осмотреть стул']],answer:'document'},{text:'Памятка: «Служебный ключ с биркой B/C подходит к замку между ручками. Повернуть до упора, затем потянуть створку; не ломать дверь. Резерв хранится на служебной тележке B. Ключи от других помещений к этому замку не подходят».',choices:[['confirm','Запомнить порядок работы с замком']],answer:'confirm'}]},
 unlockC:{title:'Запасной ключ перехода C',steps:[{text:'Трип · коридор B. Створки B/C заперты, ручки свободны: здесь нужен ключ, а не рукоять A/B. В описи сказано: резерв лежит отдельно от лекарств, в низкой металлической ёмкости с крышкой. На тележке справа есть высокая бутылка и низкая круглая ёмкость. Осмотрите ёмкость; тянуть запертую дверь бесполезно.',choices:[['tray','Открыть низкую ёмкость на тележке'],['frame','Тянуть запертую дверь']],answer:'tray'},{text:'Под крышкой — один служебный ключ с биркой B/C. На схеме крупного плана показано содержимое ёмкости. Возьмите сам ключ: открытая крышка ещё не отпирает дверь.',choices:[['keyC','Взять ключ с биркой B/C']],answer:'keyC'},{text:'Ключ B/C взят из ёмкости. Вставьте его в замок между ручками и поверните до упора, как указано в памятке врача.',choices:[['lock','Вставить ключ и отпереть замок'],['force','Дёрнуть створку без ключа']],answer:'lock'},{text:'Язычок замка убран, ключ остаётся в замке. Теперь потяните створку и проверьте проход. Доступ открывает выполненное действие с замком, а не запись в журнале или победа над боссом.',choices:[['frame','Потянуть незапертую створку B/C']],answer:'frame'}]},
 stairsPatient:{title:'Осмотр лестницы',steps:[{text:'Осмотрите указатель направления, затем проверьте дверь.',choices:[['sign','Указатель вниз'],['wall','Стена']],answer:'sign'},{text:'Для спуска в реабилитационный центр нужно направление. Отметьте лестницу на маршруте.',choices:[['mark','Отметить лестницу'],['descend','Спуститься']],answer:'mark'}]},
 exit:{title:'Проверка выхода',steps:[{text:'Проверьте замок лестничной двери.',choices:[['lock','Замок'],['wall','Стена']],answer:'lock'},{text:'Проверьте направление и зафиксируйте доступ к выходу.',choices:[['sign','Указатель вниз'],['return','Назад к палате']],answer:'sign'}]}
});
// Prototype rewards use existing profile currencies and the existing small medkit.
// Values are a proposal, deliberately below one floor-10 boss payout.
const payouts={k1:{exp:10,silver:5,medical:'hp_10'},k2:{exp:15,silver:8,medical:'hp_10'},k3:{exp:15,silver:8},d1:{exp:20,silver:10},d2:{exp:10,silver:5},d3:{exp:20,silver:10}};
const cargoCatalog={linen:{name:'Комплект белья · 406',icon:'clipboard',desc:'Взят в бельевой. Передайте комплект на кровать в палате 406.'},delivery:{name:'Квитанция доставки · 406',icon:'clipboard',desc:'Бельё передано в 406. Отдайте квитанцию Кларе.'},tag:{name:'Бирка проверенного контейнера',icon:'clipboard',desc:'Снята с проверенного контейнера. Передайте Кларе.'},copies:{name:'Лист сверки записей',icon:'clipboard',desc:'Подтверждённые расхождения записаны. Передайте Кларе.'},bell407:{name:'Акт проверки вызова · 407',icon:'clipboard',desc:'Проверка выполнена. Передайте врачу вместе с актом 408.'},bell408:{name:'Акт проверки вызова · 408',icon:'clipboard',desc:'Проверка выполнена. Передайте врачу вместе с актом 407.'},log:{name:'Лист обхода · время сверено',icon:'clipboard',desc:'Записи упорядочены по времени. Передайте врачу.'},baseline:{name:'Карточка наблюдения · Пациент',icon:'clipboard',desc:'Сохранённые показания таблички коридора A. Сверьте при повторном наблюдении.'},difference:{name:'Карточка наблюдения · расхождение',icon:'clipboard',desc:'Наблюдаемое расхождение записано. Передайте карточку врачу.'}};
cargoCatalog.dirtyLinen={name:'Брудна білизна · 406',icon:'clipboard',desc:'Знята постіль із палати 406. Віднеси її в кошик у білизняній.'};
const requiredCargo={k1:['tag'],k2:['delivery'],k3:['copies'],d1:['bell407','bell408'],d2:['log'],d3:['difference']};
const stepCargo={tag:'tag',copies:'copies',linen:'linen',deliver:'delivery',bell407:'bell407',bell408:'bell408',log:'log',difference:'difference'};
const one=(title,text,choices,answer)=>({title,steps:[{text,choices,answer}]});
Object.assign(interactions,{
 'job:linen':one('Комплект для 406','На столе лежит упакованное чистое бельё с биркой 406. Заберите комплект: он появится в инвентаре.',[['linen','Забрать комплект 406']], 'linen'),
 'job:deliver':one('Передача белья','Используйте принесённый комплект на кровати 406. Комплект останется здесь, а квитанцию вы заберёте Кларе.',[['bed','Передать комплект из инвентаря']], 'bed'),
 'job:tag':one('Сверка контейнера','На лотке контейнер Б-17. Снимите совпадающую бирку; чужая бирка не подтверждает проверку.',[['tag17','Бирка Б-17'],['tag71','Бирка Б-71']], 'tag17'),
 'job:copies':one('Две копии','В обеих копиях: 09:15, палата 406. В первой подпись «Клара», во второй поле подписи пусто. Что нужно отметить в листе сверки?', [['missingSignature','Отсутствует подпись'],['wrongTime','Не совпадает время']], 'missingSignature'),
 'job:bell407':{title:'Проверка вызова 407',steps:[{text:'Нажмите реальную кнопку вызова у кровати.',choices:[['bell','Нажать кнопку 407']],answer:'bell'},{text:'Пост ответил: «407, вызов принят». Какой акт взять?',choices:[['working','Акт: исправна'],['broken','Акт: неисправна']],answer:'working'}]},
 'job:bell408':{title:'Проверка вызова 408',steps:[{text:'Нажмите кнопку вызова у кровати.',choices:[['bell','Нажать кнопку 408']],answer:'bell'},{text:'Индикатор не загорелся, ответа поста нет. Какой акт взять?',choices:[['working','Акт: исправна'],['broken','Акт: неисправна']],answer:'broken'}]},
 'job:log':one('Журнал обхода','На столе две записи: «08:20 — 408», «08:05 — 407». Восстановите порядок обхода по времени.',[['order407','407 → 408'],['order408','408 → 407']], 'order407'),
 'job:difference':one('Сравнение с карточкой','В вашей карточке Пациента записано «Обход 08:00». Табличка этого Трипа: «Обход 03:00». Отметьте наблюдаемое отличие; имя дежурного неизвестно.',[['changedTime','Изменилось время обхода'],['changedName','Изменился дежурный']], 'changedTime')
});
function rewardText(id){const p=payouts[id];return p.exp+' EXP + '+p.silver+' серебра'+(p.medical?' + малая аптечка'+(id==='k1'?' (восстанавливает 10% здоровья)':''):'');}
function laundryPending(j){
 return !!(j?.active&&j.done?.deliver&&j.work?.returnRequired&&!j.work.returned);
}
function carryingLaundry(j){
 return laundryPending(j)&&!j.work.linenOnChair;
}
function cargoFromJobs(s){const out=[];for(const [id,j] of Object.entries(s.jobs)){if(!j.active)continue;for(const step of jobs[id].steps)if(j.done[step])out.push(stepCargo[step]);if(id==='d3'&&!j.done.difference)out.push('baseline');}return [...new Set(out.filter(x=>!(x==='linen'&&out.includes('delivery'))))];}
// The first two inspections can happen in either order. Preserve access
// for profiles that reached Trip before the introduction was added.
function callPhase(s) {
 const f=s.flags;
 if(s.trip>0||s.mode==='trip'||f.tripHandle||f.unlockB||f.unlockC||f.responded404||
    f.doctorWon||f.exit||s.allSectionsUnlocked||s.floor09?.clears?.fixator)return 'known';
 if(!f.doorKnown)return 'door';
 return f.reserveKnown?'ringing':'reserve';
}

const flags=['responded404','doorKnown','reserveKnown','tripHandle','route','markerA','markerB','stairsSeen','unlockB','record','observation','cKeyKnown','cLockKnown','unlockC','doctorWon','exit'];
const copy=value=>JSON.parse(JSON.stringify(value));
function emptyWorld(unknown=false){return{version:2,linen406:null,calls:{ward407:null,ward408:null},doctorReview:null,callEquipment:{ward407:{condition:unknown?'unassessed':'noResponse',revision:0,verified:false},ward408:{condition:unknown?'unassessed':'disconnected',revision:0,verified:false}}};}
function migrateWorld(raw){const result=copy(raw);result.version=2;result.callEquipment={};for(const room of ['ward407','ward408']){const c=raw.calls[room];const condition=c?.connected===false?'disconnected':c?.connected===true&&c.indicator==='on'?(c.responseCode==='acknowledged'?'working':'noResponse'):'unassessed';result.callEquipment[room]={condition,revision:0,verified:condition==='working'};}return result;}
function orderId(value,job){return typeof value==='string'&&new RegExp('^'+job+':[1-9][0-9]*$').test(value)&&Number.isSafeInteger(Number(value.split(':')[1]));}
function plain(value){return!!value&&typeof value==='object'&&!Array.isArray(value);}
function validCall(value,room,worldVersion=1){
 if(!plain(value)||Object.keys(value).some(k=>!['order','room','tested','connected','indicator','responseCode','report','reviewed','revision'].includes(k))||!orderId(value.order,'d1')||value.room!==room||value.tested!==true||![1,2,3,...(worldVersion===2?[4,5]:[])].includes(value.revision)||![true,false,null].includes(value.connected)||!['on','off'].includes(value.indicator)||!['acknowledged','none'].includes(value.responseCode)||![null,'working','disconnected','noResponse','faultUnspecified',...(worldVersion===2?['unassessed']:[])].includes(value.report)||typeof value.reviewed!=='boolean')return false;
 if(value.responseCode==='acknowledged'&&(value.connected!==true||value.indicator!=='on'))return false;
 if(value.report==='working'&&(value.connected!==true||value.indicator!=='on'||value.responseCode!=='acknowledged'))return false;
 if(value.report==='disconnected'&&(value.connected!==false||value.indicator!=='off'||value.responseCode!=='none'))return false;
 if(value.report==='noResponse'&&(value.connected!==true||value.indicator!=='on'||value.responseCode!=='none'))return false;
 if(value.report==='faultUnspecified'&&(value.revision!==1||value.connected!==null||value.indicator!=='off'||value.responseCode!=='none'))return false;
 if(value.report==='unassessed'&&(value.revision<4||value.connected!==null||value.indicator!=='off'||value.responseCode!=='none'))return false;
 return true;
}
function validWorld(world){
 if(!plain(world)||![1,2].includes(world.version)||!plain(world.calls)||Object.keys(world).some(k=>!['version','linen406','calls','doctorReview',...(world.version===2?['callEquipment']:[])].includes(k))||Object.keys(world.calls).some(k=>!['ward407','ward408'].includes(k)))return false;
 if(!Object.hasOwn(world,'linen406')||!Object.hasOwn(world,'doctorReview')||!['ward407','ward408'].every(r=>Object.hasOwn(world.calls,r)))return false;
 const linen=world.linen406;
 if(linen!==null&&(!plain(linen)||Object.keys(linen).some(k=>!['order','delivered','prepared','mark','items','reviewed','revision'].includes(k))||!orderId(linen.order,'k2')||linen.delivered!==true||typeof linen.prepared!=='boolean'||![1,2,3,...(world.version===2?[4,5]:[])].includes(linen.revision)||linen.prepared&&!(linen.revision===3||world.version===2&&linen.revision>=4)||!['М','Л','С',null].includes(linen.mark)||linen.reviewed!==undefined&&typeof linen.reviewed!=='boolean'||!Array.isArray(linen.items)||linen.items.length>2||linen.items.some(x=>!plain(x)||!['Простыня','Наволочка'].includes(x.type)||typeof x.measure!=='string'||x.measure.length>50)))return false;
 if(linen?.prepared&&(linen.items.length!==2||new Set(linen.items.map(x=>x.type)).size!==2))return false;
 for(const room of ['ward407','ward408'])if(world.calls[room]!==null&&!validCall(world.calls[room],room,world.version))return false;
 const review=world.doctorReview;
 if(review!==null){
  if(!plain(review)||Object.keys(review).some(k=>!['order','calls','maintenance','commentCode'].includes(k))||!orderId(review.order,'d1')||!plain(review.calls)||Object.keys(review.calls).some(k=>!['ward407','ward408'].includes(k))||!Array.isArray(review.maintenance)||!['allWorking','maintenance'].includes(review.commentCode))return false;
  if(!['ward407','ward408'].every(r=>validCall(review.calls[r],r,world.version)&&review.calls[r].order===review.order&&review.calls[r].report!==null&&review.calls[r].reviewed))return false;
  const expected=['ward407','ward408'].filter(r=>review.calls[r].report!=='working');if(review.maintenance.length!==expected.length||new Set(review.maintenance).size!==expected.length||!expected.every(r=>review.maintenance.includes(r))||review.commentCode!==(expected.length?'maintenance':'allWorking'))return false;
 }
 if(world.version===2){if(!plain(world.callEquipment)||Object.keys(world.callEquipment).sort().join(',')!=='ward407,ward408')return false;for(const room of ['ward407','ward408']){const e=world.callEquipment[room];if(!plain(e)||Object.keys(e).sort().join(',')!=='condition,revision,verified'||!['working','disconnected','noResponse','unassessed'].includes(e.condition)||!Number.isSafeInteger(e.revision)||e.revision<0||typeof e.verified!=='boolean'||e.verified&&e.condition!=='working')return false;}}
 return true;
}
function restoreWorld(raw){return validWorld(raw)?raw.version===1?migrateWorld(raw):copy(raw):emptyWorld(true);}
function recordCall(s,step){
 const job=s.jobs.d1;if(!job?.active||!['bell407','bell408'].includes(step))return;
 let observed=Work?.callResult?.(s,step);
 if(!observed&&job.revision===1&&job.done[step])observed=step==='bell407'?{connected:true,indicator:'on',responseCode:'acknowledged',report:'working'}:{connected:null,indicator:'off',responseCode:'none',report:'faultUnspecified'};
 if(!observed)return;const room='ward'+step.slice(4);s.world.calls[room]={order:'d1:'+(job.count+1),room,tested:true,...observed,reviewed:false,revision:job.revision};
 if(s.world.version===2){const e=s.world.callEquipment[room];if(job.revision<4){const condition=observed.connected===false?'disconnected':observed.connected===true&&observed.indicator==='on'?(observed.responseCode==='acknowledged'?'working':'noResponse'):'unassessed';if(condition!==e.condition)e.revision++;e.condition=condition;e.verified=condition==='working';}else if(e.condition==='working')e.verified=true;}
}
function recordWorldStep(s,step){
 if(step==='deliver'){
  const job=s.jobs.k2,kit=Work?.kitResult?.(s);s.world.linen406={order:'k2:'+(job.count+1),delivered:true,prepared:job.revision>=3,mark:kit?.mark||null,items:kit?.items||[],reviewed:false,revision:job.revision};
 }else if(step==='bell407'||step==='bell408')recordCall(s,step);
}
function reviewWorld(s,id){
 if(id==='k2'&&s.world.linen406?.order==='k2:'+(s.jobs.k2.count+1))s.world.linen406.reviewed=true;
 if(id!=='d1')return;const order='d1:'+(s.jobs.d1.count+1),calls={};
 for(const room of ['ward407','ward408']){let call=s.world.calls[room];if(!call||call.order!==order||call.report===null){recordCall(s,'bell'+room.slice(4));call=s.world.calls[room];}if(!call||call.order!==order||call.report===null)return;call.reviewed=true;calls[room]=copy(call);}
 const maintenance=Object.keys(calls).filter(room=>calls[room].report!=='working');s.world.doctorReview={order,calls,maintenance,commentCode:maintenance.length?'maintenance':'allWorking'};
}
// Current bed presentation is derived independently of the last completed linen
// ledger: accepting another order must not silently strip the prepared bed.
function bedPresentation(s){
 const linen=s.world?.linen406,job=s.jobs?.k2,started=job?.active&&job.revision>=4&&job.work?.preparationStarted===true&&!job.done?.deliver;
 const previousPrepared=linen?.prepared===true,placed=started?[...job.work.placed]:previousPrepared?['sheet','pillowcase']:[];
 return Object.freeze({order:started?'k2:'+(job.count+1):linen?.order||null,preparationStarted:!!started,placed:Object.freeze(placed),previousPrepared,prepared:!started&&previousPrepared,remaining:Object.freeze(['sheet','pillowcase'].filter(piece=>!placed.includes(piece)))});
}
function roomEffects(s,room,mode=s.mode){
 if(mode!=='patient'||!validWorld(s.world))return[];const effects=[],linen=s.world.linen406,bed=bedPresentation(s);
 const intake=s.jobs?.k1;
 if(room==='procedure'&&intake?.revision===2&&intake.work?.held&&intake.work.inspected?.includes(intake.work.held)){
  effects.push({id:'intakeHeld',kind:'intake',title:'Полка на перепломбировку',text:'Контейнер '+(Number(intake.work.held.slice(-1))+1)+' с разорванной пломбой снят с выдачи. Его бирка осталась у процедурной сестры.'});
 }
 const case46=s.jobs?.k3;
 if(case46?.revision===3&&case46.count===1&&!case46.active&&case46.done?.copies){
  if(room==='nurse')effects.push({id:'case46Register',kind:'caseFile',title:'Дело №46 · исправление подшито',text:'Клара перенесла запись в карту палаты 406. Время процедуры — 09:25. Имя исполнителя осталось неустановленным.',route:'ward406'});
  if(room==='ward406')effects.push({id:'case46Chart',kind:'caseFile',title:'Карта 406 · дело №46',text:'Подшит лист процедуры: комплект Б-17, время 09:25. Номер палаты исправлен. В графе подписи осталась пометка «неразборчива».',route:'nurse'});
  if(room==='ward407')effects.push({id:'case46Redirect',kind:'caseFile',title:'Карта 407 · отметка об исправлении',text:'Запись по делу №46 перенесена в карту 406. Здесь осталась ссылка на исправление.',route:'ward406'});
 }
 if(room==='ward406'&&(linen||bed.preparationStarted))effects.push({id:'linen406',kind:'linen',...bed,delivered:linen?.delivered===true,kitMark:linen?.mark||null,title:bed.preparationStarted?'Подготовка кровати продолжается':bed.prepared?'Кровать подготовлена':'Комплект доставлен',text:bed.preparationStarted?'Новая подготовка начата. На кровати размещено '+bed.placed.length+' из 2 вещей.'+(bed.previousPrepared?' В журнале сохранена предыдущая завершённая смена белья.':''):bed.prepared?'Чистые простыня и наволочка размещены на кровати 406.':'Комплект доставлен в палату 406; подготовка кровати этим поручением не подтверждалась.'});
 if(['ward407','ward408'].includes(room)&&s.world.calls[room]){
  const call=s.world.calls[room],equipment=s.world.callEquipment[room],job=s.jobs?.d1,current=job?.revision>=4&&job.active?job.work.services[room]:null;
  const response=call.responseCode==='acknowledged'?'Пост: «'+room.slice(4)+', вызов принят».':'Ответ поста не поступил.',verified=equipment.condition==='working'&&equipment.verified,serviced=!!current?.performed,retested=!!current?.confirmed,needsRetest=serviced&&!retested,needsService=equipment.condition!=='working'||!equipment.verified,maintenance=!!s.world.doctorReview?.maintenance?.includes(room)&&needsService;
  const status=needsRetest?' Персонал обслужил узел; нужен контрольный вызов из палаты.':verified?' Работа линии подтверждена контрольным ответом поста.':maintenance?' Требуется согласованное обслуживание и контроль результата.':call.report?' Акт проверки заполнен.':' Вывод для акта ещё не подтверждён.';
  effects.push({id:'call:'+room,kind:'call',...copy(call),response,maintenance,verified,serviced,retested,needsRetest,needsService,title:needsRetest?'Нужен контрольный вызов':verified?'Вызов подтверждён':'Последняя проверка вызова',text:response+status});
 }
 if(room==='doctor'&&s.world.doctorReview){const review=copy(s.world.doctorReview),pending=review.maintenance.filter(r=>s.world.callEquipment[r].condition!=='working'||!s.world.callEquipment[r].verified),legacy=Object.values(review.calls).every(call=>call.revision<4);effects.push({id:'doctorReview',kind:'review',title:'Итог проверки вызовов',...review,unresolved:pending,text:legacy?(review.maintenance.length?'Врач: по палатам '+review.maintenance.map(r=>r.slice(4)).join(' и ')+' зарегистрирована проверка линии. Обслуживание и повторная проверка ещё не подтверждены.':'Врач: оба вызова подтверждены ответом поста. Проверку принимаю.'):review.maintenance.length?pending.length?'Врач: первичные акты сохранены. По палатам '+pending.map(r=>r.slice(4)).join(' и ')+' ещё требуется обслуживание или подтверждение контрольным вызовом.':'Врач: обслуживание и контрольные вызовы подтверждены. Первичные акты сохранены отдельно от результата.':'Врач: оба вызова подтверждены ответом поста. Проверку принимаю.'});}
 if(room==='nurse'&&linen){
  const job=s.jobs.k2,previous=job?.active&&linen.order!=='k2:'+(job.count+1);
  let text;
  if(previous){
   text=bed.preparationStarted?'Клара: новую смену ещё не закончили. Прежняя квитанция осталась в журнале.':linen.prepared?'Клара: прежняя смена записана. Кровать останется застеленной, пока не начнёшь новую.':'Клара: в журнале есть прежняя доставка. Для новой заявки нужен новый комплект.';
  }else if(laundryPending(job)){
   text=Work.description(s,'dirtyLinen');
  }else if(linen.reviewed){
   text=linen.prepared?'Клара: подготовку кровати 406 подтверждаю. Чистое бельё на своих местах.':'Клара: передачу комплекта в 406 подтверждаю.';
  }else{
   text=linen.prepared?'Клара чекає на посту, щоб закрити доручення.':'Клара: бельё доставлено в 406. Передайте квитанцию, чтобы я закрыла поручение.';
  }
  effects.push({id:'linenReview',kind:'review',order:linen.order,...(previous?{title:'Предыдущее поручение по белью'}:{}),text});
 }
 return effects;
}
function syncRoute(s){s.flags.route=s.flags.route===true||!!(s.visited.A&&s.visited.B&&s.visited.C&&s.flags.stairsSeen);}
function initial(){return {version:11,world:emptyWorld(),cargo:[],transaction:0,lastReceipt:'',interactions:{},exerciseCount:0,allSectionsUnlocked:false,mode:'patient',room:'ward404',klara:'',klaraReturns:0,klaraTea:false,flags:{},visited:{A:true},jobs:{},materials:0,trip:0,log:[],collectorAt:0,collectorCount:0,battle:null};}
function minimumSaveVersion(id, revision) {
 if(revision===5)return 11;
 if(revision===4)return ['d2','d3'].includes(id)?11:9;
 if(revision===3)return id==='k3'?10:['d2','d3'].includes(id)?9:8;
 return revision===2?7:1;
}
function incompatibleEarlyContract(raw) {
 return raw.version<7 && Object.entries(raw.jobs||{}).some(([id,j])=>
  j?.revision>=3 && Work?.supportsRevision?.(id,j.revision));
}
function floor09Progress(raw) {
 if(raw.version!==12)return null;
 const floor=globalThis.PalataFloor09Progress?.restore(raw.floor09);
 if(!raw.floor09||!floor||raw.flags?.exit!==true)return null;
 if(floor.active&&(raw.room!=='stairs'||raw.battle))return null;
 return floor;
}
function restore(raw){
const s=initial();
if(!raw||![1,2,3,4,5,6,7,8,9,10,11,12].includes(raw.version)||incompatibleEarlyContract(raw))return s;
if(raw.version===12){
 const floor=floor09Progress(raw);
 if(!floor)return s;
 s.version=12;s.floor09=floor;
}
if(raw.jobs?.k3?.revision===3&&(raw.version<10||!Work?.supportsRevision?.('k3',3)||!Work.validRecord?.('k3',raw.jobs.k3)))return s;s.world=raw.version>=8?restoreWorld(raw.world):emptyWorld(true);s.allSectionsUnlocked=raw.allSectionsUnlocked===true;for(const f of flags)s.flags[f]=raw.flags?.[f]===true;for(const sec of ['A','B','C'])s.visited[sec]=raw.visited?.[sec]===true;for(const id of Object.keys(jobs)){const j=raw.jobs?.[id];if(j)s.jobs[id]={active:j.active===true,done:Object.fromEntries(jobs[id].steps.filter(x=>j.done?.[x]===true).map(x=>[x,true])),count:integer(j.count),startTrip:integer(j.startTrip),...(raw.version>=7&&Work?.supportsRevision?.(id,j.revision)&&raw.version>=minimumSaveVersion(id,j.revision)?Work.restore(id,j):{revision:1})};}s.interactions=Object.fromEntries(Object.keys(interactions).map(id=>[id,Math.min(interactions[id].steps.length,integer(raw.interactions?.[id]))]));if(raw.version<3&&!s.flags.unlockB)s.interactions.unlockB=0;if(raw.version<4&&!s.flags.unlockC)for(const id of ['record','observation','unlockC'])s.interactions[id]=0;if(raw.version===4&&s.interactions.unlockC>0)s.interactions.unlockC=Math.min(4,s.interactions.unlockC+1);s.exerciseCount=integer(raw.exerciseCount);s.materials=integer(raw.materials);s.trip=integer(raw.trip);s.mode=raw.mode==='trip'?'trip':'patient';s.collectorCount=integer(raw.collectorCount);s.collectorAt=Number.isFinite(raw.collectorAt)?raw.collectorAt:0;s.log=[];s.transaction=integer(raw.transaction);s.lastReceipt=typeof raw.lastReceipt==='string'?raw.lastReceipt.slice(0,500):'';s.cargo=raw.version<6?cargoFromJobs(s):[...new Set((Array.isArray(raw.cargo)?raw.cargo:[]).filter(x=>Object.hasOwn(cargoCatalog,x)))];if(raw.version<6){for(const [id,j] of Object.entries(s.jobs))for(const step of jobs[id].steps)if(!j.done[step])s.interactions['job:'+step]=0;}
// An old assignment proves a conversation, never that the extract was read.
if(raw.klara==='met'||raw.klara==='seen')s.klara=raw.klara;
else if(raw.klara===undefined&&Object.entries(s.jobs).some(([id,j])=>jobs[id].giver==='nurse'&&(j.active||j.count>0)))s.klara='met';
// Prior hand-ins also establish a return to the post on older profiles.
if(s.klara)s.klaraReturns=raw.klaraReturns===undefined?klaraStory(s).completed:integer(raw.klaraReturns);
s.klaraTea=raw.klaraTea===true&&klaraStory(s).finished;
if(typeof raw.marko==='string'&&Object.hasOwn(markoRoute,raw.marko)&&klaraStory(s).finished){
 s.marko=raw.marko;
 if((s.marko==='medical'||s.marko==='missing')&&testimonies.has(raw.markoTestimony))
  s.markoTestimony=raw.markoTestimony;
 // An unfinished newspaper survives leaving the ward and changing mode.
 if(carriesPaper.has(s.marko)){
  s.markoWords=validMarkoWords(raw.markoWords,s.marko)&&raw.markoWords.length>=4?raw.markoWords.slice():[1,2,3,4];
 }else if(markoRoute[s.marko][2]&&validMarkoWords(raw.markoWords,s.marko)&&raw.markoWords.length){
  s.markoWords=raw.markoWords.slice();
 }
}
if(typeof raw.bookmarkedJob==='string'&&Object.hasOwn(jobs,raw.bookmarkedJob)&&s.jobs[raw.bookmarkedJob].active){
 s.bookmarkedJob=raw.bookmarkedJob;
}
s.room=roomAvailable(s,raw.room)?raw.room:raw.room==='quartermaster'?'A':'ward404';
// The adapter validates the actual raid checkpoint against the existing raid ledger.
s.battle=['nurse','doctor'].includes(raw.battle)&&s.mode==='trip'&&s.room===raw.battle?raw.battle:null;
if(s.room==='stairs'&&typeof raw.markoVisit==='string'){
 const route=referral({...s,markoVisit:raw.markoVisit});
 if(route?.rooms.includes(raw.markoVisit))s.markoVisit=raw.markoVisit;
}
syncRoute(s);return s;}
function supportsSave(raw){
 if(!raw||![1,2,3,4,5,6,7,8,9,10,11,12].includes(raw.version))return false;
 if(raw.version===12&&!floor09Progress(raw))return false;
 if(incompatibleEarlyContract(raw))return false;
 if(raw.version>=8&&(!validWorld(raw.world)||raw.world.version!==(raw.version===8?1:2)))return false;
 if(raw.jobs?.k3?.revision===3&&raw.version<10)return false;
 if(raw.version<11&&raw.version>=8&&[raw.world?.linen406,...Object.values(raw.world?.calls||{}),...Object.values(raw.world?.doctorReview?.calls||{})].some(effect=>effect?.revision===5))return false;
 // A pending basket and a completed hand-in are mutually exclusive.
 const linenJob=raw.jobs?.k2;
 const cargo=Array.isArray(raw.cargo)?raw.cargo:[];
 if(cargo.includes('dirtyLinen')!==carryingLaundry(linenJob))return false;
 if(linenJob?.work?.returnRequired&&(linenJob.revision!==5||
    cargo.includes('delivery')!==!!(linenJob.active&&linenJob.work.returned)||
    cargo.includes('linen')!==!!(linenJob.active&&linenJob.done?.linen&&!linenJob.done?.deliver)))return false;
 if(raw.version<7)return true;
 if(raw.jobs!==undefined&&(!raw.jobs||typeof raw.jobs!=='object'||Array.isArray(raw.jobs)))return false;
 if(Object.keys(raw.jobs||{}).some(id=>!Object.hasOwn(jobs,id)))return false;
 for(const id of Object.keys(jobs)){
  if(!Object.hasOwn(raw.jobs||{},id))continue;
  const j=raw.jobs[id];if(!j||typeof j!=='object'||Array.isArray(j))return false;
  if(j.revision!==undefined&&j.revision!==1&&!Work?.supportsRevision?.(id,j.revision))return false;if(raw.version<minimumSaveVersion(id,j.revision))return false;
  if([2,3,4,5].includes(j.revision)&&(!Work||!Number.isInteger(j.variant)||j.variant<0||j.variant>2||!j.work||typeof j.work!=='object'||Array.isArray(j.work)))return false;
  if((j.revision>=4||j.revision===3&&['k3','d2','d3'].includes(id))&&!Work.validRecord?.(id,j))return false;
  if(id==='d3'&&j.revision>=3&&(j.startTrip>integer(raw.trip)||j.work.observedTrip!==null&&j.work.observedTrip>integer(raw.trip)))return false;
 }
 return true;
}
function integer(v){return Number.isSafeInteger(v)&&v>=0?v:0;}
function accessible(s,sec){return ['A','B','C'].includes(sec)&&(s.mode==='patient'||s.allSectionsUnlocked===true||sec==='A'||(sec==='B'&&s.flags.unlockB===true)||(sec==='C'&&s.flags.unlockB===true&&s.flags.unlockC===true));}
function doctorAway(s){
 return ['missed','where','absence'].includes(markoStage(s)?.step);
}
function roomAvailable(s,id){
 if(id==='doctor'&&doctorAway(s))return false;
 return Object.hasOwn(rooms,id)&&accessible(s,rooms[id][0])&&(id!=='quartermaster'||s.mode==='trip');
}
// A room is reachable only if every intervening section is open.
function destinations(s){if(s.markoVisit||s.battle||!rooms[s.room])return [];const from=rooms[s.room][0].charCodeAt(0);return Object.keys(rooms).filter(id=>{if(id===s.room||!roomAvailable(s,id))return false;const to=rooms[id][0].charCodeAt(0);for(let c=Math.min(from,to);c<=Math.max(from,to);c++)if(!accessible(s,String.fromCharCode(c)))return false;return true;});}
function ready(s,id){const j=s.jobs[id];return j?.active&&jobs[id].steps.every(x=>j.done[x])&&(id!=='k2'||!laundryPending(j))&&requiredCargo[id].every(x=>s.cargo.includes(x))&&(id!=='d1'||j.revision<4||Work.serviceReady(s));}
function actions(s,now=Date.now()){if(s.markoVisit||s.battle)return [];const a=[];const add=(id,label)=>a.push({id,label});const patient=s.mode==='patient',r=s.room,f=s.flags;
if(patient){if(r==='gym')add('exercise','Практика на мате · выполнено '+s.exerciseCount);if(r==='A'&&!f.doorKnown)add('inspectDoor','Осмотреть исправный механизм двери A/B');if(r==='collector'&&!f.reserveKnown)add('supplyNote','Проверить хозяйственный резерв для двери A/B');if(r==='stairs'&&!f.stairsSeen)add('stairsPatient','Осмотреть лестницу');if(r==='A'&&s.jobs.d3?.active&&[2,3].includes(s.jobs.d3.revision)&&!s.jobs.d3.work?.baselineCaptured)add('job:baseline','Записать первичное наблюдение');if(r==='procedure'&&!f.cKeyKnown&&!f.unlockC)add('record','Найти в описи место хранения ключа C');if(r==='doctor'&&!f.cLockKnown&&!f.unlockC)add('observation','Прочитать у врача памятку о замке C');
if(r==='ward406'&&laundryPending(s.jobs.k2)&&s.jobs.k2.work.linenOnChair&&!s.cargo.includes('dirtyLinen'))add('job:pickupLinen','Забрати брудну постіль зі стільця');
if(r==='linen'&&carryingLaundry(s.jobs.k2)&&s.cargo.includes('dirtyLinen'))add('job:laundry','Покласти брудну білизну в кошик');
if(r==='nurse'&&s.jobs.k2?.active&&s.jobs.k2.revision>=3&&s.jobs.k2.variant===1&&s.jobs.k2.work?.shortageNoted&&!s.jobs.k2.work?.reserveGranted&&!s.jobs.k2.done.linen)add('job:linenReserve','Уточнить замену белья для 406');
const nextKlara=r==='nurse'?klaraStory(s).next:null;
for(const [id,j] of Object.entries(jobs)){
 if(j.giver!==r)continue;
 const p=s.jobs[id];
 if(p?.active){
  if(ready(s,id))add('claim:'+id,'Передать результат: '+j.title);
  else add('talk:'+id,'Обсудить ход: '+j.title);
 }else if(j.giver==='nurse'?id===nextKlara:!p?.count||j.repeat)add('accept:'+id,'Обсудить: '+j.title);
}
const events={procedure:[['tag','Сверить контейнер и забрать бирку'],['copies','Сопоставить записи процедурной']],linen:[['linen','Взять помеченное белье']],ward406:[['deliver','Передать бельё в 406']],ward407:[['bell407','Проверить вызов палаты 407']],ward408:[['bell408','Проверить вызов палаты 408']],doctor:[['log','Восстановить журнал обхода']]};
for(const [step,label] of events[r]||[]){const current=Object.entries(jobs).find(([id,j])=>s.jobs[id]?.active&&j.steps.includes(step)&&!s.jobs[id].done[step]&&(step!=='deliver'||s.jobs[id].done.linen&&s.cargo.includes('linen')));if(current){const revised=s.jobs[current[0]].revision>=2;add('job:'+step,revised?({tag:'Проверить контейнеры по заявке',linen:'Собрать комплект белья для 406',deliver:s.jobs[current[0]].revision>=4?(s.jobs[current[0]].work.preparationStarted?'Продолжить смену белья в 406':'Начать смену белья на кровати 406'):label,copies:s.jobs[current[0]].revision===3?'Сверить три документа процедуры':'Сверить две записи'}[step]||label):label);}}
const observationJob=s.jobs.d3;
if(observationJob?.active&&observationJob.revision===4&&!observationJob.work.baselineCaptured&&
 (r==='doctor'||Work.route(s,'d3')?.room===r)){
 if(Work.board(s,'job:baseline'))add('job:baseline',r==='doctor'?'Выбрать предмет наблюдения':'Записать первичное наблюдение');
}
const callJob=s.jobs.d1;
if(callJob?.active&&callJob.revision===5&&['ward407','ward408'].includes(r)){
 const suffix=r.slice(4),service='job:callService'+suffix,retest='job:callRetest'+suffix;
 const local=Work.route(s,'d1')?.plan?.find(step=>step.room===r);
 if(local?.action===service)add(service,'Обслуживание с техником здесь · '+suffix);
 if(local?.action===retest)add(retest,'Контрольный вызов после обслуживания · '+suffix);
}
if(callJob?.active&&callJob.revision===4&&callJob.done.bell407&&callJob.done.bell408){
 if(!callJob.work.authorized){if(r==='doctor')add('job:callReview','Согласовать обслуживание по первичным актам');}
 else for(const room of ['ward407','ward408']){if(callJob.work.initial[room].condition==='working')continue;const service=callJob.work.services[room],staffRoom=callJob.work.initial[room].condition==='noResponse'?'nurse':'technical';if(!service.performed&&r===staffRoom)add('job:callService'+room.slice(4),'Согласованное обслуживание вызова '+room.slice(4));else if(service.performed&&!service.confirmed&&r===room)add('job:callRetest'+room.slice(4),(service.tested?'Подтвердить контрольный вызов ':'Контрольный вызов после обслуживания ')+room.slice(4));}
}
}else{if(r==='collector'&&f.reserveKnown&&!f.tripHandle&&!f.unlockB)add('takeHandle','Забрать аварийную рукоять');if(r==='A'&&!f.unlockB)add('unlockB','Освободить заевший привод двери A/B');if(r==='B'&&f.unlockB&&!f.unlockC)add('unlockC','Взять запасной ключ и открыть B/C');if(r==='stairs'){if(!f.exit)add('exit','Сопоставить маршрут и проверить двери');else add('descend','Спуститься на 9-й этаж');}if((r==='nurse'&&accessible(s,'B'))||(r==='doctor'&&accessible(s,'C')))add('boss:'+r,'Начать повторяемый рейд');const job=s.jobs.d3;
 if(job?.active&&!job.done.difference&&s.trip>job.startTrip&&s.cargo.includes('baseline')){
  if(job.revision===4){
   if(Work.board(s,'job:difference'))add('job:difference','Повторить действие с выбранным предметом');
  }else if(r==='A'&&(job.revision<2||job.work?.baselineCaptured)){
   add('job:difference',job.revision===3?'Сопоставить наблюдение в Трипе':'Записать отличие в Трипе');
  }
 }}
if(r==='collector'&&now-s.collectorAt>=60000)add('collect','Получить припасы сборщика: 15 серебра и 1 таблетка');return a;}
function workOwner(s,id){const key=Work?.owner?.[typeof id==='string'&&id.startsWith('job:')?id.slice(4):''];return key&&s.jobs[key]?.active&&Work?.supportsRevision?.(key,s.jobs[key].revision)?key:null;}
function workbench(s,id){return Work&&workOwner(s,id)&&actions(s).some(a=>a.id===id)?Work.board(s,id):null;}
function observation(s){return Work?Work.observation(s):{time:s.mode==='trip'?'03:00':'08:00',route:'Палаты 404–408',mark:'—'};}
function cargoName(s,id){if(s.jobs?.k2?.revision>=3){if(id==='delivery')return 'Зміна постелі · 406';if(id==='linen')return 'Чиста білизна · 406';}if(id==='log'&&s.jobs?.d2?.revision>=3)return'Лист обхода · порядок подтверждён';return id==='difference'&&s.jobs?.d3?.revision>=3?'Карточка наблюдения · результат':cargoCatalog[id]?.name||'';}
function cargoDescription(s,id){return Work?Work.description(s,id):null;}
function jobBrief(id,revision,returnRequired){return Work?.brief?.(id,revision,returnRequired)||null;}
function jobStage(s,id){return Work?.route?.(s,id)||null;}
function finishJobStep(s,step){
 for(const [key,j]of Object.entries(jobs))if(s.jobs[key]?.active&&j.steps.includes(step))s.jobs[key].done[step]=true;
 if(step==='deliver')s.cargo=s.cargo.filter(x=>x!=='linen');if(step==='difference')s.cargo=s.cargo.filter(x=>x!=='baseline');
 recordWorldStep(s,step);
 if(step==='deliver'&&s.jobs.k2.work?.linenOnChair)return jobStage(s,'k2').text;
 const cargo=stepCargo[step];
 if(!s.cargo.includes(cargo))s.cargo.push(cargo);
 if(s.jobs.k2?.revision>=3&&['linen','deliver'].includes(step))return (cargo==='delivery'?'Запис у журналі «':'При собі «')+cargoName(s,cargo)+'».';
 return(step==='deliver'?'Использовано: комплект белья. ':'')+'Получено: '+cargoName(s,cargo)+'. Предмет доступен в инвентаре.';
}
function recordRoomObservation(s){const work=Work?.captureObservation?.(s);if(work)s.jobs.d3.work=work;}
function apply(s,event,now=Date.now()){const fail=message=>({ok:false,message});
if(event.type==='markoVisit')return moveOnReferral(s,event.room);
if(s.markoVisit&&event.type!=='marko')return fail('Спершу повернися на десятий поверх через 901.');
if(event.type==='marko'||event.type==='markoWord'){
 const stage=markoStage(s);
 if(!stage?.next||stage.room!==(s.markoVisit||s.room)||stage.step!==event.step||
    (referralSteps.has(stage.step)&&(!s.markoVisit||s.room!=='stairs'||!referral(s))))return fail('Ця зустріч зараз недоступна.');
 const solved=s.markoWords??[];
 if(event.type==='markoWord'){
  const {ids}=event;
  if(!stage.issue||!validMarkoWords(solved,stage.step)||!validMarkoWords(ids,stage.step)||
     ids.length!==solved.length+1||!solved.every(id=>ids.includes(id)))
   return fail('Це слово зараз не можна вписати.');
  s.markoWords=ids.slice();
 }else{
  if(stage.issue&&(!validMarkoWords(solved,stage.step)||solved.length!==markoWordCount(stage.step)))
   return fail('Спершу допишіть кросворд.');
  if(!correctEvidence(stage.step,event.evidence))return fail('З’ясуйте, що сталося з викликом.');
  if(stage.step==='answer')s.markoTestimony=event.evidence.testimony;
  if(stage.step==='missing')delete s.markoTestimony;
  if(!carriesPaper.has(stage.next))delete s.markoWords;
  s.marko=stage.next;
 }
 return {ok:true,message:''};
}
if(event.type==='klara'){
 if(s.room!=='nurse'||s.mode!=='patient'||s.battle||s.floor09?.active||!['met','seen','return','tea'].includes(event.step)||event.step==='return'&&!s.klara)
  return fail('Розмова з Кларою зараз недоступна.');
 if(event.step==='tea'){
  if(s.klaraTea||!klaraStory(s).finished)return fail('Чай із Кларою зараз недоступний.');
  s.klaraTea=true;
 }else if(event.step==='return')s.klaraReturns=Math.min(Number.MAX_SAFE_INTEGER,s.klaraReturns+1);
 else if(s.klara!=='seen')s.klara=event.step;
 return {ok:true,message:''};
}
if(event.type==='work'){
 const key=workOwner(s,event.id);if(!key||!actions(s,now).some(a=>a.id===event.id))return fail('Рабочий лист недоступен в этой комнате или состоянии.');
 const result=Work.operate(s,event.id,event.op,event.value);if(!result.ok)return result;
 s.jobs[key].work=result.work;let message=result.message;
 if(key==='d1'&&event.op==='test'&&/^job:bell40[78]$/.test(event.id))recordCall(s,event.id.slice(4));
 if(result.effect?.kind==='callServiceAuthorized')reviewWorld(s,'d1');
 if(result.effect?.kind==='callService'){const room=result.effect.room,e=s.world.callEquipment[room],p=s.jobs.d1.work.services[room];e.condition='working';e.revision=p.serviceRevision;e.verified=false;}
 if(['callRetestObserved','callRetestConfirmed'].includes(result.effect?.kind)){const room=result.effect.room,confirmed=result.effect.kind==='callRetestConfirmed';s.world.callEquipment[room].verified=confirmed;s.world.calls[room]={order:s.jobs.d1.work.order,room,tested:true,connected:true,indicator:'on',responseCode:'acknowledged',report:confirmed?'working':null,reviewed:false,revision:s.jobs.d1.revision};}

 if(result.complete==='baseline'){s.jobs.d3.startTrip=s.trip;if(!s.cargo.includes('baseline'))s.cargo.push('baseline');message+=' '+Work.description(s,'baseline')+' Получено: '+cargoCatalog.baseline.name+'. Предмет доступен в инвентаре.';}
 else if(result.complete&&result.complete!=='linenReserve'){
  const receipt=finishJobStep(s,result.complete),cargo=stepCargo[result.complete];
  if(s.cargo.includes(cargo))message+=' '+(Work.description(s,cargo)||'');
  message+=' '+receipt;
 }
 if(result.complete)s.interactions[event.id]=interactions[event.id]?.steps.length||1;
 s.log.push(message);s.log=s.log.slice(-12);return{ok:true,message,completed:result.complete||result.effect?.kind||null};
}

if(event.type==='interact'){if(workOwner(s,event.id))return fail('Выполните проверку в рабочем листе поручения.');const spec=interactions[event.id];if(!spec||!actions(s,now).some(a=>a.id===event.id))return fail('Взаимодействие недоступно в этой локации или режиме.');if(event.id==='unlockC'&&(!s.flags.cKeyKnown||!s.flags.cLockKnown))return fail('Нужны опись хранения ключа в процедурной и памятка о замке у врача в Пациенте.');if(event.id==='exit'&&(!s.flags.doctorWon||!s.flags.route))return fail('Нужны маршрут и первая победа над врачом в Трипе.');if(event.id==='unlockB'&&(!s.flags.doorKnown||!s.flags.reserveKnown||!s.flags.tripHandle))return fail('Изучите исправную дверь и резервный шкаф в Пациенте. Затем в Трипе заберите рукоять из ординаторской A.');const index=s.interactions[event.id]||0,step=spec.steps[index];if(!step)return fail('Осмотр завершён.');if(event.choice!==step.answer)return fail(step.failure||(event.id==='exercise'?'Это не следующая опора. Проверьте последовательность: левая → правая → центр.':'Предмет не соответствует подсказке. Осмотрите указанный объект.'));s.interactions[event.id]=index+1;if(index+1===spec.steps.length)return apply(s,{type:'action',id:event.id},now);return {ok:true,message:'Шаг '+(index+1)+'/'+spec.steps.length+' сохранено.'};}
if(event.type==='move'){if(!destinations(s).includes(event.room))return fail('Проход недоступен. Вернитесь в коридор или откройте секцию.');s.room=event.room;recordRoomObservation(s);if(s.mode==='patient'){s.visited[rooms[s.room][0]]=true;syncRoute(s);}return {ok:true,message:rooms[s.room][1]};}
if(event.type==='unlockAll'){if(s.battle)return fail('Сначала завершите рейд.');s.allSectionsUnlocked=!s.allSectionsUnlocked;if(!accessible(s,rooms[s.room][0]))s.room='ward404';return {ok:true,message:s.allSectionsUnlocked?'Все секции открыты. Задания и награды не изменены.':'Доступ снова зависит от прогресса.'};}
if(event.type==='switch'){if(s.battle)return fail('Сначала завершите рейд.');if(s.mode==='trip'&&!s.trip)s.flags.responded404=true;s.mode=s.mode==='patient'?'trip':'patient';if(s.mode==='trip')s.trip++;if(!roomAvailable(s,s.room))s.room=s.room==='quartermaster'?'A':'ward404';recordRoomObservation(s);return {ok:true,message:s.mode==='trip'?'Трип: доступны только открытые секции.':'Пациент: весь этаж доступен; спуск запрещен.'};}
if(event.type==='battleEnd'){if(!s.battle)return fail('Нет активного рейда.');if(event.victory&&s.battle==='doctor')s.flags.doctorWon=true;s.battle=null;if(!event.victory)s.room='ward404';return {ok:true,message:event.victory?'Контакт завершён. Рейд можно повторить.':'Возвращение в 404 без боевой награды. Режим сохранён.'};}
if(event.type==='action'&&event.id?.startsWith('accept:')&&s.room==='nurse'&&s.mode==='patient'&&!s.battle){
 const block=klaraBlock(s,event.id.slice(7));
 if(block)return fail(block.text);
}
if(event.type!=='action'||event.id?.startsWith('talk:')||!actions(s,now).some(a=>a.id===event.id))return fail('Сейчас это действие недоступно.');const id=event.id,f=s.flags;if(workOwner(s,id))return fail('Сначала завершите рабочий лист поручения.');if(interactions[id]&&(s.interactions[id]||0)<interactions[id].steps.length)return fail('Сначала выполните взаимодействие с предметами.');let reward=null,message='Запись добавлена в задания.';
if(id==='exercise'){s.exerciseCount++;s.interactions.exercise=0;message='Практика завершена. Повтор доступен без затрат энергии.';}else if(['inspectDoor','supplyNote','takeHandle'].includes(id))f[{inspectDoor:'doorKnown',supplyNote:'reserveKnown',takeHandle:'tripHandle'}[id]]=true;else if(['record','observation'].includes(id))f[{record:'cKeyKnown',observation:'cLockKnown'}[id]]=true;
else if(id==='stairsPatient'){f.stairsSeen=true;message=referral(s)?'Сходи позначено. Покажи направлення, щоб спуститися.':'Персонал не разрешает спуск. Маршрут лестницы записан.';}
else if(id==='unlockB'){if(!f.doorKnown||!f.reserveKnown||!f.tripHandle)return fail('Нужны знание механизма и аварийная рукоять из ординаторской A.');f.unlockB=true;message='Засов отведён. B открыта: аварийная рукоять остаётся в приводе. Дверь C имеет другую причину блокировки.';}
else if(id==='unlockC'){if(!f.cKeyKnown||!f.cLockKnown)return fail('Нужны опись хранения ключа в процедурной и памятка о замке у врача в Пациенте. Поручения необязательны.');f.unlockC=true;message='Замок отперт ключом из тележки. Створка B/C открыта; можно пройти в C.';}
else if(id==='exit'){if(!f.doctorWon||!f.route)return fail('Нужны маршрут и первая победа над врачом в Трипе.');f.exit=true;message='Лестница открыта в Трипе. Можно спуститься на 9-й этаж.';}
else if(id==='descend')return {ok:true,message:'Лестничная площадка 901.'};
else if(id.startsWith('accept:')){const key=id.slice(7);for(const step of jobs[key].steps)s.interactions['job:'+step]=0;s.jobs[key]={active:true,done:{},count:s.jobs[key]?.count||0,startTrip:s.trip,...(Work?Work.make(key,s.jobs[key]?.count||0,s.world.callEquipment,s):{revision:1})};if(key==='d3'&&!Work&&!s.cargo.includes('baseline'))s.cargo.push('baseline');const brief=jobBrief(key);message='Поручение принято. '+(brief?brief.giver+': '+brief.purpose+' Передайте: '+brief.deliverable+' ':'')+'Награда: '+rewardText(key)+'.'+(key==='d3'?(s.jobs.d3.revision>=4?' Выберите у врача предмет наблюдения. Табличка A доступна без других поручений.':' Сначала запишите показания таблички в коридоре A.'):'');}
else if(id.startsWith('claim:')){const key=id.slice(6),j=s.jobs[key];
if(s.bookmarkedJob===key)delete s.bookmarkedJob;
if(key==='d1'&&j.revision===5){
 const order=j.work.order,calls={};
 for(const room of ['ward407','ward408']){
  const observed=Work.callResult(s,'bell'+room.slice(4));
  calls[room]={order,room,tested:true,...observed,reviewed:true,revision:5};
  if(s.world.calls[room]?.order===order)s.world.calls[room].reviewed=true;
 }
 const maintenance=Object.keys(calls).filter(room=>calls[room].report!=='working');
 s.world.doctorReview={order,calls,maintenance,commentCode:maintenance.length?'maintenance':'allWorking'};
}else if(key!=='d1'||j.revision!==4)reviewWorld(s,key);
else for(const room of ['ward407','ward408'])if(s.world.calls[room]?.order===j.work.order)s.world.calls[room].reviewed=true;s.cargo=s.cargo.filter(x=>!requiredCargo[key].includes(x));j.active=false;j.count++;reward={kind:'job',job:key,id:key+':'+j.count,...payouts[key]};message='Поручение сдано. Получено: '+rewardText(key)+'. Предметы подтверждения переданы.';const reply=roomEffects(s,jobs[key].giver,'patient').find(x=>x.kind==='review');if(reply?.order===key+':'+j.count)message+=' '+reply.text;}
else if(id==='job:pickupLinen'){
 delete s.jobs.k2.work.linenOnChair;
 s.cargo.push('dirtyLinen');
 message=cargoName(s,'dirtyLinen')+'. '+Work.description(s,'dirtyLinen');
}
else if(id==='job:laundry'){
 s.jobs.k2.work.returned=true;
 s.cargo=s.cargo.filter(item=>item!=='dirtyLinen'&&item!=='delivery');
 s.cargo.push('delivery');
 message=cargoName(s,'delivery')+'. '+Work.description(s,'delivery');
}
else if(id.startsWith('job:')){message=finishJobStep(s,id.slice(4));}
else if(id.startsWith('boss:')){s.battle=id.slice(5);message='Рейд начат.';}
else if(id==='collect'){s.collectorAt=now;s.collectorCount++;reward={kind:'collector',id:'collector:'+s.collectorCount};message='Припасы получены: 15 серебра и 1 таблетка. Следующая выдача через минуту; смена режима не ускоряет сбор.';}
syncRoute(s);s.log.push(message);s.log=s.log.slice(-12);return {ok:true,message,reward};}
function story(s){const f=s.flags;return [
 {id:'С1',mode:'patient',title:'Аварийный порядок',done:!!f.unlockB||!!(f.doorKnown&&f.reserveKnown),detail:`Механизм двери A/B ${f.doorKnown||f.unlockB?'изучен':'не изучен'}; резерв ординаторской A ${f.reserveKnown||f.unlockB?'найден':'не найден'}.`},
 {id:'П3',mode:'patient',title:'Подготовка к переходу C',done:!!f.unlockC||!!(f.cKeyKnown&&f.cLockKnown),detail:`Опись в процедурной: ${f.cKeyKnown||f.unlockC?'✓':'—'}. Памятка о замке у врача: ${f.cLockKnown||f.unlockC?'✓':'—'}. Здесь собираются сведения; дверь открывается в Трипе.`},
 {id:'П4',mode:'patient',title:'Лестница секции C',done:!!f.stairsSeen||!!f.exit,detail:'Осмотрите указатель на лестнице C и отметьте маршрут. Для посещения центра нужно направление.'},
 {id:'С2',mode:'trip',title:'Дверь без питания',done:!!f.unlockB,detail:`Рукоять ${f.tripHandle?'найдена':'в резервном шкафу ординаторской A'}; засов ${f.unlockB?'отведён':'зажат створкой'}. Подготовка в Пациенте — С1.`},
 {id:'С3',mode:'trip',title:'Ключ от перехода C',done:!!f.unlockC,detail:`Дверь B/C ${f.unlockC?'открыта':'заперта'}. Найдите резервный ключ и отоприте замок. Подготовка в Пациенте — П3.`},
 {id:'С4',mode:'trip',title:'Право на выход',done:!!f.exit,detail:`Первая победа над врачом: ${f.doctorWon?'✓':'—'}. Затем проверить двери лестницы в Трипе C. Маршрут в Пациенте — П4.`},
 {id:'С5',mode:'trip',title:'Ниже десятого',done:!!s.floor09,detail:f.exit?'С площадки C можно спуститься на 9-й этаж.':'Сначала откройте лестницу.'}
];}
// Progress-aware directions are advisory; they never mutate position or bypass locks.
function guide(s,id){
 const block=klaraBlock(s,id);
 if(block){
  const step=guide(s,block.prerequisite);
  return {...step,locked:true,prerequisite:block.prerequisite,text:block.text+' '+step.text};
 }
 const f=s.flags;let room,mode='patient',text;
 const target=(r,m,t)=>({room:r,mode:m,text:t});
 const route=()=>!f.doorKnown?target('A','patient','Осмотрите исправную дверь A/B: прижать створку → отвести засов рукоятью → потянуть дверь.'):target('collector','patient','Откройте шкаф хозяйственного резерва и найдите отсек аварийной рукояти.');
 const openB=()=>!f.doorKnown||!f.reserveKnown?route():callPhase(s)==='ringing'?target('ward404','patient','Поверніться у 404-ту. З поста питають, хто натиснув кнопку виклику.'):!f.tripHandle?target('collector','trip','Заберите аварийную рукоять из резервного шкафа. Без неё засов не отвести.'):target('A','trip','Прижмите створку, поверните аварийную рукоять, затем потяните дверь. Так освобождается заевший засов.');
 const openC=()=>!f.unlockB?openB():!f.cKeyKnown?target('procedure','patient','В процедурной прочитайте опись: ключ C хранится в ёмкости на тележке B.'):!f.cLockKnown?target('doctor','patient','У врача прочитайте памятку о замке C.'):target('B','trip',(['Откройте низкую ёмкость с крышкой на тележке справа от двери B/C.','Ёмкость открыта. Возьмите ключ с биркой B/C на крупном плане.','Ключ уже взят. Вставьте его в замок B/C и поверните до упора.','Замок отперт. Потяните створку B/C и проверьте проход.'][s.interactions.unlockC||0]||'Проверьте проход B/C.'));
 const exit=()=>!f.unlockC?openC():!f.doctorWon?target('doctor','trip','Победите врача в рейде. Рейд можно повторять.'):!f.route?target('stairs','patient','Осмотрите запрет спуска и запишите маршрут лестницы.'):target('stairs','trip','Нажмите «Сопоставить маршрут и проверить двери».');
 let g;
 if(id==='С1')g=f.unlockB||f.doorKnown&&f.reserveKnown?target('collector','patient',f.unlockB?'Подготовка завершена. Дверь A/B уже открыта в Трипе.':'Подготовка завершена: механизм изучен, резерв найден.'):route();
 else if(id==='П3')g=f.unlockC||f.cKeyKnown&&f.cLockKnown?target('procedure','patient','Подготовка завершена. Сведения о переходе C записаны.'):!f.cKeyKnown?target('procedure','patient','Прочитайте опись служебного резерва на столе процедурной.'):target('doctor','patient','Прочитайте памятку о замке на столе врача.');
 else if(id==='П4')g=target('stairs','patient',f.stairsSeen||f.exit?'Маршрут лестницы уже записан.':'Осмотрите указатель на лестнице C.');
 else if(id==='С2'||id==='lockB')g=f.unlockB?target('B','trip','Секция B уже открыта.'):openB();
 else if(id==='С3'||id==='lockC')g=f.unlockC?target('C','trip','Секция C уже открыта.'):openC();
 else if(id==='С4'||id==='С5')g=f.exit?target('stairs','trip','Лестница открыта. Спуститесь на 9-й этаж.'):exit();
 else if(id==='d3'&&s.jobs.d3?.active&&[2,3].includes(s.jobs.d3.revision)&&!s.jobs.d3.work?.baselineCaptured)g=target('A','patient','Сначала запишите первичные показания таблички коридора A в карточку.');
 else if(Work?.route?.(s,id)){const stage=Work.route(s,id);g=target(stage.room,stage.mode,stage.text);}
 else if(jobs[id]){const j=jobs[id],p=s.jobs[id];if(!p?.active||ready(s,id))g=target(j.giver,'patient',p?.active?'Передайте предметы подтверждения и получите награду: '+rewardText(id):p?.count&&!j.repeat?'Разовое поручение уже завершено.':'Возьмите поручение «'+j.title+'».');else{const step=j.steps.find(x=>!p.done[x]);const targets={tag:['procedure','Сверьте контейнер и заберите бирку.'],copies:['procedure','Сопоставьте копии записей.'],linen:['linen',p.revision===2?'Соберите комплект белья по заявке для палаты 406.':'Возьмите помеченное белье.'],deliver:['ward406','Передайте бельё в 406.'],bell407:['ward407','Проверьте кнопку вызова 407.'],bell408:['ward408','Проверьте кнопку вызова 408.'],log:['doctor','Сопоставьте время в журнале.']};g=step==='difference'?s.mode==='trip'&&s.trip<=p.startTrip?target('ward404','patient','Выйдите из Трипа, затем войдите снова для нового наблюдения.'):target('A','trip','Нажмите «Записать отличие в Трипе» во время нового входа.'):target(targets[step][0],'patient',targets[step][1]);}}
 else g=target(id,s.mode,'Выберите точку комнаты. Доступные действия показаны рядом с планом.');
 if(s.mode!==g.mode)return {...g,room:s.room,text:'Красным переключателем '+(g.mode==='trip'?'войдите в Трип':'выйдите из Трипа')+'. Затем: '+rooms[g.room][1]+'. '+g.text};
 return g;
}
function directions(s,target){if(s.room===target)return 'Вы уже на месте. Нажмите «Войти в текущую комнату», чтобы открыть локацию.';const from=rooms[s.room][0],to=rooms[target][0];const path=[];if(s.room!==from)path.push(from);let c=from.charCodeAt(0);while(c!==to.charCodeAt(0)){c+=c<to.charCodeAt(0)?1:-1;path.push(String.fromCharCode(c));}if(target!==to)path.push(target);return 'Путь: '+path.map(x=>rooms[x][1]).join(' → ')+'. Выберите конечную комнату: персонаж пройдёт по коридорам.';}

// Default map guidance is derived from durable progress, never from a stale log line.
function mapHint(s){
 if(s.flags.exit)return 'Двери B/C и лестница уже открыты в Трипе. С площадки можно спуститься на 9-й этаж.';
 const id=s.flags.unlockC?'С4':s.flags.unlockB?'С3':s.flags.doorKnown&&s.flags.reserveKnown?'С2':'С1';
 const g=guide(s,id);return g.text+' '+directions(s,g.room);
}
// Revision 04 geometry in original plan units. Every branch crosses its drawn door.
const branches={ward404:[[265,650],[265,740]],ward405:[[465,650],[465,740]],collector:[[244,960],[244,740]],quartermaster:[[210,390],[110,390],[85,390],[85,740],[100,740]],gym:[[424,960],[424,740]],toilet:[[550,1020],[540,1020],[540,740]],technical:[[690,610],[692,610],[692,740]],nurse:[[794,520],[794,600],[800,600]],procedure:[[994,520],[994,600],[800,600]],linen:[[725,950],[725,740]],ward406:[[1000,920],[1004,920],[1004,600],[800,600]],ward407:[[1174,500],[1174,600]],doctor:[[1475,520],[1475,600]],ward408:[[1174,830],[1174,765],[1300,765]],stairs:[[1520,850],[1520,770],[1300,770]],A:[[400,740]],B:[[800,740]],C:[[1300,600]]};
const spine=[[100,740],[800,740],[800,600],[1650,600]];
function routePoints(s,target){if(!destinations(s).includes(target))return [];const a=branches[s.room],b=branches[target],start=a.at(-1),end=b.at(-1);
// Project lower C branches onto its north corridor before following the central spine.
 const project=p=>p[0]===1300&&p[1]>600?[[1300,600]]:[];
 const ap=project(start),bp=project(end),aa=ap.at(-1)||start,bb=bp.at(-1)||end;
 const middle=[];if(aa[1]!==bb[1])middle.push([800,aa[1]],[800,bb[1]]);
 return [...a,...ap,...middle,...bp.slice().reverse(),...b.slice().reverse()].filter((p,i,all)=>!i||p[0]!==all[i-1][0]||p[1]!==all[i-1][1]);}
const sectionPolygons={B:[[600,310],[1100,310],[1100,1050],[600,1050]],C:[[1100,310],[1650,310],[1650,950],[1100,950]]};

return {callPhase,supportsSave,workbench,observation,cargoName,cargoDescription,jobBrief,jobStage,roomEffects,bedPresentation,payouts,cargoCatalog,requiredCargo,rewardText,roomBounds,mapLabels,mapHint,interactions,routePoints,sectionPolygons,guide,directions,rooms,pins,jobs,initial,restore,accessible,doctorAway,roomAvailable,destinations,actions,apply,ready,story,klaraStory,klaraBlock,markoStage,referral};
});
