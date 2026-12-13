'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {test}=require('node:test');
const root=path.join(__dirname,'..');
function wardrobe(){
 const storage=new Map();
 const c=vm.createContext({inventory:[],equippedGear:{},DEFAULT_INVENTORY:[],wardrobeSession:{},window:{},document:{getElementById:()=>null,querySelector:()=>null},
  normalizeHairColor:v=>v||'original',readWeaponTransaction:()=>null,renderWardrobe(){},maleReviewedHead:i=>i,maleReviewedHairParts:(i,g,f,p)=>p,
  weaponInventoryItem:()=>null,wardrobeAppearanceIcon:()=>null,iconHTML:()=>'',
  escapeHTML:v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x])),
  safeStorageGet:key=>storage.get(key)??null,safeStorageSet:(key,value)=>{storage.set(key,value);return true;}});
 const run=s=>vm.runInContext(s,c),load=f=>run(fs.readFileSync(path.join(root,f),'utf8'));
 for(const file of ['paper-doll-data.js','pajama-data.js','underarmor-data.js','outfit-access.js','paper-doll.js','wardrobe.js','wardrobe-archive.js'])load(file);
 run('var paperDollState=loadPaperDollState({});');
 return {run,storage,json:s=>JSON.parse(run('JSON.stringify('+s+')'))};
}
test('legacy access keeps every previously free colorway piece and the existing patient starter',()=>{
 const g=wardrobe();
 assert.equal(g.run('paperDollState.patientLoadout.upperBody'),'patient-tunic');
 for(const id of ['patient-pajama-top','patient-pajama-pants','patient-pajama-slippers','gear-olive-sneakers',...['slate','sand','burgundy'].flatMap(c=>['shirt','pants','sneakers'].map(p=>`gear-${c}-${p}`))]){
  assert.equal(g.run(`isPaperDollItemOwned(PAPER_DOLL_ITEMS.find(i=>i.id===${JSON.stringify(id)}))`),true,id);
 }
 assert.equal(g.run('PalataOutfitAccess.sets().length'),8);assert.equal(g.storage.size,0);
});
test('new profile locks override catalog defaults while blue pieces remain independently equipable',()=>{
 const g=wardrobe();g.run('var outfitProfile=PalataOutfitAccess.normalize();PalataOutfitAccess.setProfileReader(()=>outfitProfile);');
 const before=g.run('JSON.stringify(paperDollState)');
 for(const color of ['slate','sand','burgundy']){
  const id=`gear-${color}-shirt`;assert.equal(g.run(`PAPER_DOLL_ITEMS.find(i=>i.id==='${id}').availableByDefault`),true);
  assert.equal(g.run(`equipPaperDollItem('upperBody','${id}')`),false,id);
 }
 assert.equal(g.run('JSON.stringify(paperDollState)'),before);
 for(const [slot,id]of[['upperBody','patient-pajama-top'],['pants','patient-pajama-pants'],['footwear','patient-pajama-slippers']])assert.equal(g.run(`equipPaperDollItem('${slot}','${id}')`),true);
 assert.equal(g.run("equipPaperDollItem('pants',null)"),true);assert.equal(g.run("selectedPaperDollItem('upperBody').id"),'patient-pajama-top');assert.equal(g.run("selectedPaperDollItem('footwear').id"),'patient-pajama-slippers');
});
test('one durable set entitlement permits independent pieces in both genders and views without equipping other pieces',()=>{
 for(const gender of ['male','female']){
  const g=wardrobe();g.run(`var outfitProfile=PalataOutfitAccess.normalize();PalataOutfitAccess.setProfileReader(()=>outfitProfile);paperDollState.selectedGender='${gender}';outfitProfile=PalataOutfitAccess.grant(outfitProfile,'slate','first-equipment-issue');`);
  for(const view of ['patient','combat']){
   g.run(`paperDollState.activeViewMode='${view}'`);
   for(const [slot,part]of[['upperBody','shirt'],['pants','pants'],['footwear','sneakers']])assert.equal(g.run(`equipPaperDollItem('${slot}','gear-slate-${part}')`),true);
   assert.equal(g.run("equipPaperDollItem('upperBody',null)"),true);assert.equal(g.run("selectedPaperDollItem('pants').id"),'gear-slate-pants');assert.equal(g.run("selectedPaperDollItem('footwear').id"),'gear-slate-sneakers');
   assert.equal(g.run("equipPaperDollItem('upperBody','gear-sand-shirt')"),false);
  }
  const before=g.run('JSON.stringify(paperDollState)');g.run('savePaperDollState()');assert.equal(g.run('JSON.stringify(loadPaperDollState({}))'),before);
 }
});
test('locked cards remain inspectable and show a set state and source instead of inventory ownership',()=>{
 const g=wardrobe();g.run("var outfitProfile=PalataOutfitAccess.normalize();PalataOutfitAccess.setProfileReader(()=>outfitProfile);wardrobeSlot='upperBody';wardrobeCategory='clothes';");
 assert.equal(g.run("wardrobeVisibleItems().some(i=>i.id==='gear-sand-shirt')"),true);assert.equal(g.run("selectWardrobeItem('gear-sand-shirt')"),true);
 const html=g.run("wardrobeItemCard(PAPER_DOLL_ITEMS.find(i=>i.id==='gear-sand-shirt'))");assert.match(html,/data-outfit-state="locked"/);assert.match(html,/Комплект не відкрито/);assert.doesNotMatch(html,/НЕТ В ИНВЕНТАРЕ/);
 assert.match(g.run("wardrobeOutfitSourceMarkup(PAPER_DOLL_ITEMS.find(i=>i.id==='gear-sand-shirt'))"),/Степана/);
 assert.equal(g.run('applyWardrobeItemAction()'),false);assert.equal(g.storage.size,0);
});
test('all eight source entries render without adding missing wearable IDs or writing profile state',()=>{
 const g=wardrobe();g.run("var outfitProfile=PalataOutfitAccess.normalize();PalataOutfitAccess.setProfileReader(()=>outfitProfile);wardrobeSlot='upperBody';wardrobeOutfitSourcesOpen=true;var catalogBefore=JSON.stringify(PAPER_DOLL_ITEMS);var sourcePanel={dataset:{},classList:{remove(){}},setAttribute(){},removeAttribute(){},querySelector(){return {addEventListener(){}}},innerHTML:''};");
 assert.equal(g.run('renderWardrobeOutfitSourcesDetail(sourcePanel)'),true);const html=g.run('sourcePanel.innerHTML');assert.equal((html.match(/<li data-outfit-set=/g)||[]).length,8);assert.match(html,/data-outfit-state="missing"/);assert.match(html,/data-outfit-set="olive" data-outfit-state="locked"/);assert.match(html,/data-outfit-set="burgundy" data-outfit-state="locked"/);assert.match(html,/білизняній/);assert.match(html,/909 → 906/);assert.match(html,/Степана/);assert.match(html,/Клари в Трипі/);assert.match(html,/Шкода \+5 після множників/);
 assert.equal(g.run('JSON.stringify(PAPER_DOLL_ITEMS)'),g.run('catalogBefore'));assert.equal(g.storage.size,0);
});
test('floor nine rewards unlock only approved pieces and reject repeat grants',()=>{
 const g=wardrobe();
 g.run('var outfitProfile=PalataOutfitAccess.normalize();PalataOutfitAccess.setProfileReader(()=>outfitProfile);');
 assert.equal(g.run("PalataOutfitAccess.grant(outfitProfile,'olive','floor09-duo')"),null);
 assert.equal(g.run("PalataOutfitAccess.grant(outfitProfile,'burgundy','floor09-support')"),null);
 g.run("outfitProfile=PalataOutfitAccess.grant(outfitProfile,'olive','floor09-support')");
 assert.equal(g.run("PalataOutfitAccess.item('gear-olive-sneakers').available"),true);
 assert.equal(g.run("PalataOutfitAccess.item('gear-olive-shirt')"),null);
 assert.equal(g.run("PalataOutfitAccess.item('gear-olive-pants')"),null);
 assert.equal(g.run("PalataOutfitAccess.item('gear-burgundy-shirt').available"),false);
 assert.equal(g.run("PalataOutfitAccess.grant(outfitProfile,'burgundy','floor09-duo')"),null);
 g.run("outfitProfile=PalataOutfitAccess.normalize({unlocked:['burgundy','olive']})");
 for(const id of ['shirt','pants','sneakers']){
  assert.equal(g.run(`PalataOutfitAccess.item('gear-burgundy-${id}').available`),true);
 }
 assert.equal(g.run("PalataOutfitAccess.grant(outfitProfile,'burgundy','floor09-duo')"),null);
});
