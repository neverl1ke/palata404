/* Task work surfaces. All evidence and progress come from the quest model. */
(function(){
'use strict';
let scrollMemo=null;
const svgNS='http://www.w3.org/2000/svg';
const nodeSvg=tag=>document.createElementNS(svgNS,tag);
function node(tag,className,text){const e=document.createElement(tag);if(className)e.className=className;if(text!==undefined)e.textContent=String(text??'');return e;}
function label(value){
 const words={true:'да',false:'нет',intact:'целая',broken:'повреждена',sealed:'целая',damaged:'повреждена',clean:'чистая',stained:'пятна на ткани',torn:'надрыв ткани',dirty:'загрязнена',connected:'соединён',disconnected:'отсоединён'};
 return value===''?'—':(words[String(value)]??String(value??'—'));
}
function icon(kind,condition){
 const s=document.createElementNS(svgNS,'svg');s.setAttribute('viewBox','0 0 180 116');s.setAttribute('aria-hidden','true');s.classList.add('workbench-object-illustration');
 const add=(tag,attrs)=>{const e=document.createElementNS(svgNS,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,String(v));s.append(e);return e;};
 if(['linen','sheet','pillowcase'].includes(kind)){
  const pillow=kind==='pillowcase';
  add('path',{d:pillow?'M39 38Q89 23 140 36l12 34q-48 20-107 5Z':'M22 39q57-17 123-10l17 28Q109 76 39 71Z',fill:'#eee9d9',stroke:'#8b8779','stroke-width':2});
  add('path',{d:pillow?'m39 38 6 37q57 12 107-5l-2 14q-49 19-103 5l-7-13Z':'m22 39 17 32q70 5 123-14l-2 23Q105 99 40 91L23 69Z',fill:'#c9c8b8',stroke:'#8b8779','stroke-width':2});
  add('path',{d:pillow?'M48 49q45-12 89-1m-89 12q47 11 91 0m-86 13q42 10 84-1':'M40 78q63 8 114-10M40 86q65 6 113-11M49 48q48-12 91-7',fill:'none',stroke:'#aaa997','stroke-width':2});
  add('path',{d:pillow?'M35 31q57-14 111-2l13 42-5 21q-56 18-113 0l-7-20Z':'m18 32 130-11 21 34-2 31q-64 23-132 12L17 72Z',fill:'none',stroke:'#f3eedc','stroke-width':2,opacity:.85});
  if(/stained|dirty|пятн|загряз/.test(String(condition)))for(const[x,y,r]of[[96,44,8],[111,48,5],[87,48,3]])add('ellipse',{cx:x,cy:y,rx:r,ry:r*.5,fill:'#83715a',opacity:.65});
  if(/поврежд.*упаков/.test(String(condition)))add('path',{d:'m165 45-7 7 7 5-8 9 7 7',fill:'none',stroke:'#655849','stroke-width':3});
  else if(/torn|damaged|надрыв|поврежд/.test(String(condition)))add('path',{d:'m126 59-8 9 7 2-12 12',fill:'none',stroke:'#655849','stroke-width':3});
 }else if(kind==='bell'){
  add('path',{d:'M85 0h10v29H85Z',fill:'#82765a',stroke:'#544b39','stroke-width':2});
  add('rect',{x:39,y:25,width:102,height:81,rx:6,fill:'#b0a180',stroke:'#685a40','stroke-width':3});
  add('path',{d:'M44 31h91v67H44',fill:'none',stroke:'#d3bd8c','stroke-width':1.5,opacity:.6});
  for(const[x,y]of[[49,36],[131,36],[49,96],[131,96]]){add('circle',{cx:x,cy:y,r:3,fill:'#6e5d42'});add('path',{d:'m'+(x-2)+' '+y+'h4',stroke:'#352f25','stroke-width':1});}
  add('circle',{cx:90,cy:70,r:24,fill:'#66513c',stroke:'#51422f','stroke-width':2});
  add('circle',{cx:90,cy:70,r:20,fill:'#8d4938',stroke:'#5c3028','stroke-width':2});
  add('path',{d:'M77 60q13-10 25 0',fill:'none',stroke:'#bf8264','stroke-width':2,opacity:.65});
 }else{
  add('path',{d:'m22 39 112-23 28 23-113 25Z',fill:'#e7dfc7',stroke:'#7c7059','stroke-width':2});
  add('path',{d:'M22 39v38l27 23V64m0 36 113-21V39',fill:'#bdb197',stroke:'#7c7059','stroke-width':2});
  add('path',{d:'m76 28 24 25v36',fill:'none',stroke:'#9d7356','stroke-width':7});
  if(/поврежд|broken|damaged/.test(String(condition)))add('path',{d:'m91 49 15-4-7 10 11 0',fill:'none',stroke:'#d8c9aa','stroke-width':5});
  add('rect',{x:111,y:55,width:36,height:22,rx:1,fill:'#eee7d4',stroke:'#8e7b5e','stroke-width':1.5});
  add('path',{d:'m117 62 22-4m-22 11 22-4',fill:'none',stroke:'#8e7b5e','stroke-width':1.5});
 }
 return s;
}
function linenIllustration(kind,condition){
 const candidate=window.PalataQuestBedView?.createPiece(kind,condition);if(!candidate)return icon(kind,condition);
 candidate.addEventListener('error',()=>candidate.replaceWith(icon(kind,condition)),{once:true});return candidate;
}
function deskObject(asset){
 const image=node('img','workbench-desk-object');image.src='assets/quest-scenes/order-desk/'+asset+'.webp';image.alt='';image.draggable=false;return image;
}
// Buttons remain the complete tap/keyboard path. Dragging one of the pictured
// objects uses that same action so dropping outside the work surface is harmless.
function transferObject(handle,targets,onTap){
 let drag=null,ghost=null;
 handle.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0)return;
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
  handle.setPointerCapture(event.pointerId);
 });
 const targetAt=event=>targets.find(({element})=>{
  const rect=element.getBoundingClientRect();
  return event.clientX>=rect.left&&event.clientX<=rect.right&&event.clientY>=rect.top&&event.clientY<=rect.bottom;
 });
 function clear(){
  if(!drag)return;
  handle.classList.remove('is-lifted');
  ghost?.remove();ghost=null;
  for(const {element} of targets)element.classList.remove('is-over');
  drag=null;
 }
 handle.addEventListener('pointermove',event=>{
  if(!drag||event.pointerId!==drag.id)return;
  if(!drag.moved&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<6)return;
  if(!drag.moved){
   drag.moved=true;handle.classList.add('is-lifted');
   ghost=handle.cloneNode(true);ghost.className='workbench-carried-object';
   ghost.setAttribute('aria-hidden','true');document.body.append(ghost);
  }
  ghost.style.left=event.clientX+'px';ghost.style.top=event.clientY+'px';
  const active=targetAt(event);
  for(const target of targets)target.element.classList.toggle('is-over',target===active);
 });
 handle.addEventListener('pointerup',event=>{
  if(!drag||event.pointerId!==drag.id)return;
  const moved=drag.moved;
  const target=moved?targetAt(event):null;
  clear();
  if(target)target.drop();
  else if(!moved)onTap?.();
 });
 handle.addEventListener('lostpointercapture',clear);
 handle.addEventListener('pointercancel',clear);
}
function reportLabel(report){return {working:'Ответ поста получен',disconnected:'Разъём отсоединён',noResponse:'Индикатор горит; ответ поста не получен',unassessed:'Состояние требует нового осмотра'}[report]||'Результат ещё не установлен';}
function facts(rows){const dl=node('dl','workbench-facts');for(const[k,v]of rows){dl.append(node('dt','',k),node('dd','',label(v)));}return dl;}
function workbenchFocusPoint(element,key){element.tabIndex=-1;element.dataset.workFocus=key;return element;}
function workbenchCallObservation(observation,indicator,response){
 workbenchFocusPoint(observation,'call-observation');
 observation.setAttribute('role','group');observation.setAttribute('aria-label','Результат вызова');
 indicator.id='workbench-call-indicator';response.id='workbench-call-response';
 observation.setAttribute('aria-describedby',indicator.id+' '+response.id);
}
function connectorView(connector){
 const figure=node('figure','workbench-connector-view'),s=document.createElementNS(svgNS,'svg');s.setAttribute('viewBox','0 0 240 74');s.setAttribute('aria-hidden','true');
 const add=(tag,attrs)=>{const e=document.createElementNS(svgNS,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,String(v));s.append(e);};
 add('rect',{x:166,y:13,width:38,height:48,rx:4,fill:'#b8b9a4',stroke:'#5f6351','stroke-width':2});
 add('rect',{x:170,y:25,width:12,height:23,rx:2,fill:'#4b5145'});
 const end=connector.connected?172:136;
 add('path',{d:'M18 48q22-27 46-7t38-3h'+(end-126),fill:'none',stroke:'#555d4f','stroke-width':7,'stroke-linecap':'round'});
 add('rect',{x:end-26,y:27,width:26,height:23,rx:4,fill:'#8b927d',stroke:'#515b49','stroke-width':2});
 add('path',{d:'M'+end+' 34h8m-8 10h8',fill:'none',stroke:'#b8ad85','stroke-width':3});
 add('path',{d:'M174 18h7m15 37h-7',fill:'none',stroke:'#7c806d','stroke-width':2});
 const caption=node('figcaption');caption.append(node('strong','','Схема осмотра соединения'),node('span','',connector.text||('Соединение: '+(connector.connected?'подключено':'отсоединено'))));figure.append(s,caption);return figure;
}
function roomLabel(value){const name=String(value??'—');return /^\d+$/.test(name)?'Палата '+name:name;}
function bedDiagram(placed){
 const s=document.createElementNS(svgNS,'svg');s.setAttribute('viewBox','0 0 500 340');s.setAttribute('aria-hidden','true');
 const add=(tag,attrs)=>{const e=document.createElementNS(svgNS,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,String(v));s.append(e);};
 add('rect',{x:79,y:18,width:342,height:295,rx:22,fill:'#858b7a',stroke:'#586250','stroke-width':5});
 add('rect',{x:93,y:33,width:314,height:263,rx:14,fill:placed.has('sheet')?'#e8e2cc':'#b9b99f',stroke:'#6e745f','stroke-width':2});
 add('path',{d:'M105 15V6m73 9V6m144 9V6m73 9V6M105 313v19m290-19v19',stroke:'#5c6554','stroke-width':6,'stroke-linecap':'round'});
 add('rect',{x:125,y:51,width:250,height:70,rx:15,fill:placed.has('pillowcase')?'#f0ead7':'#aaa993',stroke:'#7f826c','stroke-width':2});
 add('path',{d:'M141 66q111-17 218 0m-215 42q107 14 213-1',fill:'none',stroke:placed.has('pillowcase')?'#b9b49e':'#8c8f79','stroke-width':2});
 if(placed.has('sheet'))add('path',{d:'M110 148q136-14 281 0M111 258q136 12 279-1M113 156v116m276-116v116',fill:'none',stroke:'#b8b39b','stroke-width':2});
 return s;
}
function bedReference(source='assets/quest-scenes/ward406.webp',caption='Ориентир · койка палаты 406'){
 const figure=node('figure','workbench-bed-reference'),s=document.createElementNS(svgNS,'svg');s.setAttribute('viewBox','140 565 970 290');s.setAttribute('role','img');s.setAttribute('aria-label','Подушка и постель палаты 406');
 const image=document.createElementNS(svgNS,'image');image.setAttribute('href',source);image.setAttribute('width','1536');image.setAttribute('height','1024');s.append(image);figure.append(s,node('figcaption','',caption));return figure;
}
function render(host,options){
 const {board,act,close}=options;if(!board||!host)return null;
 const section=node('section','quest-workbench');section.setAttribute('role','dialog');section.setAttribute('aria-modal','true');section.dataset.workKind=board.kind;section.dataset.workAction=board.actionId||'';section.dataset.workRevision=String(board.revision||1);if(board.timelineMap)section.dataset.timelineMap='true';if(board.kind==='bedmaking'&&board.draftScene?.required)section.dataset.bedDraft='true';
 const titleId='quest-workbench-title';section.setAttribute('aria-labelledby',titleId);
 const toolbar=node('nav','workbench-toolbar');toolbar.setAttribute('aria-label','Управление осмотром');
 const key=board.actionId||board.jobId||board.kind;
 function runWork(op,value){
  const scroller=section.querySelector('.workbench-scroll');
  const draft=board.draftScene;
  const nextBed=draft?.required?{
   startBedPreparation:'.workbench-draft-methods',
   chooseMethod:'.workbench-bed-pieces',
   selectPiece:value==='sheet'&&draft.method&&!draft.spread?'.workbench-sheet-spread':null,
   spreadSheet:'.workbench-bed-pieces'
  }[op]:null;
  const showObservation=(board.kind==='subjectBaseline'||board.kind==='subjectDifference')&&op===board.actionOp;
  scrollMemo={key,op,value,top:scroller?.scrollTop||0,briefOpen:section.querySelector('.workbench-brief')?.open,nextBed,showObservation};
  let result;
  try{result=act(value===undefined?{op}:{op,value});}finally{scrollMemo=null;}
  if(result?.message&&section.isConnected)status.textContent=result.message;
 }
 function button(text,op,value,focusKey,extra={}){
  const b=node('button',extra.className||'workbench-button',text);b.type='button';b.dataset.workFocus=focusKey||[op,typeof value==='object'?value?.id:value].filter(x=>x!==undefined).join(':');b.dataset.workOp=op;if(value!==undefined)b.dataset.workValue=typeof value==='object'?JSON.stringify(value):String(value);
  if(extra.pressed!==undefined)b.setAttribute('aria-pressed',String(extra.pressed));if(extra.disabled)b.disabled=true;if(extra.ariaLabel)b.setAttribute('aria-label',extra.ariaLabel);
  b.addEventListener('click',()=>runWork(op,value));return b;
 }
 const back=node('button','workbench-back','К осмотру комнаты');back.type='button';back.dataset.workFocus='close';back.onclick=()=>{scrollMemo=null;close();};
 const caseNumber=node('span','workbench-case-number','Лист поручения · '+String(board.jobId||'').toUpperCase());if(board.kind==='caseCompare'||board.timelineMap||board.draftScene?.required)caseNumber.append(node('span','workbench-case-scroll-hint','Лист прокручивается ↓'));toolbar.append(back,caseNumber);section.append(toolbar);
 const scroll=node('div','workbench-scroll');scroll.tabIndex=-1;
 const paper=node('div','workbench-paper document-paper');const masthead=node('div','workbench-masthead');const emblem=node('img','workbench-emblem');emblem.src='assets/ui/wardrobe/requested-header-emblem.webp';emblem.alt='Эмблема учреждения';emblem.draggable=false;
 const name=node('div','workbench-institution');name.append(node('small','','МЕДИЦИНСКАЯ ДОКУМЕНТАЦИЯ'),node('strong','','Центр интенсивного лечения'),node('span','','психических расстройств №404'));const stamp=document.createElement('document-stamp');stamp.setAttribute('type','service');stamp.setAttribute('label','В РАБОТЕ');stamp.setAttribute('rotate','-5');masthead.append(emblem,name,stamp);paper.append(masthead);
 const heading=node('h2','workbench-heading',board.title||'Поручение');heading.id=titleId;heading.tabIndex=-1;heading.dataset.workHeading='';paper.append(heading,node('p','workbench-instruction',board.instruction||'Выполните поручение по наблюдаемым признакам.'));
 if(board.brief){const brief=node('details','workbench-brief');brief.setAttribute('aria-label','Поручение');brief.open=scrollMemo?.key===key&&scrollMemo.briefOpen!==undefined?scrollMemo.briefOpen:false;const summary=node('summary','workbench-brief-summary');if(board.brief.giver)summary.append(node('strong','workbench-brief-giver','От: '+board.brief.giver));if(board.brief.purpose)summary.append(node('span','workbench-brief-purpose',board.kind==='caseCompare'?'Поручение и подтверждение':board.brief.purpose));brief.append(summary);if(board.kind==='caseCompare'&&board.brief.purpose)brief.append(node('p','workbench-case-brief-detail',board.brief.purpose));if(board.brief.deliverable)brief.append(node('small','workbench-brief-deliverable','Подтверждение: '+board.brief.deliverable));paper.append(brief);}
 const area=node('div','workbench-area');const selected=new Set(board.selected||[]),marked=new Set(board.marked||[]);
 if(board.escort)area.append(node('p','workbench-local-escort',board.escort));
 const initialScrollCue=board.kind==='caseCompare'?'Источники и выводы ниже — прокрутите лист':board.revision===3?(board.jobId==='d2'&&board.kind==='timeline'&&!(board.order||[]).length&&!(board.cards||[]).some(card=>card.reverseRead)?'Записи ниже — прокрутите лист':board.jobId==='d3'&&board.kind==='difference'&&board.allowNoChanges===true&&!marked.size&&!board.noChanges?'Сравнение ниже — прокрутите лист':''):'';
 const footer=node('footer','workbench-footer');const status=node('p','workbench-status',options.feedback||options.message||board.feedback||initialScrollCue||'Изменения сохраняются по мере работы.');status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.setAttribute('aria-atomic','true');
 function request(title,rows){const r=node('aside','workbench-request');r.append(node('h3','',title),facts(rows));return r;}
 function submit(text,disabled=false){footer.append(button(text,'submit',undefined,'submit',{className:'workbench-button workbench-submit',disabled}));}
 function pairedRecords(groups,legend){
  const comparison=node('fieldset','workbench-pairing');comparison.append(node('legend','',legend));
  const headers=node('div','workbench-pairing-head');headers.append(node('span','','Поле'),...groups.map(([title])=>node('strong','',title)));comparison.append(headers);
  const ids=[...new Set(groups.flatMap(([,fields])=>fields.map(f=>f.id)))];
  for(const id of ids){const source=groups.map(([,fields])=>fields.find(f=>f.id===id)),name=source.find(Boolean)?.label||id,chosen=marked.has(id),row=button('','mark',id,'mark:'+id,{pressed:chosen,className:'workbench-compare-row'});row.dataset.workField=id;
   const field=node('span','workbench-pair-field'),tick=node('i','workbench-pair-tick',chosen?'✓':'');tick.setAttribute('aria-hidden','true');field.append(tick,node('strong','',name),node('small','',chosen?'Отмечено':'Отметить'));row.append(field);
   for(const[index,[title]]of groups.entries()){const value=node('span','workbench-pair-value');value.append(node('small','',title),node('span','',label(source[index]?.value)));row.append(value);}comparison.append(row);
  }
  comparison.append(node('p','workbench-muted workbench-pairing-note','Нажмите на строку, чтобы отметить её. Повторное нажатие снимает отметку.'));return comparison;
 }
 function timelineEvidence(card,ordered=false){
  const evidence=node('article','workbench-evidence-slip');evidence.dataset.slipId=card.id;
  const time=node('strong','workbench-evidence-time',card.time===null?(ordered?'Время не установлено':'Время не читается'):card.time);time.dataset.timeState=card.timeState||'readable';
  evidence.append(time,node('span','workbench-evidence-room',roomLabel(card.room)),node('p','workbench-evidence-note',card.note||''));
  if(card.reverseAvailable){
   const reverse=node('section','workbench-slip-reverse');reverse.append(button(card.reverseRead?'Оборот прочитан':'Прочитать оборот','readReverse',card.id,'readReverse:'+card.id,{className:'workbench-read-reverse',disabled:!!card.reverseRead}));
   if(card.reverseRead&&typeof card.reverseText==='string'){
    const fact=node('div','workbench-reverse-fact');fact.append(node('strong','','Запись на обороте'),node('p','',card.reverseText));reverse.append(fact);
   }else reverse.append(node('p','workbench-reverse-prompt','На обороте сохранилась запись о связанных событиях.'));
   evidence.append(reverse);
  }
  return evidence;
 }

 if(board.kind==='inspection'){
  section.replaceChildren();
  window.PalataKlaraProps.inspection({board,section,heading,back,button,status,
   brief:paper.querySelector('.workbench-brief'),runWork,transferObject,feedback:options.feedback,failed:options.failed,
   fresh:scrollMemo?.key===key?scrollMemo:null});
 }else if(board.kind==='packing'){
  section.classList.add('k2-scene','k2-linen');
  section.lang='uk';
  back.textContent='До кімнати';
  heading.textContent='Білизняна';
  caseNumber.replaceWith(heading);
  // Keep the stored inventory vocabulary intact. Only the labels on the
  // cabinet and the docket are set in the language of Klara's dialogue.
  const labels={'Простыня':'Простирадло','чистая упаковка':'чиста упаковка',
   'повреждена упаковка':'пошкоджено','загрязнена':'забруднено'};
  const printed=value=>labels[value]||label(value);
  const packet=node('aside','k2-packet');
  const order=request('Палата '+label(board.request?.destination),[
   ['Маркування комплекту',board.request?.size],
   ['Склад',(board.request?.components||[]).map(printed).join(', ')]
  ]);
  if(board.request?.markingNote)order.append(node('p','workbench-marking-note','Однакова літера на бирках означає, що речі з одного комплекту. Розмір вказано окремо.'));
  packet.append(order);
  const shelves=node('div','workbench-tray workbench-linen-shelf');shelves.setAttribute('aria-label','Полиці з білизною');
  const packed=node('section','workbench-packing-list');
  packed.append(node('h3','','Зібрано · '+selected.size+'/2'));
  const piece=item=>{
   const art=linenIllustration(item.type==='Наволочка'?'pillowcase':'sheet');
   art.draggable=false;
   if(art instanceof HTMLImageElement)art.decoding='sync';
   return art;
  };
  for(const item of board.items||[]){
   const picked=selected.has(item.id),name=printed(item.name||item.type);
   const card=node('article','workbench-item'+(picked?' is-selected':'')+(item.unavailable?' is-unavailable':''));
   card.dataset.workItem=item.id;
   const stock=button('','select',item.id,'select:'+item.id,{
    pressed:picked,disabled:!!item.unavailable,className:'k2-stock'
   });
   const object=node('span','k2-object');
   const quality=/загряз/.test(item.condition)?'stained':/поврежд/.test(item.condition)?'torn':'clean';
   card.dataset.quality=quality;
   if(!picked&&!item.unavailable)object.append(piece(item));
   else object.append(node('span','k2-vacant',picked?'✓ Повернути':'Резерв поста'));
   const ticket=node('span','k2-ticket');
   const condition=node('span','workbench-condition');
   condition.append(node('span','',item.unavailable?'Немає':printed(item.condition)));
   ticket.append(node('span','workbench-kit-mark',label(item.size)),node('strong','workbench-linen-identity',name));
   if(item.measure)ticket.append(node('span','workbench-linen-measure',label(item.measure)));
   ticket.append(condition);
   if(board.authorizedSubstitution?.itemId===item.id)object.append(node('span','workbench-reserve-authorized','Заміну дозволено'));
   stock.setAttribute('aria-label',(picked?'Повернути на полицю · ':item.unavailable?'Немає · ':'Взяти · ')+name+' · '+label(item.size)+' · '+label(item.measure)+' · '+condition.textContent);
   stock.append(object,ticket);card.append(stock);shelves.append(card);
  }
  if(!selected.size)packed.append(node('p','workbench-muted','Візьми з полиць чисті речі з потрібною літерою.'));
  for(const id of selected){
   const item=(board.items||[]).find(x=>x.id===id);
   if(!item)continue;
   const summary=printed(item.name||item.type)+' · '+label(item.size)+(item.measure?' · '+label(item.measure):'')+' · '+printed(item.condition);
   const entry=node('p','workbench-picked');
   if(scrollMemo?.key===key&&scrollMemo.op==='select'&&scrollMemo.value===id)entry.classList.add('just-picked');
   entry.append(piece(item),node('span','',summary));packed.append(entry);
  }
  if(board.request?.missingComponent&&!board.reserveGranted){
   const shortage=node('aside','workbench-shortage');
   shortage.append(node('p','','Не видано · '+String(board.request.missingComponent).replace('с маркировкой','з маркуванням')),
    button(board.shortageNoted?'Нестачу записано':'Записати нестачу','noteShortage',undefined,'noteShortage',{disabled:!!board.shortageNoted}));
   if(board.shortageNoted)shortage.append(node('p','workbench-reserve-guidance','Уточни заміну в Клари. Вибрані речі залишаться в списку.'));
   packet.append(shortage);
  }
  if(board.authorizedSubstitution)packet.append(node('p','workbench-reserve-guidance','Дозвіл Клари на заміну · '+board.authorizedSubstitution.mark+' · '+board.authorizedSubstitution.measure));
  packet.append(packed);area.append(packet,shelves);
  submit('Упакувати комплект',!selected.size||!!board.request?.missingComponent&&!board.reserveGranted);
  if(!options.feedback||options.feedback==='Состав комплекта сохранён.'){
   status.textContent=selected.size?'Щоб повернути річ, натисни її бирку ще раз.':'Вибери простирадло й наволочку для 406-ї.';
  }else if(options.feedback.startsWith('Нужны простыня и наволочка')){
   const reasons=options.feedback.split(': ').slice(1).join(': ')
    .replace('сейчас выбрано вещей','вибрано речей').replace('из 2','з 2')
    .replace('в комплекте нужны два разных предмета','потрібні дві різні речі')
    .replace('резерв поста ещё не разрешён','потрібен дозвіл на резерв')
    .replace('на выбранных упаковках есть другая маркировка без разрешённой замены','не та літера на бирці')
    .replace('среди выбранного есть загрязнённая или повреждённая упаковка','є брудна чи пошкоджена упаковка');
   status.textContent='Потрібні простирадло та наволочка в чистих цілих упаковках. Перевір комплект — '+reasons;
  }else if(options.feedback.startsWith('Недостача записана.'))status.textContent='Зайди до Клари й уточни заміну.';

 }else if(board.kind==='clarification'){
  area.append(request('Замена отсутствующей вещи',[['Требуется',board.request?.neededType],['Нужный размер',board.request?.neededMeasure]]));
  const reserve=node('div','workbench-reserve-options');reserve.setAttribute('aria-label','Предложенные вещи из резерва');for(const option of board.options||[]){const card=button('','select',option.id,'select:'+option.id,{pressed:selected.has(option.id),className:'workbench-reserve-option'});card.append(linenIllustration('pillowcase'),node('strong','',option.label||'Наволочка из резерва'),node('span','workbench-linen-measure','Размер: '+label(option.measure)),node('small','',selected.has(option.id)?'Выбрано для согласования':'Выбрать для согласования'));reserve.append(card);}area.append(reserve);submit('Подтвердить замену',!selected.size);
 }else if(board.kind==='bedmaking'){
  section.classList.add('k2-scene','k2-bed');
  section.lang='uk';
  back.textContent='До кімнати';
  heading.textContent='Палата 406';
  caseNumber.replaceWith(heading);
  const placed=new Set(board.placed||[]),explicitStart=Object.hasOwn(board,'preparationStarted'),started=!explicitStart||!!board.preparationStarted;
  if(explicitStart){section.dataset.bedExplicitStart='true';section.dataset.bedPreparation=started?'started':'not-started';}
  const draft=board.draftScene?.required?board.draftScene:null;
  const waitingForMethod=Boolean(draft&&started&&!draft.method);
  const assisted=draft?.method==='assistance';
  if(assisted)section.dataset.sheetAssistance='true';
  if(waitingForMethod){
   section.dataset.bedChoice='true';
   const methods=node('section','workbench-draft-methods');
   const context=node('div','workbench-draft-context');
   context.append(node('h3','','Протяг'),node('p','','Клара підхоплює край. «Прикриємо вікно чи я потримаю?»'));
   methods.append(context,button('Прикрити вікно','chooseMethod','window','chooseMethod:window'),button('Попросити Клару допомогти','chooseMethod','assistance','chooseMethod:assistance'));
   area.append(methods);
  }
  const pieces=node('section','workbench-bed-pieces');
  pieces.append(node('h3','','Чиста білизна'));
  for(const item of board.items||[]){
   const done=placed.has(item.id),selectedHere=board.selectedPiece===item.id;
   const choice=button('','selectPiece',item.id,'piece:'+item.id,{
    pressed:selectedHere,disabled:done||!board.parcel||!started||waitingForMethod,className:'workbench-bed-piece'
   });
   const name=item.id==='pillowcase'?'Наволочка':'Простирадло';
   const art=linenIllustration(item.id==='pillowcase'?'pillowcase':'sheet');
   art.draggable=false;
   choice.append(art,node('strong','',name),node('span','',label(item.measure)));
   if(done||selectedHere)choice.append(node('small','',done?'✓ Готово':'✓ Вибрано'));
   pieces.append(choice);
  }
  const visualPlaced=explicitStart&&!started?new Set(['sheet','pillowcase']):placed;
  const art=window.PalataQuestBedView?.create({source:board.referenceImage,preparationStarted:started,placed:[...placed],mode:'patient',crop:true});
  const scheme=node('section','workbench-bed-scheme');scheme.append(node('h3','',art?'Ліжко біля вікна':'Куди покласти білизну'));

  const useRange=Boolean(draft?.method&&!draft.spread);
  if(useRange&&board.selectedPiece==='sheet')section.dataset.spreading='true';
  const settled=assisted&&draft.spread&&!placed.has('pillowcase')&&!board.selectedPiece
   ? window.PalataQuestBedView?.createSheetSpread?.():null;
  const diagram=node('div','workbench-bed-diagram'+(art?' has-bed-art':''));diagram.append(art||bedDiagram(visualPlaced));
  if(useRange){
   const panel=node('div','workbench-sheet-spread');
   const control=node('div','workbench-sheet-controls');
   const range=node('input','workbench-sheet-range');
   range.type='range';range.min='0';range.max='100';range.step='1';range.value='0';
   range.dataset.sheetSpread='';range.dataset.workFocus='spreadSheet';
   range.id='workbench-sheet-range';
   range.disabled=board.selectedPiece!=='sheet'||!board.parcel;
   range.setAttribute('aria-describedby','workbench-sheet-hint');
   const caption=node('label','','Розправити простирадло →');
   caption.htmlFor=range.id;
   const hint=node('p','workbench-muted',range.disabled?'Візьми простирадло.':'Потягни до кінця вправо. З клавіатури — End.');
   hint.id='workbench-sheet-hint';
   const closeup=assisted?window.PalataQuestBedView?.createSheetSpread?.():null;
   // When the window is shut, reveal the approved sheet under the existing
   // bare-mattress mask as the player moves the slider. The model still owns placement.
   const mattress=art?.querySelector('[data-bed-bare-piece="sheet"]');
   let edge;
   if(mattress&&!closeup){
    const mask=nodeSvg('clipPath'),wrap=nodeSvg('g');
    mask.id='k2-sheet-edge';
    edge=nodeSvg('rect');
    edge.setAttribute('width',art.viewBox.baseVal.width);
    edge.setAttribute('height',art.viewBox.baseVal.height);
    edge.setAttribute('y',art.viewBox.baseVal.y);
    mask.append(edge);art.querySelector('defs').append(mask);
    wrap.setAttribute('clip-path','url(#'+mask.id+')');
    mattress.replaceWith(wrap);wrap.append(mattress);
   }
   const cloth=closeup||edge?null:node('div','workbench-sheet-track');
   cloth?.setAttribute('aria-hidden','true');
   function showSpread(){
    closeup?.setProgress(range.valueAsNumber);
    if(edge)edge.setAttribute('x',art.viewBox.baseVal.x+art.viewBox.baseVal.width*range.valueAsNumber/100);
    cloth?.style.setProperty('--sheet-spread',range.value+'%');
   }
   showSpread();
   range.addEventListener('input',showSpread);
   range.addEventListener('change',()=>{
    showSpread();
    if(range.valueAsNumber===100)runWork('spreadSheet');
   });
   control.append(caption,hint);
   if(cloth)control.append(cloth);
   control.append(range);
   panel.append(control);
   if(closeup){
    panel.classList.add('with-clara');
    panel.append(closeup.element);
   }
   scheme.append(panel);
  }else if(settled){
   // Keep the final bedside shot while the player moves on to the pillow.
   settled.setProgress(100);
   settled.element.classList.add('quest-bed-sheet-settled');
   scheme.append(settled.element);
  }
  for(const target of board.targets||[]){
   if(art&&!started||target.id==='sheetZone'&&useRange)continue;
   const part=target.id==='pillowZone'?'pillowcase':'sheet',done=placed.has(part);
   const name=part==='sheet'?'Матрац':'Подушка';
   const zone=button(done?'Готово':name,'place',target.id,'zone:'+target.id,{
    disabled:!board.parcel||!started||waitingForMethod||!board.selectedPiece||done,
    className:'workbench-bed-target',ariaLabel:part==='sheet'?'Матрац · застелити простирадло':'Подушка · надіти наволочку'
   });
   zone.dataset.bedZone=target.id;
   if(art)Object.assign(zone.style,window.PalataQuestBedView.placementStyle(part));
   diagram.append(zone);
  }
  if(!settled)scheme.append(diagram);
  if(!board.parcel)scheme.append(node('p','workbench-reserve-guidance','У вас немає комплекту білизни.'));
  area.append(pieces,scheme);
  if(explicitStart&&!started)footer.append(button('Почати зміну білизни','startBedPreparation',undefined,'startBedPreparation',{
   className:'workbench-button workbench-submit',disabled:!board.parcel
  }));
  footer.append(node('strong','workbench-placement-count','Готово · '+placed.size+'/2'));

  const guidance=!started?'Зніми використану білизну з ліжка.':waitingForMethod?'Виріши, як утримати простирадло.':
   board.selectedPiece==='pillowcase'?'Натисни на подушку, щоб надіти наволочку.':
   board.selectedPiece==='sheet'?(useRange?'Потягни повзунок праворуч до кінця.':'Натисни на матрац, щоб застелити ліжко.'):
   placed.has('sheet')?'Залишилось надіти наволочку.':placed.has('pillowcase')?'Залишилось розправити простирадло.':'Візьми річ із комплекту.';
  if(options.feedback?.startsWith('Это место не соответствует'))status.textContent='Простирадло стелять на матрац, наволочку надягають на подушку.';
  else if(!options.feedback||/^(Подготовка начата|Сквозняк приподнял|Клара придерживает|Окно прикрыто|Простыня расправлена|Наволочка на подушке|Проведите ползунок|Выбрано|Выбрана|Вещь выбрана)/.test(options.feedback))status.textContent=guidance;
 }else if(board.kind==='delivery'){
  const delivery=node('div','workbench-delivery');delivery.append(icon('parcel'),node('h3','','Место передачи · палата '+String(board.request?.destination||'406')));
  delivery.append(node('p','',board.parcel?'Проверьте номер на пакете и передайте принесённое бельё.':'Принесённого комплекта нет в инвентаре.'));
  const receipt=node('div','workbench-receipt');receipt.append(node('span','','КВИТАНЦИЯ ПЕРЕДАЧИ · ЧЕРНОВИК'));const details=board.parcel&&board.parcelDetails;if(details){receipt.append(node('p','','Комплект: '+(details.components||[]).join(', ')),node('p','','Маркировка комплекта: '+label(details.size)));for(const item of details.items||[])receipt.append(node('p','workbench-receipt-item',(item.type||'Вещь')+(item.measure?' · '+label(item.measure):'')));}else receipt.append(node('p','','Принесённый комплект не подтверждён.'));receipt.append(node('p','','Палата: '+String(board.request?.destination||'406')),node('small','','Передача ещё не подтверждена. Подписанная квитанция появится после передачи белья.'));delivery.append(receipt);area.append(delivery);footer.append(button('Передать комплект и получить квитанцию','deliver',undefined,'deliver',{className:'workbench-button workbench-submit',disabled:!board.parcel}));
 }else if(board.kind==='caseCompare'){
  // The original notes stay available from the desk without displacing the three forms.
  section.classList.add('klara-case');
  const note=paper.querySelector('.workbench-brief'),instruction=paper.querySelector('.workbench-instruction');
  heading.setAttribute('aria-label',heading.textContent);
  heading.replaceChildren(node('span','case-caption',heading.textContent.split(' · ')[0]),node('strong','','Дело №'+board.caseId));
  if(note){
   const memo=node('div','case-memo');
   memo.append(masthead,instruction,...note.querySelectorAll('.workbench-case-brief-detail,.workbench-brief-deliverable'));
   note.append(memo);
   toolbar.insertBefore(note,caseNumber);
   section.addEventListener('pointerdown',event=>{if(!note.contains(event.target))note.open=false;});
   section.addEventListener('focusin',event=>{if(!note.contains(event.target)&&event.target!==heading)note.open=false;});
  }
  toolbar.insertBefore(heading,back.nextSibling);
  const documents=node('div','workbench-case-sources'),sourceCards=new Map(),issues=board.issues||[];
  documents.setAttribute('aria-label','Документы одной процедуры');
  for(const doc of board.documents||[]){
   const card=node('article','workbench-case-source');card.dataset.caseSource=String(doc.id);card.id='quest-case-source-'+String(doc.id).replace(/[^a-zA-Z0-9_-]/g,'');card.tabIndex=-1;
   const sourceTitle=node('h3','',doc.title||'Документ');sourceTitle.id=card.id+'-title';card.setAttribute('aria-labelledby',sourceTitle.id);
   const number=node('small','workbench-case-source-number');
   number.append(node('span','','Лист '+String(doc.number).padStart(2,'0')),node('span','','Дело №'+String(doc.caseId||board.caseId)));
   const entries=facts((doc.fields||[]).map(f=>[f.label,f.value]));
   entries.querySelectorAll('dd').forEach((entry,index)=>{entry.dataset.caseEntry=doc.fields[index].id;});
   card.append(number,sourceTitle,entries);
   if(doc.number==='1'){
    const crest=emblem.cloneNode();crest.className='case-crest';crest.alt='';
    number.prepend(crest);
   }else if(doc.number==='3'){
    const copy=node('document-stamp','case-copy');copy.setAttribute('label','КОПИЯ');copy.setAttribute('rotate','-8');
    number.prepend(copy);
   }
   sourceCards.set(doc.id,{card,doc});documents.append(card);
  }
  const decisions=node('div','workbench-case-decisions');decisions.setAttribute('aria-label','Выводы по документам');
  const returnToVerdict=node('button','workbench-case-return','Вернуться к выводу');returnToVerdict.type='button';
  function viewCasePart(part){
   part.scrollIntoView({block:'start',inline:'nearest',behavior:'instant'});
   part.focus({preventScroll:true});
  }
  for(const [index,issue] of issues.entries()){
   const field=node('fieldset','workbench-case-decision');field.dataset.caseField=String(issue.id);field.tabIndex=-1;
   const legend=node('legend','',issue.title||'Вывод');
   legend.prepend(node('span','case-ordinal',String(index+1)+' / '+issues.length));
   field.append(legend);
   const evidence=node('ul','workbench-case-evidence');evidence.setAttribute('aria-label','Строки документов');
   for(const id of issue.sources||[]){
    const source=sourceCards.get(id);if(!source)continue;
    const number=source.doc.number||id,title=source.doc.title||'Документ';
    const fact=source.doc.fields?.find(row=>issue.fields?.includes(row.id));
    const excerpt=fact?fact.label+' · '+label(fact.value):title;
    const row=node('li'),link=node('a','workbench-case-source-link');
    link.href='#'+source.card.id;link.dataset.caseSourceLink=String(id);
    link.setAttribute('aria-label','Документ '+number+', '+title+'. '+excerpt+'. Открыть целиком.');
    link.append(node('span','workbench-case-ref','№'+number),node('span','workbench-case-excerpt',excerpt));
    // Both links only navigate inside the visible document.
    link.addEventListener('click',event=>{
     event.preventDefault();
     documents.querySelector('.case-cited')?.classList.remove('case-cited');
     const cited=[...source.card.querySelectorAll('[data-case-entry]')].find(entry=>entry.dataset.caseEntry===fact?.id);
     cited?.classList.add('case-cited');
     returnToVerdict.onclick=()=>{returnToVerdict.remove();cited?.classList.remove('case-cited');viewCasePart(link);};
     source.card.querySelector('h3').after(returnToVerdict);
     viewCasePart(source.card);
    });
    row.append(link);evidence.append(row);
   }
   field.append(evidence);
   for(const choice of issue.choices||[]){
    const control=button(choice.label,'conclude',{field:issue.id,choice:choice.id},'conclude:'+issue.id+':'+choice.id,{pressed:board.conclusions?.[issue.id]===choice.id,className:'workbench-case-choice'});control.dataset.caseChoice=String(choice.id);field.append(control);
   }
   decisions.append(field);
  }
  const jump=node('button','workbench-case-jump','К выводам ↓');jump.type='button';
  jump.onclick=()=>{
   returnToVerdict.remove();documents.querySelector('.case-cited')?.classList.remove('case-cited');
   const next=[...decisions.children].find(field=>!field.querySelector('[aria-pressed=true]'));
   viewCasePart(next||decisions.firstElementChild||jump);
  };
  caseNumber.replaceChildren(jump);
  area.append(documents,decisions);
  const chosen=issues.filter(issue=>(issue.choices||[]).some(choice=>choice.id===board.conclusions?.[issue.id])).length;
  const progress=node('p','workbench-case-progress','Лист сверки');
  progress.append(node('strong','',chosen+' / '+issues.length));
  progress.setAttribute('aria-label','Выводов выбрано: '+chosen+' из '+issues.length);
  footer.append(progress);
  const filing=node('section','workbench-filing');filing.setAttribute('aria-label','Распределение по палатам');
  const stampHandle=node('span','workbench-filing-stamp');stampHandle.setAttribute('aria-hidden','true');
  stampHandle.append(deskObject('stamp'));
  const hint=node('div','workbench-filing-label');hint.append(node('strong','','Куда подшить исправление?'),node('small','','Нажмите на ячейку или перетащите на неё штамп.'));
  const destinations=['406','407'].map(room=>{
   const target=button('','submit',room==='406'?undefined:room,'file:'+room,{className:'workbench-file-tray',ariaLabel:'Проштамповать исправление для палаты '+room});
   target.dataset.routeTray=room;
   target.append(node('span','case-tray-label','Палата '+room));
   return {element:target,drop:()=>target.click()};
  });
  transferObject(stampHandle,destinations);
  filing.append(stampHandle,hint,...destinations.map(target=>target.element));footer.append(filing);
 }else if(board.kind==='compare'){
  area.append(pairedRecords((board.documents||[]).map(doc=>[doc.title||'Запись',doc.fields||[]]),'Лист сверки · отметьте расходящиеся поля'));submit('Оформить лист сверки',!marked.size);
 }else if(board.kind==='diagnostic'){
  const station=node('div','workbench-call-station');station.append(node('span','workbench-call-number','ПАЛАТА '+String(board.room||'')));const unit=node('div','workbench-bell-unit');unit.append(icon('bell',board.indicator));const trigger=button(board.tested?'Вызов проверен':'Проверить вызов','test',undefined,'test',{disabled:!!board.tested||!board.inspected,className:'workbench-call-trigger',ariaLabel:board.tested?'Вызов проверен':'Нажать кнопку вызова'});unit.append(trigger);station.append(unit);
  const indicator=node('p','workbench-indicator'+(board.indicator==='on'?' is-on':''));indicator.append(node('i','workbench-indicator-lamp'),node('span','',board.tested?(board.indicator==='on'?'Индикатор загорелся':'Индикатор не загорелся'):'Индикатор · тест не выполнялся'));
  station.append(node('p','workbench-call-hint',board.tested?'Сопоставьте индикатор и ответ поста в акте.':board.inspected?'Нажмите красную кнопку, чтобы проверить вызов.':'Сначала осмотрите подключение кнопки.'),button(board.inspected?'Соединение осмотрено':'Осмотреть соединение','inspect','connector','inspect:connector',{disabled:!!board.inspected}));
  if(board.inspected&&board.connector)station.append(connectorView(board.connector));
  const response=node('div','workbench-call-response');response.append(node('h3','','Ответ поста'),node('p','',board.tested?(board.response||'Ответ не поступил.'):'Сначала выполните проверку вызова.'));
  const form=node('fieldset','workbench-diagnostic-form'),observation=node('section','workbench-test-observation');
  workbenchCallObservation(observation,indicator,response);
  observation.append(node('h3','','Наблюдение при проверке'),indicator,response);form.append(node('legend','','Акт проверки'),observation);for(const report of board.reports||[])form.append(button(report.label,'select',report.id,'report:'+report.id,{pressed:selected.has(report.id),disabled:!board.inspected||!board.tested,className:'workbench-mark'}));form.append(node('p','workbench-muted','Запишите вывод по соединению, индикатору и ответу поста.'));area.append(station,form);submit('Подписать акт',!selected.size||!board.inspected||!board.tested);
 }else if(board.kind==='callReview'){
  const reports=node('div','workbench-call-review');reports.append(node('p','workbench-review-guidance','Врач рассматривает подписанные наблюдения. Неполученный ответ сам по себе не доказывает неисправность провода.'));
  for(const report of board.reports||[]){const card=node('section','workbench-review-card');card.dataset.callReviewRoom=String(report.room);card.append(node('h3','',roomLabel(report.label||String(report.room).replace(/^ward/,''))),facts([['Акт',reportLabel(report.report)],['Соединение',report.connected===null||report.connected===undefined?'не установлено':report.connected?'подключено':'отсоединено'],['Индикатор',report.indicator==='on'?'загорелся':report.indicator==='off'?'не загорелся':'не проверен'],['Ответ поста',report.response||'не зафиксирован']]));card.append(node('p','workbench-review-next',report.needsService?'Требуется обслуживание по допуску, затем повторный вызов из палаты.':'Наблюдаемый ответ поста получен.'));reports.append(card);}
  area.append(reports);footer.append(button((board.reports||[]).some(report=>report.needsService)?'Получить допуск к обслуживанию':'Подтвердить проверенные наблюдения','authorize',undefined,'authorize',{className:'workbench-button workbench-submit',disabled:!!board.authorized}));
 }else if(board.kind==='callService'){
  const equipment=board.equipment||{},disconnected=board.cause==='disconnected',post=board.cause==='noResponse';
  area.append(request('Допуск · '+String(roomLabel(board.label||String(board.room).replace(/^ward/,''))),[['Оборудование',equipment.id],['Разъём',equipment.connector],['Адрес поста',equipment.postAddress]]));
  const evidence=node('section','workbench-service-evidence');evidence.append(node('h3','',post?'Регистрация вызова на посту':disconnected?'Соединение оборудования':'Проверка идентификатора системы'),node('p','',post?'Проверьте запись об адресе вызова. Не заменяйте проверку догадкой о состоянии провода.':'Сопоставьте маркировку оборудования и разъёма с выданным допуском.'),button(board.inspected?'Сведения проверены':post?'Открыть запись поста':'Осмотреть маркировку','inspectEvidence',undefined,'inspectEvidence',{disabled:!!board.inspected}));
  if(board.inspected&&board.evidence){const observed=board.evidence;
   const record=workbenchFocusPoint(facts([['Оборудование',observed.equipmentId],['Разъём',observed.connector],['Адрес поста',observed.postAddress],['Регистрация',observed.observedRegistration]]),'service-evidence');
   record.setAttribute('aria-label','Сведения об оборудовании и регистрации вызова');evidence.append(record);
   if(observed.text)evidence.append(node('p','workbench-service-observation',observed.text));
  }
  area.append(evidence);
  if(board.inspected){const options=node('section','workbench-service-options');options.setAttribute('aria-label',post?'Варианты записи адреса':'Варианты обслуживания');for(const option of board.options||[]){const choice=button('','select',option.id,'service:'+option.id,{pressed:selected.has(option.id),className:'workbench-service-option'});choice.append(node('strong','',option.label||'Вариант обслуживания'),facts([['Оборудование',option.equipmentId],['Разъём',option.connector],['Адрес поста',option.postAddress]]));options.append(choice);}area.append(options);}
  area.append(node('p','workbench-service-warning',board.revision===5?'После обслуживания проверьте ответ поста контрольным вызовом в этой палате.':'Обслуживание не подтверждает успешный вызов. После записи вернитесь в палату и выполните контрольный вызов.'));submit('Зафиксировать обслуживание',!board.inspected||!selected.size);
 }else if(board.kind==='callRetest'){
  const station=node('section','workbench-call-station');station.append(node('span','workbench-call-number',roomLabel(board.label||String(board.room).replace(/^ward/,''))));const unit=node('div','workbench-bell-unit');unit.append(icon('bell'),button(board.tested?'Контроль выполнен':'Контрольный вызов','test',undefined,'test',{disabled:!!board.tested,className:'workbench-call-trigger',ariaLabel:board.tested?'Контрольный вызов выполнен':'Нажать кнопку контрольного вызова'}));station.append(unit,node('p','workbench-call-hint',board.tested?'Сверьте адрес ответившего поста и подтвердите результат контроля.':'Нажмите кнопку в самой палате. Результат обслуживания ещё нужно проверить.'));
  const observation=node('section','workbench-test-observation');observation.append(node('h3','','Контроль после обслуживания'));const indicator=node('p','workbench-indicator'+(board.indicator==='on'?' is-on':''));indicator.append(node('i','workbench-indicator-lamp'),node('span','',board.tested?(board.indicator==='on'?'Индикатор загорелся':'Индикатор не загорелся'):'Индикатор · контроль не выполнялся'));const response=node('div','workbench-call-response');response.append(node('h3','','Ответ поста'),node('p','',board.tested?(board.response||'Ответ не получен.'):'Сначала выполните контрольный вызов.'));
  workbenchCallObservation(observation,indicator,response);
  observation.append(indicator,response);if(board.responseAddress)observation.append(facts([['Адрес ответившего поста',board.responseAddress]]));area.append(station,observation);footer.append(button('Подтвердить результат контрольного вызова','confirm',undefined,'confirm',{className:'workbench-button workbench-submit',disabled:!board.tested||!!board.confirmed}));
 }else if(board.kind==='timeline'&&board.timelineMap){
  const cards=board.cards||[],order=board.order||[];
  const guide=node('section','workbench-timeline-guide');
  const figure=node('figure','workbench-route-map'),surface=node('div','workbench-route-surface');
  const bounds=window.PalataQuestEngine?.roomBounds||{};
  const mapRooms={'407':'ward407','408':'ward408','406':'ward406','Пост':'nurse'};
  const frame={x:555,y:280,width:745,height:800};
  const map=nodeSvg('svg'),plan=nodeSvg('image');
  map.setAttribute('viewBox',[frame.x,frame.y,frame.width,frame.height].join(' '));
  map.setAttribute('aria-hidden','true');
  plan.setAttribute('href','quest-plan.svg');plan.setAttribute('width','2200');plan.setAttribute('height','1400');
  map.append(plan);surface.append(map);
  for(const card of cards){
   const room=bounds[mapRooms[card.room]];
   if(!room)continue;
   const index=order.indexOf(card.id),short=card.room;
   const pin=button(short+(index>=0?' · '+(index+1):''),'place',card.id,'route:'+card.id,{
    className:'workbench-route-point',disabled:index>=0,
    ariaLabel:index<0?'Добавить на плане: '+roomLabel(short):roomLabel(short)+' · шаг '+(index+1)
   });
   pin.style.left=((room[0]+room[2])/2-frame.x)/frame.width*100+'%';
   // Stagger the adjacent ward labels vertically so their touch targets stay separate.
   const y=short==='406'?room[3]-96:short==='408'?room[1]+100:(room[1]+room[3])/2;
   pin.style.top=(y-frame.y)/frame.height*100+'%';
   surface.append(pin);
  }
  figure.append(surface,node('figcaption','','План этажа · порядок определяется записями'));
  guide.append(figure);
  const evidence=node('section','workbench-current-evidence');evidence.append(node('h3','','Записи обхода'));
  const pool=node('div','workbench-source-cards');
  for(const card of cards){
   const index=order.indexOf(card.id);
   const slip=node('article','workbench-source-slip');slip.dataset.slipId=card.id;
   slip.append(node('strong','',roomLabel(card.room)),node('span','workbench-source-time',card.time??'Время не читается'),node('p','',card.note||''));
   if(index>=0)slip.dataset.sourceOrdered='true';
   const actions=node('div','workbench-source-actions');
   if(card.reverseAvailable){
    slip.classList.add('workbench-source-unreadable');
    const focusKey='readReverse:'+card.id;
    if(card.reverseRead){
     const reverse=node('div','workbench-route-reverse'),note=node('p','',card.reverseText);
     note.tabIndex=-1;note.dataset.workFocus=focusKey;
     reverse.append(node('strong','','Оборот листка'),note);slip.append(reverse);
    }else{
     actions.append(button('Читать оборот','readReverse',card.id,focusKey,{
      className:'workbench-read-reverse',ariaLabel:'Прочитать оборот: '+roomLabel(card.room)
     }));
    }
   }
   actions.append(button(index>=0?'В журнале · '+(index+1):'В журнал','place',card.id,'place:'+card.id,{
    className:'workbench-place-slip',disabled:index>=0,
    ariaLabel:index>=0?roomLabel(card.room)+' · шаг '+(index+1):'В журнал: '+roomLabel(card.room)
   }));
   slip.append(actions);pool.append(slip);
  }
  evidence.append(pool);
  const assembled=node('section','workbench-route-order');
  assembled.append(workbenchFocusPoint(node('h3','','Порядок записей · '+order.length+'/'+cards.length),'route-order'));
  const list=node('ol','workbench-route-list');
  for(const [index,id] of order.entries()){
   const card=cards.find(entry=>entry.id===id);
   if(!card)continue;
   const room=roomLabel(card.room),row=workbenchFocusPoint(node('li','workbench-route-list-row'),'ordered:'+id);
   row.dataset.orderedSlip=id;
   row.append(node('strong','',room),node('span','',card.time??'Время не установлено'));
   const controls=node('div','workbench-order-controls');
   controls.append(
    button('↑','move',{id,direction:'up'},'move:'+id+':up',{disabled:index===0,ariaLabel:'Поднять запись: '+room}),
    button('↓','move',{id,direction:'down'},'move:'+id+':down',{disabled:index===order.length-1,ariaLabel:'Опустить запись: '+room}),
    button('×','remove',id,'remove:'+id,{ariaLabel:'Убрать запись: '+room})
   );
   row.append(controls);list.append(row);
  }
  assembled.append(list);
  if(!order.length)assembled.append(node('p','workbench-muted','Добавьте записи с плана или из источников.'));
  evidence.append(assembled);
  area.append(guide,evidence);
  const allPlaced=cards.length>0&&order.length===cards.length;
  const unreadReverse=cards.some(card=>card.reverseAvailable&&!card.reverseRead);
  if(allPlaced&&unreadReverse)status.textContent='Чтобы подтвердить порядок, прочитайте оборот листка с неразборчивым временем.';
  submit('Подтвердить последовательность',!allPlaced||unreadReverse);
 }else if(board.kind==='timeline'&&board.revision===3){
  const ordered=new Set(board.order||[]),cards=board.cards||[],pool=node('section','workbench-slip-pool workbench-evidence-pool');pool.append(node('h3','','Записи на столе'));
  for(const card of cards){if(ordered.has(card.id))continue;const slip=timelineEvidence(card);slip.append(button('В журнал','place',card.id,'place:'+card.id,{className:'workbench-place-slip'}));pool.append(slip);}
  if(cards.every(card=>ordered.has(card.id)))pool.append(node('p','workbench-muted','Все листки в журнале. Проверьте их порядок и записи на обороте.'));
  const journal=node('section','workbench-timeline workbench-evidence-journal');journal.append(node('h3','','Лист обхода · '+ordered.size+'/'+cards.length));const list=node('ol','workbench-timeline-list');
  for(const[index,id]of(board.order||[]).entries()){
   const card=cards.find(card=>card.id===id);if(!card)continue;const row=node('li','workbench-timeline-entry');row.dataset.orderedSlip=id;row.append(timelineEvidence(card,true));const controls=node('div','workbench-order-controls'),name=roomLabel(card.room);
   controls.append(button('↑','move',{id,direction:'up'},'move:'+id+':up',{disabled:index===0,ariaLabel:'Поднять запись: '+name}),button('↓','move',{id,direction:'down'},'move:'+id+':down',{disabled:index===(board.order||[]).length-1,ariaLabel:'Опустить запись: '+name}),button('На стол','remove',id,'remove:'+id));row.append(controls);list.append(row);
  }
  journal.append(list);if(!ordered.size)journal.append(node('p','workbench-muted','Верните листки в подтверждённом порядке. Если время не читается, используйте запись о событиях.'));
  if(cards.some(card=>card.time===null))journal.append(node('p','workbench-uncertain-time-note','Неразборчивое время не дописывается: в итоговом листе оно останется «не установлено».'));
  area.append(pool,journal);submit('Подтвердить последовательность',!cards.length||ordered.size!==cards.length||cards.some(card=>card.reverseAvailable&&!card.reverseRead));
 }else if(board.kind==='timeline'){
  const pool=node('section','workbench-slip-pool');pool.append(node('h3','','Записи на столе'));const ordered=new Set(board.order||[]);
  for(const card of board.cards||[]){if(ordered.has(card.id))continue;const slip=button('','place',card.id,'place:'+card.id,{className:'workbench-slip'});slip.append(node('strong','',card.time||'Время не указано'),node('span','',roomLabel(card.room)),node('small','',card.note||''),node('em','','Поместить в журнал'));pool.append(slip);}
  if(![...(board.cards||[])].some(x=>!ordered.has(x.id)))pool.append(node('p','workbench-muted','Все записи помещены в журнал. Порядок можно изменить.'));
  const journal=node('section','workbench-timeline');journal.append(node('h3','','Лист обхода · '+(board.order||[]).length+'/'+(board.cards||[]).length));const list=node('ol','workbench-timeline-list');
  for(const[idIndex,id]of(board.order||[]).entries()){const card=(board.cards||[]).find(x=>x.id===id);if(!card)continue;const row=node('li','workbench-timeline-entry');row.append(node('strong','',card.time||'—'),node('span','',roomLabel(card.room)+' · '+String(card.note||'')));const controls=node('div','workbench-order-controls');controls.append(button('↑','move',{id,direction:'up'},'move:'+id+':up',{disabled:idIndex===0,ariaLabel:'Поднять запись '+String(card.time)}),button('↓','move',{id,direction:'down'},'move:'+id+':down',{disabled:idIndex===(board.order||[]).length-1,ariaLabel:'Опустить запись '+String(card.time)}),button('Убрать','remove',id,'remove:'+id));row.append(controls);list.append(row);}journal.append(list);if(!(board.order||[]).length)journal.append(node('p','workbench-muted','Добавляйте записи в порядке обхода.'));area.append(pool,journal);submit('Зафиксировать порядок',!(board.order||[]).length);
 }else if(board.kind==='subjectChoice'){
  const alternatives=node('div','workbench-observation-subjects');
  for(const option of board.options||[]){
   const card=node('section','workbench-subject-card');
   card.dataset.subject=option.id;
   card.append(node('h3','',option.label),node('p','',option.reason||''));
   const chosen=board.selected===option.id;
   card.append(button(chosen?'Предмет выбран':'Выбрать предмет','chooseSubject',option.id,'chooseSubject:'+option.id,{
    disabled:!option.available||chosen,pressed:chosen,ariaLabel:(chosen?'Выбран предмет: ':'Выбрать: ')+option.label
   }));
   alternatives.append(card);
  }
  area.append(alternatives);
 }else if(board.kind==='subjectBaseline'||board.kind==='subjectDifference'){
  const repeat=board.kind==='subjectDifference';
  const recorded=repeat?board.observationCaptured:(board.details||[]).length>0;
  let evidence;
  const subject=node('section','workbench-observation-instrument');
  subject.dataset.subject=board.subjectId;section.dataset.observationSubject=board.subjectId;
  const names={signA:'Табличка коридора A',bed406:'Край простыни · палата 406',call407:'Кнопка вызова · палата 407'};
  subject.append(node('h3','',names[board.subjectId]||'Место наблюдения'));
  if(board.subjectId==='call407')subject.append(icon('bell'));
  if(!recorded)subject.append(button(board.actionLabel||'Осмотреть',board.actionOp,undefined,'observe:'+board.subjectId));
  if(board.subjectId==='bed406'){
   const closeup=window.PalataQuestBedView?.createObservation?.({
    repeat,fields:(repeat?board.current:board.details)||[]
   });
   subject.append(closeup||bedReference(board.referenceImage));
  }
  if(!recorded&&repeat&&(board.baseline||[]).length)subject.append(node('h3','','Моя сохранённая карточка'),facts(board.baseline.map(field=>[field.label,field.value])));
  area.append(subject);
  if(!repeat&&recorded){
   const result=node('article','workbench-observation-card');
   const caption=node('h3','','Первичные показания');caption.id='workbench-observation-caption';
   result.setAttribute('aria-labelledby',caption.id);
   result.append(caption,facts((board.details||[]).map(field=>[field.label,field.value])));
   area.classList.add('workbench-observation-layout');area.append(result);evidence=result;
  }
  if(!repeat){
   footer.append(button('Записать наблюдение в карточку','record',undefined,'record',{
    className:'workbench-button workbench-submit',disabled:!recorded||!!board.recorded
   }));
  }else if(recorded&&board.subjectId==='call407'){
   const reply=node('fieldset','workbench-observation-reply');
   reply.append(node('legend','','Какой ответ был на повторный вызов?'));
   for(const [title, rows] of [['Моя карточка',board.baseline],['Повторный вызов',board.current]]){
    const record=node('article','workbench-observation-card');
    record.append(node('h3','',title),facts((rows||[]).map(field=>[field.label,field.value])));
    reply.append(record);
   }
   const options=node('div','workbench-reply-options');
   for(const option of board.replies||[])options.append(button(option.label,'selectReply',option.id,'selectReply:'+option.id,{pressed:board.replySelected===option.id}));
   reply.append(options);area.append(reply);evidence=reply;
   submit('Зафиксировать наблюдение',!board.replySelected);
  }else if(recorded){
   evidence=pairedRecords([['Моя карточка',board.baseline||[]],['Повторное наблюдение',board.current||[]]],'Отметьте наблюдаемые отличия');
   area.append(evidence);
   if(board.allowNoChanges)area.append(button('Изменений нет','noChanges',undefined,'noChanges',{pressed:!!board.noChanges,className:'workbench-no-changes'}));
   submit('Зафиксировать наблюдение',!marked.size&&!board.noChanges);
  }
  if(evidence){evidence.classList.add('workbench-observation-evidence');evidence.tabIndex=-1;}
 }else if(board.kind==='baseline'){
  const plate=node('div','workbench-observation-plate');plate.append(node('small','','ТАБЛИЧКА КОРИДОРА A'),facts((board.details||[]).map(f=>[f.label,f.value])));
  const card=node('article','workbench-observation-card');card.append(node('h3','','Карточка наблюдения'),node('small','workbench-draft-label',board.recorded?'Запись сохранена':'Черновик · запись ещё не сохранена'),facts((board.details||[]).map(f=>[f.label,f.value])),node('p','','Сверьте переписанные показания с табличкой, затем сохраните карточку.'));if(board.recorded)card.append(node('p','workbench-picked','Наблюдение записано.'));area.append(plate,card);footer.append(button('Записать наблюдение в карточку','record',undefined,'record',{className:'workbench-button workbench-submit',disabled:!!board.recorded}));
 }else if(board.kind==='difference'&&board.revision===3&&board.allowNoChanges===true){
  area.append(pairedRecords([['Моя карточка',board.baseline||[]],['Наблюдение на месте',board.current||[]]],'Сверьте наблюдение с карточкой'));
  const decision=node('section','workbench-observation-decision'),none=button('','noChanges',undefined,'noChanges',{pressed:!!board.noChanges,className:'workbench-no-changes'}),tick=node('i','workbench-pair-tick',board.noChanges?'✓':'');tick.setAttribute('aria-hidden','true');none.append(tick,node('span','','Изменений нет'));
  decision.append(none,node('p','workbench-observation-decision-note',board.noChanges?'Явно записано отсутствие изменений. Отметки отдельных строк сняты.':'Если все показания совпали, укажите это отдельным ответом. Выбор «Изменений нет» снимает отметки строк; отметка строки отменяет этот ответ.'));area.append(decision);
  submit('Зафиксировать наблюдение',!marked.size&&!board.noChanges);
 }else if(board.kind==='difference'){
  area.append(pairedRecords([['Моя карточка',board.baseline||[]],['Наблюдение на месте',board.current||[]]],'Что расходится с карточкой?'));submit('Записать наблюдаемое расхождение',!marked.size);
 }else{
  area.append(node('p','','Этот рабочий лист сейчас недоступен. Вернитесь к осмотру комнаты.'));
 }
 if(board.kind!=='inspection'){
  paper.append(area);scroll.append(paper);footer.append(status);section.append(scroll,footer);
 }
 host.replaceChildren(section);
 if(scrollMemo?.key===key){
  const {top,nextBed,showObservation}=scrollMemo;
  queueMicrotask(()=>{
   if(!section.isConnected)return;
   scroll.scrollTop=top;
   if(showObservation){
    const evidence=section.querySelector('.quest-bed-observation, .workbench-observation-evidence');
    evidence?.scrollIntoView({block:'start',inline:'nearest'});
    evidence?.focus({preventScroll:true});
   }
   const target=nextBed&&section.querySelector(nextBed);
   if(target){
    target.scrollIntoView({block:'nearest',inline:'nearest'});
    target.querySelector('button:not(:disabled),input:not(:disabled)')?.focus({preventScroll:true});
   }
  });
 }
 section.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();scrollMemo=null;close();return;}
  if(event.key!=='Tab')return;
  const controls=[...section.querySelectorAll('button:not(:disabled),summary,a[href],input:not(:disabled),select:not(:disabled),[tabindex="0"]')].filter(e=>e.getClientRects().length);
  if(!controls.length){event.preventDefault();heading.focus();return;}const first=controls[0],last=controls.at(-1);
  if(event.shiftKey&&(document.activeElement===first||document.activeElement===heading)){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
 });
 return section;
}
window.PalataQuestWorkbench=Object.freeze({render,linenIllustration});
})();
