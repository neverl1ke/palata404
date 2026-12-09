/* The quest journal is a view of existing orders and their next steps. */
(function(root){
'use strict';

const profiles={
 story:{title:'Сюжет',place:'10-й этаж',image:'assets/quest-scenes/ward404.webp'},
 nurse:{title:'Клара',place:'Медпункт · секция B',image:'assets/floor10-approved/nurse/Dossier_Normal.png'},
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
     <div id="quest-list"></div>
     <p id="quest-save" role="status"></p>
     <footer class="quest-journal-end">
      <p class="quest-note">Награда выдаётся после сдачи.</p>
      <button type="button" onclick="toggleMapModal(true)">К действиям на этаже</button>
     </footer>
    </div>
   </div>
  </div>`;
 const identity=tasks.querySelector('.quest-journal-identity');
 const scroll=tasks.querySelector('.quest-journal-scroll');
 const list=tasks.querySelector('#quest-list');
 let viewKey,expandedId;
 return {
  list,scroll,
  openBookmarked(id){expandedId=id;scroll.scrollTop=0;},
  prepare(tab,mode,rows,focused){
   const key=tab+':'+mode;
   if(key!==viewKey){viewKey=key;expandedId=undefined;scroll.scrollTop=0;}
   const profile=profiles[tab];
   if(identity.dataset.category!==tab){
    identity.dataset.category=tab;
    identity.querySelector('img').setAttribute('src',profile.image);
    identity.querySelector('h4').textContent=profile.title;
    identity.querySelector('span').textContent=profile.place;
   }
   const current=rows.find(row=>row.id===expandedId)
    ||rows.find(row=>row.id===focused&&!row.done&&!row.pending&&(tab==='story'||row.active))
    ||rows.find(row=>row.active)
    ||rows.find(row=>!row.done&&!row.pending);
   return current?[current,...rows.filter(row=>row!==current)]:rows;
  },
  append(row,body,open){
   open=open||row.id===expandedId;
   const article=element('article','quest-card');
   article.dataset.questId=row.id;
   article.dataset.state=row.done?'complete':row.pending?'pending':row.active?'active':'available';
   const heading=element('h4','quest-journal-row');
   const toggle=element('button','quest-journal-toggle');
   toggle.type='button';
   toggle.setAttribute('aria-label',row.title);
   toggle.setAttribute('aria-expanded',String(open));
   body.id='quest-journal-order-'+row.id;
   body.hidden=!open;
   toggle.setAttribute('aria-controls',body.id);
   toggle.append(element('span','quest-journal-case-number',row.id.toUpperCase()),
    element('span','quest-journal-case-title',row.title),element('span','quest-journal-status',row.status));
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

function nextStep(guide,room){
 const section=element('div','quest-journal-next');
 const location=element('span','quest-journal-place',room+(guide.mode?' · '+modes[guide.mode]:''));
 section.append(element('p','quest-journal-instruction',guide.text),location);
 return section;
}

root.PalataQuestJournal=Object.freeze({mount,nextStep});
})(window);
