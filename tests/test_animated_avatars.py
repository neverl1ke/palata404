"""Real game integration: poses, inventory art, saved outfits and rendering races."""
import hashlib,json,unittest
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit
from tests import test_game as support
from tests.asset_history import (approved_current_hash, approved_female_arms_integration_html,
                                 female_proportions_before_bytes, female_proportions_revision)
from tests.female_pose_reference import canonical_female_melee_reference
ROOT=Path(__file__).resolve().parents[1]

def female_reference_frames(page, times, historical=False):
    """Full approved posed PNG through the independently instantiated surface.

    Keep original phase receipts reproducible with their immutable source while
    comparing every current runtime pixel against the newly approved PNG.
    """
    import base64,io
    from PIL import Image
    path='avatar-core/approved/female/Approved20261103/arms-rifle.png'
    source=('data:image/png;base64,'+base64.b64encode(female_proportions_before_bytes(path)).decode()
            if historical else path+'?v='+female_proportions_revision()['runtime'][path]['sha256'][:12])
    frames=page.evaluate('''async([source,times])=>{
        const {BreathingSurface,breathAt}=await import('./avatar-core/approved/female-scene.mjs');
        const image=new Image();image.src=source;await image.decode();
        const surface=new BreathingSurface(),frames=[];
        try{for(const time of times){
            const output=document.createElement('canvas');output.width=1200;output.height=1672;
            const breath=breathAt(time,{amplitude:1,cycleMs:4000});
            output.getContext('2d').drawImage(breath===0?image:surface.draw(image,breath),0,0);
            frames.push(output.toDataURL().split(',')[1]);
        }}finally{surface.dispose()}
        return frames;
    }''',[source,times])
    return [Image.open(io.BytesIO(base64.b64decode(frame))).convert('RGBA') for frame in frames]
class AnimatedAvatarTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls): support.GameTests.setUpClass.__func__(cls)
    @classmethod
    def tearDownClass(cls): support.GameTests.tearDownClass.__func__(cls)
    setUp=support.GameTests.setUp
    tearDown=support.GameTests.tearDown
    load=support.GameTests.load
    def ready(self,pose):
        self.page.wait_for_function('''p=>['character-paperdoll','wardrobe-paperdoll'].every(id=>{const h=document.getElementById(id),s=window.avatarCoreGamePreview?.instances.get(h);return h.dataset.avatarCoreReady==='true'&&s?.engine.pose===p&&!s.running})''',arg=pose)
    def test_exact_sources_and_base_registration(self):
        manifest=json.loads((ROOT/'review/approved-avatar-packages-20261102/integration-manifest.json').read_text())
        revision=json.loads((ROOT/'review/female-arms-approved-20261103/integration-manifest.json').read_text())
        for entry in manifest['exact_files']+revision['exact_files']:
            if entry['path'] == 'index.html':
                self.assertEqual(hashlib.sha256(approved_female_arms_integration_html()).hexdigest(),entry['sha256'])
            else:
                self.assertEqual(hashlib.sha256((ROOT/entry['path']).read_bytes()).hexdigest(),approved_current_hash(entry['path'],entry['sha256']),entry['path'])
        class Scripts(HTMLParser):
            def __init__(self, html):
                super().__init__();self.scripts=[];self.feed(html)
            def handle_starttag(self, tag, attrs):
                attrs=dict(attrs)
                if tag=='script' and 'src' in attrs:
                    self.scripts.append((urlsplit(attrs['src']).path,attrs.get('type'),'defer' in attrs))
        original=Scripts(approved_female_arms_integration_html().decode()).scripts
        current=Scripts((ROOT/'index.html').read_text()).scripts
        # New feature scripts are allowed, but every original loader must remain
        # present exactly once, with its module/defer semantics and ordering.
        positions=[]
        for script in original:
            if script[0]=='/js/telegram-web-app.js':
                # The current entry deliberately defers this network SDK; all
                # local avatar loaders retain their original module semantics.
                script=(script[0],script[1],True)
            self.assertEqual(current.count(script),1,script)
            positions.append(current.index(script))
        self.assertEqual(positions,sorted(positions))
        for gender in ['male','female']:
            rig=json.loads((ROOT/f'avatar-core/approved/{gender}/resources.json').read_text())['json'][f'rigs/{gender}_rig.json']
            path=f'base_{gender}.png'
            self.assertEqual(hashlib.sha256((ROOT/path).read_bytes()).hexdigest(),approved_current_hash(path,rig['source_sha256']))
    def test_poses_breathing_cosmetics_and_saved_weapons(self):
        self.load();self.page.evaluate('openCustomization();setPaperDollView("combat");equipPaperDollItem("upperBody",null)')
        for gender,face,hair in [('male','face-male-new-neutral','hair-m6-mullet'),('female','face-ginger-soft','hair-bob')]:
            self.page.evaluate('([g,f,h])=>{setGender(g);equipPaperDollItem("face",f);equipPaperDollItem("hair",h);setHairColor("white")}',[gender,face,hair])
            for weapon,pose in [(None,'idle'),('gear-aks','rifle')]:
                self.page.evaluate('w=>equipPaperDollItem("weapon",w)',weapon);self.ready(pose)
                evidence=self.page.evaluate('''()=>{const s=avatarCoreGamePreview.instances.get(document.getElementById('wardrobe-paperdoll')),e=s.engine;e.pause();e.setOptions({transitionMs:0});e.time=0;e.render();const first=e.canvas.toDataURL();e.advance(1000);return {moving:first!==e.canvas.toDataURL(),gender:e.gender,face:e.appearance.layers.some(l=>l.slot==='face'),hair:e.appearance.layers.filter(l=>l.slot==='hair').length,hidden:[...s.host.querySelectorAll('.char-layer')].every(i=>i.style.visibility==='hidden')}}''')
                self.assertTrue(evidence['moving']);self.assertTrue(evidence['face']);self.assertGreater(evidence['hair'],0);self.assertTrue(evidence['hidden']);self.assertEqual(evidence['gender'],gender)
                self.page.locator('.wardrobe-stage').screenshot(path=str(ROOT/'test-results'/f'animated-{gender}-{pose}.png'))
                self.page.evaluate('avatarCoreGamePreview.refresh()')
        self.page.evaluate('equipPaperDollItem("weapon","gear-knife")');self.ready('melee')
        self.assertTrue(self.page.evaluate('selectedPaperDollItem("weapon").avatarWeapon'))
        self.page.evaluate('equipPaperDollItem("weapon","gear-aks")');self.ready('rifle')
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle');self.page.evaluate('openCustomization()');self.ready('rifle')
        self.assertEqual(self.page.evaluate('selectedPaperDollItem("weapon").id'),'gear-aks')
        self.page.set_viewport_size({'width':390,'height':844});self.page.evaluate('selectWardrobeCategory("weapons");selectWardrobeSlot("weapon")');self.ready('rifle')
        for weapon in ['gear-knife','gear-aks']:
            self.assertTrue(self.page.locator(f'[data-wardrobe-card="{weapon}"] .weapon-icon-frame img:not(.game-icon)').is_visible())
            # Approved rarity cards enlarge the art to 150% of its mount and
            # deliberately allow overhang. Verify that contract, not the old
            # clipped inventory-thumbnail box.
            self.assertTrue(self.page.locator(f'[data-wardrobe-card="{weapon}"] .weapon-icon-frame img:not(.game-icon)').evaluate('''i=>{
                const frame=i.parentElement, box=i.getBoundingClientRect(), artStyle=getComputedStyle(i), mountStyle=getComputedStyle(frame);
                const innerHeight=frame.clientHeight-(artStyle.position==='absolute'?0:parseFloat(mountStyle.paddingTop)+parseFloat(mountStyle.paddingBottom));
                const card=i.closest('[data-wardrobe-card]').getBoundingClientRect();
                return i.complete&&i.naturalWidth>0&&i.naturalHeight>0&&
                    artStyle.objectFit==='contain'&&mountStyle.overflow==='visible'&&
                    Math.abs(box.height/innerHeight-1.5)<.03&&box.width>0&&
                    box.left>=card.left-1&&box.right<=card.right+1&&box.bottom>card.top&&box.top<card.bottom;
            }'''))
        self.page.screenshot(path=str(ROOT/'test-results/animated-weapons-mobile.png'))
        self.assertTrue(self.page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'))
        self.page.evaluate('setPaperDollView("patient")')
        self.page.wait_for_function('document.getElementById("wardrobe-paperdoll").dataset.avatarCoreBlocked==="clothing"')
        self.assertEqual(self.page.evaluate('selectedPaperDollItem("upperBody").id'),'patient-tunic')
        self.assertEqual(self.page.locator('#wardrobe-layer-upper-body-front').evaluate('(i)=>getComputedStyle(i).visibility'),'visible')
        self.page.evaluate('setPaperDollView("combat");equipPaperDollItem("weapon",null)');self.ready('idle')
        self.page.emulate_media(reduced_motion='reduce');self.page.wait_for_function('avatarCoreGamePreview.instances.get(document.getElementById("wardrobe-paperdoll")).engine.paused')
    def test_game_canvas_matches_approved_reference_frames(self):
        import io
        import numpy as np
        from PIL import Image
        review=ROOT/'review/approved-avatar-packages-20261102'
        self.load();self.page.evaluate('openCustomization();setPaperDollView("combat");equipPaperDollItem("upperBody",null);equipPaperDollItem("face",null);equipPaperDollItem("hair","hair-none");setHairColor("original")')
        for gender in ['male','female']:
            current_review=ROOT/'review/female-arms-approved-20261103' if gender=='female' else review
            self.page.evaluate('g=>setGender(g)',gender)
            for weapon,pose in [(None,'idle'),('gear-aks','rifle')]:
                self.page.evaluate('w=>equipPaperDollItem("weapon",w)',weapon);self.ready(pose)
                # Probe the unchanged approved body without the independently normalized native head.
                self.page.evaluate("async()=>{const e=avatarCoreGamePreview.instances.get(document.getElementById('wardrobe-paperdoll')).engine;e.setOptions({amplitude:1,cycleMs:4000});await e.setAppearance({layers:[],crown:null,bodyMask:null})}")
                actual=self.page.evaluate("""()=>{const e=avatarCoreGamePreview.instances.get(document.getElementById('wardrobe-paperdoll')).engine;e.pause();e.time=0;e.render();return e.canvas.toDataURL().split(',')[1]}""")
                import base64
                image=Image.open(io.BytesIO(base64.b64decode(actual))).convert('RGBA')
                expected_path=current_review/f'female-{"rifle" if weapon else "no-weapon"}-0.png' if gender=='female' else review/f'{gender}-approved-{"rifle" if weapon else "no-weapon"}.png'
                historical=Image.open(expected_path).convert('RGBA')
                expected=historical
                if not weapon:
                    # Compare the approved neutral PNG after the same Canvas
                    # premultiplication; hidden RGB in a source PNG is not visible art.
                    rest=self.page.evaluate('''async([g,w,h])=>{const i=new Image();i.src='base_'+g+'.png';await i.decode();const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(i,0,0);return c.toDataURL().split(',')[1]}''',[gender,image.width,image.height])
                    expected=Image.open(io.BytesIO(base64.b64decode(rest))).convert('RGBA')
                    if gender=='female':
                        source='data:image/png;base64,'+base64.b64encode(female_proportions_before_bytes('base_female.png')).decode()
                        rest=self.page.evaluate('''async([source,w,h])=>{const image=new Image();image.src=source;await image.decode();const output=document.createElement('canvas');output.width=w;output.height=h;output.getContext('2d').drawImage(image,0,0);return output.toDataURL().split(',')[1]}''',[source,image.width,image.height])
                        historical=Image.open(io.BytesIO(base64.b64decode(rest))).convert('RGBA')
                elif gender=='female':
                    expected=female_reference_frames(self.page,[0])[0]
                if gender=='female':
                    self.assertTrue(np.array_equal(np.array(image)[:712],np.array(historical)[:712]),'Approved female upper anatomy/grips changed')
                self.assertTrue(np.array_equal(np.array(image),np.array(expected)),f'{gender} {pose} differs from uploaded Lab')
                phase_path=current_review/'render-proof.json' if gender=='female' else review/'archive-renderer-equivalence.json'
                phases=json.loads(phase_path.read_text())['phases']
                applicable=[p for p in phases if weapon and p['gender']==gender and p['weapon']==bool(weapon)]
                current_frames=female_reference_frames(self.page,[p['time_ms'] for p in applicable]) if gender=='female' and applicable else []
                historical_frames=female_reference_frames(self.page,[p['time_ms'] for p in applicable],historical=True) if gender=='female' and applicable else []
                for index,phase in enumerate(applicable):
                    raw=self.page.evaluate("""t=>{const e=avatarCoreGamePreview.instances.get(document.getElementById('wardrobe-paperdoll')).engine;e.pause();e.time=t;e.render();return e.canvas.toDataURL().split(',')[1]}""",phase['time_ms'])
                    rgba=Image.open(io.BytesIO(base64.b64decode(raw))).convert('RGBA')
                    if gender=='female':
                        self.assertEqual(hashlib.sha256(historical_frames[index].tobytes()).hexdigest(),phase['rgba_sha256'],f"Archived female reference at {phase['time_ms']}ms")
                        self.assertTrue(np.array_equal(np.array(rgba),np.array(current_frames[index])),f"Canonical full female rifle at {phase['time_ms']}ms")
                        # Breathing can move boundary pixels by <2px. Keep four
                        # source rows clear of the authorized lower-body edit.
                        self.assertTrue(np.array_equal(np.array(rgba)[:708],np.array(historical_frames[index])[:708]),'Approved upper-body breathing/grips changed')
                    else:
                        self.assertEqual(hashlib.sha256(rgba.tobytes()).hexdigest(),phase['rgba_sha256'],f"{gender} {pose} at {phase['time_ms']}ms")
                # Viewport fitting is exercised by responsive wardrobe tests.
                # Native reference pixels must not depend on a390px DOM canvas
                # box: authored rifle artwork deliberately extends past941px.
    def test_native_female_head_and_hair_match_static_registered_preview(self):
        import base64,io
        import numpy as np
        from PIL import Image
        self.load();self.page.evaluate('openCustomization();setGender("female");setPaperDollView("combat");equipPaperDollItem("upperBody",null);equipPaperDollItem("face",null);equipPaperDollItem("hair","hair-none");equipPaperDollItem("weapon",null)');self.ready('idle')
        raw=self.page.evaluate("""()=>{const e=avatarCoreGamePreview.instances.get(document.getElementById('wardrobe-paperdoll')).engine;e.pause();e.time=0;e.render();return e.canvas.toDataURL().split(',')[1]}""")
        frame=Image.open(io.BytesIO(base64.b64decode(raw))).convert('RGBA');bg=Image.new('RGBA',frame.size,'#f7f4eb');bg.alpha_composite(frame)
        self.page.evaluate("""()=>{const h=document.createElement('div');h.id='native-female-sync';Object.assign(h.style,{position:'fixed',left:0,top:0,width:'941px',height:'1672px',background:'#f7f4eb',zIndex:2147483647});document.body.append(h);renderPaperDollAt(h,'native-sync-')}""")
        self.page.wait_for_function("()=>[...document.querySelectorAll('#native-female-sync img[src]')].every(i=>i.complete&&i.naturalWidth>0&&!i.classList.contains('hidden'))")
        static=Image.open(io.BytesIO(self.page.screenshot(clip={'x':350,'y':0,'width':241,'height':260}))).convert('RGB');actual=bg.crop((350,0,591,260)).convert('RGB')
        error=np.abs(np.array(actual).astype(float)-np.array(static));self.assertLess(error.mean(),.5);self.assertLessEqual(error.max(),2)
        self.assertIsNone(self.page.evaluate('paperDollState.appearance.face'));self.page.locator('#native-female-sync').evaluate('e=>e.remove()')
        self.page.evaluate('equipPaperDollItem("hair","hair-textured-short");setHairColor("blue")');self.ready('idle')
        self.assertTrue(self.page.evaluate("""async()=>{const part=paperDollItemLayers(selectedPaperDollItem('hair'),'female').find(p=>p.id==='front')||selectedPaperDollItem('hair');const fit=femaleHairFitFor('female',null,selectedPaperDollItem('hair').id,part.placementByGender.female);const expected=await fittedFemaleHairSource(part.genderVariants.female,'blue',part.colorReference,fit);const e=avatarCoreGamePreview.instances.get(document.getElementById('wardrobe-paperdoll')).engine;return e.appearance.layers.some(l=>l.slot==='hair'&&l.source===expected)}"""))

    def test_complete_canonical_lower_body_is_identical_in_idle_melee_and_rifle(self):
        import base64,io
        import numpy as np
        from PIL import Image
        before=np.array(Image.open(io.BytesIO(female_proportions_before_bytes('base_female.png'))).convert('RGBA'))
        canonical=np.array(Image.open(ROOT/'base_female.png').convert('RGBA'))
        changed=np.any(before!=canonical,axis=2)
        self.assertFalse(changed[:712].any())
        self.assertGreater(int(changed.sum()),200000)
        self.load();self.page.evaluate('openCustomization();setGender("female");setPaperDollView("combat");equipPaperDollItem("upperBody",null);equipPaperDollItem("face",null);equipPaperDollItem("hair","hair-none")')
        source='base_female.png?v='+female_proportions_revision()['runtime']['base_female.png']['sha256'][:8]
        raw=self.page.evaluate('''async source=>{const image=new Image();image.src=source;await image.decode();const output=document.createElement('canvas');output.width=1200;output.height=1672;output.getContext('2d').drawImage(image,0,0);return output.toDataURL().split(',')[1]}''',source)
        expected=np.array(Image.open(io.BytesIO(base64.b64decode(raw))).convert('RGBA'))
        melee_expected=np.array(canonical_female_melee_reference(self.page))
        for weapon,pose in [(None,'idle'),('gear-knife','melee'),('gear-aks','rifle')]:
            with self.subTest(pose=pose):
                self.page.evaluate('w=>equipPaperDollItem("weapon",w)',weapon);self.ready(pose)
                raw=self.page.evaluate('''async()=>{const e=avatarCoreGamePreview.instances.get(document.getElementById('wardrobe-paperdoll')).engine;e.pause();await e.setAppearance({layers:[],crown:null,bodyMask:null});e.time=0;e.render();return e.canvas.toDataURL().split(',')[1]}''')
                actual=np.array(Image.open(io.BytesIO(base64.b64decode(raw))).convert('RGBA'))
                posed=melee_expected if pose=='melee' else expected
                self.assertTrue(np.array_equal(actual[:,:941][changed],posed[:,:941][changed]),pose+' does not contain the entire canonical anatomy/heel patch with its authored weapon foreground')

    def test_stash_art_and_rapid_changes(self):
        self.load();self.page.evaluate('openInventory()')
        self.page.wait_for_function('''()=>[...document.querySelectorAll('#stash-items .weapon-icon-frame img')].length===5&&[...document.querySelectorAll('#stash-items .weapon-icon-frame img')].every(i=>i.complete&&i.naturalWidth>0)''')
        self.page.evaluate('openCustomization();setPaperDollView("combat");equipPaperDollItem("upperBody",null);for(let i=0;i<8;i++){setGender(i%2?"male":"female");equipPaperDollItem("weapon",i%2?"gear-knife":"gear-aks")}setGender("female");equipPaperDollItem("weapon","gear-aks")');self.ready('rifle')
        self.assertTrue(self.page.evaluate('''()=>[...avatarCoreGamePreview.instances.values()].every(s=>s.engine.gender==='female'&&s.host.querySelectorAll('canvas').length===1)'''))
        self.page.evaluate('equipPaperDollItem("weapon",null)');self.ready('idle')

    def test_stronger_faster_breathing_for_both_genders(self):
        self.load();self.page.evaluate('openCustomization();setPaperDollView("combat");equipPaperDollItem("upperBody",null)')
        for gender in ['male','female']:
            self.page.evaluate('g=>setGender(g)',gender)
            for weapon,pose in [(None,'idle'),('gear-aks','rifle')]:
                self.page.evaluate('w=>equipPaperDollItem("weapon",w)',weapon);self.ready(pose)
                result=self.page.evaluate("""async()=>{
                    const e=avatarCoreGamePreview.instances.get(document.getElementById('wardrobe-paperdoll')).engine;
                    e.pause(); const defaults={amplitude:e.options.amplitude,cycleMs:e.options.cycleMs};
                    const frame=(time,opts)=>{e.setOptions(opts);e.time=time;e.render();return new Uint8ClampedArray(e.canvas.getContext('2d').getImageData(0,0,e.width,1672).data)};
                    const rest=frame(0,defaults),peak=frame(900,defaults),closed=frame(3600,defaults);
                    const samePhase=frame(1000,{amplitude:1.25,cycleMs:4000}),oldPeak=frame(1000,{amplitude:1,cycleMs:4000});
                    const error=(a,b)=>a.reduce((n,v,i)=>n+Math.abs(v-b[i]),0)/a.length;
                    const female=await import('./avatar-core/approved/female-scene.mjs?v=breathing-20261104');
                    const amplitudeRatio=female.breathAt(900,defaults)/female.breathAt(1000);
                    e.setOptions(defaults);
                    return {defaults,moving:error(rest,peak),closure:error(rest,closed),samePhase:error(peak,samePhase),stronger:error(peak,oldPeak),amplitudeRatio};
                }""")
                self.assertEqual(result['defaults'],{'amplitude':1.25,'cycleMs':3600})
                self.assertGreater(result['moving'],0);self.assertGreater(result['stronger'],0)
                self.assertLess(result['closure'],.01);self.assertLess(result['samePhase'],.01)
                self.assertAlmostEqual(result['amplitudeRatio'],1.25)
            self.page.evaluate('setPaperDollView("patient")')
            self.page.wait_for_function('document.getElementById("wardrobe-paperdoll").classList.contains("avatar-clothed-breathing")')
            self.assertEqual(self.page.locator('#wardrobe-paperdoll').evaluate('(e)=>getComputedStyle(e).animationDuration'),'3.6s')
            self.page.evaluate('setPaperDollView("combat");equipPaperDollItem("upperBody",null)')
        self.page.emulate_media(reduced_motion='reduce')
        self.page.wait_for_function('avatarCoreGamePreview.instances.get(document.getElementById("wardrobe-paperdoll")).engine.paused')

    def test_mosin_preserves_the_registered_clothes_and_lower_body(self):
        self.load()
        results = self.page.evaluate("""async () => {
            const {ApprovedAvatar} = await import('./avatar-core/approved/avatar.mjs');
            const {PoseClothing} = await import('./avatar-core/pajamas.mjs');
            const {refineMosinElbows} = await import('./avatar-core/mosin-sleeves.mjs');
            const clothing = ['gear-slate-shirt', 'gear-slate-pants', 'gear-slate-sneakers']
                .map(id => PAPER_DOLL_ITEMS.find(item => item.id === id));
            const absolute = path => new URL(path, document.baseURI).href;
            const same = (first, second) => first.every((value, index) => value === second[index]);
            const pixels = (canvas, firstRow, rows) => canvas.getContext('2d')
                .getImageData(0, firstRow, 941, rows).data;
            const checks = {};
            for (const gender of ['male', 'female']) {
                const engine = await ApprovedAvatar.create(document.createElement('canvas'), {gender});
                const output = document.createElement('canvas');
                output.width = 1200; output.height = 1672;
                engine.options.breathing = false;
                let stock, sniper;
                try {
                    const sleeveArt = new Image();
                    sleeveArt.src = absolute(clothing[0].poseClothingByGender[gender].rifle);
                    await sleeveArt.decode();
                    const sleeve = document.createElement('canvas');
                    sleeve.width = 941; sleeve.height = 1672;
                    const sleeveContext = sleeve.getContext('2d');
                    sleeveContext.drawImage(sleeveArt, 0, 0);
                    const original = pixels(sleeve, 0, 1672);
                    refineMosinElbows(sleeveContext, gender);
                    const repaired = pixels(sleeve, 0, 1672);
                    const elbowContourPreserved = original.every((value, index) =>
                        index % 4 !== 3 || value === repaired[index]);
                    const clothChangedOnlyAtElbows = !same(original, repaired) &&
                        original.every((value, index) => {
                            const y = Math.floor(index / (941 * 4));
                            return (y >= 448 && y < 656) || value === repaired[index];
                        });

                    await engine.equipWeaponItem('gear-aks');
                    stock = await PoseClothing.create(engine, {gender, clothing}, absolute);
                    await engine.equipWeaponItem('gear-mosin');
                    sniper = await PoseClothing.create(engine, {gender, clothing}, absolute);
                    const belowWeapon = canvas => pixels(canvas, 930, 742);
                    const legPixels = belowWeapon(sniper.neutral);
                    const bodyPixels = pixels(sniper.neutral, 275, 565);
                    const lowerStable = [0,900,1800,2700,3600].every(time => {
                        sniper.draw(output, time, {amplitude:1.25, cycleMs:3600});
                        return same(legPixels, belowWeapon(output));
                    });
                    sniper.draw(output, 900, {amplitude:1.25, cycleMs:3600});
                    const upperMoves = !same(bodyPixels, pixels(output, 275, 565));
                    sniper.draw(output, 3600, {amplitude:1.25, cycleMs:3600});
                    checks[gender] = {
                        sameLowerBody: same(belowWeapon(stock.neutral), legPixels),
                        lowerStable, upperMoves, elbowContourPreserved, clothChangedOnlyAtElbows,
                        sameSeamsAtCycleEnd: same(bodyPixels, pixels(output, 275, 565)),
                    };
                } finally {
                    stock?.dispose(); sniper?.dispose(); engine.destroy();
                }
            }
            return checks;
        }""")
        for gender, checks in results.items():
            with self.subTest(gender=gender):
                self.assertEqual(checks, {
                    'sameLowerBody': True, 'lowerStable': True, 'upperMoves': True,
                    'sameSeamsAtCycleEnd': True, 'elbowContourPreserved': True,
                    'clothChangedOnlyAtElbows': True,
                })
