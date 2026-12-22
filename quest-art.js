/* Exact supplied originals for floor 10 scenes, arenas and dossier cards. */
(function(root){
'use strict';
const actors={nurse:'Клара',doctor:'Дежурный врач'};
function resolve(room,mode,stairsOpen=false){
 if(room==='stairs'){
  const landing=mode==='trip'?(stairsOpen?'trip-open':'trip-closed'):'patient';
  return {background:'assets/quest-scenes/stairs-'+landing+'.webp',paired:true};
 }
 if(room==='quartermaster')return {background:'assets/quest-living/quartermaster-trip-storeroom.webp?v=ca3a92ed06c4',paired:true};
 if(room==='procedure'&&mode==='patient')return{background:'assets/quest-scenes/rounds/procedure-cabinet.webp',paired:true};
 if(room==='linen')return{background:mode==='patient'?'assets/quest-scenes/rounds/linen-cabinet.webp':'assets/quest-scenes/linen.webp',paired:true};
 if(room==='B'&&mode==='patient')return{background:'assets/quest-scenes/B-patient.webp?v=2',paired:true};
 if(room==='ward406')return{background:'assets/quest-world/ward406-'+(mode==='trip'?'trip':'patient')+'.webp',paired:true};
 if(room==='gym')return{background:'assets/rehabilitation/'+(mode==='trip'?'trip':'patient')+'.png',paired:true};
 if(Object.hasOwn(actors,room)){
  const base='assets/floor10-approved/'+room+'/',state=mode==='trip'?'Trip':'Normal';
  return {background:base+'Background_'+state+'.png',sprite:base+'Sprite_'+state+'.png',portrait:base+'Dossier_'+state+'.png',paired:true};
 }
 const paired=['collector','procedure'].includes(room);
 return {background:'assets/quest-scenes/'+room+(paired&&mode==='patient'?'-patient-pilot':'')+'.webp',paired};
}
function renderPerson(host,room,mode){
 if(!Object.hasOwn(actors,room))return;
 const image=document.createElement('img');
 image.className='quest-npc quest-npc-'+room+' quest-npc-'+mode;
 image.src=resolve(room,mode).sprite;
 image.alt=actors[room]+' · '+(mode==='trip'?'Трип':'Пациент');
 image.draggable=false;
 if(room!=='nurse'||mode!=='patient'){host.append(image);return;}

 // The floor projections and the shoes share the sprite's native 2:3 frame.
 const figure=document.createElement('div');
 figure.className='medpoint-figure';
 figure.style.setProperty('--silhouette','url("'+image.src+'")');
 const decoration=name=>{
  const element=document.createElement('div');
  element.className='medpoint-'+name;
  element.setAttribute('aria-hidden','true');
  return element;
 };
 figure.append(image);
 host.append(figure);

 // Never paint a detached shadow or a pool of light on an unloaded background.
 const background=host.querySelector('.scene-painting');
 Promise.all([background.decode(),image.decode()]).then(()=>{
  if(!host.isConnected)return;
  figure.prepend(decoration('cast'),decoration('contact'));
  host.append(decoration('light'));
 },()=>{}); // A missing image does not block room controls.
}
function renderPortrait(host,room,mode){if(!Object.hasOwn(actors,room))return;const card=document.createElement('details');card.className='quest-npc-portrait';const heading=document.createElement('summary');heading.textContent='Портрет · '+actors[room];const image=document.createElement('img');image.src=resolve(room,mode).portrait;image.alt=actors[room]+' · портрет '+(mode==='trip'?'Трипа':'Пациента');card.append(heading,image);host.append(card);}
function configureBosses(bosses){for(const room of Object.keys(actors)){const art=resolve(room,'trip');Object.assign(bosses[room],{sprite:art.sprite,bg:art.background,avatar:art.portrait});bosses[room].dossier={...bosses[room].dossier,cardImg:art.portrait};}}
root.PalataFloorArt=Object.freeze({resolve,renderPerson,renderPortrait,configureBosses});
})(typeof window==='object'?window:globalThis);
