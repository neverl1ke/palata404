/* Approved bed artwork shares the exact room registration and masks.
   Progress is owned by the quest model; no artwork can complete an operation. */
(function(){
'use strict';
const NS='http://www.w3.org/2000/svg';let sequence=0;
const interactionArt='assets/quest-bed-interaction/';
const warmedCloseups=new Set();
function enabled(){return art().approved===true;}
function geometry(){
 const g=window.PalataQuestBedGeometry;
 return (g?.source?.width??g?.width)===1536&&(g?.source?.height??g?.height)===1024&&g.crop&&g.masks?.sheet&&g.masks?.pillowcase?g:null;
}
function art(){return window.PalataQuestBedArtCandidates||{};}
function svgNode(tag,attributes){const e=document.createElementNS(NS,tag);for(const[key,value]of Object.entries(attributes||{}))e.setAttribute(key,String(value));return e;}
function shape(part,g){const mask=g.masks[part];return typeof mask==='string'?mask:mask?.path;}
function remaining(placed){return ['sheet','pillowcase'].filter(id=>!(placed||[]).includes(id));}
function build(options,base){
 const g=geometry();if(!enabled()||!g||(options.mode&&options.mode!=='patient'))return null;
 const source=options.source||'assets/quest-world/ward406-patient.webp',width=g.source?.width??g.width,height=g.source?.height??g.height,crop=options.crop?g.crop:{x:0,y:0,width,height};
 const svg=svgNode('svg',{viewBox:[crop.x,crop.y,crop.width,crop.height].join(' '),preserveAspectRatio:base?'xMidYMid meet':'none'});
 svg.classList.add(base?'quest-bed-closeup-art':'quest-bed-room-layer');svg.style.setProperty('--bed-crop-aspect',crop.width+'/'+crop.height);svg.dataset.bedArtApproved='true';svg.dataset.bedPreparation=options.preparationStarted?'started':'not-started';svg.dataset.bedPlaced=(options.placed||[]).join(',');
 if(base){svg.setAttribute('role','img');svg.setAttribute('aria-label',options.preparationStarted?'Кровать 406 · размещено '+(options.placed||[]).length+' из 2 вещей':'Кровать 406 до начала смены белья');svg.append(svgNode('image',{href:source,width,height}));}else svg.setAttribute('aria-hidden','true');
 const unplaced=options.preparationStarted?remaining(options.placed):[],candidates=art();
 if(unplaced.length){
  const defs=svgNode('defs');svg.append(defs);
  for(const part of unplaced){const path=shape(part,g),bare=candidates.bareByPiece?.[part]||candidates.barePatient;if(!path||!bare)continue;const id='quest-bed-piece-mask-'+(++sequence)+'-'+part,clip=svgNode('clipPath',{id,clipPathUnits:'userSpaceOnUse'});clip.append(svgNode('path',{d:path,'fill-rule':g.fillRule||'evenodd','clip-rule':g.fillRule||'evenodd'}));defs.append(clip);const image=svgNode('image',{href:bare,width,height,'clip-path':'url(#'+id+')'});image.dataset.bedBarePiece=part;image.addEventListener('error',()=>{svg.dataset.bedArtUnavailable='true';image.remove();},{once:true});svg.append(image);}
 }
 return svg;
}
function create(options={}){return build(options,true);}
function createRoomLayer(options={}){if(!options.preparationStarted||!remaining(options.placed).length)return null;return build({...options,crop:false},false);}
function placementStyle(part){
 const g=geometry(),z=g?.zones?.[part],c=g?.crop;if(!z||!c)return null;
 return {left:((z.x-c.x)/c.width*100)+'%',top:((z.y-c.y)/c.height*100)+'%',width:(z.width/c.width*100)+'%',height:(z.height/c.height*100)+'%'};
}
function pendingStyle(part){const g=geometry(),z=g?.pending?.[part];if(!z)return null;return {left:(z.x/1536*100)+'%',top:(z.y/1024*100)+'%',width:(z.width/1536*100)+'%',height:(z.height/1024*100)+'%'};}
function createPiece(type,condition){
 if(!enabled()||!['sheet','pillowcase'].includes(type)||condition&&!/clean|чист/.test(String(condition)))return null;
 const source=art().pieces?.[type];if(!source)return null;
 const image=document.createElement('img');image.src=source;image.alt='';image.className='workbench-object-illustration quest-bed-piece-art';image.dataset.bedArtApproved='true';image.dataset.linenPiece=type;image.decoding='async';return image;
}
function interactionImage(name,width,height,alt){
 const image=document.createElement('img');
 image.src=interactionArt+name+'.webp';image.width=width;image.height=height;
 image.alt=alt;image.decoding='async';image.draggable=false;return image;
}
const together='assets/quest-scenes/rounds/with-klara.webp';
function prepare(section,board,operation){
 // The live ward already paints both linen masks. The controls float above
 // that exact camera, so there is no second, cropped room over the bed.
 const scene=document.querySelector('#quest-location-screen .painted-room');
 if(!scene)return;
 if(board.revision===3){
  const legacy=createRoomLayer({mode:'patient',preparationStarted:true,placed:board.placed});
  if(legacy)scene.append(legacy);
 }
 if(operation==='startBedPreparation')scene.classList.add('k2-just-stripped');
 if(operation==='fitLinen'&&board.placed.includes('pillowcase')&&matchMedia('(prefers-reduced-motion:no-preference)').matches){
  const before=createRoomLayer({mode:'patient',preparationStarted:true,placed:['sheet']});
  if(before){
   before.classList.add('k2-pillow-transition');
   before.addEventListener('animationend',()=>before.remove(),{once:true});
   scene.append(before);
  }
 }
 if(section.dataset.bedStep==='sheet'){
  const image=new Image();
  image.src=together;
  image.decode().catch(()=>{});
 }
}
function showMadeBed(scene,board){
 // Called only after a successful, journalled placement. Leaving or reloading
 // during this visual beat never replays an action or changes a saved step.
 const finishesWithSheet=!board.placed.includes('sheet');
 if(finishesWithSheet){
  const moment=document.createElement('div');
  moment.className='k2-together';
  const image=new Image();
  image.src=together;
  image.alt='Клара підхоплює дальній край простирадла. Ви заправляєте ліжко разом.';
  const speech=document.createElement('p');
  speech.textContent='Клара  ·  «Тримай свій край. Я з цього боку… Ось так!»';
  moment.append(image,speech);
  moment.addEventListener('animationend',e=>{if(e.target===moment)moment.remove();});
  scene.append(moment);
 }
 const home=document.createElement('p');
 home.className='k2-made';
 home.setAttribute('role','status');
 home.tabIndex=-1;
 home.textContent='Постіль змінено. Повернись до Клари на пост.';
 scene.append(home);
 home.focus({preventScroll:true});
}
function createObservation({repeat,fields}){
 let phase='closed';
 if(fields.length){
  const hem=fields.find(field=>field.id==='hem')?.value;
  const stitch=fields.find(field=>field.id==='stitch')?.value;
  if(hem==='Ровный'&&stitch==='Целый')phase=repeat?'smooth':'raised';
  else if(repeat&&hem==='Смят у края'&&stitch==='Целый')phase='creased';
  else if(repeat&&hem==='Смят у края'&&stitch==='Видна разошедшаяся строчка')phase='open';
  else return null;
 }
 const figure=document.createElement('figure');
 figure.className='quest-bed-observation';
 figure.tabIndex=-1;figure.setAttribute('role','group');
 figure.setAttribute('aria-label','Край простыни · крупный план');
 const image=interactionImage('d3-'+(repeat?'trip':'patient')+'-'+phase,458,304,
  fields.length?'Поднятый край простыни: видны внутренний подгиб, шов и матрас':'Свободный край простыни до осмотра');
 image.decoding='sync';
 if(!fields.length){
  const related=repeat?['trip-smooth','trip-creased','trip-open']:['patient-raised'];
  for(const name of related){
   if(warmedCloseups.has(name))continue;
   warmedCloseups.add(name);
   interactionImage('d3-'+name,458,304,'').decode().catch(()=>warmedCloseups.delete(name));
  }
 }
 figure.append(image);return figure;
}
window.PalataQuestBedView=Object.freeze({enabled,reviewEnabled:enabled,create,createRoomLayer,placementStyle,pendingStyle,createPiece,prepare,showMadeBed,createObservation});
})();
