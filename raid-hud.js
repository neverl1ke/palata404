/* The journal describes real raid events. It never schedules player attacks. */
(function(){
'use strict';
const $=id=>document.getElementById(id),esc=escapeHTML,arena=$('battle-arena-screen'),modal=$('nurse-battle-modal');
const russianBoss=()=>({nurse:'Сестра Клара',doctor:'Дежурный врач'})[currentBossKey]||bossesDatabase[currentBossKey]?.name||'Босс';
const ring='<svg viewBox="0 0 44 44"><circle class="raid-cd-track" cx="22" cy="22" r="18"/><circle class="raid-cd-fill" cx="22" cy="22" r="18" pathLength="100"/></svg><span class="raid-cooldown-label"></span>';
let pointer=null,frame=0,weaponSignature='',lastPortrait='',currentSection=null;
const compact=()=>document.documentElement.dataset.touchUi==='true';
const inviteModal=$('friend-invite-modal');
const journal=arena.querySelector('.raid-journal');
journal.id='raid-journal';
const journalTab=document.createElement('button');
journalTab.type='button';journalTab.className='raid-journal-tab';journalTab.textContent='Журнал';
journalTab.setAttribute('aria-controls',journal.id);journalTab.setAttribute('aria-expanded','false');
arena.insertBefore(journalTab,journal);
const commands=document.createElement('section');
commands.className='raid-commands';commands.setAttribute('aria-label','Боевые действия');
commands.innerHTML='<div class="raid-command-buttons"><button type="button" id="raid-attack" aria-keyshortcuts="Enter Space">Атака</button><button type="button" id="raid-guard" aria-keyshortcuts="B">Блок</button><div class="raid-compact-reload"></div></div><p class="raid-command-state" aria-hidden="true"></p><span class="raid-command-announcement" role="status" aria-live="polite"></span>';
arena.append(commands);
const attackButton=$('raid-attack'),guardButton=$('raid-guard');
const reloadMount=commands.querySelector('.raid-compact-reload');
const commandState=commands.querySelector('.raid-command-state');
const commandAnnouncement=commands.querySelector('.raid-command-announcement');
function setJournalSheet(open){
 arena.classList.toggle('raid-journal-open',open);
 journalTab.setAttribute('aria-expanded',String(open));journalTab.textContent=open?'Закрыть журнал':'Журнал';
}
journalTab.addEventListener('click',event=>{
 event.stopPropagation();
 const open=!arena.classList.contains('raid-journal-open');setJournalSheet(open);
 if(open)$('raid-actions-toggle').focus({preventScroll:true});
});
commands.addEventListener('click',event=>event.stopPropagation());
attackButton.addEventListener('click',()=>{
 if(attackButton.getAttribute('aria-disabled')!=='true')performPlayerAttack();
});
guardButton.addEventListener('click',()=>{
 if(guardButton.getAttribute('aria-disabled')!=='true'&&typeof blockBossCounter==='function')blockBossCounter();
});

function visibleRaidDialog(){
 if(modal.classList.contains('hidden')||!modal.getClientRects().length)return null;
 return !inviteModal.classList.contains('hidden')&&inviteModal.getClientRects().length?inviteModal:modal;
}
function raidTabStops(dialog){
 return [...dialog.querySelectorAll('button,input,select,textarea,a[href],[tabindex]')].filter(el=>
  el.tabIndex>=0&&!el.disabled&&el.getClientRects().length&&!el.closest('[inert]'));
}
let focusedRaidDialog=null,lastRaidControl=null;
function focusRaidDialog(dialog){
 const previous=dialog===modal&&lastRaidControl&&raidTabStops(dialog).includes(lastRaidControl)?lastRaidControl:null;
 const first=previous||(dialog===modal?attackButton:$('friend-search-input'))||raidTabStops(dialog)[0]||dialog;
 first.focus({preventScroll:true});
}
function syncRaidFocus(){
 const dialog=visibleRaidDialog();
 if(dialog!==focusedRaidDialog){
  focusedRaidDialog=dialog;
  if(dialog&&!dialog.contains(document.activeElement))focusRaidDialog(dialog);
  if(!dialog)lastRaidControl=null;
 }
}
document.addEventListener('focusin',event=>{
 const dialog=visibleRaidDialog();
 if(dialog&&!dialog.contains(event.target)){focusRaidDialog(dialog);return;}
 if(dialog===modal)lastRaidControl=event.target;
},true);
document.addEventListener('keydown',event=>{
 const dialog=visibleRaidDialog();if(!dialog)return;
 if(event.key==='Escape'&&dialog===modal&&compact()&&arena.classList.contains('raid-journal-open')){
  event.preventDefault();event.stopImmediatePropagation();setJournalSheet(false);journalTab.focus({preventScroll:true});return;
 }
 if(event.key!=='Tab')return;
 event.preventDefault();event.stopImmediatePropagation();
 const stops=raidTabStops(dialog),index=stops.indexOf(document.activeElement);
 const next=index<0?(event.shiftKey?stops.at(-1):stops[0]):stops[(index+(event.shiftKey?-1:1)+stops.length)%stops.length];
 (next||dialog).focus({preventScroll:true});
},true);
const raidFocusObserver=new MutationObserver(syncRaidFocus);
for(const dialog of [modal,inviteModal])raidFocusObserver.observe(dialog,{attributes:true,attributeFilter:['class','style']});

function renderCommandState(now=Date.now()){
 const active=isBattleActive;
 const cooldown=Math.max(0,attackCooldownEndsAt-now),reload=Math.max(0,weaponReloadEndsAt-now);
 const empty=getBattleAttackProfile().capacity>0&&battleWeaponAmmo<=0;
 const defense=typeof bossCounterDefenseSnapshot==='function'?bossCounterDefenseSnapshot():null;
 const armed=Boolean(defense?.blocked),incoming=Boolean(defense?.incoming),available=Boolean(defense?.available);
 const guardDelay=Math.max(0,(defense?.readyAt||0)-now);
 const seconds=ms=>(Math.ceil(ms/100)/10).toFixed(1).replace('.',',')+' с';
 const waiting=Math.max(cooldown,reload);
 const attackState=waiting?(reload>=cooldown?'Перезарядка':'Пауза между ударами'):empty?'Магазин пуст':'Атака готова';
 const guardState=armed?'Блок поставлен':incoming?'Босс готовит удар':guardDelay?'Блок восстанавливается':'';
 const display=[attackState+(waiting?' '+seconds(waiting):''),guardState].filter(Boolean).join(' · ');
 const announcement=[attackState,guardState].filter(Boolean).join('. ');
 if(commandState.textContent!==display)commandState.textContent=display;
 if(commandAnnouncement.textContent!==announcement)commandAnnouncement.textContent=announcement;
 const attackDisabled=String(!active||waiting>0||empty),guardDisabled=String(!active||!available);
 if(attackButton.getAttribute('aria-disabled')!==attackDisabled)attackButton.setAttribute('aria-disabled',attackDisabled);
 if(guardButton.getAttribute('aria-disabled')!==guardDisabled)guardButton.setAttribute('aria-disabled',guardDisabled);
 commands.classList.toggle('raid-counter-warning',incoming&&available);
 commands.classList.toggle('raid-guard-armed',armed);
}
function toggle(section){
 currentSection=currentSection===section?null:section;
 for(const kind of ['members','actions']){
  const open=currentSection===kind,head=$('raid-'+kind+'-toggle'),panel=$(kind==='members'?'battle-raid-panel':'raid-actions-panel');
  head.setAttribute('aria-expanded',String(open));head.querySelector('[data-raid-toggle-icon]').textContent=open?'−':'+';
  panel.classList.toggle('hidden',!open);panel.closest('.raid-accordion').classList.toggle('open',open);
 }
 if(currentSection==='members')updateRaidListUI();if(currentSection==='actions')renderLog();
}
function log(text,kind='note'){
 if(!currentBattleSession)return;
 if(!Array.isArray(currentBattleSession.log))currentBattleSession.log=[];
 currentBattleSession.log.push({at:Date.now(),text:String(text).slice(0,400),kind});
 currentBattleSession.log=currentBattleSession.log.slice(-200);renderLog();
}
function renderLog(){
 const rows=(Array.isArray(currentBattleSession?.log)?currentBattleSession.log:[]).filter(r=>r&&Number.isFinite(r.at)&&typeof r.text==='string').slice(-200);
 const list=$('raid-actions-list'),nearEnd=list.parentElement.scrollHeight-list.parentElement.scrollTop-list.parentElement.clientHeight<40;
 list.innerHTML=rows.length?rows.map(row=>{const elapsed=Math.max(0,row.at-(currentBattleSession?.startedAt||row.at)),sec=Math.floor(elapsed/1000);return `<li data-kind="${['attack','counter','healing'].includes(row.kind)?row.kind:'note'}"><time>+${String(Math.floor(sec/60)).padStart(2,'0')}:${String(sec%60).padStart(2,'0')}</time><span class="raid-log-copy">${esc(row.text)}</span></li>`;}).join(''):'<li>Действий пока нет.</li>';
 journal.querySelector('.raid-journal-hint').textContent=rows.at(-1)?.text||'Действий пока нет.';
 if(nearEnd)list.parentElement.scrollTop=list.parentElement.scrollHeight;
}
function renderMembers(){
 $('raid-members-container').innerHTML=raidMembers.filter(m=>m.isPlayer||m.called).map(m=>`<article class="raid-member"><div><span class="raid-member-name">${esc(m.name)}</span><small>${m.damage} урона</small></div>${m.isPlayer?`<small>HP ${stats.hp} / ${stats.maxHp}</small><div class="raid-health-track"><div style="width:${Math.max(0,Math.min(100,stats.hp/stats.maxHp*100))}%"></div></div>`:'<small>Союзник · в бою</small>'}</article>`).join('');
}
// Crop only transparent thumbnail margins for the card; source PNGs stay intact.
function weaponThumbnail(source){
 const crops={'avatar-core/assets/weapons/knife-view-20261025/knife-view.thumb.png':[6,30,242,62,256,128],'avatar-core/assets/weapons/user-ak47-20261026/ak47-thumb.png':[0,29,319,104,320,160]};
 const c=crops[source?.split('?')[0]];
 return c?`<svg viewBox="${c.slice(0,4).join(' ')}" aria-hidden="true"><image href="${esc(source)}" width="${c[4]}" height="${c[5]}"/></svg>`:`<img src="${esc(source)}" alt="" draggable="false">`;
}
function renderWeapons(){
 const state=$('weapon-battle-state');
 const snapshot=battleWeaponSnapshot(),signature=JSON.stringify(['ranged','melee'].map(k=>{const s=snapshot?.slots[k];const i=weaponInventoryItem(s?.itemId);return [s?.itemId,i?.rarity,i?.upgradeLevel,i?.absolute];}));
 if(signature!==weaponSignature){
  weaponSignature=signature;
  if(state)arena.append(state); // Preserve the live reload control before rebuilding card markup.
  $('raid-weapon-cards').innerHTML=['ranged','melee'].map(kind=>{
   const s=snapshot?.slots[kind],item=weaponInventoryItem(s?.itemId),descriptor=PAPER_DOLL_ITEMS.find(i=>i.id===s?.descriptorId),rarity=item?.rarity||'common',source=descriptor?wardrobeItemImage(descriptor):null;
   const label=item?archiveWeaponLabel(item):kind==='ranged'?'Нет огнестрельного оружия':'Нет холодного оружия';
   return `<article class="raid-weapon-slot" data-raid-slot="${kind}"><button type="button" class="wardrobe-item-card raid-weapon-select" data-rarity="${esc(rarity)}" data-raid-weapon="${kind}" aria-pressed="${snapshot?.active===kind}" aria-label="${esc(label)}: выбрать" aria-describedby="raid-${kind}-caption"${!s?' disabled':''}><span class="wardrobe-item-image weapon-icon-frame">${source?weaponThumbnail(source):item?iconHTML(item.icon||'knife'):'—'}</span><strong class="wardrobe-item-name">${esc(label)}</strong>${s?`<span class="archive-rarity-mark"><b>${({common:'I',improved:'II',rare:'III',experimental:'IV'})[rarity]}</b><small>${esc(WEAPON_RARITIES[rarity].label)}</small></span>`:''}<span class="raid-weapon-active" aria-hidden="true">Активно</span><span class="raid-weapon-caption" id="raid-${kind}-caption"></span></button><div class="raid-cooldown hidden" aria-hidden="true">${ring}</div></article>`;
  }).join('');
  $('raid-weapon-cards').querySelectorAll('[data-raid-weapon]').forEach(b=>b.onclick=()=>selectBattleWeapon(b.dataset.raidWeapon));
 }
 for(const kind of ['ranged','melee']){
  const s=snapshot?.slots[kind],button=document.querySelector(`[data-raid-weapon="${kind}"]`),caption=button?.querySelector('.raid-weapon-caption');
  if(button)button.setAttribute('aria-pressed',String(snapshot?.active===kind));
  if(caption)caption.textContent=s?(s.profile.capacity?(s.reloadAt>Date.now()?'Перезарядка…':`Магазин ${s.ammo} / ${s.profile.capacity}`):'Ближний бой'):'Выберите в гардеробе';
 }
 const mount=compact()?reloadMount:document.querySelector(`[data-raid-slot="${battleWeaponSlot}"]`);
 if(mount&&state.parentElement!==mount)mount.append(state);
 state.style.removeProperty('left');state.classList.toggle('hidden',!compact()&&(!battleWeaponSlot||!getBattleAttackProfile().capacity));
 fitLabels();
}
function fitField(element,base,min){
 if(!element||!element.getClientRects().length)return;
 element.style.setProperty('--fit-font',base+'px');
 for(let size=base;size>min&&(element.scrollWidth>element.clientWidth+1||element.scrollHeight>element.clientHeight+1);size-=.5)element.style.setProperty('--fit-font',Math.max(min,size-.5)+'px');
}
function fitLabels(){
 const touch=compact();
 fitField($('battle-boss-name'),touch?28:19,touch?21:15);
 fitField($('b-player-name'),touch?21:16,touch?16:10.5);
 fitField($('battle-timer-display'),touch?24:15.5,touch?19:14);
 document.querySelectorAll('.raid-weapon-select .wardrobe-item-name').forEach(el=>fitField(el,touch?21:11.6,touch?17:10.1));
 fitField(document.querySelector('.raid-invite'),touch?24:16,touch?20:14);
}
function portrait(){
 const identity=JSON.stringify([paperDollState.selectedGender,paperDollState.appearance]);if(identity===lastPortrait)return;
 lastPortrait=identity;renderPaperDollAt($('raid-player-portrait'),'raid-portrait-');
}
function sync(){
 $('battle-boss-name').textContent=russianBoss();portrait();renderMembers();renderWeapons();
 for(const [kind,name] of [['small',MEDICAL_ITEMS.hp_10.name],['big',MEDICAL_ITEMS.hp_full.name]]){
  const n=inventory.find(i=>i.name===name&&i.category==='meds')?.count||0;
  $('medkit-count-'+kind).textContent=String(n);$('medkit-btn-'+kind).disabled=!isBattleActive||!n||stats.hp>=stats.maxHp;
 }
 renderCommandState();
}
const begin=beginBattleMetrics;beginBattleMetrics=function(){const result=begin.apply(this,arguments);currentBattleSession.log=[];currentSection=null;toggle(null);setJournalSheet(false);pointer=null;weaponSignature='';log('Рейд начат. '+russianBoss()+'.');return result;};
const record=recordBattleEvent;recordBattleEvent=function(id,member,delta){
 const ok=record.apply(this,arguments);if(!ok)return ok;
 if(Number.isFinite(delta.damage))log(`${member.name}: ${delta.damage?`атака −${delta.damage} HP`:'промах'}.`,'attack');
 if(delta.damageTaken)log(`${russianBoss()}: −${delta.damageTaken} HP у ${member.name}.`,'counter');
 if(delta.healing)log(`${member.name}: восстановлено ${delta.healing} HP.`,'healing');
 return ok;
};
const ui=updateBattleUI;updateBattleUI=function(){const result=ui.apply(this,arguments);sync();return result;};
updateRaidListUI=renderMembers;toggleRaidPanel=()=>toggle('members');
const attack=performPlayerAttack;performPlayerAttack=function(event){
 const before=attackCooldownEndsAt,result=attack.apply(this,arguments);
 if(attackCooldownEndsAt>before){if(event&&Number.isFinite(event.clientX)&&Number.isFinite(event.clientY))pointer={x:event.clientX,y:event.clientY};if(currentBattleSession)currentBattleSession.attackCooldownMs=Math.max(1,attackCooldownEndsAt-Date.now());}
 return result;
};
const invite=openFriendInviteModal;openFriendInviteModal=function(){const r=invite.apply(this,arguments);$('friend-invite-modal').querySelector('input')?.focus();return r;};
const selected=callSelectedFriends;callSelectedFriends=function(){const before=raidMembers.filter(m=>m.called).map(m=>m.id),r=selected.apply(this,arguments);raidMembers.filter(m=>m.called&&!before.includes(m.id)).forEach(m=>log(m.name+': присоединился к рейду.'));window.dispatchEvent(new Event('raid-weapon-state'));return r;};
const all=callAllFriends;callAllFriends=function(){const before=raidMembers.filter(m=>m.called).map(m=>m.id),r=all.apply(this,arguments);raidMembers.filter(m=>m.called&&!before.includes(m.id)).forEach(m=>log(m.name+': присоединился к рейду.'));window.dispatchEvent(new Event('raid-weapon-state'));return r;};
function paintRing(host,remaining,total,label){
 host.classList.toggle('hidden',remaining<=0);if(remaining<=0)return;
 host.querySelector('.raid-cd-fill').style.strokeDashoffset=String(100*Math.min(1,remaining/Math.max(1,total)));
 const text=host.querySelector('.raid-cooldown-label');if(text)text.textContent=label+(remaining/1000).toFixed(1);
}
function animate(){
 if(isBattleActive&&!modal.classList.contains('hidden')&&!document.hidden){
  const now=Date.now(),left=Math.max(0,raidEndsAt-now);
  renderRaidClock(left);
  if(left<=0)updateRaidTimerTick();
  const cooldown=Math.max(0,attackCooldownEndsAt-now),duration=currentBattleSession?.attackCooldownMs||getBattleAttackProfile().cooldown*1000;
  renderCommandState(now);
  for(const kind of ['ranged','melee']){
   const s=battleWeaponSlots?.[kind],reload=Math.max(0,(s?.reloadAt||0)-now),active=battleWeaponSlot===kind,remaining=Math.max(active?cooldown:0,reload),total=reload>cooldown?s?.profile.reload*1000:duration;
   const host=document.querySelector(`[data-raid-slot="${kind}"] .raid-cooldown`);if(host)paintRing(host,remaining,total,reload>cooldown?'R':'');
  }
  const remaining=Math.max(cooldown,weaponReloadEndsAt-now,0),cursor=$('raid-cursor-cooldown');paintRing(cursor,remaining,weaponReloadEndsAt-now>cooldown?getBattleAttackProfile().reload*1000:duration,'');
  cursor.classList.toggle('hidden',remaining<=0||!pointer);if(pointer){cursor.style.left=pointer.x+'px';cursor.style.top=pointer.y+'px';}
 }
 frame=requestAnimationFrame(animate);
}
arena.tabIndex=0;arena.setAttribute('aria-label','Арена: нажмите для атаки');
arena.addEventListener('pointermove',e=>{pointer={x:e.clientX,y:e.clientY};});
arena.addEventListener('pointerleave',()=>{pointer=null;});
arena.addEventListener('keydown',e=>{if(e.target===arena&&[' ','Enter'].includes(e.key)){e.preventDefault();if(!e.repeat)performPlayerAttack();}});
document.addEventListener('keydown',e=>{
 if(!isBattleActive||modal.classList.contains('hidden')||!$('friend-invite-modal').classList.contains('hidden')||e.repeat||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
 if(e.code==='Digit1'||e.code==='Digit2'){e.preventDefault();selectBattleWeapon(e.code==='Digit1'?'ranged':'melee');}
 if(e.code==='KeyR'){e.preventDefault();startWeaponReload();}
 if(e.code==='KeyB'&&typeof blockBossCounter==='function'){e.preventDefault();blockBossCounter();}
});
window.addEventListener('raid-counter-state',()=>renderCommandState());
new MutationObserver(()=>renderWeapons()).observe(document.documentElement,{attributes:true,attributeFilter:['data-touch-ui']});
window.addEventListener('pagehide',()=>cancelAnimationFrame(frame));window.addEventListener('pageshow',()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(animate);});
const textResizeObserver=new ResizeObserver(fitLabels);textResizeObserver.observe(arena);
window.PalataRaidHUD=Object.freeze({toggle,renderWeapons,sync});
sync();renderLog();frame=requestAnimationFrame(animate);document.fonts?.ready.then(fitLabels);
})();
