/* Show the room only when its current artwork, type and character can paint together. */
(function(){
'use strict';
const root=document.querySelector('.hospital-hud'),screen=document.getElementById('scene-loading');
if(!root||!screen)return;
const status=screen.querySelector('[role="status"]'),retry=screen.querySelector('button');
const failed=new Set(),images=new Map();let resolveReady,stopped=false;
const ready=new Promise(resolve=>{resolveReady=resolve;});
window.PalataSceneLoading=Object.freeze({ready,get failedAssets(){return [...failed];}});
retry.addEventListener('click',()=>location.reload());
const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
function imageReady(source){
 const url=new URL(source,document.baseURI).href;
 if(!images.has(url)){
  const image=new Image();image.decoding='async';
  const promise=new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error(url));});
  image.src=url;
  images.set(url,promise.then(()=>image.decode()).catch(error=>{failed.add(url);throw error;}));
 }
 return images.get(url);
}
function cssImages(value){
 const urls=[];for(const m of value.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/g)){
  const source=(m[1]||m[2]||m[3]||'').trim();if(source&&!source.startsWith('#'))urls.push(source);
 }return urls;
}
function activeForeground(){
 for(const id of ['nurse-battle-modal','floor09-screen','lower-screen']){
  const scene=document.getElementById(id);
  if(scene&&!scene.hidden&&!scene.classList.contains('hidden')&&getComputedStyle(scene).display!=='none')return scene;
 }
 return null;
}
function collectImages(container,sources){
 for(const image of container.querySelectorAll('img'))if(!image.closest('.character-paperdoll')&&image.getAttribute('src'))sources.add(image.currentSrc||image.src);
 for(const element of [container,...container.querySelectorAll('*')]){
  if(element.closest('.character-paperdoll'))continue;
  for(const pseudo of [null,'::before','::after']){
   const style=getComputedStyle(element,pseudo);
   for(const property of ['backgroundImage','maskImage','borderImageSource'])for(const source of cssImages(style[property]))sources.add(source);
  }
 }
}
// Prepare the current landing after the ward is ready and on mode or gate
// changes. Waiting for a pointer event can leave the first touch frame blank.
function prepareDoorArt(){
 const landing=document.getElementById('floor-directory');
 if(!landing)return;
 const backdrop=new Image();
 function warm(){
  if(!landing.dataset.landing)return;
  backdrop.src=landing.dataset.landing;
  backdrop.decode().catch(()=>{}); // A later mode change can cancel this decode.
  const sources=new Set();
  collectImages(landing,sources);
  sources.delete(backdrop.src);
  for(const url of sources){
   const image=new Image();
   image.src=url;
   image.decode().catch(()=>{}); // CSS can still paint the fallback if offline.
  }
 }
 new MutationObserver(warm).observe(landing,{attributes:true,attributeFilter:['data-landing']});
 warm();
}
function roomImages(){
 const sources=new Set([
  'hud-art/hud-reference-card.webp','hud-art/patient-compact.webp','hud-art/control-heading-patch.svg',
  'hud-art/patient-paper-mask.svg','assets/ui/wardrobe/clipboard-v2/board-original.png',
  'hud-art/glass-mark-0.webp','hud-art/glass-mark-1.webp','hud-art/glass-mark-2.webp','hud-art/glass-mark-4.webp'
 ]);
 collectImages(root,sources);
 return [...sources];
}
async function characterReady(host){
 while(!stopped){
  if(activeForeground())return;
  const generation=host.paperDollGeneration;
  // A restored raid may pause the room renderer before its first frame.
  // Keep checking the visible scene rather than awaiting hidden animation.
  await Promise.race([host.paperDollReady,frame()]);
  if(activeForeground())return;
  const renderer=window.avatarCoreGamePreview?.instances.get(host);
  if(renderer?.running){await Promise.race([renderer.running,frame()]);if(renderer.running)continue;}
  if(generation===host.paperDollGeneration&&!host.hasAttribute('data-paper-loading')&&!host.hasAttribute('data-avatar-pending')){
   const painted=[...host.querySelectorAll('canvas')].some(c=>!c.hidden&&c.width&&c.height)||
    [...host.querySelectorAll('img')].some(im=>im.complete&&im.naturalWidth&&!im.classList.contains('hidden')&&getComputedStyle(im).visibility!=='hidden');
   if(painted)return;
  }
  await frame();
 }
 throw new Error('Room preparation stopped');
}
async function prepare(){
 const sources=roomImages();root.dataset.assetCount=String(sources.length);
 const artwork=Promise.allSettled(sources.map(imageReady));
 await Promise.all([artwork,document.fonts.ready,characterReady(document.getElementById('character-paperdoll')),characterReady(document.getElementById('hud-portrait'))]);
 const foreground=activeForeground();
 if(foreground){
  // Restored raids and floor plans paint over the ward and its avatar.
  const foregroundSources=new Set();collectImages(foreground,foregroundSources);
  await Promise.allSettled([...foregroundSources].map(imageReady));
 }
 if(failed.size)throw new Error('Required room artwork could not be decoded');
 if(!activeForeground()){
  window.PalataRoomShadows?.refresh();
  while(!stopped&&!activeForeground()&&(root.dataset.shadowReady!=='true'||!(Number(root.querySelector('.room-shadow-contact')?.dataset.soleSamples)>0)))await frame();
 }
 await frame();await frame();
}
async function start(){
 let timeout;
 try{
  await Promise.race([prepare(),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(new Error('Room preparation timed out')),60000);})]);
  clearTimeout(timeout);prepareDoorArt();root.dataset.assetsReady='true';root.inert=false;root.setAttribute('aria-busy','false');
  screen.classList.add('is-ready');screen.setAttribute('aria-hidden','true');
  setTimeout(()=>{screen.hidden=true;},200);resolveReady(true);window.dispatchEvent(new Event('palata-scene-ready'));
 }catch(error){
  clearTimeout(timeout);stopped=true;root.dataset.loadError='true';status.textContent='Не удалось загрузить палату.';retry.hidden=false;
  screen.querySelector('.scene-loading-line').hidden=true;resolveReady(false);
 }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
window.addEventListener('pagehide',()=>{stopped=true;});
})();
