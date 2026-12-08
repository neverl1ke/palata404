'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {createHash}=require('node:crypto');
const {test}=require('node:test');
const root=path.join(__dirname,'..');
const colors=['slate','sand','burgundy'];
const expected=['gear-olive-sneakers',...colors.flatMap(color=>['shirt','pants','sneakers'].map(part=>`gear-${color}-${part}`))];
function wardrobe(){
 const storage=new Map();
 const context=vm.createContext({inventory:[],equippedGear:{},wardrobeSession:{},normalizeHairColor:v=>v||'original',renderWardrobe(){},window:{},document:{getElementById:()=>null},readWeaponTransaction:()=>null,safeStorageGet:key=>storage.get(key)??null,safeStorageSet:(key,value)=>{storage.set(key,value);return true;}});
 const run=code=>vm.runInContext(code,context),load=file=>run(fs.readFileSync(path.join(root,file),'utf8'));
 load('paper-doll-data.js');load('pajama-data.js');const before=JSON.parse(run('JSON.stringify(PAPER_DOLL_ITEMS)'));load('underarmor-data.js');load('paper-doll.js');run('var paperDollState=normalizePaperDollState(null);');
 return {run,storage,before,items:JSON.parse(run('JSON.stringify(PAPER_DOLL_ITEMS)'))};
}
test('wardrobe-only registration preserves every previous item and adds no inventory, armor, helmet or progression route',()=>{
 const g=wardrobe();assert.deepEqual(g.items.slice(0,g.before.length),g.before);
 const added=g.items.slice(g.before.length);assert.deepEqual(added.map(i=>i.id),expected);assert.equal(new Set(g.items.map(i=>i.id)).size,g.items.length);
 for(const i of added){
  assert.equal(i.availableByDefault,true);assert.equal(i.poseAwareClothing,true);assert.ok(['upperBody','pants','footwear'].includes(i.slot));assert.deepEqual(i.genders,['male','female']);assert.deepEqual(i.placement,{x:0,y:0,width:941,height:1672});
  for(const key of ['inventoryName','inventoryCategory','starterForPatient','damage','armorBonus','criticalBonus','price','merchant'])assert.equal(Object.hasOwn(i,key),false,`${i.id}:${key}`);
  for(const gender of i.genders){assert.deepEqual(Object.keys(i.poseClothingByGender[gender]),['idle','melee','rifle']);assert.equal(i.genderVariants[gender],i.poseClothingByGender[gender].idle);}
 }
});
test('shirts, trousers and footwear remain independent and persist in both loadouts and genders',()=>{
 for(const color of colors)for(const gender of ['male','female']){
  const g=wardrobe();g.run(`paperDollState.selectedGender=${JSON.stringify(gender)}`);
  for(const view of ['patient','combat']){
   g.run(`setPaperDollView(${JSON.stringify(view)})`);
   for(const [slot,part]of [['upperBody','shirt'],['pants','pants'],['footwear','sneakers']])assert.equal(g.run(`equipPaperDollItem(${JSON.stringify(slot)},${JSON.stringify(`gear-${color}-${part}`)})`),true);
   assert.equal(g.run('equipPaperDollItem("upperBody",null)'),true);assert.equal(g.run('selectedPaperDollItem("pants").id'),`gear-${color}-pants`);assert.equal(g.run('selectedPaperDollItem("footwear").id'),`gear-${color}-sneakers`);
   assert.equal(g.run(`equipPaperDollItem("upperBody",${JSON.stringify(`gear-${color}-shirt`)})`),true);assert.equal(g.run('equipPaperDollItem("pants",null)'),true);assert.equal(g.run('selectedPaperDollItem("upperBody").id'),`gear-${color}-shirt`);
  }
  const before=g.run('JSON.stringify(paperDollState)');assert.equal(g.run('savePaperDollState()'),true);assert.equal(g.run('JSON.stringify(loadPaperDollState({}))'),before);assert.equal(g.storage.size,1);
 }
});
test('pose art, exact alpha ownership and footwear masks resolve to existing native files with current content pins',()=>{
 const g=wardrobe(),added=g.items.slice(g.before.length);
 const refs=new Set();const walk=v=>{if(typeof v==='string'&&v.startsWith('assets/'))refs.add(v);else if(v&&typeof v==='object')Object.values(v).forEach(walk);};added.forEach(walk);
 for(const ref of refs){const [file,query]=ref.split('?'),bytes=fs.readFileSync(path.join(root,file)),pin=new URLSearchParams(query).get('v');assert.match(pin,/^[a-f0-9]{12}$/);assert.ok(createHash('sha256').update(bytes).digest('hex').startsWith(pin),ref);if(file.endsWith('.png')){assert.equal(bytes.readUInt32BE(16),941,ref);assert.equal(bytes.readUInt32BE(20),1672,ref);}}
 for(const color of colors){const top=added.find(i=>i.id===`gear-${color}-shirt`),shoes=added.find(i=>i.id===`gear-${color}-sneakers`);assert.deepEqual(Object.keys(top.poseClothingSleeveOwnerMaskByGender),['male']);assert.deepEqual(Object.keys(top.poseClothingSleeveOwnerMaskByGender.male),['rifle']);assert.ok(shoes.poseClothingMaskByGender.male.idle.includes('/colorways/male-footwear-mask.png?'));assert.ok(shoes.poseClothingMaskByGender.female.idle.includes('/olive/female/mask-footwear.png?'));}
 assert.ok(added.find(i=>i.id==='gear-olive-sneakers').poseClothingMaskByGender.male.idle.includes('/olive/male/mask-footwear.png?'));
});
