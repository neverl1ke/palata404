const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const source=name=>fs.readFileSync(path.join(root,name),'utf8');
function wardrobe(){
 const c=vm.createContext({inventory:[],equippedGear:{},window:{},normalizeHairColor:v=>v||'original',
  document:{getElementById:()=>null,createElement:()=>({style:{clipPath:''}})},
  readWeaponTransaction:()=>null,renderWardrobe(){},applyPaperDollCrownMask(){},maleReviewedHead:item=>item,maleHairReviewFor:()=>null,maleReviewedHairParts:(item,gender,face,parts)=>parts,
  safeStorageGet:()=>null,safeStorageSet:()=>true});
 const run=s=>vm.runInContext(s,c);
 for(const name of ['paper-doll-data.js','pajama-data.js','olive-equipment-data.js','paper-doll.js'])run(source(name));
 run('var wardrobeSession={},wardrobeHiddenSlots=new Set(),paperDollState=normalizePaperDollState(null); applyPaperDollCrownMask=()=>{}; paperDollRenderedFace=()=>null;');
 return {run,json:s=>JSON.parse(run('JSON.stringify('+s+')'))};
}
test('sneakers are independently available in both loadouts and survive ID normalization',()=>{
 const g=wardrobe();
 for(const mode of ['patient','combat']){
  g.run(`paperDollState.activeViewMode='${mode}'`);
  assert.equal(g.run("equipPaperDollItem('footwear','gear-olive-sneakers')"),true);
  assert.equal(g.run("selectedPaperDollItem('footwear').id"),'gear-olive-sneakers');
  const state=g.json('normalizePaperDollState(paperDollState)');
  assert.equal(state[mode==='patient'?'patientLoadout':'combatLoadout'].footwear,'gear-olive-sneakers');
  assert.equal(state[mode==='patient'?'patientLoadout':'combatLoadout'].pants,null);
  assert.equal(g.run("equipPaperDollItem('footwear',null)"),true);
  assert.equal(g.run("selectedPaperDollItem('footwear')"),undefined);
 }
});
test('cosmetic helmets are not inventory grants and preserve the original helmet descriptor',()=>{
 const g=wardrobe();
 const old=g.json("PAPER_DOLL_ITEMS.find(i=>i.id==='gear-helmet')");
 assert.equal(old.image,null);assert.equal(old.inventoryCategory,'helmet');
 for(const n of [3,4,5,6,7]){
  const item=g.json(`PAPER_DOLL_ITEMS.find(i=>i.id==='gear-helmet-br${n}')`);
  assert.equal(item.availableByDefault,true);assert.equal(item.headwearKind,'helmet');assert.equal(item.coversHair,true);
  if([3,6].includes(n)){
   assert.equal(item.inventoryCategory,'helmet');
   assert.equal(item.inventoryName,`Шолом БР-${n}`);
   assert.equal(item.allowPatientAppearance,true);
  }else{
   assert.equal(Object.hasOwn(item,'inventoryCategory'),false);
   assert.equal(Object.hasOwn(item,'inventoryName'),false);
  }
  for(const field of ['armorBonus','damage','starterForPatient'])assert.equal(Object.hasOwn(item,field),false,field);
  for(const mode of ['patient','combat']){
   g.run(`paperDollState.activeViewMode='${mode}'`);
   assert.equal(g.run(`equipPaperDollItem('headwear','${item.id}')`),true);
   const state=g.json('normalizePaperDollState(paperDollState)');
   assert.equal(state[mode==='patient'?'patientLoadout':'combatLoadout'].headwear,item.id);
   assert.equal(g.run('inventory.length'),0);
   assert.equal(g.run("equipPaperDollItem('headwear',null)"),true);
  }
 }
});
test('native headwear hide and removal restore saved hair without changing the main preview',()=>{
 const g=wardrobe();
 const module=source('avatar-core/game-preview.mjs');
 g.run(module.slice(module.indexOf('function snapshot('),module.indexOf('function present(')));
 g.run("var isPoseClothing=item=>item?.poseAwareClothing===true;");
 for(const gender of ['male','female']){
  g.run(`paperDollState.selectedGender='${gender}';paperDollState.appearance.hair=PAPER_DOLL_ITEMS.find(i=>i.slot==='hair'&&i.id!=='hair-none'&&paperDollItemSupportsGender(i)).id`);
  const hair=g.run('paperDollState.appearance.hair');
  g.run("equipPaperDollItem('headwear','gear-helmet-br6')");
  assert.equal(g.run('snapshot(true).hair'),null);
  g.run("wardrobeHiddenSlots.add('headwear')");
  assert.equal(g.run('snapshot(true).headwear'),null);
  assert.equal(g.run('snapshot(true).hair.id'),hair);
  assert.equal(g.run('snapshot(false).headwear.id'),'gear-helmet-br6');
  assert.equal(g.run('snapshot(false).hair'),null);
  g.run("wardrobeHiddenSlots.clear();equipPaperDollItem('headwear',null)");
  assert.equal(g.run('snapshot(true).hair.id'),hair);
  assert.equal(g.run('paperDollState.appearance.hair'),hair);
 }
});
test('helmet and ordinary headwear archive rails do not duplicate one another',()=>{
 const g=wardrobe();
 const code=source('wardrobe.js');
 g.run(code.slice(code.indexOf('function wardrobeVisibleItems()'),code.indexOf('function selectWardrobeCategory(')));
 const archive=source('wardrobe-archive.js');g.run(archive.slice(0,archive.indexOf('const ARCHIVE_SLOT_LABELS')));
 g.run("wardrobeSlot='headwear';wardrobeVirtualSlot='helmet'");
 assert.deepEqual(g.json('wardrobeVisibleItems().map(i=>i.id).sort()'),['gear-helmet-br3','gear-helmet-br4','gear-helmet-br5','gear-helmet-br6','gear-helmet-br7']);
 g.run("wardrobeVirtualSlot='cap'");
 assert.ok(g.json('wardrobeVisibleItems().map(i=>i.id)').every(id=>!id.startsWith('gear-helmet')));
});
test('footwear explicitly references both genders and all three approved poses',()=>{
 const g=wardrobe(),item=g.json("PAPER_DOLL_ITEMS.find(i=>i.id==='gear-olive-sneakers')");
 assert.equal(item.renderOrder,0.5);assert.deepEqual(item.placement,{x:0,y:0,width:941,height:1672});
 for(const gender of ['male','female'])for(const pose of ['idle','melee','rifle']){
  assert.equal(item.poseClothingByGender[gender][pose],item.genderVariants[gender]);
  assert.match(item.poseClothingMaskByGender[gender][pose],new RegExp('/'+gender+'/mask-footwear.png'));
 }
});
test('registered vest appearances use the combat armor slot without granting equipment',()=>{
 const g=wardrobe();
 for(const level of [2,3,5]){
  const id='gear-br'+level,item=g.json(`PAPER_DOLL_ITEMS.find(i=>i.id==='${id}')`);
  const original=g.json("PAPER_DOLL_ITEMS.find(i=>i.id==='gear-br1')");
  assert.equal(item.poseClothingArmOwner,level===5?original.poseClothingArmOwner:`br${level}-reviewed-20261205`);
  assert.deepEqual(item.poseClothingArmSupportByGender,item.poseClothingByGender);
  assert.equal(item.inventoryCategory,'armor');
  assert.equal(item.inventoryName,`Бронежилет БР-${level}`);
  assert.equal(item.availableByDefault,true);
  g.run("paperDollState.activeViewMode='patient'");
  assert.equal(g.run(`equipPaperDollItem('armor','${id}')`),false);
  g.run("paperDollState.activeViewMode='combat'");
  assert.equal(g.run(`equipPaperDollItem('armor','${id}')`),true);
  const saved=g.json('normalizePaperDollState(paperDollState)');
  assert.equal(saved.combatLoadout.armor,id);
  assert.equal(saved.patientLoadout.armor,null);
  assert.equal(g.run('inventory.length'),0);
  assert.equal(g.run("equipPaperDollItem('armor',null)"),true);
 }
});
test('BR2 and BR3 each use their reviewed static arm masks under bare, pajama, and legacy tops',()=>{
 const g=wardrobe();
 g.run("paperDollState.activeViewMode='combat'");
 for(const level of [2,3])for(const gender of ['male','female']){
  g.run(`paperDollState.selectedGender='${gender}'; equipPaperDollItem('armor','gear-br${level}')`);
  for(const [top,kind] of [[null,'bare'],['patient-pajama-top','shirt'],['patient-tunic','bare']]){
   assert.equal(g.run(`equipPaperDollItem('upperBody',${JSON.stringify(top)})`),true);
   const masks=g.json(`paperDollGarmentKeepMasksAt('',selectedPaperDollItem('armor'),'${gender}')`);
   assert.equal(masks.length,1);
   assert.match(masks[0],new RegExp(`/armor/br${level}/${gender}-idle-${kind}-keep\\.png\\?v=`));
  }
 }
});
test('covered static male hair does not request a hairstyle review for a null layer',()=>{
 let reviews=0;
 const c=vm.createContext({
  paperDollState:{selectedGender:'male',activeViewMode:'patient',appearance:{face:null}},
  wardrobeSession:{},wardrobeHiddenSlots:new Set(),
  PAPER_DOLL_FRAME:{width:941,height:1672},PAPER_DOLL_LAYER_ORDER:['hair'],PAPER_DOLL_SLOTS:{hair:{elementId:'layer-hair'}},
  selectedPaperDollItem:slot=>slot==='headwear'?{coversHair:true}:{id:'hair-reviewed'},
  paperDollHeadwearCoversHair:()=>true,paperDollItemLayers:()=>[],
  maleHairReviewFor:()=>{reviews++;throw Error('Covered hair must not request a hairstyle-specific review');},
  host:{style:{setProperty(){}},setAttribute(){},querySelectorAll:()=>[]}
 });
 const code=source('paper-doll.js');
 vm.runInContext(code.slice(code.indexOf('function renderPaperDollLayersAt('),code.indexOf('function renderPaperDoll()')),c);
 assert.doesNotThrow(()=>vm.runInContext("renderPaperDollLayersAt(host,'wardrobe-')",c));
 assert.equal(reviews,0);
});
test('the three colorways equip as separate clothing pieces and retain their poses after normalization', () => {
 const g = wardrobe();
 const pieces = [['shirt', 'upperBody'], ['pants', 'pants'], ['sneakers', 'footwear']];
 const colors = ['slate', 'sand', 'burgundy'];
 for (const mode of ['patient', 'combat']) {
  g.run(`paperDollState.activeViewMode='${mode}'`);
  for (const color of colors) {
   const loadout = mode === 'patient' ? 'patientLoadout' : 'combatLoadout';
   for (const [part, slot] of pieces) {
    const id = `gear-${color}-${part}`;
    const item = g.json(`PAPER_DOLL_ITEMS.find(item => item.id === '${id}')`);
    assert.equal(item.slot, slot);
    assert.equal(item.inventoryName, undefined);
    assert.equal(item.inventoryCategory, undefined);
    assert.equal(g.run(`equipPaperDollItem('${slot}', '${id}')`), true);
    for (const gender of ['male', 'female']) {
     const artwork = item.poseClothingByGender[gender];
     assert.deepEqual(Object.keys(artwork), ['idle', 'melee', 'rifle']);
     assert.equal(item.genderVariants[gender], artwork.idle);
     if (part === 'shirt') assert.equal(new Set(Object.values(artwork)).size, 3);
    }
   }
   assert.equal(g.run("equipPaperDollItem('pants', null)"), true);
   const saved = g.json('normalizePaperDollState(paperDollState)')[loadout];
   assert.equal(saved.upperBody, `gear-${color}-shirt`);
   assert.equal(saved.pants, null);
   assert.equal(saved.footwear, `gear-${color}-sneakers`);
  }
 }
});
test('new equipment URLs point to exact current source bytes',()=>{
 const {createHash}=require('node:crypto'),g=wardrobe();
 const items=g.json("PAPER_DOLL_ITEMS.filter(i=>['registered-20261205','approved-20261205','colorways-20261205'].includes(i.artApproval))");
 const refs=new Set();
 for(const item of items){
  Object.values(item.genderVariants).forEach(p=>refs.add(p));
  if(item.thumbnail)refs.add(item.thumbnail);
  Object.values(item.thumbnailByGender||{}).forEach(p=>refs.add(p));
  for(const variants of [item.poseClothingByGender,item.poseClothingMaskByGender,item.poseClothingForegroundMaskByGender,item.poseClothingSleeveOwnerMaskByGender,item.poseClothingStaticKeepMaskByTop]){
   for(const poses of Object.values(variants||{}))Object.values(poses).forEach(p=>refs.add(p));
  }
 }
 for(const ref of refs){
  const [file,version]=ref.split('?v=');
  assert.ok(fs.existsSync(path.join(root,file)),file);
  assert.equal(version,createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex').slice(0,12),file);
 }
});
