/* The quest journal is a view of existing orders and their next steps. */
(function(root){
'use strict';

const profiles={
 story:{title:'Сюжет',place:'10-й этаж',image:'assets/quest-scenes/ward404.webp'},
 nurse:{title:'Клара',place:'Медпункт · секція B',image:'assets/floor10-approved/nurse/Dossier_Normal.png'},
 doctor:{title:'Врач',place:'Кабинет врача · секция C',image:'assets/floor10-approved/doctor/Dossier_Normal.png'}
};
const modes={patient:'Пациент',trip:'Трип'};

function element(tag,className,value){
 const node=document.createElement(tag);
 if(className)node.className=className;
 if(value!==undefined)node.textContent=value;
 return node;
}

function mount(tasks){
 tasks.classList.add('quest-cartoteka');
 tasks.innerHTML=`
  <div class="quest-journal-fold">
   <header class="quest-journal-head">
    <div class="quest-journal-name"><img src="assets/ui/wardrobe/requested-header-emblem.webp" alt=""><h3 id="tasks-title">Задания · 10-й этаж</h3></div>
    <nav class="quest-journal-modes" aria-label="Просмотр журнала">
     <span aria-hidden="true">Просмотр журнала</span>
     <button type="button" data-task-mode="patient">Пациент</button>
     <button type="button" data-task-mode="trip">Трип</button>
    </nav>
    <button type="button" onclick="closeTasks()" aria-label="Закрыть задания">✕</button>
   </header>
   <nav class="quest-journal-index" aria-label="Категории заданий">
    <button type="button" data-quest-tab="story">Сюжет</button>
    <button type="button" data-quest-tab="nurse">Клара</button>
    <button type="button" data-quest-tab="doctor">Врач</button>
   </nav>
   <div class="quest-journal-leaf">
    <div class="quest-journal-scroll" tabindex="0" role="region" aria-labelledby="quest-journal-section">
     <header class="quest-journal-identity">
      <img class="quest-journal-photo" alt="" loading="lazy">
      <div><h4 id="quest-journal-section"></h4><span></span></div>
     </header>
     <section class="quest-shift-meetings" hidden></section>
     <section class="marko-journal" hidden></section>
     <div id="quest-list"></div>
     <section class="quest-shift-tea" hidden></section>
     <p id="quest-save" role="status"></p>
     <footer class="quest-journal-end">
      <p class="quest-note">Награда выдаётся после сдачи.</p>
      <p class="quest-shift-signoff" hidden></p>
      <button type="button" onclick="toggleMapModal(true)">К действиям на этаже</button>
     </footer>
    </div>
   </div>
  </div>`;
 const identity=tasks.querySelector('.quest-journal-identity');
 const shift=element('section','quest-shift');
 identity.append(shift);
 const scroll=tasks.querySelector('.quest-journal-scroll');
 const list=tasks.querySelector('#quest-list');
 // The record stays on the same sheet as the orders. Never infer a visit
 // from entering the room or having claimed the final reward.
 const meetings=tasks.querySelector('.quest-shift-meetings');
 const tea=tasks.querySelector('.quest-shift-tea');
 const signoff=tasks.querySelector('.quest-shift-signoff');
 function history(story,state){
  meetings.hidden=!(story&&state?.klara);
  tea.hidden=!(story?.finished&&state?.klaraTea);
  const entry=tasks.querySelector('.marko-journal');
  const hint=story?.finished&&window.PalataMarko?.note(state.marko||'arrival',state.markoWords);
  entry.hidden=!hint;
  if(hint)entry.replaceChildren(element('h5','','Олівцем · 406'),element('span','',hint));
  signoff.hidden=!story?.finished;
  if(!meetings.hidden){
   const intro=state.klara==='seen'?'Клара показала мені витяг із наказу про звільнення зі служби.':
    'Ми з Кларою познайомилися на посту.';
   meetings.replaceChildren(element('h5','','Зустрічі й доручення'),element('span','',intro));
   const linen=state.jobs?.k2;
   // Earlier saves recorded the completed bed, but not the bedside conversation.
   if(linen?.work?.wardTalk===true||(linen?.work?.returnRequired&&linen.done?.deliver)){
    meetings.append(element('span','quest-shift-confidence','Клара пошепки сказала, що до 406-ї везуть когось із моєї роти.'));
   }
  }
  if(!tea.hidden){
   tea.replaceChildren(element('h5','','Чай після зміни'),
    element('span','','Клара налила мені чаю. Ми ще трохи посиділи під лампою.'));
  }
  if(!signoff.hidden)signoff.replaceChildren(tea.hidden?'Другий кухоль залишу для тебе.':'Заходь ще, поки горить лампа.',element('span','','Клара'));
 }
 let viewKey,expandedId;
 return {
  list,scroll,
  openBookmarked(id){expandedId=id;scroll.scrollTop=0;},
  prepare(tab,mode,rows,focused,story,state){
   const key=tab+':'+mode;
   if(key!==viewKey){viewKey=key;expandedId=undefined;scroll.scrollTop=0;}
   const profile=profiles[tab];
   if(identity.dataset.category!==tab){
    identity.dataset.category=tab;
    const nurse=tab==='nurse';
    tasks.querySelector('#tasks-title').textContent=nurse?'Завдання · 10-й поверх':'Задания · 10-й этаж';
    tasks.querySelector('.quest-journal-modes span').textContent=nurse?'Перегляд журналу':'Просмотр журнала';
    tasks.querySelector('[data-task-mode="patient"]').textContent=nurse?'Пацієнт':'Пациент';
    tasks.querySelector('[data-quest-tab="doctor"]').textContent=nurse?'Лікар':'Врач';
    identity.querySelector('img').setAttribute('src',profile.image);
    identity.querySelector('h4').textContent=profile.title;
    identity.querySelector('span').textContent=profile.place;
   }
   history(story,state);
   shift.hidden=!story;
   if(story){
    const label=story.finished?'Зміну закрито':'Зміна Клари';
    const tally=element('b','',label+' · '+story.completed+'/'+story.total);
    const track=element('div','quest-shift-track');
    track.setAttribute('aria-hidden','true');
    for(const row of rows){
     const tick=element('i',row.done?'signed':row.locked?'waiting':'current');
     track.append(tick);
    }
    shift.dataset.finished=String(story.finished);
    shift.replaceChildren(tally,track);
   }
   const end=tasks.querySelector('.quest-journal-end');
   end.querySelector('.quest-note').textContent=story?(story.finished?'Усі нагороди отримано.':'Нагорода за кожне доручення видається після здачі Кларі.'):'Награда выдаётся после сдачи.';
   end.querySelector('button').textContent=story?'До плану':'К действиям на этаже';
   const current=rows.find(row=>row.id===expandedId)
    ||rows.find(row=>row.id===focused&&!row.locked&&!row.done&&!row.pending&&(tab==='story'||row.active))
    ||rows.find(row=>row.active)
    ||rows.find(row=>!row.locked&&!row.done&&!row.pending);
   if(story){
    // Keep the signed entries in story order even when the next one opens.
    const available=row=>row&&!row.done&&!row.locked;
    if(!available(current))expandedId=undefined;
    const selected=available(current)?current:rows.find(row=>row.active)||rows.find(available);
    return rows.map(row=>({...row,show:row.id===selected?.id}));
   }
   return current?[current,...rows.filter(row=>row!==current)]:rows;
  },
  append(row,body,open){
   open=open||row.id===expandedId;
   const article=element('article','quest-card');
   article.dataset.questId=row.id;
   article.dataset.state=row.locked?'locked':row.done?'complete':row.pending?'pending':row.active?'active':'available';
   const heading=element('h4','quest-journal-row');
   const toggle=element('button','quest-journal-toggle');
   toggle.type='button';
   toggle.setAttribute('aria-label',row.title);
   toggle.setAttribute('aria-expanded',String(open));
   body.id='quest-journal-order-'+row.id;
   body.hidden=!open;
   toggle.setAttribute('aria-controls',body.id);
   const title=element('span','quest-journal-case-title',row.title);
   if(row.done&&row.order?.record){
    const note=element('span','quest-shift-entry',row.order.record);
    note.id='quest-shift-entry-'+row.id;
    toggle.setAttribute('aria-describedby',note.id);
    title.append(note);
   }
   toggle.append(element('span','quest-journal-case-number',row.number||row.id.toUpperCase()),
    title,element('span','quest-journal-status',row.status));
   toggle.addEventListener('click',()=>{
    const next=body.hidden;
    const prior=list.querySelector('.quest-card[data-open]');
    if(prior&&prior!==article){
     prior.removeAttribute('data-open');
     prior.querySelector('.quest-journal-toggle').setAttribute('aria-expanded','false');
     prior.querySelector('.quest-journal-order').hidden=true;
    }
    article.toggleAttribute('data-open',next);
    body.hidden=!next;
    toggle.setAttribute('aria-expanded',String(next));
    expandedId=next?row.id:undefined;
   });
   article.toggleAttribute('data-open',open);
   heading.append(toggle);
   article.append(heading,body);list.append(article);
  }
 };
}

function nextStep(guide,room,klara=false){
 const section=element('div','quest-journal-next');
 const location=element('span','quest-journal-place',room+(guide.mode?' · '+(klara?'Пацієнт':modes[guide.mode]):''));
 section.append(element('p','quest-journal-instruction',guide.text),location);
 return section;
}

root.PalataQuestJournal=Object.freeze({mount,nextStep});
})(window);
