"""Browser regressions: python3 -m unittest discover -s tests -v.

Uses an isolated local server and browser profile; external services are blocked.
Set PALATA_BROWSER_PATH to use a system Chromium instead of Playwright's browser.
"""
import functools
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import threading
import time
import unittest
from tests.quest_ui_support import load_open_ward, room as visit_room
try:
    from tests.asset_history import historical_asset
except ModuleNotFoundError:  # Capture tools import test_game directly from tests/.
    from asset_history import historical_asset
import xml.etree.ElementTree as ET
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PATIENT_TUNIC_IMAGES = {
    'male': 'assets/wardrobe/clothing/patient/patient_tunic_male.png?v=b0da3128',
    'female': 'assets/wardrobe/clothing/patient/patient_tunic_female.png?v=809fd1e8',
}


class IconAssetTests(unittest.TestCase):
    def test_asian_heads_keep_cleaned_edges_and_opaque_inner_face(self):
        integrated=json.loads((ROOT/'tests/fixtures/paper-doll-audit.json').read_text())['files']
        for gender in ['male','female']:
            digest=next(e['sha256'] for e in integrated if e['path']==f'assets/wardrobe/faces/{gender}_asian_head.png')
            path=historical_asset(f'assets/wardrobe/faces/{gender}_asian_head.png')
            self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),digest)
            with Image.open(path) as image:
                self.assertEqual(image.size,(941,1672));self.assertEqual(image.mode,'RGBA')
                alpha=image.getchannel('A');self.assertEqual(alpha.getextrema(),(0,255))
                from PIL import ImageFilter
                inner=alpha.point(lambda v:255 if v else 0).filter(ImageFilter.MinFilter(9))
                self.assertTrue(all(alpha.getpixel((x,y))==255 for y in range(40,221) for x in range(380,565) if inner.getpixel((x,y))==255),gender+' has a translucent inner head')
                for box in [(426,100,516,119),(445,174,501,197),(397,130,408,150),(538,130,548,150)]:
                    self.assertEqual(alpha.crop(box).getextrema(),(255,255),(gender,box))


    def test_individual_neck_assets_preserve_faces_and_restore_the_original_torso(self):
        from PIL import ImageChops
        manifest=json.loads((ROOT/'tests/fixtures/face-neck-transitions.json').read_text())
        self.assertEqual(len(manifest['files']),6)
        self.assertEqual(len({e['mask_sha256'] for e in manifest['files']}),6)
        for entry in manifest['files']:
            with self.subTest(kind=entry['kind'],gender=entry['gender']):
                head=Image.open(historical_asset(entry['output'])).convert('RGBA')
                mask=Image.open(historical_asset(entry['mask'])).convert('RGBA')
                self.assertEqual(head.size,(941,1672));self.assertEqual(mask.size,head.size)
                self.assertEqual(hashlib.sha256(historical_asset(entry['output']).read_bytes()).hexdigest(),entry['sha256'])
                self.assertEqual(hashlib.sha256(historical_asset(entry['mask']).read_bytes()).hexdigest(),entry['mask_sha256'])
                top=head.crop((0,0,941,entry['protected_y'])).tobytes()
                self.assertEqual(hashlib.sha256(top).hexdigest(),entry['protected_sha256'],'Upper head changed')
                detail=head.convert('RGB').crop(entry['detail_box']).tobytes()
                self.assertEqual(hashlib.sha256(detail).hexdigest(),entry['detail_sha256'])
                base=Image.open(historical_asset(f"base_{entry['gender']}.png")).convert('RGBA')
                hidden=base.copy();hidden.putalpha(ImageChops.multiply(base.getchannel('A'),mask.getchannel('A')))
                result=Image.alpha_composite(hidden,head)
                end=entry['profile']['end_y']+entry['profile']['overlap']
                self.assertIsNone(ImageChops.difference(result,base).crop((0,end,941,1672)).getbbox(),'Body below neck changed')
                self.assertIsNone(head.getchannel('A').crop((0,end,941,1672)).getbbox())
                # Rebased joins must retain at least the new body's opacity.
                for yy in range(250,288):
                    for xx in range(445,505):
                        self.assertGreaterEqual(result.getpixel((xx,yy))[3],252, 'Translucent inner neck')
                        self.assertGreaterEqual(result.getpixel((xx,yy))[3],base.getpixel((xx,yy))[3], 'New hole in inner neck')
                previous=None
                for y in range(225,273):
                    row=result.getchannel('A').crop((380,y,570,y+1)).point(lambda v:255 if v>=128 else 0).getbbox()
                    self.assertIsNotNone(row)
                    if previous:
                        self.assertLessEqual(abs(row[0]-previous[0]),3,'Abrupt left neck corner')
                        self.assertLessEqual(abs(row[2]-previous[2]),3,'Abrupt right neck corner')
                    previous=row

    def test_avatar_pack_assets_keep_shared_hair_source_and_approved_body_geometry(self):
        manifest=json.loads((ROOT/'tests/fixtures/avatar-face-hair-update.json').read_text())
        self.assertEqual(len(manifest['files']),5)
        for entry in manifest['files']:
            p=historical_asset(entry['output']);self.assertEqual(hashlib.sha256(p.read_bytes()).hexdigest(),entry['sha256'])
            with Image.open(p) as im:
                self.assertEqual(im.mode,'RGBA');self.assertEqual(im.size,(941,1672))
                self.assertEqual(im.getchannel('A').getextrema(),(0,255))
                if p.name.startswith('base_'):
                    self.assertEqual(hashlib.sha256(im.getchannel('A').tobytes()).hexdigest(),entry['integrated_alpha_sha256'])
                if 'alternative_head' in p.name:
                    self.assertIsNone(im.getchannel('A').crop((0,310,941,1672)).getbbox(),'New face includes torso/clothing')
                    self.assertEqual(im.getchannel('A').crop((440,110,510,200)).getextrema(),(255,255),'Translucent inner face')
                if p.name=='unisex_bob_bangs.png':
                    self.assertEqual(hashlib.sha256(im.getchannel('A').tobytes()).hexdigest(),entry['integrated_alpha_sha256']);self.assertEqual(entry['original_pigment'],'#704632')

    def test_hair_pack_pngs_preserve_strands_dimensions_and_real_transparency(self):
        manifest=json.loads((ROOT/'tests/fixtures/hairstyles-pack-01.json').read_text())
        self.assertEqual(len(manifest['files']),6)
        for name,expected in manifest['files'].items():
            with self.subTest(name=name):
                path=ROOT/'assets/wardrobe/hair'/name;data=path.read_bytes()
                self.assertEqual(hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest(),expected['blob'])
                with Image.open(path) as image:
                    self.assertEqual(image.format,'PNG');self.assertEqual(image.mode,'RGBA')
                    self.assertEqual(list(image.size),expected['size'])
                    alpha=image.getchannel('A');self.assertEqual(alpha.getextrema(),(0,255))
                    self.assertGreater(alpha.histogram()[0],image.width*image.height/2)
                    for x,y in [(0,0),(image.width-1,0),(0,image.height-1),(image.width-1,image.height-1)]:
                        # Cleaned outer corners must stay transparent; strand support
                        # is independently protected by the audit contract.
                        self.assertLessEqual(alpha.getpixel((x,y)),1)

    def test_hair_pack_02_preserves_four_cleaned_overlays_and_alpha(self):
        manifest=json.loads((ROOT/'tests/fixtures/hairstyles-pack-02.json').read_text())
        self.assertEqual(set(manifest['files']),{'classic_short_unisex_style_A.png','classic_short_unisex_style_B.png','male_medium_shoulder_length.png','female_medium_shoulder_length.png'})
        for name,expected in manifest['files'].items():
            with self.subTest(name=name):
                path=ROOT/'assets/wardrobe/hair'/name;data=path.read_bytes()
                self.assertEqual(hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest(),expected['blob'])
                with Image.open(path) as image:
                    self.assertEqual(image.format,'PNG');self.assertEqual(image.mode,'RGBA')
                    self.assertEqual(list(image.size),expected['size'])
                    alpha=image.getchannel('A');self.assertEqual(alpha.getextrema(),(0,255))
                    self.assertGreater(alpha.histogram()[0],image.width*image.height/2)
                    for x,y in [(0,0),(image.width-1,0),(0,image.height-1),(image.width-1,image.height-1)]:
                        self.assertLessEqual(alpha.getpixel((x,y)),1)

    def test_patient_tunic_revised_release_integrity_and_transparency(self):
        expected_blobs = {
            'male': '28343fe90d876c7d785d0093d4f34fc3a5148a36',
            'female': 'fa3fac64dac856654ec4cf9eb9da72af05f1cc21',
        }
        for gender, source in PATIENT_TUNIC_IMAGES.items():
            with self.subTest(gender=gender):
                path = ROOT / source.split('?')[0]
                data = path.read_bytes()
                blob = hashlib.sha1(f'blob {len(data)}\0'.encode() + data).hexdigest()
                self.assertEqual(blob, expected_blobs[gender])
                with Image.open(path) as image:
                    self.assertEqual(image.format, 'PNG')
                    self.assertEqual(image.size, (941, 1672))
                    self.assertEqual(image.mode, 'RGBA')
                    alpha = image.getchannel('A')
                    self.assertEqual(alpha.getextrema(), (0, 255))
                    self.assertIsNotNone(alpha.getbbox())
                    self.assertGreater(alpha.histogram()[0], image.width * image.height / 2)

    def test_approved_neckline_underlay_and_bases_keep_exact_bytes(self):
        expected = {
            'assets/wardrobe/clothing/patient/female_neckline_skin_underlay.png': '95090053becfe8b001a47e3c2f1bda8f0d5321cb',
            'base_male.png': '8f52ba52a23ea2e07569b7f00d7332b0626848da',
            'base_female.png': 'ec80fd107b3111688381c158bad813c4dc949c42',
        }
        for source, sha in expected.items():
            with self.subTest(source=source):
                data = historical_asset(source).read_bytes()
                self.assertEqual(hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest(), sha)
                with Image.open(ROOT/source) as image:
                    self.assertEqual(image.size, (941, 1672))
                    self.assertEqual(image.mode, 'RGBA')
                    self.assertEqual(image.getchannel('A').getextrema()[0], 0)

    def test_first_patient_shirt_drafts_are_real_transparent_pngs(self):
        for gender in ['male','female']:
            with self.subTest(gender=gender),Image.open(ROOT/f'assets/wardrobe/drafts/hospital_shirt_{gender}.png') as image:
                self.assertEqual(image.format,'PNG')
                self.assertEqual(image.size,(982,1602) if gender=='male' else (941,1670))
                self.assertEqual(image.mode,'RGBA')
                alpha=image.getchannel('A')
                self.assertEqual(alpha.getextrema(),(0,255))
                self.assertGreater(alpha.histogram()[0],image.width*image.height/2)
                bounds=alpha.point(lambda value:255 if value>=64 else 0).getbbox()
                self.assertGreater(bounds[1],300)
                self.assertLess(bounds[3],1250)

    def test_approved_body_pngs_have_real_alpha_and_match_the_new_frame(self):
        for name in ['base_male.png','base_female.png']:
            with self.subTest(image=name), Image.open(ROOT/name) as image:
                self.assertEqual(image.size,(941,1672))
                self.assertEqual(image.mode,'RGBA')
                alpha=image.getchannel('A')
                self.assertEqual(alpha.getextrema(),(0,255))
                histogram=alpha.histogram()
                self.assertGreater(histogram[0],image.width*image.height/2)
                self.assertGreater(sum(histogram[240:]),image.width*image.height/4)
                bounds=alpha.point(lambda value:255 if value>=64 else 0).getbbox()
                self.assertLess(abs((bounds[0]+bounds[2])/2-image.width/2),image.width*0.02)

    def test_approved_wardrobe_backgrounds_are_valid_matching_scenes(self):
        for name in ['wardrobe_background.png','wardrobe_background_v2.png']:
            with self.subTest(image=name), Image.open(ROOT/name) as image:
                self.assertEqual(image.format,'PNG')
                self.assertEqual(image.size,(1448,1086))
                self.assertIn(image.mode,['RGB','RGBA'])
                image.verify()

    def test_svg_assets_are_self_contained_and_valid(self):
        paths = sorted((ROOT / 'assets' / 'icons').glob('*.svg'))
        self.assertGreater(len(paths), 50)
        for path in paths:
            with self.subTest(icon=path.name):
                svg = ET.parse(path).getroot()
                self.assertEqual(svg.tag, '{http://www.w3.org/2000/svg}svg')
                self.assertEqual(svg.attrib['viewBox'], '0 0 64 64')
                for node in svg.iter():
                    self.assertNotIn(node.tag.split('}')[-1], ['script', 'text', 'foreignObject', 'image'])
                    self.assertFalse(any('href' in key for key in node.attrib))


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class GameTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(
            ('127.0.0.1', 0), functools.partial(QuietHandler, directory=str(ROOT)))
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = f'http://127.0.0.1:{cls.server.server_port}/'
        cls.playwright = sync_playwright().start()
        options = {'headless': True}
        if os.getenv('PALATA_BROWSER_PATH'):
            options['executable_path'] = os.environ['PALATA_BROWSER_PATH']
        cls.browser = cls.playwright.chromium.launch(**options)

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.playwright.stop()
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def setUp(self):
        self.context = self.browser.new_context(viewport={'width': 1280, 'height': 800})
        self.context.add_init_script('window.__PALATA_TEST_DIRECT__=true;Math.random=()=>0.5;')
        self.context.add_init_script("""window.expectedHairDisplaySource=async(source,color,reference)=>{
            const g=paperDollState.selectedGender,item=selectedPaperDollItem('hair');
            const part=paperDollItemLayers(item,g).find(p=>p.id==='front')||item;
            if(source===item.genderVariants?.[g]){source=part.genderVariants?.[g]||source;reference=part.colorReference;}
            const fit=source===part.genderVariants?.[g]&&typeof femaleHairFitFor==='function'?femaleHairFitFor(g,selectedPaperDollItem('face')?.id,item.id,part.placementByGender?.[g]??part.placement):null;
            return fit?fittedFemaleHairSource(source,color,reference,fit):coloredHairSource(source,color,reference);
        };""")
        self.context.route('https://**/*', lambda route: route.abort())
        self.errors = []
        self.page = self.context.new_page()
        # Playwright treats a returned Promise as truthy in its polling loop.
        # Await asynchronous image predicates before deciding that a frame is ready.
        ordinary_wait = self.page.wait_for_function
        def wait_for_condition(expression, *, arg=None, timeout=None, polling=None):
            if not isinstance(expression,str) or not expression.lstrip().startswith('async'):
                return ordinary_wait(expression,arg=arg,timeout=timeout,polling=polling)
            deadline=time.monotonic()+((30000 if timeout is None else timeout)/1000) if timeout!=0 else float('inf')
            while True:
                remaining=max(1,int((deadline-time.monotonic())*1000)) if deadline!=float('inf') else 0
                handle=self.page.evaluate_handle("""async([expression,arg,timeout])=>{const predicate=(0,eval)('('+expression+')');let timer;try{return timeout?await Promise.race([predicate(arg),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Asynchronous frame predicate timed out')),timeout)})]):await predicate(arg)}finally{clearTimeout(timer)}}""",[expression,arg,remaining])
                if handle.evaluate('value=>!!value'):return handle
                handle.dispose()
                if time.monotonic()>=deadline:
                    raise TimeoutError('Asynchronous image predicate did not become true')
                self.page.wait_for_timeout(polling if isinstance(polling,(int,float)) else 25)
        self.page.wait_for_function=wait_for_condition
        self.page.on('pageerror', lambda error: self.errors.append(str(error)))
        self.page.on('dialog', lambda dialog: dialog.accept())

    def native_head_source(self):
        # The normalized female original is a rendering-only head, not a saved face ID.
        return self.page.evaluate('paperDollState.selectedGender==="female" ? PAPER_DOLL_NATIVE_HEADS.female.genderVariants.female : null')

    def open_hair_palette(self):
        toggle=self.page.locator('[data-palette-toggle]')
        if toggle.count() and toggle.is_visible() and toggle.get_attribute('aria-expanded')=='false':toggle.click()

    def tearDown(self):
        self.context.close()
        self.assertEqual(self.errors, [], 'Unexpected browser runtime errors')

    def load(self, saves=None, query=''):
        if saves:
            self.context.add_init_script(
                'if (!sessionStorage.getItem("seeded")) {'
                f'for (const [key, value] of Object.entries({json.dumps(saves)})) '
                'localStorage.setItem(key, value);'
                'sessionStorage.setItem("seeded", "1"); }')
        self.page.goto(self.url + query, wait_until='networkidle')
        self.page.wait_for_function('document.querySelector(".hospital-hud").dataset.assetsReady==="true" && Number(getComputedStyle(document.querySelector(".hospital-hud")).opacity)>.999')
        self.assertNotEqual(self.page.locator('#player-name').inner_text(), 'Завантаження...')

    def register_face_fixtures(self):
        data=(ROOT/'paper-doll-data.js').read_text()+"\nPAPER_DOLL_ITEMS.push(...Array.from({length:6},(_,i)=>({id:`fixture-face-${i+1}`,slot:'face',name:`Approved fixture ${i+1}`,image:`face_${i+1}.png`,availableByDefault:true,placement:{x:364,y:32,width:220,height:218}})));"
        self.context.route('**/paper-doll-data.js?*',lambda route:route.fulfill(content_type='application/javascript',body=data))

    def wardrobe_action(self, item_id, action):
        action={'Обрати':'Выбрать','Обрано':'Выбрано','Надягнути':'Надеть','Зняти':'Снять'}.get(action,action)
        self.page.locator(f'[data-wardrobe-card="{item_id}"]').click()
        self.page.locator('#wardrobe-item-detail').get_by_role('button',name=action,exact=True).click()

    def state(self):
        return self.page.evaluate('({...stats})')

    def equip(self, name):
        self.assertTrue(self.page.evaluate('''name => {
            const item = inventory.find(i => i.name === name);
            const slot = item.category === 'helmet' ? 'headwear' : item.category;
            const id = item.paperDollId || PAPER_DOLL_ITEMS.find(i=>i.inventoryName===name).id;
            beginWardrobeSession();
            setPaperDollView('combat');
            const ok = equipPaperDollItem(slot, getEquippedItem(item.category) === item ? null : id);
            applyWardrobeSession();
            return ok;
        }''', name))

    def use(self, name):
        self.page.evaluate('openInventory()')
        self.page.locator('#stash-items').get_by_role('button', name=name, exact=True).click()
        self.page.locator('#item-action-btn').click()

    def go_to_trip_boss(self, boss='nurse', equipment=()):
        # Only skip the section prerequisites. Previewing a dossier must not start a raid.
        load_open_ward(self.page)
        self.page.locator('.room-trip-switch').click()
        if equipment:
            for item in equipment:
                self.equip(item)
            self.page.evaluate('closeInventory()')
        self.page.locator('#location-card-box').click()
        self.page.locator(f'.quest-map-pin[data-room="{boss}"]').click()
        self.page.wait_for_selector('#encounter-sheet[open] .encounter-start')
        self.assertFalse(self.page.evaluate('isBattleActive'))

    def test_local_resources_markup_and_event_handlers(self):
        self.load()
        duplicates = self.page.evaluate('''() => {
            const ids = [...document.querySelectorAll('[id]')].map(e => e.id);
            return ids.filter((id, index) => ids.indexOf(id) !== index);
        }''')
        self.assertEqual(duplicates, [])
        handlers = self.page.evaluate(r'''() => [...document.querySelectorAll('[onclick]')]
            .flatMap(e => [...e.getAttribute('onclick').matchAll(/\b([A-Za-z_$][\w$]*)\s*\(/g)])
            .map(m => m[1]).filter(name => !['stopPropagation'].includes(name))
            .filter(name => typeof window[name] !== 'function')''')
        self.assertEqual(handlers, [])
        for name in re.findall(r"[\w-]+\.(?:png|jpg)", '\n'.join(
                (ROOT / file).read_text() for file in ['index.html', 'style.css', 'script.js'])):
            if name == '_dossier_card.png':  # Filename is composed from the canonical boss key.
                continue
            self.assertTrue((ROOT / name).is_file(), name)
        self.assertEqual(self.page.evaluate('''() => [...document.images]
            .filter(img => img.getAttribute('src') && (!img.complete || !img.naturalWidth))
            .map(img => img.getAttribute('src'))'''), [])

    def test_corrupt_saves_and_denied_storage_do_not_break_boot(self):
        self.load({
            'palata404_stats': '{invalid', 'palata404_inventory': 'null',
            'palata404_equipped': '[]', 'palata404_friends': '{}',
            'palata404_gym': '{"exercises":null,"completedRounds":-5}',
            'palata404_progress': 'false', 'palata404_boss_kills': 'null',
            'palata404_gender': '../../missing', 'palata404_face': 'missing.png',
        })
        self.assertEqual(self.state()['hp'], 100)
        self.assertEqual(self.page.locator('#layer-body').get_attribute('src'), 'base_male.png?v=b40a31b2')
        self.page.evaluate('openInventory(); openGym(); openDossier();')
        self.context.add_init_script('''Object.defineProperty(window, 'localStorage', {
            get() { throw new DOMException('Storage unavailable', 'SecurityError'); }
        });''')
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.state()['damage'], 10)
        self.page.evaluate('openGym(); doGymExercise("squats"); updateEnergyTimer();')
        self.assertEqual(self.state()['energy'], 98)

    def test_untrusted_text_stays_text(self):
        attack = '<img src=x onerror="window.injected=true">'
        self.load({
            'palata404_nickname': attack,
            'palata404_friends': json.dumps([{'identifier': attack, 'status': attack}]),
            'palata404_inventory': json.dumps([{
                'name': attack, 'icon': attack, 'desc': attack, 'category': 'other', 'count': 1}]),
        })
        self.assertEqual(self.page.locator('#player-name').inner_text(), attack)
        self.page.evaluate('openFriends()')
        self.assertEqual(self.page.locator('#friends-list img').count(), 0)
        self.page.evaluate('openInventory(); openItemInfo(inventory[0]);')
        self.assertEqual(self.page.locator('#item-info-body img').get_attribute('src'), 'assets/icons/box.svg')
        self.assertEqual(self.page.locator('#item-info-title').inner_text(), attack)
        self.assertFalse(self.page.evaluate('Boolean(window.injected)'))

    def test_future_approved_face_survives_reload(self):
        self.register_face_fixtures()
        self.load()
        self.page.evaluate('openCustomization(); setGender("female"); equipPaperDollItem("face","fixture-face-3");')
        self.assertEqual(self.page.locator('#layer-face').get_attribute('src'), 'face_3.png')
        self.page.locator('#layer-face').wait_for(state='visible')
        self.assertTrue(self.page.locator('#layer-face').is_visible())
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.page.locator('#layer-body').get_attribute('src'), 'base_female.png?v=e2930351')
        self.assertEqual(self.page.locator('#layer-face').get_attribute('src'), 'face_3.png')

    def test_paper_doll_ui_keeps_two_loadouts_and_shared_appearance_across_reload(self):
        self.load(query='?dev=1');self.page.evaluate('openCustomization();setGender("female");selectWardrobeSlot("face")')
        before=self.page.evaluate('JSON.stringify({stats,inventory,equippedGear})')
        self.page.evaluate('setPaperDollView("patient");equipPaperDollItem("armor","gear-br1");setPaperDollView("combat");equipPaperDollItem("weapon","gear-pm")')
        self.assertEqual(self.page.evaluate('paperDollState.patientLoadout.armor'),'gear-br1')
        self.assertIsNone(self.page.evaluate('paperDollState.combatLoadout.armor'))
        self.assertEqual(self.page.evaluate('JSON.stringify({stats,inventory,equippedGear})'),before)
        self.assertTrue(self.page.evaluate('applyWardrobeSession()'))
        self.assertEqual(self.page.evaluate('stats.damage'),28)
        saved=self.page.evaluate('JSON.stringify(paperDollState)');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.page.evaluate('JSON.stringify(paperDollState)'),saved)
        self.assertEqual(self.page.evaluate('getEquippedItem("weapon").modelId'),'gear-pm')


    def assert_patient_tunic_layers(self, gender):
        source = PATIENT_TUNIC_IMAGES[gender]
        self.page.wait_for_function('''source => ['layer-upper-body-front', 'wardrobe-layer-upper-body-front'].every(id => {
            const image = document.getElementById(id);
            return image.getAttribute('src') === source && image.naturalWidth === 941
                && image.naturalHeight === 1672 && !image.classList.contains('hidden');
        })''', arg=source)
        for prefix in ['', 'wardrobe-']:
            layer = self.page.locator(f'#{prefix}layer-upper-body-front')
            layer.wait_for(state='visible')
            self.assertEqual(layer.evaluate('e=>getComputedStyle(e).objectFit'), 'contain')
            self.assertEqual(layer.evaluate('e=>getComputedStyle(e).zIndex'), '3')
            body = self.page.locator(f'#{prefix}layer-body')
            self.assertEqual(body.get_attribute('src'),
                'base_female.png?v=e2930351' if gender == 'female' else 'base_male.png?v=b40a31b2')
            self.assertEqual(body.evaluate('e=>[e.naturalWidth,e.naturalHeight]'), [941, 1672])
            for node in [body, layer]:
                self.assertEqual(node.evaluate('e=>[e.style.left,e.style.top,e.style.width,e.style.height]'), ['0%', '0%', '100%', '100%'])
            neckline = self.page.locator(f'#{prefix}layer-upper-body-neckline')
            if gender == 'female':
                self.page.wait_for_function('''id=>{const image=document.getElementById(id);return image&&image.complete
                    &&image.naturalWidth===941&&!image.classList.contains('hidden')}''',arg=prefix+'layer-upper-body-neckline')
                self.assertEqual(neckline.get_attribute('src'), 'assets/wardrobe/clothing/patient/female_neckline_skin_underlay.png?v=8a9076fa')
                self.assertEqual(neckline.evaluate('e=>getComputedStyle(e).zIndex'), '2')
            else:
                self.assertEqual(neckline.count(), 0)

    def test_patient_tunic_starter_and_independent_loadouts_survive_equip_unequip_reload(self):
        self.load()
        before = self.page.evaluate('JSON.stringify({stats,inventory,equippedGear,gameProgress})')
        self.assertEqual(self.page.evaluate('paperDollState.patientLoadout.upperBody'), 'patient-tunic')
        self.assertIsNone(self.page.evaluate('paperDollState.combatLoadout.upperBody'))
        self.page.locator('.room-cabinet-action').click()
        self.page.locator('#custom-modal').wait_for(state='visible')
        wardrobe = self.page.locator('#custom-modal')
        wardrobe.locator('[data-archive-slot="upperBody"]').click()
        card = wardrobe.locator('[data-wardrobe-card="patient-tunic"]')
        self.assertEqual(card.get_attribute('data-available'), 'true')
        self.assertEqual(card.get_attribute('data-equipped'), 'true')
        self.assertFalse(wardrobe.locator('[data-wardrobe-empty]').count())
        self.assert_patient_tunic_layers('male')
        # Inspection cannot equip, unequip, or persist any new state.
        saved = self.page.evaluate('JSON.stringify({...localStorage})')
        outfit = self.page.evaluate('JSON.stringify(paperDollState)')
        card.click()
        self.assertEqual(self.page.evaluate('JSON.stringify({...localStorage})'), saved)
        self.assertEqual(self.page.evaluate('JSON.stringify(paperDollState)'), outfit)
        self.wardrobe_action('patient-tunic', 'Зняти')
        for prefix in ['', 'wardrobe-']:
            self.assertEqual(self.page.locator(f'#{prefix}layer-upper-body-front').count(), 0)
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertIsNone(self.page.evaluate('paperDollState.patientLoadout.upperBody'))
        self.assertIsNone(self.page.evaluate('paperDollState.combatLoadout.upperBody'))
        self.page.locator('.room-cabinet-action').click()
        self.page.locator('#custom-modal').wait_for(state='visible')
        wardrobe.locator('[data-archive-slot="upperBody"]').click()
        self.wardrobe_action('patient-tunic', 'Надягнути')
        wardrobe.get_by_role('button', name='Трип', exact=True).click()
        self.assertEqual(self.page.evaluate('paperDollState.patientLoadout.upperBody'), 'patient-tunic')
        self.assertIsNone(self.page.evaluate('paperDollState.combatLoadout.upperBody'))
        self.assertEqual(self.page.locator('#wardrobe-layer-upper-body-front').count(), 0)
        self.wardrobe_action('patient-tunic', 'Надягнути')
        wardrobe.locator('[data-archive-slot="appearance"]').click()
        wardrobe.get_by_role('button', name='Женщина', exact=True).click()
        wardrobe.locator('[data-archive-slot="equipment"]').click()
        wardrobe.locator('[data-archive-slot="upperBody"]').click()
        self.assert_patient_tunic_layers('female')
        wardrobe.get_by_role('button', name='Пациент', exact=True).click()
        self.wardrobe_action('patient-tunic', 'Зняти')
        self.assertIsNone(self.page.evaluate('paperDollState.patientLoadout.upperBody'))
        self.assertEqual(self.page.evaluate('paperDollState.combatLoadout.upperBody'), 'patient-tunic')
        wardrobe.get_by_role('button', name='Трип', exact=True).click()
        self.assert_patient_tunic_layers('female')
        outfit = self.page.evaluate('JSON.stringify(paperDollState)')
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.page.evaluate('JSON.stringify(paperDollState)'), outfit)
        self.page.locator('.room-cabinet-action').click()
        self.page.locator('#custom-modal').wait_for(state='visible')
        self.assert_patient_tunic_layers('female')
        self.assertEqual(self.page.evaluate('JSON.stringify({stats,inventory,equippedGear,gameProgress})'), before)

    def test_patient_tunic_preserves_existing_explicitly_empty_outfits(self):
        self.load({'palata404_paper_doll': json.dumps({
            'schemaVersion': 2, 'selectedGender': 'female', 'activeViewMode': 'patient',
            'appearance': {'face': None, 'hair': ''}, 'patientLoadout': {}, 'combatLoadout': {},
        })})
        self.page.locator('.room-cabinet-action').click()
        self.page.locator('#custom-modal').wait_for(state='visible')
        wardrobe = self.page.locator('#custom-modal')
        wardrobe.locator('[data-archive-slot="upperBody"]').click()
        for name in ['Пациент', 'Трип']:
            wardrobe.get_by_role('button', name=name, exact=True).click()
            self.assertEqual(wardrobe.locator('[data-wardrobe-card="patient-tunic"]').get_attribute('data-equipped'), 'false')
            self.assertTrue(wardrobe.locator('#wardrobe-item-detail').get_by_role('button', name='Надеть', exact=True).is_enabled())
            for prefix in ['', 'wardrobe-']:
                self.assertEqual(self.page.locator(f'#{prefix}layer-upper-body-front').count(), 0)
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertIsNone(self.page.evaluate('paperDollState.patientLoadout.upperBody'))
        self.assertIsNone(self.page.evaluate('paperDollState.combatLoadout.upperBody'))

    def test_patient_tunic_real_catalog_fit_in_both_scenes_genders_modes_and_viewports(self):
        self.load()
        before = self.page.evaluate('JSON.stringify({stats,inventory,equippedGear,gameProgress})')
        bounds = {}
        for gender, source in PATIENT_TUNIC_IMAGES.items():
            with Image.open(ROOT / source.split('?')[0]) as image:
                bounds[gender] = image.getchannel('A').point(lambda value: 255 if value >= 64 else 0).getbbox()
        results = ROOT / 'test-results'
        results.mkdir(exist_ok=True)
        self.page.locator('.room-cabinet-action').click()
        self.page.locator('#custom-modal').wait_for(state='visible')
        wardrobe = self.page.locator('#custom-modal')
        for width, height in [(1280, 800), (1920, 1080), (390, 844), (320, 568), (844, 390)]:
            self.page.set_viewport_size({'width': width, 'height': height})
            for gender, gender_label in [('male', 'Мужчина'), ('female', 'Женщина')]:
                if wardrobe.locator('.archive-detail-close').count() and wardrobe.locator('.archive-detail-close').is_visible():wardrobe.locator('.archive-detail-close').click()
                wardrobe.locator('[data-archive-slot="appearance"]').click()
                wardrobe.get_by_role('button', name=gender_label, exact=True).click()
                wardrobe.locator('[data-archive-slot="equipment"]').click()
                wardrobe.locator('[data-archive-slot="upperBody"]').click()
                for mode, mode_label in [('patient', 'Пациент'), ('combat', 'Трип')]:
                    with self.subTest(viewport=(width, height), gender=gender, mode=mode):
                        if wardrobe.locator('.archive-detail-close').count() and wardrobe.locator('.archive-detail-close').is_visible():wardrobe.locator('.archive-detail-close').click()
                        wardrobe.get_by_role('button', name=mode_label, exact=True).click()
                        self.assertEqual(wardrobe.get_attribute('data-wardrobe-theme'), 'trip' if mode == 'combat' else 'patient')
                        self.assertEqual(wardrobe.locator('[data-wardrobe-card]').count(), 1)
                        card = wardrobe.locator('[data-wardrobe-card="patient-tunic"]')
                        self.assertEqual(card.get_attribute('data-available'), 'true')
                        self.assertEqual(card.locator('img:not(.game-icon)').get_attribute('src'), PATIENT_TUNIC_IMAGES[gender])
                        saved = self.page.evaluate('JSON.stringify({...localStorage})')
                        card.click()
                        self.assertEqual(self.page.evaluate('JSON.stringify({...localStorage})'), saved)
                        action = wardrobe.locator('[data-wardrobe-action="patient-tunic"]')
                        self.assertTrue(action.is_enabled())
                        action.scroll_into_view_if_needed()
                        box = action.bounding_box()
                        self.assertGreaterEqual(box['height'], 44)
                        self.assertGreaterEqual(box['y'], 0)
                        self.assertLessEqual(box['y'] + box['height'], height)
                        if action.inner_text() == 'Надеть':
                            action.click()
                        self.assertEqual(wardrobe.locator('[data-wardrobe-action="patient-tunic"]').inner_text(), 'Снять')
                        self.assert_patient_tunic_layers(gender)
                        self.assertEqual(card.locator('[data-paper-image-item]:visible').count(), 0)
                        self.assertEqual(wardrobe.locator('#wardrobe-item-detail [data-paper-image-item]:visible').count(), 0)
                        # Transparent source margins may extend outside a host.
                        # Project only real clothing pixels through object-fit.
                        projected = self.page.evaluate('''bounds => {
                            const box = e => { const r=e.getBoundingClientRect(); return {x:r.x,y:r.y,width:r.width,height:r.height}; };
                            return ['', 'wardrobe-'].map(prefix => {
                                const image = document.getElementById(prefix+'layer-upper-body-front');
                                const host = box(document.getElementById(prefix ? 'wardrobe-paperdoll' : 'character-paperdoll'));
                                const rect = box(image), scale = Math.min(rect.width/image.naturalWidth, rect.height/image.naturalHeight);
                                const left=rect.x+(rect.width-image.naturalWidth*scale)/2, top=rect.y+(rect.height-image.naturalHeight*scale)/2;
                                return {host, visible:{x:left+bounds[0]*scale,y:top+bounds[1]*scale,width:(bounds[2]-bounds[0])*scale,height:(bounds[3]-bounds[1])*scale}};
                            });
                        }''', bounds[gender])
                        normalized = []
                        for entry in projected:
                            host, garment = entry['host'], entry['visible']
                            self.assertGreater(host['width'], 10)
                            self.assertAlmostEqual(host['width'] / host['height'], 941 / 1672, delta=.002)
                            self.assertGreaterEqual(garment['x'], host['x'] - 1)
                            self.assertGreaterEqual(garment['y'], host['y'] - 1)
                            self.assertLessEqual(garment['x'] + garment['width'], host['x'] + host['width'] + 1)
                            self.assertLessEqual(garment['y'] + garment['height'], host['y'] + host['height'] + 1)
                            self.assertGreater(garment['width'], host['width'] * .2)
                            self.assertGreater(garment['height'], host['height'] * .15)
                            normalized.append([(garment['x']-host['x'])/host['width'], (garment['y']-host['y'])/host['height'], garment['width']/host['width'], garment['height']/host['height']])
                        for actual, expected in zip(*normalized):
                            self.assertAlmostEqual(actual, expected, delta=.005)
                        self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'), width)
                        if width in [1280, 390]:
                            name = f'patient-tunic-{mode}-{gender}-{width}x{height}'
                            self.page.screenshot(path=str(results / f'{name}-wardrobe.png'))
                            if width == 1280 and os.getenv('GITHUB_ACTIONS') == 'true':
                                preview = wardrobe.locator('.wardrobe-stage').screenshot(type='jpeg', quality=65)
                                print('PATIENT_TUNIC_PREVIEW:' + json.dumps({'name':name+'-wardrobe','jpeg':base64.b64encode(preview).decode()},separators=(',',':')),flush=True)
                            self.page.evaluate('applyWardrobeSession()');wardrobe.get_by_role('button', name='Закрыть гардероб', exact=True).click()
                            self.page.locator('#character-paperdoll').evaluate("e=>e.scrollIntoView({block:'nearest'})")
                            self.page.screenshot(path=str(results / f'{name}-main.png'))
                            if width == 1280 and os.getenv('GITHUB_ACTIONS') == 'true':
                                preview = self.page.locator('#character-paperdoll').screenshot(type='jpeg', quality=65)
                                print('PATIENT_TUNIC_PREVIEW:' + json.dumps({'name':name+'-main','jpeg':base64.b64encode(preview).decode()},separators=(',',':')),flush=True)
                            self.page.locator('.room-cabinet-action').click()
                            self.page.locator('#custom-modal').wait_for(state='visible')
        self.assertEqual(self.page.evaluate('JSON.stringify({stats,inventory,equippedGear,gameProgress})'), before)

    def test_paper_doll_layers_share_canvas_and_keep_faces_aligned_on_mobile(self):
        self.register_face_fixtures()
        self.load()
        self.assertEqual(self.page.locator('#character-paperdoll > img:not([data-paper-extra])').count(),15)
        results=ROOT/'test-results'
        results.mkdir(exist_ok=True)
        for width,height in [(1280,800),(1024,768),(768,1024),(844,390),(390,844),(320,568)]:
            with self.subTest(viewport=(width,height)):
                self.page.set_viewport_size({'width':width,'height':height})
                for gender in ['male','female']:
                    self.page.evaluate('g=>{setGender(g); equipPaperDollItem("face","fixture-face-1")}',gender)
                    self.page.wait_for_function('()=>["layer-body","layer-face"].every(id=>document.getElementById(id).naturalWidth>0&&!document.getElementById(id).classList.contains("hidden"))')
                    # Read the three boxes in one frame: responsive HUD buttons
                    # transition during orientation changes and move the scene.
                    boxes=self.page.evaluate('''() => Object.fromEntries(['character-paperdoll','layer-body','layer-face'].map(id=>{
                        const r=document.getElementById(id).getBoundingClientRect();
                        return [id,{x:r.x,y:r.y,width:r.width,height:r.height}];
                    }))''')
                    host,body,face=[boxes[id] for id in ['character-paperdoll','layer-body','layer-face']]
                    self.assertGreater(host['width'],30)
                    self.assertAlmostEqual(host['width']/host['height'],941/1672,delta=0.005)
                    for coordinate in ['x','y','width','height']:
                        self.assertAlmostEqual(body[coordinate],host[coordinate],delta=1)
                    self.assertGreaterEqual(face['x'],host['x'])
                    self.assertLessEqual(face['x']+face['width'],host['x']+host['width'])
                    self.assertLessEqual(face['y']+face['height'],host['y']+host['height']*0.2)
                    self.assertGreaterEqual(host['x'],0)
                    self.assertLessEqual(host['x']+host['width'],width)
                    expected_visible = 4 if gender == 'female' else 3
                    self.page.wait_for_function('''count=>document.querySelectorAll('#character-paperdoll img:not(.hidden)').length===count''',arg=expected_visible)
                    self.assertEqual(self.page.locator('#character-paperdoll img:not(.hidden)').count(),expected_visible)
                    self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'),width)
                    self.page.screenshot(path=str(results/f'paper-doll-{gender}-{width}x{height}.png'))
        self.page.evaluate('''() => {
            PAPER_DOLL_ITEMS.push({id:'fixture-pants',slot:'pants',name:'Fixture',availableByDefault:true,image:'base_male.png'},
                {id:'fixture-upper',slot:'upperBody',name:'Fixture',availableByDefault:true,image:'base_male.png'});
            equipPaperDollItem('pants','fixture-pants'); equipPaperDollItem('upperBody','fixture-upper');
        }''')
        self.page.wait_for_function('()=>["layer-pants","layer-upper-body"].every(id=>document.getElementById(id).naturalWidth>0)')
        body=self.page.locator('#layer-body').bounding_box()
        for layer,z in [('layer-pants',1),('layer-upper-body',3)]:
            image=self.page.locator(f'#{layer}')
            box=image.bounding_box()
            for coordinate in ['x','y','width','height']:
                self.assertAlmostEqual(box[coordinate],body[coordinate],delta=1)
            self.assertEqual(image.evaluate('e=>getComputedStyle(e).zIndex'),str(z))
        self.page.evaluate('equipPaperDollItem("pants",null); equipPaperDollItem("upperBody",null);')
        self.page.wait_for_function('document.querySelectorAll("#character-paperdoll > img:not(.hidden)").length===2');self.assertEqual(self.page.locator('#character-paperdoll > img:not(.hidden)').count(),2)

    def test_paper_doll_missing_png_falls_back_or_hides_without_broken_images(self):
        self.load()
        requests=[]
        self.context.route('**/paper-missing*.png',lambda route:(requests.append(route.request.url),route.fulfill(status=404,body='')))
        self.page.evaluate('''() => {
            PAPER_DOLL_ITEMS.push({id:'fixture-fallback',slot:'headwear',name:'Fixture',availableByDefault:true,
                genderVariants:{female:'paper-missing-female.png',male:'face_1.png'}},
                {id:'fixture-missing',slot:'weapon',name:'Fixture',availableByDefault:true,image:'paper-missing-weapon.png'});
            setGender('female'); equipPaperDollItem('headwear','fixture-fallback'); equipPaperDollItem('weapon','fixture-missing');
        }''')
        self.page.wait_for_function('()=>document.getElementById("layer-headwear").getAttribute("src")==="face_1.png"&&document.getElementById("layer-headwear").naturalWidth>0')
        self.page.wait_for_function('()=>!document.getElementById("layer-weapon").hasAttribute("src")')
        self.assertFalse(self.page.locator('#layer-weapon').is_visible())
        self.page.locator('#layer-body').wait_for(state='visible')
        count=len(requests)
        self.page.evaluate('updateCharacterLayers(); updateCharacterLayers(); openCustomization(); selectWardrobeCategory("weapons");')
        self.assertEqual(len(set(requests)),2)
        self.assertEqual(len(requests),count)
        self.assertTrue(self.page.locator('[data-wardrobe-card="fixture-missing"] [data-paper-image-item]').is_visible())
        self.assertIn('на персонаже он не отображается',self.page.locator('#wardrobe-item-detail').inner_text())
        self.assertEqual(self.page.evaluate('paperDollState.patientLoadout.weapon'),'fixture-missing')
        # A failed part must update the already open detail, even if another
        # part loaded successfully. No outfit or inventory changes on failure.
        self.page.evaluate('''()=>{
            PAPER_DOLL_ITEMS.push({id:'fixture-partial',slot:'outerwear',name:'Fixture',availableByDefault:true,
                layers:[{id:'rear',image:'base_female.png',renderOrder:-1},{id:'front',image:'paper-missing-front.png'}]});
            selectWardrobeCategory('clothes');selectWardrobeSlot('outerwear');equipPaperDollItem('outerwear','fixture-partial');
        }''')
        before=self.page.evaluate('JSON.stringify({stats,inventory,equippedGear,gameProgress,paperDollState})')
        self.page.wait_for_function('()=>document.querySelector("#wardrobe-item-detail [data-paper-graphics=partial]")')
        self.assertIn('видны только доступные части',self.page.locator('#wardrobe-item-detail').inner_text())
        self.page.locator('#wardrobe-layer-outerwear-rear').wait_for(state='visible')
        self.assertFalse(self.page.locator('#wardrobe-layer-outerwear-front').is_visible())
        self.assertEqual(self.page.evaluate('JSON.stringify({stats,inventory,equippedGear,gameProgress,paperDollState})'),before)

    def test_wide_wardrobe_keeps_preview_inside_and_scrolls_item_panel_on_mobile(self):
        self.load();self.page.evaluate('openCustomization();setPaperDollView("combat");selectWardrobeCategory("weapons")')
        for width,height in [(1680,1000),(1280,800),(844,390),(768,1024),(390,844),(320,568)]:
            self.page.set_viewport_size({'width':width,'height':height})
            self.assertTrue(self.page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'))
            self.assertTrue(self.page.locator('[data-wardrobe-category="appearance"]').is_visible())
            self.assertTrue(self.page.locator('.archive-footer').get_by_role('button',name='Применить',exact=True).is_visible())
            self.assertEqual(self.page.locator('#wardrobe-container [data-wardrobe-card]').count(),6)


    def test_wardrobe_inventory_ownership_and_old_appearance_migration(self):
        self.load({'palata404_inventory':'[]','palata404_paper_doll':json.dumps({'schemaVersion':1,'selectedGender':'female','activeViewMode':'combat',
            'patientLoadout':{'face':'face_1.png','armor':'sample-armor'},'combatLoadout':{'face':'face_5.png','weapon':'sample-weapon'}})})
        self.assertIsNone(self.page.evaluate('paperDollState.appearance.face'))
        self.assertEqual(self.page.evaluate('paperDollState.legacyFaces.patient'),'face_1.png')
        self.page.evaluate('openCustomization(); setPaperDollView("combat"); selectWardrobeCategory("weapons");')
        self.assertEqual(self.page.locator('[data-wardrobe-card][data-available="false"]').count(),3)
        self.assertTrue(self.page.locator('[data-wardrobe-action]').is_disabled())
        self.assertFalse(self.page.evaluate('equipPaperDollItem("weapon","gear-pm")'))
        self.assertEqual(self.page.evaluate('inventory.length'),0)
        self.page.evaluate('setPaperDollView("patient"); selectWardrobeCategory("appearance"); selectWardrobeSlot("face");')
        self.assertEqual(self.page.locator('#wardrobe-layer-face').get_attribute('src'),self.native_head_source())
        self.assertEqual(self.page.locator('[data-wardrobe-card]').count(),15)

    def test_wardrobe_complex_layers_update_both_views_and_clean_up_after_removal(self):
        self.load()
        self.page.evaluate('''() => {
            PAPER_DOLL_ITEMS.push({id:'complex-fixture',slot:'back',name:'Fixture',availableByDefault:true,layers:[
                {id:'rear',image:'base_male.png',renderOrder:-1},
                {id:'front',image:'face_1.png',renderOrder:12,placement:{x:364,y:32,width:220,height:218}}]});
            openCustomization(); selectWardrobeCategory('gear'); selectWardrobeSlot('back');
        }''')
        before=self.page.evaluate('JSON.stringify({stats,inventory,equippedGear,gameProgress})')
        card=self.page.locator('[data-wardrobe-card="complex-fixture"]')
        card.click()
        self.page.locator('#wardrobe-item-detail').get_by_role('button',name='Надеть',exact=True).click()
        for prefix in ['', 'wardrobe-']:
            self.page.wait_for_function('p=>["rear","front"].every(part=>document.getElementById(p+"layer-back-"+part)?.naturalWidth>0)',arg=prefix)
            self.assertEqual(self.page.locator(f'#{prefix}layer-back-rear').evaluate('e=>getComputedStyle(e).zIndex'),'-1')
            self.assertEqual(self.page.locator(f'#{prefix}layer-back-front').evaluate('e=>getComputedStyle(e).zIndex'),'12')
        card.click()
        self.page.locator('#wardrobe-item-detail').get_by_role('button',name='Снять',exact=True).click()
        for prefix in ['', 'wardrobe-']:
            self.assertEqual(self.page.locator(f'#{prefix}layer-back-rear, #{prefix}layer-back-front').count(),0)
        self.assertEqual(self.page.evaluate('JSON.stringify({stats,inventory,equippedGear,gameProgress})'),before)

    def test_approved_avatars_show_native_faces_in_both_views_and_switch_to_trip(self):
        # Layout capture freezes breathing; motion is verified in AnimatedAvatarTests.
        self.page.emulate_media(reduced_motion='reduce')
        self.load()
        self.page.evaluate('equipPaperDollItem("face",null); openCustomization();')
        before=self.page.evaluate('JSON.stringify({stats,inventory,equippedGear,gameProgress,patient:paperDollState.patientLoadout,combat:paperDollState.combatLoadout})')
        results=ROOT/'test-results'
        results.mkdir(exist_ok=True)
        for width,height in [(1280,800),(1024,768),(768,1024),(844,390),(390,844),(320,568)]:
            self.page.set_viewport_size({'width':width,'height':height})
            for gender in ['male','female']:
                with self.subTest(viewport=(width,height),gender=gender):
                    self.page.evaluate('g=>{setGender(g);openCustomization()}',gender)
                    self.page.wait_for_function('()=>["layer-body","wardrobe-layer-body"].every(id=>document.getElementById(id).naturalWidth===941&&document.getElementById(id).naturalHeight===1672)')
                    for prefix in ['', 'wardrobe-']:
                        # Both genders have identical dimensions; naturalWidth
                        # can still describe the previous PNG while src changes.
                        host_id=prefix+'paperdoll' if prefix else 'character-paperdoll'
                        if prefix:host_id='wardrobe-paperdoll'
                        self.page.wait_for_function("""id=>{const h=document.getElementById(id),c=h.querySelector('canvas');return (h.dataset.avatarCoreReady==='true'&&c&&!c.hidden)||[...h.querySelectorAll('.char-layer')].some(i=>i.id.endsWith('layer-body')&&i.complete&&!i.classList.contains('hidden')&&getComputedStyle(i).visibility!=='hidden')}""",arg=host_id)
                        animated=self.page.locator('#'+host_id).get_attribute('data-avatar-core-ready')=='true'
                        if animated:self.assertTrue(self.page.locator('#'+host_id+' canvas').is_visible())
                        else:
                            self.assertTrue(self.page.locator(f'#{prefix}layer-body').is_visible())
                            self.assertTrue(self.page.locator(f'#{prefix}layer-body').get_attribute('src'))
                    self.assertEqual(self.page.locator('#layer-body').get_attribute('src'),self.page.locator('#wardrobe-layer-body').get_attribute('src'))
                    self.page.screenshot(path=str(results/f'approved-{gender}-wardrobe-{width}x{height}.png'))
                    self.page.evaluate('closeCustomization()')
                    self.page.locator('#character-paperdoll').scroll_into_view_if_needed()
                    animated=self.page.locator('#character-paperdoll').get_attribute('data-avatar-core-ready')=='true'
                    self.assertTrue(self.page.locator('#character-paperdoll canvas' if animated else '#layer-body').is_visible())
                    self.page.screenshot(path=str(results/f'approved-{gender}-room-{width}x{height}.png'))
        self.page.evaluate('openCustomization()')
        self.assertEqual(self.page.locator('.wardrobe-view-switch button').all_text_contents(),['Пациент','Трип'])
        self.page.locator('.wardrobe-view-switch').get_by_role('button',name='Трип',exact=True).click()
        self.assertEqual(self.page.evaluate('paperDollState.activeViewMode'),'combat')
        self.assertEqual(self.page.evaluate('JSON.stringify({stats,inventory,equippedGear,gameProgress,patient:paperDollState.patientLoadout,combat:paperDollState.combatLoadout})'),before)
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.page.evaluate('paperDollState.activeViewMode'),'combat')
        self.assertIn('Трип',self.page.locator('#paper-doll-view-label').inner_text())

    def test_registration_room_identity_modes_monitor_and_mobile_geometry(self):
        self.load(); self.page.evaluate('openCustomization()')
        for width,height in [(1680,1000),(1280,800),(390,844),(320,568)]:
            self.page.set_viewport_size({'width':width,'height':height})
            for mode in ['patient','combat']:
                self.page.evaluate('m=>setPaperDollView(m)',mode)
                self.assertEqual(self.page.locator('#wardrobe-registration').get_attribute('data-view'),mode)
                self.assertEqual(self.page.locator(f'[data-paper-view="{mode}"]').get_attribute('aria-pressed'),'true')
                self.assertTrue(self.page.locator('.archive-letterhead').is_visible())
                self.assertTrue(self.page.locator('.archive-footer').is_visible())
                self.assertTrue(self.page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'))


    def test_approved_wardrobe_background_loads_with_one_shared_floor_anchor(self):
        self.load();self.page.evaluate('openCustomization()')
        bg=self.page.locator('#wardrobe-registration').evaluate('e=>getComputedStyle(e).backgroundImage')
        self.assertIn('wardrobe_background.png',bg)
        for gender in ['male','female']:
            self.page.evaluate('g=>setGender(g)',gender)
            for mode in ['patient','combat']:
                self.page.evaluate('m=>setPaperDollView(m)',mode)
                self.assertEqual(self.page.locator('#wardrobe-registration').evaluate('e=>getComputedStyle(e).backgroundImage'),bg)
                self.assertAlmostEqual(self.page.locator('#wardrobe-paperdoll').evaluate('e=>{const r=e.getBoundingClientRect();return r.width/r.height}'),941/1672,delta=.01)


    def test_ground_shadow_tracks_the_shared_frame_without_gender_or_loadout_jumps(self):
        self.load();self.page.evaluate('openCustomization();selectWardrobeSlot("baseBody")')
        for width,height in [(1680,1000),(390,844),(320,568)]:
            self.page.set_viewport_size({'width':width,'height':height})
            for gender in ['male','female']:
                self.page.evaluate('g=>setGender(g)',gender)
                self.assertEqual(self.page.locator('.wardrobe-ground-shadow').count(),1)
                self.assertEqual(self.page.locator('.wardrobe-shadow-contact').count(),1)
                self.assertTrue(self.page.locator('#wardrobe-paperdoll .wardrobe-ground-shadow').count())
                self.assertTrue(self.page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'))


    def test_wardrobe_themes_change_all_columns_keep_contrast_and_restore_after_reload(self):
        self.load();self.page.evaluate('openCustomization();selectWardrobeSlot("baseBody")')
        appearance=self.page.evaluate('JSON.stringify(paperDollState.appearance)')
        for mode in ['patient','combat']:
            self.page.evaluate('m=>setPaperDollView(m)',mode)
            self.assertEqual(self.page.locator('#custom-modal').get_attribute('data-wardrobe-theme'),'trip' if mode=='combat' else 'patient')
            self.assertEqual(self.page.evaluate('JSON.stringify(paperDollState.appearance)'),appearance)
            self.assertIn('Palata Typewriter',self.page.locator('.archive-letterhead').evaluate('e=>getComputedStyle(e).fontFamily'))
        self.page.evaluate('applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.page.evaluate('paperDollState.activeViewMode'),'combat')


    def test_wardrobe_v3_has_a_large_stage_compact_gender_switch_and_independent_inspection(self):
        self.load(query='?dev=1');self.page.set_viewport_size({'width':1440,'height':900});self.page.evaluate('openCustomization();setPaperDollView("combat");selectWardrobeCategory("weapons")')
        before=self.page.evaluate('JSON.stringify({stats,equippedGear,paperDollState})')
        self.page.locator('[data-wardrobe-card="weapon-demo-aks-rare"]').click()
        self.assertEqual(self.page.evaluate('JSON.stringify({stats,equippedGear,paperDollState})'),before)
        self.assertEqual(self.page.locator('.p404-board').get_attribute('data-selected-rarity'),'rare')
        self.assertEqual(self.page.locator('.p404-rarity-label').inner_text(),'РЕДКИЙ')
        self.assertGreater(self.page.locator('.wardrobe-stage').bounding_box()['height'],400)
        self.assertEqual(self.page.locator('.p404-board').count(),1)


    def test_wardrobe_final_ux_empty_clothes_and_functional_text_in_both_themes(self):
        self.load(query='?dev=1');self.page.set_viewport_size({'width':1680,'height':1000})
        self.page.evaluate('openCustomization();archiveSelectSlot("headwear")')
        self.assertIn('Нет доступных предметов',self.page.locator('#wardrobe-container').inner_text())
        self.page.evaluate('archiveSelectSlot("weapon");selectWardrobeItem("gear-aks")')
        for mode in ['patient','combat']:
            self.page.evaluate('mode=>setPaperDollView(mode)',mode)
            # Match the current clipboard readability contract in test_weapon_archive.
            self.assertGreaterEqual(self.page.locator('.p404-stats').evaluate('e=>parseFloat(getComputedStyle(e).fontSize)'),10)
            self.assertEqual(self.page.locator('.p404-stats > div').count(),6)
            self.assertTrue(self.page.evaluate("""()=>{
                const stats=document.querySelector('.p404-stats').getBoundingClientRect();
                const actions=document.querySelector('.p404-actions').getBoundingClientRect();
                return stats.bottom<=actions.top+1;
            }"""))
            self.assertTrue(self.page.locator('[data-wardrobe-action="gear-aks"]').is_visible())
            upgrade=self.page.locator('[data-weapon-upgrade]')
            self.assertTrue(upgrade.is_visible())
            upgrade.click(trial=True)
            self.assertEqual(self.page.locator('.p404-board').count(),1)
            # The current tablet omits the module counter, but its dialog remains functional.
            self.page.evaluate('openWeaponModules(weaponInventoryItem("gear-aks").instanceId)')
            self.assertTrue(self.page.locator('#weapon-dialog').is_visible())
            self.assertTrue(self.page.locator('[data-install-module="mechanism:accelerated"]').is_visible())
            self.page.locator('#weapon-dialog').get_by_role('button',name='Закрыть',exact=True).click()


    def test_wardrobe_scale_matches_room_height_and_keeps_full_layer_canvas(self):
        self.load();self.page.evaluate('openCustomization();selectWardrobeSlot("baseBody")')
        for width,height in [(1680,1000),(1280,800),(844,390),(390,844),(320,568)]:
            self.page.set_viewport_size({'width':width,'height':height})
            self.assertTrue(self.page.evaluate('''()=>{const s=document.querySelector('.wardrobe-stage').getBoundingClientRect(),b=document.getElementById('wardrobe-paperdoll').getBoundingClientRect();return b.left>=s.left-1&&b.right<=s.right+1&&b.bottom<=s.bottom+1}'''))
            self.assertTrue(self.page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'))


    def test_patient_shirt_art_preview_uses_unchanged_bases_and_preserves_game_saves(self):
        self.load()
        saved=self.page.evaluate('JSON.stringify({...localStorage})')
        self.page.goto(self.url+'art/hospital-shirt.html',wait_until='networkidle')
        self.assertEqual(self.page.locator('article').count(),2)
        for gender in ['male','female']:
            article=self.page.locator(f'[data-gender="{gender}"]')
            if gender == 'female':
                self.assertEqual(article.locator('.body').get_attribute('src'),
                    '../review/female-base-replacement/before-assets/base_female.png?v=e76e72be')
            self.assertEqual(article.locator('.body').evaluate('e=>[e.naturalWidth,e.naturalHeight]'),[941,1672])
            self.assertEqual(article.locator('.shirt').evaluate('e=>[e.naturalWidth,e.naturalHeight]'),[982,1602] if gender=='male' else [941,1670])
            frame=article.locator('.frame').bounding_box()
            self.assertAlmostEqual(frame['width']/frame['height'],941/1672,delta=.001)
            self.assertEqual(article.locator('.shirt').evaluate('e=>getComputedStyle(e).objectFit'),'contain')
        # Canonical points that used to show bare shoulder or rear cuff fabric.
        # Project through the actual DOM image boxes, not a copied CSS offset.
        for gender in ['male','female']:
            with self.subTest(shirt_fit=gender):
                coverage=self.page.locator(f'[data-gender="{gender}"]').evaluate('''article=>{
                    const gender=article.dataset.gender,frame=article.querySelector('.frame').getBoundingClientRect();
                    const layers=['body','shirt'].map(name=>{const image=article.querySelector('.'+name),canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;const context=canvas.getContext('2d');context.drawImage(image,0,0);return{rect:image.getBoundingClientRect(),pixels:context.getImageData(0,0,canvas.width,canvas.height).data,width:image.naturalWidth,height:image.naturalHeight}});
                    const read=([x,y])=>layers.map(layer=>{const px=Math.round((frame.x+x/941*frame.width-layer.rect.x)/layer.rect.width*layer.width),py=Math.round((frame.y+y/1672*frame.height-layer.rect.y)/layer.rect.height*layer.height);return px>=0&&py>=0&&px<layer.width&&py<layer.height?layer.pixels[(py*layer.width+px)*4+3]:0});
                    const runs=(y,layer)=>{
                        const result=[];let start=null;
                        for(let x=0;x<=941;x++){
                            const opaque=x<941&&read([x,y])[layer]>=128;
                            if(opaque&&start===null)start=x;
                            if(!opaque&&start!==null){if(x-start>=3)result.push([start,x-1]);start=null;}
                        }
                        return result;
                    };
                    const edges=(y,layer)=>{const row=runs(y,layer);return row.length?[row[0][0],row.at(-1)[1]]:null;};
                    const contour=[];
                    for(let y=gender==='male'?440:400;y<=(gender==='male'?475:430);y+=5)contour.push({y,body:edges(y,0),cloth:edges(y,1)});
                    const armCoverage=[0,1].map(side=>{
                        let covered=0,total=0;
                        for(let y=gender==='male'?370:350;y<=(gender==='male'?450:410);y+=10){
                            const body=edges(y,0),start=side===0?body[0]:body[1]-59;
                            for(let x=start;x<start+60;x++){const [skin,cloth]=read([x,y]);if(skin>=200){total++;if(cloth>=200)covered++;}}
                        }
                        return{covered,total};
                    });
                    const collar=[];
                    for(let y=260;y<=(gender==='male'?280:290);y+=5)collar.push({y,body:edges(y,0),cloth:edges(y,1)});
                    const shoulder=gender==='male'?[[632,310],[654,320],[670,330]]:[[293,320],[304,330],[647,320],[660,330]];
                    const cuffs=gender==='male'?[[242,524],[258,530],[277,539],[700,531],[675,545],[660,551]]:[[279,472],[308,480],[331,490],[668,472],[643,480],[639,490]];
                    return{shoulder:shoulder.map(read),cuffs:cuffs.map(read),contour,armCoverage,collar};
                }''')
                for body,cloth in coverage['shoulder']:
                    self.assertGreaterEqual(body,200)
                    self.assertGreaterEqual(cloth,240)
                for body,cloth in coverage['cuffs']:
                    self.assertGreaterEqual(body,200)
                    self.assertLessEqual(cloth,5)
                # Constrain the entire lower sleeve edge, so wing-shaped cuffs
                # cannot pass by merely covering a few selected arm pixels.
                for row in coverage['contour']:
                    self.assertIsNotNone(row['body'],row)
                    self.assertIsNotNone(row['cloth'],row)
                    body_left,body_right=row['body'];cloth_left,cloth_right=row['cloth']
                    self.assertGreaterEqual(cloth_left,body_left-18,row)
                    self.assertLessEqual(cloth_left,body_left+3,row)
                    self.assertGreaterEqual(cloth_right,body_right-3,row)
                    self.assertLessEqual(cloth_right,body_right+18,row)
                for arm in coverage['armCoverage']:
                    self.assertGreater(arm['total'],0)
                    self.assertGreaterEqual(arm['covered']/arm['total'],.85)
                for row in coverage['collar']:
                    if row['cloth'] is None:
                        continue
                    self.assertGreaterEqual(row['cloth'][0],row['body'][0]-8,row)
                    self.assertLessEqual(row['cloth'][1],row['body'][1]+8,row)
        results=ROOT/'test-results';results.mkdir(exist_ok=True)
        self.page.set_viewport_size({'width':1280,'height':1000})
        for mode in ['patient','combat']:
            self.page.locator(f'button[data-mode="{mode}"]').click()
            self.assertEqual(self.page.locator('body').get_attribute('data-mode'),mode)
            self.page.evaluate('''mode=>new Promise((resolve,reject)=>{const image=new Image();image.onload=resolve;image.onerror=()=>reject(new Error('Preview background failed'));image.src=mode==='combat'?'../wardrobe_background_v2.png?v=639ad612':'../wardrobe_background.png?v=d490c304';})''',mode)
            self.page.screenshot(path=str(results/f'patient-shirt-art-{mode}-1280x1000.png'))
            if os.getenv('GITHUB_ACTIONS')=='true':
                for gender in ['male','female']:
                    preview=self.page.locator(f'[data-gender="{gender}"] .scene').screenshot(type='jpeg',quality=60)
                    print('PATIENT_SHIRT_ART_PREVIEW:'+json.dumps({'name':f'patient-shirt-{gender}-{mode}','jpeg':base64.b64encode(preview).decode()},separators=(',',':')),flush=True)
        self.assertEqual(self.page.evaluate('JSON.stringify({...localStorage})'),saved)
        self.page.set_viewport_size({'width':390,'height':844})
        self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'),390)
        self.page.screenshot(path=str(results/'patient-shirt-art-phone.png'),full_page=True)
        # Inspect actual source-scale shoulder/cuff geometry, not a tiny sprite.
        self.page.set_viewport_size({'width':1280,'height':1200})
        self.page.evaluate('''()=>{
            document.querySelector('.models').style.gridTemplateColumns='941px';
            document.querySelectorAll('article[data-gender]').forEach(article=>{
                article.querySelector('.scene').style.height='1968px';
                article.querySelector('.frame').style.height='1672px';
            });
        }''')
        for gender in ['male','female']:
            self.page.evaluate('''gender=>document.querySelectorAll('article[data-gender]').forEach(article=>{
                article.style.display=article.dataset.gender===gender?'':'none';
            })''',gender)
            for mode in ['patient','combat']:
                self.page.locator(f'button[data-mode="{mode}"]').click()
                self.page.evaluate('''mode=>new Promise((resolve,reject)=>{const image=new Image();image.onload=resolve;image.onerror=()=>reject(new Error('Preview background failed'));image.src=mode==='combat'?'../wardrobe_background_v2.png?v=639ad612':'../wardrobe_background.png?v=d490c304';})''',mode)
                frame=self.page.locator(f'[data-gender="{gender}"] .frame').bounding_box()
                clip={'x':frame['x']+140,'y':frame['y']+240,'width':660,'height':340}
                self.page.screenshot(path=str(results/f'{gender}-shirt-fit-detail-{mode}.png'),clip=clip)
                if os.getenv('GITHUB_ACTIONS')=='true':
                    preview=self.page.screenshot(type='jpeg',quality=85,clip=clip)
                    print('PATIENT_SHIRT_ART_DETAIL:'+json.dumps({'name':f'{gender}-shirt-fit-detail-{mode}','jpeg':base64.b64encode(preview).decode()},separators=(',',':')),flush=True)

    def test_approved_tunic_composite_matches_supplied_overlay_reference_in_both_views(self):
        reference = json.loads((ROOT/'tests/fixtures/patient-tunic-approved.json').read_text())
        # The body was explicitly replaced; keep the approved opaque fabric samples.
        cloth_alpha={g:Image.open(ROOT/PATIENT_TUNIC_IMAGES[g].split('?')[0]).getchannel('A') for g in ['male','female']}
        self.load()
        self.page.evaluate('openCustomization()')
        for gender in ['male', 'female']:
            self.page.evaluate('g=>setGender(g)', gender)
            for mode in ['patient', 'combat']:
                self.page.evaluate('mode=>{setPaperDollView(mode);equipPaperDollItem("upperBody","patient-tunic")}', mode)
                self.assert_patient_tunic_layers(gender)
                for prefix in ['', 'wardrobe-']:
                    with self.subTest(gender=gender, mode=mode, view=prefix or 'main'):
                        failures = self.page.evaluate('''({prefix,samples})=>{
                            const host=document.getElementById(prefix?'wardrobe-paperdoll':'character-paperdoll');
                            const box=host.getBoundingClientRect();
                            const canvas=document.createElement('canvas');canvas.width=941;canvas.height=1672;
                            const context=canvas.getContext('2d');
                            const layers=[...host.querySelectorAll('img')].filter(image=>image.naturalWidth>0
                                &&!image.classList.contains('hidden')).sort((a,b)=>Number(a.style.zIndex)-Number(b.style.zIndex));
                            for(const image of layers){
                                const r=image.getBoundingClientRect();
                                if(Math.abs(r.x-box.x)>.05||Math.abs(r.y-box.y)>.05
                                    ||Math.abs(r.width-box.width)>.05||Math.abs(r.height-box.height)>.05)
                                    throw new Error('Approved layer lost full-frame registration: '+image.id);
                                context.drawImage(image,0,0,941,1672);
                            }
                            const data=context.getImageData(0,0,941,1672).data;
                            return samples.flatMap(([x,y,...expected])=>{
                                const actual=Array.from(data.subarray((y*941+x)*4,(y*941+x)*4+4));
                                return actual.some((value,i)=>Math.abs(value-expected[i])>6)?[{x,y,actual,expected}]:[];
                            }).slice(0,12);
                        }''', {'prefix':prefix,'samples':[sample for sample in reference['samples'][gender] if cloth_alpha[gender].getpixel(tuple(sample[:2]))>=250]})
                        self.assertEqual(failures, [])
                self.page.evaluate('equipPaperDollItem("upperBody",null)')
                for prefix in ['', 'wardrobe-']:
                    self.assertEqual(self.page.locator(f'#{prefix}layer-upper-body-neckline').count(), 0)

    def test_production_tunic_fitting_page_uses_current_catalog_without_changing_saves(self):
        self.load()
        saved = self.page.evaluate('JSON.stringify({...localStorage})')
        self.context.add_init_script('''if(location.pathname.endsWith('/art/patient-tunic.html')){
            window.previewStorageWrites=[];
            for(const method of ['setItem','removeItem','clear']){
                const original=Storage.prototype[method];
                Storage.prototype[method]=function(...args){
                    if(this===window.localStorage)window.previewStorageWrites.push(method);
                    return original.apply(this,args);
                };
            }
        }''')
        self.page.set_viewport_size({'width':1680,'height':1100})
        self.page.goto(self.url+'art/patient-tunic.html', wait_until='networkidle')
        self.assertEqual(self.page.locator('#preview-status').inner_text(), '')
        self.assertEqual(self.page.locator('#models article[data-gender]').count(), 2)
        self.assertEqual(self.page.locator('#details .detail-panel').count(), 7)
        self.page.wait_for_function('''()=>document.images.length===25&&[...document.images]
            .every(image=>image.complete&&image.naturalWidth===941&&image.naturalHeight===1672)''')
        catalog = self.page.evaluate('''()=>{
            const item=PAPER_DOLL_ITEMS.find(entry=>entry.id==='patient-tunic');
            return {images:item.genderVariants,bodies:PAPER_DOLL_BODIES,placements:{male:{x:0,y:0,width:941,height:1672},female:{x:0,y:0,width:941,height:1672}}};
        }''')
        for gender in ['male', 'female']:
            article = self.page.locator(f'#models article[data-gender="{gender}"]')
            details = self.page.locator(f'#details .detail-group[data-gender="{gender}"]')
            regions = ['shoulders', 'underarms', 'slits'] + (['neck'] if gender == 'female' else [])
            self.assertEqual(details.locator('.detail-panel').count(), len(regions))
            for host in [article, details]:
                for image in host.locator('img.clothing').all():
                    self.assertEqual(image.get_attribute('src'), self.url+catalog['images'][gender])
                for image in host.locator('img.body').all():
                    self.assertEqual(image.get_attribute('src'), self.url+catalog['bodies'][gender])
            downloads = article.locator('.downloads a')
            self.assertEqual(downloads.nth(0).get_attribute('href'), self.url+catalog['images'][gender])
            self.assertEqual(downloads.nth(1).get_attribute('href'), self.url+catalog['bodies'][gender])
            for region in regions:
                viewport = details.locator(f'[data-region="{region}"] .detail-viewport')
                geometry = viewport.evaluate('''viewport=>{
                    const box=element=>{const r=element.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height};};
                    return {clip:box(viewport),frame:box(viewport.querySelector('.frame')),
                        expected:{...viewport.dataset}};
                }''')
                clip, frame, expected = geometry['clip'], geometry['frame'], geometry['expected']
                self.assertAlmostEqual(clip['width'], float(expected['width']), delta=.02)
                self.assertAlmostEqual(clip['height'], float(expected['height']), delta=.02)
                self.assertAlmostEqual(frame['width'], 941, delta=.02)
                self.assertAlmostEqual(frame['height'], 1672, delta=.02)
                self.assertAlmostEqual(frame['x'], clip['x']-float(expected['x']), delta=.02)
                self.assertAlmostEqual(frame['y'], clip['y']-float(expected['y']), delta=.02)
                registration = viewport.evaluate('''viewport=>{
                    const frame=viewport.querySelector('.frame').getBoundingClientRect();
                    const image=viewport.querySelector('.clothing').getBoundingClientRect();
                    return {x:image.x-frame.x,y:image.y-frame.y,width:image.width,height:image.height};
                }''')
                for key, value in catalog['placements'][gender].items():
                    self.assertAlmostEqual(registration[key], value, delta=.03)
        results = ROOT/'test-results'
        results.mkdir(exist_ok=True)
        for mode in ['patient', 'combat']:
            self.page.locator(f'button[data-mode="{mode}"]').click()
            self.assertEqual(self.page.locator('body').get_attribute('data-mode'), mode)
            self.assertEqual(self.page.locator(f'button[data-mode="{mode}"]').get_attribute('aria-pressed'), 'true')
            self.page.wait_for_load_state('networkidle')
            for gender in ['male', 'female']:
                self.page.locator(f'#models article[data-gender="{gender}"] .stage').screenshot(
                    path=str(results/f'patient-tunic-fit-{gender}-full-{mode}.png'))
                if mode == 'patient' and os.getenv('GITHUB_ACTIONS') == 'true':
                    preview = self.page.locator(f'#models article[data-gender="{gender}"] .stage').screenshot(type='jpeg', quality=80)
                    print('PATIENT_TUNIC_FIT_DETAIL:'+json.dumps({'name':f'{gender}-full','jpeg':base64.b64encode(preview).decode()},separators=(',',':')),flush=True)
                regions = ['shoulders', 'underarms', 'slits'] + (['neck'] if gender == 'female' else [])
                for region in regions:
                    viewport = self.page.locator(f'#details [data-gender="{gender}"] [data-region="{region}"] .detail-viewport')
                    viewport.screenshot(path=str(results/f'patient-tunic-fit-{gender}-{region}-{mode}.png'))
                    if mode == 'patient' and os.getenv('GITHUB_ACTIONS') == 'true':
                        preview = viewport.screenshot(type='jpeg', quality=80)
                        print('PATIENT_TUNIC_FIT_DETAIL:'+json.dumps({
                            'name':f'{gender}-{region}','jpeg':base64.b64encode(preview).decode()
                        },separators=(',',':')),flush=True)
        self.assertEqual(self.page.evaluate('JSON.stringify({...localStorage})'), saved)
        self.assertEqual(self.page.evaluate('window.previewStorageWrites'), [])
        self.page.set_viewport_size({'width':390,'height':844})
        self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'), 390)
        self.assertGreater(self.page.locator('.detail-scroll').first.evaluate('e=>e.scrollWidth-e.clientWidth'), 0)
        self.page.screenshot(path=str(results/'patient-tunic-fit-phone.png'), full_page=True)

    def test_crown_mask_pixels_locality_backgrounds_and_neckline(self):
        from io import BytesIO
        from PIL import ImageChops
        # Replay the retained legacy crown contract; current native male layers are checked separately.
        self.context.route('**/male-hair-fit.js?*',lambda route:route.fulfill(content_type='application/javascript',body='function maleHairReviewFor(){return null} function maleReviewedHead(face){return face} function maleReviewedHairParts(item,gender,face,parts){return parts}'))
        self.load()
        self.page.set_viewport_size({'width':1280,'height':800})
        self.page.evaluate('openCustomization();setGender("male");equipPaperDollItem("face","face-asian");equipPaperDollItem("hair","hair-shoulder-length");setHairColor("white")')
        self.page.evaluate('''()=>{const host=document.createElement('div');host.id='pixel-doll';host.className='character-paperdoll';Object.assign(host.style,{position:'fixed',left:'0',top:'0',width:'941px',height:'1672px',background:'#00ff00',zIndex:'2147483647'});document.body.append(host);renderPaperDollAt(host,'pixel-')}''')
        self.page.wait_for_function('''()=>['pixel-layer-body','pixel-layer-face','pixel-layer-hair'].every(id=>{const i=document.getElementById(id);return i.complete&&i.naturalWidth>0&&!i.classList.contains('hidden')})&&document.getElementById('pixel-layer-hair').src.startsWith('data:')''')
        body=self.page.locator('#pixel-layer-body');face=self.page.locator('#pixel-layer-face')
        self.assertTrue(face.evaluate('i=>getComputedStyle(i).clipPath.startsWith("polygon(")'))
        self.assertEqual(body.evaluate('i=>i.style.clipPath'),face.evaluate('i=>i.style.clipPath'))
        clip={'x':365,'y':20,'width':210,'height':280}
        after=Image.open(BytesIO(self.page.screenshot(clip=clip))).convert('RGB')
        self.page.evaluate("for(const id of ['pixel-layer-body','pixel-layer-face'])document.getElementById(id).style.clipPath='none'")
        before=Image.open(BytesIO(self.page.screenshot(clip=clip))).convert('RGB')
        diff=ImageChops.difference(before,after)
        self.assertIsNotNone(diff.crop((0,0,210,70)).getbbox(),'Crown mask must remove the exposed rim')
        self.assertIsNone(diff.crop((0,70,210,280)).getbbox(),'Pixels at y>=90 must stay identical')
        self.page.evaluate("renderPaperDollAt(document.getElementById('pixel-doll'),'pixel-')")
        # Inspect the actual head layer alone: opaque inner pixels must not depend on background.
        for gender in ['male','female']:
            self.page.evaluate('''gender=>{setGender(gender);equipPaperDollItem('hair','hair-none');renderPaperDollAt(document.getElementById('pixel-doll'),'pixel-');document.querySelectorAll('#pixel-doll .char-layer').forEach(i=>i.style.visibility=i.id==='pixel-layer-face'?'visible':'hidden')}''',gender)
            self.page.wait_for_function('''()=>{const i=document.getElementById('pixel-layer-face');return i.complete&&i.naturalWidth===941}''')
            reference=None
            for bg in ['#faf7ef','#808080','#000000','#00ff00']:
                self.page.locator('#pixel-doll').evaluate('(e,bg)=>e.style.background=bg',bg)
                image=Image.open(BytesIO(self.page.screenshot(clip=clip))).convert('RGB')
                if reference is None: reference=image
                # Normalized female ears sit lower; sample the actual opaque interior,
                # not the former exterior position. RGB must still match exactly.
                ears = [(398,140,408,150),(538,140,547,150)] if gender == 'female' else [(397,130,408,150),(538,130,548,150)]
                for box in [(426,100,516,119),(445,174,501,197),*ears]:
                    local=(box[0]-365,box[1]-20,box[2]-365,box[3]-20)
                    self.assertIsNone(ImageChops.difference(reference.crop(local),image.crop(local)).getbbox(),f'{gender}: opaque brows/jaw/ear changed on {bg}')
        self.page.locator('#pixel-doll').evaluate('e=>e.remove()')
        # The real neckline skin underlay stays above the head but only at the lower neck.
        self.page.evaluate('setGender("female");setPaperDollView("patient");equipPaperDollItem("upperBody","patient-tunic");equipPaperDollItem("hair","hair-shoulder-length")')
        self.page.locator('#wardrobe-layer-upper-body-neckline').wait_for(state='visible')
        for prefix in ['','wardrobe-']:
            self.assertEqual(self.page.locator(f'#{prefix}layer-face').evaluate('i=>getComputedStyle(i).zIndex'),'1')
            self.assertEqual(self.page.locator(f'#{prefix}layer-upper-body-neckline').evaluate('i=>getComputedStyle(i).zIndex'),'2')
            self.assertTrue(self.page.locator(f'#{prefix}layer-face').evaluate('i=>getComputedStyle(i).clipPath.startsWith("polygon(")'))
        for gender,face_id,hair,active in [('male','face-asian','hair-shoulder-length',True),('female','face-asian','hair-shoulder-length',True),('male',None,'hair-shoulder-length',True),('male','face-asian','hair-bob',True),('female',None,'hair-classic-short',False),('female',None,'hair-none',False),('male','face-asian','hair-shoulder-length',True)]:
            self.page.evaluate('([gender,face,hair])=>{setGender(gender);equipPaperDollItem("face",face);equipPaperDollItem("hair",hair)}',[gender,face_id,hair])
            for prefix in ['','wardrobe-']:
                self.assertEqual(self.page.locator(f'#{prefix}layer-body').evaluate('i=>getComputedStyle(i).clipPath.startsWith("polygon(")'),active)
                self.assertEqual(self.page.locator(f'#{prefix}layer-face').evaluate('i=>getComputedStyle(i).clipPath.startsWith("polygon(")'),active)
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.page.evaluate('paperDollState.appearance.face'),'face-asian')
        self.assertEqual(self.page.evaluate('paperDollState.appearance.hair'),'hair-shoulder-length')
        self.assertEqual(self.page.evaluate('paperDollState.appearance.hairColor'),'white')
        self.assertTrue(self.page.locator('#layer-face').evaluate('i=>getComputedStyle(i).clipPath.startsWith("polygon(")'))

    def test_young_faces_switch_hair_outfits_and_reload_without_leaking_body_masks(self):
        self.load()
        self.page.evaluate('openCustomization();selectWardrobeCategory("appearance");selectWardrobeSlot("face")')
        self.assertEqual(self.page.locator('[data-wardrobe-card="face-young"]').count(),1)
        self.page.locator('[data-wardrobe-card="face-young"]').click()
        self.page.locator('[data-wardrobe-action="face-young"]').click()
        before=self.page.evaluate('JSON.stringify({stats,inventory,equippedGear})')
        missing=[]
        self.page.on('response',lambda r:missing.append(r.url) if r.status>=400 else None)
        for gender in ['male','female']:
            self.page.evaluate('gender=>setGender(gender)',gender)
            for mode in ['patient','combat']:
                self.page.evaluate('mode=>setPaperDollView(mode)',mode)
                for hair in ['hair-none','hair-classic-short','hair-bob','hair-shoulder-length','hair-double-buns']:
                    for color in ['white','black']:
                        self.page.evaluate('([hair,color])=>{equipPaperDollItem("hair",hair);setHairColor(color)}',[hair,color])
                        self.page.wait_for_function("""()=>['layer-face','wardrobe-layer-face'].every(id=>{const i=document.getElementById(id);return i.complete&&i.naturalWidth===941})""")
                        if hair!='hair-none':
                            self.page.wait_for_function("""async()=>{const i=document.getElementById('wardrobe-layer-hair');return i.getAttribute('src')===await expectedHairDisplaySource(selectedPaperDollItem('hair').genderVariants[paperDollState.selectedGender],paperDollState.appearance.hairColor)&&i.complete&&i.naturalWidth>0}""")
                        for prefix in ['','wardrobe-']:
                            self.assertIn(gender+'_young_head.png',self.page.locator('#'+prefix+'layer-face').get_attribute('src'))
                            self.assertEqual(self.page.locator('#'+prefix+'layer-face').evaluate('i=>getComputedStyle(i).zIndex'),'1')
                            self.assertGreaterEqual(self.page.locator('#'+prefix+'layer-hair').evaluate('i=>Number(getComputedStyle(i).zIndex)'),9)
                            self.assertIn(gender+'_young_body.png',self.page.locator('#'+prefix+'layer-body').evaluate('i=>getComputedStyle(i).maskImage'))
                            self.assertNotIn('linear-gradient',self.page.locator('#'+prefix+'layer-body').evaluate('i=>getComputedStyle(i).maskImage'))
            self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
            self.assertEqual(self.page.evaluate('paperDollState.appearance.face'),'face-young')
            self.assertEqual(self.page.evaluate('paperDollState.selectedGender'),gender)
            self.assertEqual(self.page.evaluate('paperDollState.appearance.hair'),'hair-double-buns')
            self.assertEqual(self.page.evaluate('paperDollState.appearance.hairColor'),'black')
            self.page.evaluate('openCustomization()')
        for face in [None]:
            self.page.evaluate('face=>equipPaperDollItem("face",face)',face)
            for prefix in ['','wardrobe-']:
                mask=self.page.locator('#'+prefix+'layer-body').evaluate('i=>getComputedStyle(i).maskImage')
                self.assertIn('standardized/female_native_body.png',mask)
        self.assertEqual(self.page.evaluate('JSON.stringify({stats,inventory,equippedGear})'),before)
        self.assertEqual(missing,[])

    def test_neck_join_does_not_add_transparency_on_four_backgrounds_and_leaves_the_body_intact(self):
        from io import BytesIO
        from PIL import ImageChops
        self.load()
        self.page.set_viewport_size({'width':1280,'height':800})
        self.page.evaluate("""()=>{const h=document.createElement('div');h.id='neck-pixels';h.className='character-paperdoll';Object.assign(h.style,{position:'fixed',left:'0',top:'0',width:'941px',height:'1672px',zIndex:'2147483647'});document.body.append(h)}""")
        for entry in json.loads((ROOT/'tests/fixtures/face-neck-transitions.json').read_text())['files']:
            for mode in ['patient','combat']:
                self.page.evaluate("""([gender,kind,mode])=>{setGender(gender);setPaperDollView(mode);equipPaperDollItem('face','face-'+kind);equipPaperDollItem('hair','hair-none');renderPaperDollAt(document.getElementById('neck-pixels'),'neck-pixel-')}""",[entry['gender'],entry['kind'],mode])
                self.page.evaluate("""async()=>{const i=new Image();i.src=selectedPaperDollItem('face').bodyMaskByGender[paperDollState.selectedGender];await i.decode()}""")
                self.page.wait_for_function("""()=>['body','face'].every(slot=>{const i=document.getElementById('neck-pixel-layer-'+slot);return i.complete&&i.naturalWidth===941&&!i.classList.contains('hidden')})""")
                reference=None
                for bg in ['#faf7ef','#33343a','#000000','#00ff00']:
                    self.page.locator('#neck-pixels').evaluate('(e,bg)=>e.style.background=bg',bg)
                    image=Image.open(BytesIO(self.page.screenshot(clip={'x':445,'y':250,'width':60,'height':38}))).convert('RGB')
                    if reference is None:reference=image
                    # Original body alpha is 252–254: 3/255 background contribution,
                    # plus one RGB level for Chromium compositing quantization.
                    self.assertLessEqual(max(v[1] for v in ImageChops.difference(reference,image).getextrema()),4, f"{entry['kind']} {entry['gender']}: new translucent neck on {bg}")
                y=entry['profile']['end_y']+entry['profile']['overlap']+2
                if entry['gender']=='female':
                    release=json.loads((ROOT/'review/female-head-standard/manifest.json').read_text())
                    # Both normalized native and selected female heads restore
                    # the unchanged body at y=300; compare below that join.
                    y=release['neck']['body_restored_y']+2
                clip={'x':360,'y':y,'width':230,'height':45}
                after=self.page.screenshot(clip=clip)
                self.page.evaluate("""()=>{equipPaperDollItem('face',null);renderPaperDollAt(document.getElementById('neck-pixels'),'neck-pixel-')}""")
                before=self.page.screenshot(clip=clip)
                self.assertEqual(before,after,'Face switch altered the unchanged lower body')
        self.page.locator('#neck-pixels').evaluate('e=>e.remove()')

    def test_alternative_heads_real_composite_on_four_backgrounds(self):
        import io
        self.load();self.page.set_viewport_size({'width':1100,'height':900})
        for gender in ['male','female']:
            self.page.evaluate("""g=>{setGender(g);setPaperDollView('combat');equipPaperDollItem('face','face-alternative');equipPaperDollItem('hair','hair-none');const v=document.createElement('div');v.id='head-edge-check';Object.assign(v.style,{position:'fixed',inset:0,width:'941px',height:'600px',overflow:'hidden',zIndex:2147483647});const host=document.createElement('div');host.className='character-paperdoll';Object.assign(host.style,{position:'absolute',width:'941px',height:'1672px',left:0,top:0});v.append(host);document.body.append(v);renderPaperDollAt(host,'edge-proof-')}""",gender)
            self.page.wait_for_function("""async()=>{const f=document.getElementById('edge-proof-layer-face'),b=document.getElementById('edge-proof-layer-body');const m=new Image();m.src=selectedPaperDollItem('face').bodyMaskByGender[paperDollState.selectedGender];await m.decode();return f.complete&&f.naturalWidth===941&&b.complete}""")
            samples=[]
            for bg,rgb in [('#fff',(255,255,255)),('#555',(85,85,85)),('#000',(0,0,0)),('#00ff00',(0,255,0))]:
                self.page.locator('#head-edge-check').evaluate('(e,bg)=>e.style.background=bg',bg)
                im=Image.open(io.BytesIO(self.page.locator('#head-edge-check').screenshot())).convert('RGB')
                self.assertEqual(im.getpixel((350,100)),rgb)
                samples.append([im.getpixel(pt) for pt in [(474,140),(474,200),(474,260)]])
            for i in range(3):
                for c in range(3):self.assertLessEqual(max(s[i][c] for s in samples)-min(s[i][c] for s in samples),3,'Translucent inner head/neck')
            self.page.locator('#head-edge-check').evaluate('e=>e.remove()')
        self.assertEqual(self.errors,[])

    def test_female_bangs_migrate_male_saves_and_palette_preserves_alpha(self):
        old={'schemaVersion':2,'selectedGender':'male','appearance':{'hair':'hair-bob-bangs','hairColor':'black','face':'face-alternative'},'patientLoadout':{'upperBody':'patient-tunic'},'combatLoadout':{}}
        self.load({'palata404_paper_doll':json.dumps(old)})
        self.assertEqual(self.page.evaluate('paperDollState.appearance.hair'),'hair-none')
        self.page.evaluate('openCustomization();selectWardrobeCategory("appearance");selectWardrobeSlot("hair")')
        self.assertEqual(self.page.locator('[data-wardrobe-card="hair-bob-bangs"]').count(),0)
        self.assertFalse(self.page.evaluate('equipPaperDollItem("hair","hair-bob-bangs")'))
        self.page.evaluate('setGender("female");equipPaperDollItem("hair","hair-bob-bangs");setHairColor("original")')
        self.assertEqual(self.page.locator('[data-wardrobe-card="hair-bob-bangs"]').count(),1)
        result=self.page.evaluate("""async()=>{const source=selectedPaperDollItem('hair').genderVariants.female;async function pixels(src){const i=new Image();i.src=src;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const ctx=c.getContext('2d');ctx.drawImage(i,0,0);return ctx.getImageData(0,0,c.width,c.height).data}const original=await pixels(await coloredHairSource(source,'original'));let n=0,red=0,green=0,blue=0;for(let i=0;i<original.length;i+=4)if(original[i+3]>240){n++;red+=original[i];green+=original[i+1];blue+=original[i+2]}const differences={};for(const color of ['black','white','red','blue']){const p=await pixels(await coloredHairSource(source,color));let changed=0;for(let i=0;i<p.length;i+=4){if(p[i+3]!==original[i+3])throw Error('Alpha changed');if(Math.abs(p[i]-original[i])>10)changed++}differences[color]=changed}return {mean:[red/n,green/n,blue/n],differences}}""")
        self.assertGreater(result['mean'][0],result['mean'][1]*1.2)
        self.assertGreater(result['mean'][0],70,'Original bangs must be brown, not near-black')
        for changed in result['differences'].values():self.assertGreater(changed,1000)
        self.page.evaluate('setHairColor("black")');self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.page.evaluate('paperDollState.appearance.hairColor'),'black')
        self.assertEqual(self.page.evaluate('paperDollState.appearance.hair'),'hair-bob-bangs')
        self.page.evaluate('setGender("male")');self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.page.evaluate('paperDollState.appearance.hair'),'hair-none')
        self.assertEqual(self.errors,[])

    def test_final_mobile_wardrobe_full_controls_and_male_shoulder_face_matrix(self):
        self.load();missing=[];self.page.on('response',lambda r:missing.append(r.url) if r.status>=400 else None)
        results=ROOT/'test-results';results.mkdir(exist_ok=True)
        self.page.evaluate('openCustomization()')
        for width,height in [(320,568),(390,844),(768,1024)]:
            self.page.set_viewport_size({'width':width,'height':height})
            for mode in ['patient','combat']:
                self.page.evaluate('m=>setPaperDollView(m)',mode)
                if self.page.locator('[data-archive-slot="equipment"]').count():
                    self.page.locator('[data-archive-slot="equipment"]').click(no_wait_after=True)
                for slot in self.page.locator('[data-archive-slot]').evaluate_all('es=>es.map(e=>e.dataset.archiveSlot)'):
                    self.page.locator('[data-archive-slot="'+slot+'"]').click(no_wait_after=True)
                    expected='headwear' if slot=='helmet' else 'face' if slot=='appearance' else slot
                    self.assertEqual(self.page.evaluate('wardrobeSlot'),expected)
                # The last equipment rail button opens the appearance rails.
                self.assertEqual(self.page.evaluate('wardrobeCategory'),'appearance')
                self.assertTrue(self.page.locator('[data-archive-slot="equipment"]').is_visible())
                for gender in ['female','male']:
                    self.page.locator('#wardrobe-gender-switch').get_by_role('button',name='Женщина' if gender=='female' else 'Мужчина',exact=True).click(no_wait_after=True)
                    self.page.locator('[data-wardrobe-slot="face"]').click(no_wait_after=True)
                    self.page.locator('[data-wardrobe-card="face-alternative"]').click(no_wait_after=True)
                    if self.page.evaluate('paperDollState.appearance.face')!='face-alternative':self.page.locator('[data-wardrobe-action="face-alternative"]').click(no_wait_after=True)
                    thumb=self.page.locator('[data-wardrobe-card="face-alternative"] .wardrobe-face-portrait')
                    self.assertGreaterEqual(thumb.bounding_box()['width'],75)
                    self.page.screenshot(path=str(results/f'final-mobile-{width}-{mode}-{gender}-faces.png'))
                    self.page.locator('[data-wardrobe-slot="hair"]').click(no_wait_after=True)
                    self.assertEqual(self.page.locator('[data-wardrobe-card="hair-bob-bangs"]').count(),1 if gender=='female' else 0)
                    hair='hair-bob-bangs' if gender=='female' else 'hair-shoulder-length'
                    self.page.locator('[data-wardrobe-card="'+hair+'"]').click(no_wait_after=True)
                    action=self.page.locator('[data-wardrobe-action="'+hair+'"]')
                    if not action.is_disabled():action.click(no_wait_after=True)
                    for color in ['original','black','white']:
                        self.open_hair_palette()
                        self.page.locator('[data-hair-color="'+color+'"]').click(no_wait_after=True)
                        self.assertEqual(self.page.evaluate('paperDollState.appearance.hairColor'),color)
                    self.page.screenshot(path=str(results/f'final-mobile-{width}-{mode}-{gender}-hair.png'))
                self.assertTrue(self.page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'))
        self.page.evaluate('setGender("male")')
        for face in [None,'face-asian','face-young','face-exhausted','face-elder','face-alternative']:
            self.page.evaluate('f=>{equipPaperDollItem("face",f);equipPaperDollItem("hair","hair-shoulder-length")}',face)
            self.page.wait_for_function("""()=>{const h=document.getElementById('wardrobe-layer-hair');return h.complete&&h.naturalWidth>0&&!h.classList.contains('hidden')}""")
            self.assertAlmostEqual(self.page.evaluate('selectedPaperDollItem("hair").placementByGender.male.width'),277.29702)
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.page.evaluate('paperDollState.appearance.face'),'face-alternative')
        self.assertEqual(self.page.evaluate('paperDollState.appearance.hair'),'hair-shoulder-length')
        self.assertEqual(missing,[]);self.assertEqual(self.errors,[])

    def test_new_avatar_face_and_bangs_share_layers_and_persist_in_both_modes(self):
        self.load();missing=[]
        self.page.on('response',lambda r:missing.append(r.url) if r.status>=400 else None)
        before=self.page.evaluate('JSON.stringify({stats,inventory,equippedGear})')
        for width in [1440,390]:
            self.page.set_viewport_size({'width':width,'height':1000})
            for gender in ['male','female']:
                self.page.evaluate('g=>{setGender(g);openCustomization();selectWardrobeCategory("appearance");selectWardrobeSlot("face")}',gender)
                self.page.locator('[data-wardrobe-card="face-alternative"]').click()
                if self.page.evaluate('paperDollState.appearance.face')!='face-alternative':
                    self.page.locator('[data-wardrobe-action="face-alternative"]').click()
                for mode in ['patient','combat']:
                    self.page.evaluate('m=>setPaperDollView(m)',mode)
                    for hair in (['hair-bob-bangs'] if gender=='female' else [])+['hair-classic-short','hair-textured-short','hair-messy','hair-bob','hair-double-buns','hair-shoulder-length','hair-none']:
                        self.page.evaluate('h=>{equipPaperDollItem("hair",h);setHairColor("original")}',hair)
                        self.page.wait_for_function("""()=>['layer-face','wardrobe-layer-face'].every(id=>{const i=document.getElementById(id);return i.complete&&i.naturalWidth===941&&!i.classList.contains('hidden')})""")
                        for prefix in ['', 'wardrobe-']:
                            self.assertIn(gender+'_alternative_head.png',self.page.locator('#'+prefix+'layer-face').get_attribute('src'))
                            self.assertEqual(self.page.locator('#'+prefix+'layer-body').evaluate('i=>getComputedStyle(i).zIndex'),'0')
                            self.assertEqual(self.page.locator('#'+prefix+'layer-face').evaluate('i=>getComputedStyle(i).zIndex'),'1')
                            self.assertGreaterEqual(self.page.locator('#'+prefix+'layer-hair').evaluate('i=>Number(getComputedStyle(i).zIndex)'),9)
                self.page.evaluate('g=>{equipPaperDollItem("hair",g==="female"?"hair-bob-bangs":"hair-shoulder-length");setHairColor("white")}',gender)
                self.page.wait_for_function("""async()=>{const i=document.getElementById('wardrobe-layer-hair');return i.complete&&i.src===await expectedHairDisplaySource(selectedPaperDollItem('hair').genderVariants[paperDollState.selectedGender],'white')}""")
                self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
                self.assertEqual(self.page.evaluate('paperDollState.appearance.face'),'face-alternative')
                self.assertEqual(self.page.evaluate('paperDollState.appearance.hair'),'hair-bob-bangs' if gender=='female' else 'hair-shoulder-length')
                self.assertEqual(self.page.evaluate('paperDollState.appearance.hairColor'),'white')
                self.assertEqual(self.page.evaluate('paperDollState.selectedGender'),gender)
        self.assertEqual(self.page.evaluate('JSON.stringify({stats,inventory,equippedGear})'),before)
        self.assertEqual(missing,[])

    def test_complete_face_catalog_selects_both_genders_and_restores_every_type(self):
        self.load()
        self.page.evaluate('openCustomization();selectWardrobeCategory("appearance");selectWardrobeSlot("face")')
        self.assertEqual(self.page.locator('[data-wardrobe-card]').count(),15)
        original=self.page.evaluate('JSON.stringify({stats,inventory,equippedGear,hair:PAPER_DOLL_ITEMS.filter(i=>i.slot==="hair"),colors:HAIR_COLORS})')
        for gender in ['male','female']:
            self.page.evaluate('gender=>setGender(gender)',gender)
            for kind in ['asian','young','exhausted','elder','alternative']:
                face='face-'+kind
                self.page.evaluate('selectWardrobeCategory("appearance");selectWardrobeSlot("face")')
                self.page.locator('[data-wardrobe-card="'+face+'"]').click()
                self.page.locator('[data-wardrobe-action="'+face+'"]').click()
                for hair in ['hair-none','hair-classic-short','hair-bob','hair-shoulder-length','hair-double-buns']:
                    self.page.evaluate('hair=>{equipPaperDollItem("hair",hair);setHairColor("white")}',hair)
                    self.page.wait_for_function("""()=>{const i=document.getElementById('wardrobe-layer-face');return i.complete&&i.naturalWidth===941&&!i.classList.contains('hidden')}""")
                    if hair!='hair-none':
                        self.page.wait_for_function("""async()=>{const i=document.getElementById('wardrobe-layer-hair');return i.getAttribute('src')===await expectedHairDisplaySource(selectedPaperDollItem('hair').genderVariants[paperDollState.selectedGender],'white')&&i.complete&&i.naturalWidth>0}""")
                    self.assertIn(gender+'_'+kind+'_head.png',self.page.locator('#wardrobe-layer-face').get_attribute('src'))
                    self.assertEqual(self.page.locator('#wardrobe-layer-face').evaluate('i=>getComputedStyle(i).zIndex'),'1')
                    self.assertGreaterEqual(self.page.locator('#wardrobe-layer-hair').evaluate('i=>Number(getComputedStyle(i).zIndex)'),9)
                self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
                self.assertEqual(self.page.evaluate('paperDollState.appearance.face'),face)
                self.assertEqual(self.page.evaluate('paperDollState.appearance.hair'),'hair-double-buns')
                self.assertEqual(self.page.evaluate('paperDollState.appearance.hairColor'),'white')
                self.page.evaluate('openCustomization();selectWardrobeCategory("appearance");selectWardrobeSlot("face")')
            self.page.locator('[data-wardrobe-native-face]').click()
            self.assertIsNone(self.page.evaluate('paperDollState.appearance.face'))
            mask=self.page.locator('#wardrobe-layer-body').evaluate('i=>getComputedStyle(i).maskImage')
            if gender == 'female': self.assertIn('standardized/female_native_body.png', mask)
            else: self.assertEqual(mask,'none')
        self.assertEqual(self.page.evaluate('JSON.stringify({stats,inventory,equippedGear,hair:PAPER_DOLL_ITEMS.filter(i=>i.slot==="hair"),colors:HAIR_COLORS})'),original)

    def test_asian_heads_real_css_order_hair_compatibility_and_reload(self):
        self.load()
        self.assertIsNone(self.page.evaluate('paperDollState.appearance.face'))
        self.page.evaluate('openCustomization();equipPaperDollItem("hair","hair-classic-short");setHairColor("blue");selectWardrobeCategory("appearance");selectWardrobeSlot("face")')
        self.assertEqual(self.page.locator('[data-wardrobe-card="face-asian"]').count(),1)
        self.assertIn('Оригинальная голова',self.page.locator('#wardrobe-container').inner_text())
        self.page.locator('[data-wardrobe-action="face-asian"]').click()
        self.assertEqual(self.page.evaluate('paperDollState.appearance.hair'),'hair-classic-short')
        self.assertEqual(self.page.evaluate('paperDollState.appearance.hairColor'),'blue')
        original_geometry=self.page.evaluate('JSON.stringify(PAPER_DOLL_ITEMS.filter(i=>i.slot==="hair").map(i=>i.placementByGender))')
        before=self.page.evaluate('JSON.stringify({stats,inventory,equippedGear,patient:paperDollState.patientLoadout,combat:paperDollState.combatLoadout})')
        missing=[]
        self.page.on('response',lambda response:missing.append(response.url) if response.status>=400 else None)
        results=ROOT/'test-results';results.mkdir(exist_ok=True)
        for gender in ['male','female']:
            self.page.evaluate('gender=>setGender(gender)',gender)
            for mode in ['patient','combat']:
                self.page.evaluate('mode=>setPaperDollView(mode)',mode)
                for width,height in [(1280,800),(390,844)]:
                    self.page.set_viewport_size({'width':width,'height':height})
                    for hair in ['hair-none','hair-classic-short','hair-textured-short','hair-messy','hair-shoulder-length','hair-bob','hair-double-buns']:
                        self.page.evaluate('hair=>{equipPaperDollItem("hair",hair);setHairColor("original")}',hair)
                        self.page.wait_for_function('''()=>['layer-face','wardrobe-layer-face'].every(id=>{const i=document.getElementById(id);return i.complete&&i.naturalWidth===941&&!i.classList.contains('hidden')})''')
                        if hair!='hair-none':
                            self.page.wait_for_function('''()=>['layer-hair','wardrobe-layer-hair'].every(id=>{const i=document.getElementById(id);return i.complete&&i.naturalWidth>0&&!i.classList.contains('hidden')})''')
                        for prefix in ['','wardrobe-']:
                            face=self.page.locator(f'#{prefix}layer-face')
                            expected_path=f'/faces/{"standardized/" if gender == "female" else ""}{gender}_asian_head.png'
                            self.assertIn(expected_path,face.get_attribute('src'))
                            order=face.evaluate('i=>({inline:i.style.zIndex,computed:getComputedStyle(i).zIndex,x:i.style.left,y:i.style.top,w:i.style.width,h:i.style.height})')
                            # Real CSS rejects fractional z-index; a mocked style object cannot catch this.
                            self.assertEqual(order,{'inline':'1','computed':'1','x':'0%','y':'0%','w':'100%','h':'100%'})
                            self.assertLess(self.page.locator(f'#{prefix}layer-body').evaluate('i=>Number(getComputedStyle(i).zIndex)'),1)
                            self.assertGreater(self.page.locator(f'#{prefix}layer-hair').evaluate('i=>Number(getComputedStyle(i).zIndex)'),1)
                        self.assertEqual(self.page.evaluate('paperDollState.appearance.face'),'face-asian')
                        self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'),width)
                    self.page.screenshot(path=str(results/f'asian-head-{gender}-{mode}-{width}.png'))
            for color,hex_value in [('white','#C8C3BA'),('red','#9E3137'),('blue','#335BA6'),('turquoise','#28736F'),('lime','#748C28')]:
                self.assertEqual(self.page.evaluate('id=>HAIR_COLORS.find(c=>c.id===id).hex',color),hex_value)
                self.page.evaluate('color=>{equipPaperDollItem("hair","hair-shoulder-length");setHairColor(color)}',color)
                self.page.wait_for_function('''async()=>{const i=document.getElementById('wardrobe-layer-hair');return i.getAttribute('src')===await expectedHairDisplaySource(selectedPaperDollItem('hair').genderVariants[paperDollState.selectedGender],paperDollState.appearance.hairColor)&&i.complete}''')
                self.assertEqual(self.page.evaluate('paperDollState.appearance.face'),'face-asian')
        self.assertEqual(self.page.evaluate('JSON.stringify(PAPER_DOLL_ITEMS.filter(i=>i.slot==="hair").map(i=>i.placementByGender))'),original_geometry)
        self.assertEqual(self.page.evaluate('JSON.stringify({stats,inventory,equippedGear,patient:paperDollState.patientLoadout,combat:paperDollState.combatLoadout})'),before)
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.page.evaluate('paperDollState.appearance.face'),'face-asian')
        self.assertEqual(self.page.evaluate('paperDollState.appearance.hair'),'hair-shoulder-length')
        self.assertEqual(self.page.evaluate('paperDollState.appearance.hairColor'),'lime')
        self.assertEqual(self.page.evaluate('paperDollState.selectedGender'),'female')
        self.page.evaluate('openCustomization();selectWardrobeCategory("appearance");selectWardrobeSlot("face")')
        self.page.locator('[data-wardrobe-native-face]').click()
        self.assertIsNone(self.page.evaluate('paperDollState.appearance.face'))
        self.assertEqual(self.page.evaluate('paperDollState.appearance.hair'),'hair-shoulder-length')
        self.assertEqual(self.page.evaluate('paperDollState.appearance.hairColor'),'lime')
        self.assertEqual(self.page.locator('#wardrobe-layer-face').get_attribute('src'),self.native_head_source())
        self.assertEqual(missing,[])

    def test_hair_palette_colors_alpha_persistence_races_and_responsive_ui(self):
        self.load({'palata404_paper_doll':json.dumps({'schemaVersion':2,'selectedGender':'female','appearance':{'hair':'hair-textured-short'},'patientLoadout':{'upperBody':'patient-tunic'},'combatLoadout':{}})})
        self.assertEqual(self.page.evaluate('paperDollState.appearance.hairColor'),'original')
        missing=[]
        self.page.on('response',lambda response: missing.append(response.url) if response.status>=400 else None)
        self.page.evaluate('openCustomization();selectWardrobeCategory("appearance")')
        self.assertEqual(self.page.locator('[data-archive-slot]').evaluate_all('es=>es.map(e=>e.dataset.archiveSlot)'),['face','hair','equipment'])
        self.assertEqual(self.page.locator('#archive-left-slots .archive-slot span').all_text_contents(),['Головы','Причёски'])
        self.assertTrue(self.page.locator('#wardrobe-gender-switch').is_visible())
        self.page.locator('[data-wardrobe-slot="hair"]').click()
        self.assertEqual(self.page.locator('[data-wardrobe-card]').count(),13)
        self.assertEqual(self.page.locator('[data-wardrobe-card^="hair-f5-"]').count(),3)
        self.assertNotIn('першого комплекту',self.page.locator('.wardrobe-items').inner_text())
        self.assertNotIn('ІНВЕНТАРНИЙ ЗАПИС',self.page.locator('#wardrobe-item-detail').inner_text())
        self.assertEqual(self.page.locator('#wardrobe-item-detail h4').count(),0)
        before=self.page.evaluate('JSON.stringify({stats,inventory,equippedGear,gameProgress,patient:paperDollState.patientLoadout,combat:paperDollState.combatLoadout})')
        placements=self.page.evaluate('JSON.stringify(PAPER_DOLL_ITEMS.map(i=>[i.id,i.placementByGender]))')
        colors=self.page.evaluate('HAIR_COLORS.map(c=>c.id)')
        unchanged=self.page.locator('#wardrobe-paperdoll .char-layer:not(#wardrobe-layer-hair)').evaluate_all('images=>images.map(i=>[i.id,i.getAttribute("src"),i.style.cssText])')
        async_check='''async ([source,color])=>{
            const url=await coloredHairSource(source,color);
            const pixels=async src=>{const i=new Image();i.src=src;await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0);return {w:c.width,h:c.height,p:x.getImageData(0,0,c.width,c.height).data}};
            const a=await pixels(source),b=await pixels(url);let alpha=0,changed=0;const tones=new Set();
            for(let i=0;i<a.p.length;i+=4){if(a.p[i+3]!==b.p[i+3])alpha++;if(a.p[i+3]>192){tones.add(b.p[i]+','+b.p[i+1]+','+b.p[i+2]);if(a.p[i]!==b.p[i]||a.p[i+1]!==b.p[i+1]||a.p[i+2]!==b.p[i+2])changed++}}
            return {alpha,changed,tones:tones.size,same:url===source,dimensions:a.w===b.w&&a.h===b.h};
        }'''
        source=self.page.evaluate('selectedPaperDollItem("hair").genderVariants.female')
        for color in colors:
            self.page.evaluate('id=>setHairColor(id)',color)
            self.page.wait_for_function('''color=>['layer-hair','wardrobe-layer-hair'].every(id=>{const i=document.getElementById(id);return i.paperHairRequest?.endsWith('|'+color)&&i.complete&&i.naturalWidth>0&&!i.classList.contains('hidden')&&(paperDollState.selectedGender==='female'||color!=='original'?i.src.startsWith('data:'):!i.src.startsWith('data:'))})''',arg=color)
            result=self.page.evaluate(async_check,[source,color])
            self.assertTrue(result['dimensions']);self.assertEqual(result['alpha'],0,color)
            if color=='original': self.assertTrue(result['same'])
            else: self.assertGreater(result['changed'],1000);self.assertGreater(result['tones'],150)
            self.assertEqual(self.page.locator('#wardrobe-paperdoll .char-layer:not(#wardrobe-layer-hair)').evaluate_all('images=>images.map(i=>[i.id,i.getAttribute("src"),i.style.cssText])'),unchanged)
        self.assertLessEqual(self.page.evaluate('hairColorCache.size'),24)
        self.assertEqual(self.page.evaluate('''()=>{const s=selectedPaperDollItem('hair').genderVariants.female;return coloredHairSource(s,'orange')===coloredHairSource(s,'orange')}'''),True)
        # Rapid requests must never overwrite the newest selection or revive removed hair.
        self.page.evaluate('setHairColor("black");setGender("male");equipPaperDollItem("hair","hair-bob");setHairColor("blue");setGender("female");equipPaperDollItem("hair","hair-textured-short");setHairColor("pink")')
        self.page.wait_for_function('''async()=>{const expected=await expectedHairDisplaySource(selectedPaperDollItem('hair').genderVariants.female,'pink');return ['layer-hair','wardrobe-layer-hair'].every(id=>document.getElementById(id).getAttribute('src')===expected)}''')
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.page.evaluate('paperDollState.appearance.hairColor'),'pink')
        self.page.evaluate('openCustomization();selectWardrobeCategory("hair")')
        self.page.locator('[data-hair-color="pink"][aria-pressed="true"]').wait_for()
        for gender in ['male','female']:
            for item in ['hair-messy','hair-bob','hair-double-buns','hair-classic-short','hair-textured-short','hair-shoulder-length']:
                self.page.evaluate('([gender,id])=>{setGender(gender);equipPaperDollItem("hair",id);setHairColor("platinum")}',[gender,item])
                src=self.page.evaluate('selectedPaperDollItem("hair").genderVariants[paperDollState.selectedGender]')
                self.assertEqual(self.page.evaluate(async_check,[src,'platinum'])['alpha'],0)
                self.page.wait_for_function('''async()=>document.getElementById('wardrobe-layer-hair').getAttribute('src')===await expectedHairDisplaySource(selectedPaperDollItem('hair').genderVariants[paperDollState.selectedGender],'platinum')''')
        self.page.evaluate('equipPaperDollItem("hair","hair-none")')
        self.assertIsNone(self.page.locator('#wardrobe-layer-hair').get_attribute('src'))
        self.assertEqual(self.page.evaluate('JSON.stringify(PAPER_DOLL_ITEMS.map(i=>[i.id,i.placementByGender]))'),placements)
        self.assertEqual(self.page.evaluate('JSON.stringify({stats,inventory,equippedGear,gameProgress,patient:paperDollState.patientLoadout,combat:paperDollState.combatLoadout})'),before)
        results=ROOT/'test-results';results.mkdir(exist_ok=True)
        for mode in ['patient','combat']:
            self.page.evaluate('mode=>setPaperDollView(mode)',mode)
            for width,height in [(1920,1080),(1280,800),(390,844),(320,568)]:
                self.page.set_viewport_size({'width':width,'height':height})
                self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'),width)
                self.assertLessEqual(self.page.locator('.wardrobe-items').evaluate('e=>e.scrollWidth-e.clientWidth'),1)
                self.open_hair_palette()
                self.assertTrue(self.page.locator('[data-hair-color="original"]').is_visible())
                self.page.locator('[data-hair-color="black"]').click()
                self.assertGreaterEqual(self.page.locator('[data-hair-color="black"]').bounding_box()['height'],26)
                self.page.screenshot(path=str(results/f'hair-palette-{mode}-{width}.png'))
        self.assertEqual(missing,[])

    def test_hair_pack_ui_choices_shared_persistence_mobile_and_real_render_previews(self):
        self.page.emulate_media(reduced_motion='reduce')
        # Immutable catalog-authoring geometry (including its before/after resize recipe).
        # Current own-head native layers are covered by the accepted male integration checks.
        self.context.route('**/male-hair-fit.js?*',lambda route:route.fulfill(content_type='application/javascript',body='function maleHairReviewFor(){return null} function maleReviewedHead(face){return face} function maleReviewedHairParts(item,gender,face,parts){return parts}'))
        self.load()
        self.page.evaluate('openCustomization();setPaperDollView("combat");equipPaperDollItem("upperBody","patient-tunic");setPaperDollView("patient");')
        wardrobe=self.page.locator('#custom-modal')
        wardrobe.locator('[data-archive-slot="appearance"]').click()
        wardrobe.locator('[data-wardrobe-slot="hair"]').click()
        self.assertEqual(wardrobe.locator('[data-wardrobe-card]').count(),13)
        self.assertEqual(self.page.evaluate('selectedPaperDollItem("hair").id'),'hair-none')
        before=self.page.evaluate('JSON.stringify({stats,inventory,equippedGear,gameProgress,patient:paperDollState.patientLoadout,combat:paperDollState.combatLoadout})')
        results=ROOT/'test-results';results.mkdir(exist_ok=True)
        new_choices=['hair-classic-short','hair-textured-short','hair-shoulder-length']
        fit_review_before={
            ('male','hair-messy'):{'x':362.339805814815,'y':-29.293952,'width':211.116144785185,'height':256.9470636,'stretchX':True},
            ('female','hair-shoulder-length'):{'x':325.618976,'y':12.903985568,'width':293.530982976,'height':293.530982976},
            ('female','hair-textured-short'):{'x':366.65,'y':-16.430375,'width':216.15825,'height':216.15825},
            ('male','hair-shoulder-length'):{'x':340.320000325,'y':22.61025,'width':256.7565,'height':256.7565},
        }
        choices=['hair-messy','hair-bob','hair-double-buns']+new_choices
        def emit(name,locator):
            locator.screenshot(path=str(results/f'{name}.png'))
            if os.getenv('GITHUB_ACTIONS')=='true':
                preview=locator.screenshot(type='jpeg',quality=85)
                print('HAIR_PACK_01_PREVIEW:'+json.dumps({'name':name,'jpeg':base64.b64encode(preview).decode()},separators=(',',':')),flush=True)
        for gender in ['male','female']:
            self.page.set_viewport_size({'width':1280,'height':800})
            wardrobe.get_by_role('button',name='Женщина' if gender=='female' else 'Мужчина',exact=True).click()
            self.page.evaluate('''gender=>{
                const gallery=document.createElement('section');gallery.id='hair-review-gallery';
                Object.assign(gallery.style,{display:'none',position:'fixed',top:'0',left:'0',width:'984px',padding:'12px',gap:'12px',gridTemplateColumns:'repeat(3,1fr)',background:'#e7ddc8',color:'#30261e',zIndex:'2147483647',font:'16px/1.4 sans-serif'});
                document.body.append(gallery);
            }''',gender)
            for width,height in [(1280,800),(390,844),(320,568)]:
                self.page.set_viewport_size({'width':width,'height':height})
                for mode in ['patient','combat']:
                    wardrobe.get_by_role('button',name='Пациент' if mode=='patient' else 'Трип',exact=True).click()
                    for choice in choices:
                        card=wardrobe.locator(f'[data-wardrobe-card="{choice}"]');card.click()
                        action=wardrobe.locator(f'[data-wardrobe-action="{choice}"]')
                        if action.is_enabled():action.click()
                        self.assertEqual(self.page.evaluate('paperDollState.appearance.hair'),choice)
                        item=self.page.evaluate('id=>PAPER_DOLL_ITEMS.find(item=>item.id===id)',choice)
                        source=item['genderVariants'][gender]
                        self.page.wait_for_function('''async source=>{const expected=await expectedHairDisplaySource(source,'original');return ['layer-hair','wardrobe-layer-hair'].every(id=>{
                            const image=document.getElementById(id);return image.getAttribute('src')===expected&&image.complete
                                &&image.naturalWidth>0&&!image.classList.contains('hidden')})}''',arg=source)
                        display_source=self.page.evaluate("async source=>await expectedHairDisplaySource(source,'original')",source)
                        # Decoded images can precede the browser's next layout/paint commit.
                        self.page.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
                        for prefix in ['', 'wardrobe-']:
                            layer=self.page.locator(f'#{prefix}layer-hair')
                            self.assertEqual(layer.get_attribute('src'),display_source)
                            placement=layer.evaluate('''image=>{
                                const host=image.parentElement.getBoundingClientRect(),r=image.getBoundingClientRect();
                                return {x:(r.x-host.x)/host.width*941,y:(r.y-host.y)/host.height*1672,
                                    width:r.width/host.width*941,height:r.height/host.height*1672,
                                    scaleX:r.width/image.naturalWidth,scaleY:r.height/image.naturalHeight,frameWidth:host.width,
                                    order:Number(getComputedStyle(image).zIndex),inline:image.style.cssText,computed:{left:getComputedStyle(image).left,width:getComputedStyle(image).width,transform:getComputedStyle(image).transform,animation:getComputedStyle(image).animation}};
                            }''')
                            registration={'x':0,'y':0,'width':941,'height':1672} if gender=='female' else item['placementByGender'][gender]
                            for key in ['x','y','width','height']:
                                self.assertAlmostEqual(placement[key],registration[key],delta=1,msg=(gender,mode,choice,prefix,key,placement,registration))
                            stretched=choice=='hair-messy' and gender=='male'
                            self.assertEqual(layer.evaluate('e=>getComputedStyle(e).objectFit'),'fill' if stretched else 'contain')
                            if stretched:
                                # CSS layout rounds each percentage edge to subpixels; assess error in rendered pixels.
                                self.assertAlmostEqual((placement['x']+placement['width'])*placement['frameWidth']/941,
                                    573.4559506*placement['frameWidth']/941,delta=.05)
                                self.assertAlmostEqual(placement['scaleX']/placement['scaleY'],209.373552192592/205.6309596,delta=.001)
                            else:
                                self.assertAlmostEqual(placement['scaleX'],placement['scaleY'],delta=.001)
                            self.assertLess(placement['order'],self.page.locator(f'#{prefix}layer-headwear').evaluate('e=>Number(e.style.zIndex)'))
                        self.assert_patient_tunic_layers(gender)
                        self.assertEqual(wardrobe.locator(f'[data-paper-image-item="{choice}"]:visible').count(),0)
                        self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'),width)
                        self.assertGreaterEqual(action.bounding_box()['height'],44)
                        if width==1280 and mode=='patient':
                            name=f'{gender}-{choice}'
                            if os.getenv('GITHUB_ACTIONS')=='true':
                                metrics=self.page.locator('#wardrobe-paperdoll').evaluate('e=>{const r=e.getBoundingClientRect();return {width:r.width,height:r.height,scale:r.width/941}}')
                                print('HAIR_FIT_METRICS:'+json.dumps({'gender':gender,'choice':choice,'frame':metrics}),flush=True)
                            self.page.screenshot(path=str(results/f'{name}-game.png'))
                            emit(name+'-wardrobe',wardrobe.locator('.wardrobe-stage'))
                            # Review copies are exact clones of the actual game
                            # component, enlarged as a whole, never new artwork.
                            self.page.evaluate('''({name,title,zoom,isNew})=>{
                                const source=document.getElementById('wardrobe-paperdoll');
                                const copy=()=>{const clone=source.cloneNode(true);clone.removeAttribute('id');
                                    clone.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
                                    Object.assign(clone.style,{position:'absolute',width:'941px',height:'1672px',maxWidth:'none',maxHeight:'none',margin:'0',bottom:'auto',transformOrigin:'top left'});return clone;};
                                const card=document.createElement('article'),heading=document.createElement('h3');
                                heading.textContent=title;Object.assign(heading.style,{font:'bold 16px/1.4 sans-serif',minHeight:'48px',margin:'0 0 8px'});
                                const scene=document.createElement('div');Object.assign(scene.style,{position:'relative',width:'304px',height:'522px',overflow:'hidden',backgroundImage:getComputedStyle(document.querySelector('.wardrobe-stage')).backgroundImage,backgroundPosition:'center bottom',backgroundSize:'auto 100%'});
                                const full=copy();Object.assign(full.style,{left:'10px',top:'8px',transform:'scale(.30)'});scene.append(full);card.append(heading,scene);if(isNew)document.getElementById('hair-review-gallery').append(card);
                                const head=document.createElement('div');head.id='hair-native-review';
                                Object.assign(head.style,{position:'fixed',left:'0',top:'0',width:(400*zoom)+'px',height:(350*zoom)+'px',overflow:'hidden',background:zoom===2?'#faf8f0':'#b4bcb2',zIndex:'2147483647'});
                                const native=copy();Object.assign(native.style,{left:(-275*zoom)+'px',top:'0',transform:'scale('+zoom+')'});head.append(native);document.body.append(head);
                            }''',{'name':name,'title':item['name'],'zoom':2 if choice in new_choices or (gender=='male' and choice=='hair-messy') else 1,'isNew':choice in new_choices})
                            self.page.wait_for_function('''()=>[...document.querySelectorAll('#hair-native-review img[src]')].every(image=>image.complete&&image.naturalWidth>0)''')
                            emit(name+'-head',self.page.locator('#hair-native-review'))
                            if choice in new_choices or (gender=='male' and choice=='hair-messy'):
                                self.page.evaluate("document.getElementById('hair-native-review').style.background='#1c2023'")
                                emit(name+'-head-dark',self.page.locator('#hair-native-review'))
                            if gender=='male' and choice=='hair-messy':
                                self.page.evaluate('''()=>{
                                    const head=document.getElementById('hair-native-review');
                                    Object.assign(head.style,{height:'360px',background:'#faf8f0'});
                                    Object.assign(head.firstElementChild.style,{left:'-1500px',transform:'scale(4)'});
                                }''')
                                emit(name+'-crown-audit-4x',self.page.locator('#hair-native-review'))
                            if (gender,choice) in fit_review_before:
                                target=dict(item['placementByGender'][gender])
                                for label,trial in [('before',fit_review_before[(gender,choice)]),('after',target)]:
                                    self.page.evaluate('''({choice,placement})=>{
                                        Object.assign(PAPER_DOLL_ITEMS.find(item=>item.id===choice).placementByGender[paperDollState.selectedGender],placement);['character-paperdoll','wardrobe-paperdoll'].forEach(id=>document.getElementById(id).paperDollVisualKey=null);renderPaperDoll();
                                        const head=document.getElementById('hair-native-review');
                                        Object.assign(head.style,{width:'800px',height:'700px',background:'#faf8f0'});
                                        const clone=document.getElementById('wardrobe-paperdoll').cloneNode(true);
                                        clone.removeAttribute('id');clone.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
                                        Object.assign(clone.style,{position:'absolute',width:'941px',height:'1672px',maxWidth:'none',maxHeight:'none',margin:'0',bottom:'auto',left:'-550px',top:'0',transformOrigin:'top left',transform:'scale(2)'});head.replaceChildren(clone);
                                    }''',{'choice':choice,'placement':trial})
                                    self.page.wait_for_function('''()=>[...document.querySelectorAll('#hair-native-review img[src]')].every(image=>image.complete&&image.naturalWidth>0)''')
                                    emit(name+'-fit8-'+label+'-head',self.page.locator('#hair-native-review'))
                                    if gender=='male' and choice=='hair-messy':
                                        frame=self.page.locator('#wardrobe-paperdoll').evaluate('e=>e.getBoundingClientRect().width')
                                        right=self.page.locator('#wardrobe-layer-hair').evaluate('e=>{const p=e.parentElement.getBoundingClientRect(),r=e.getBoundingClientRect();return(r.right-p.left)/p.width*941}')
                                        self.assertAlmostEqual(right,573.4559506,delta=.15)
                                        if label=='after':
                                            added=fit_review_before[(gender,choice)]['x']-trial['x']
                                            # Preserve the approved native shift; display pixels vary with the new responsive stage.
                                            self.assertAlmostEqual(added,-1.742592592593,delta=.00001)
                                        self.page.evaluate('''()=>{
                                            const head=document.getElementById('hair-native-review');Object.assign(head.style,{width:'1200px',height:'800px'});
                                            Object.assign(head.firstElementChild.style,{left:'-1300px',top:'-160px',transform:'scale(4)'});
                                        }''')
                                        emit(name+'-fit8-'+label+'-ears-4x',self.page.locator('#hair-native-review'))
                                    if gender=='male' and choice=='hair-shoulder-length':
                                        self.page.evaluate("document.getElementById('hair-native-review').style.background='#1c2023'")
                                        emit(name+'-fit8-'+label+'-head-dark',self.page.locator('#hair-native-review'))
                                self.page.evaluate('''({choice,placement})=>{Object.assign(PAPER_DOLL_ITEMS.find(item=>item.id===choice).placementByGender[paperDollState.selectedGender],placement);['character-paperdoll','wardrobe-paperdoll'].forEach(id=>document.getElementById(id).paperDollVisualKey=null);renderPaperDoll();}''',{'choice':choice,'placement':target})
                            self.page.evaluate('document.getElementById("hair-native-review").remove()')
                        elif width==390:
                            self.page.screenshot(path=str(results/f'{gender}-{choice}-{mode}-mobile.png'))
            self.page.set_viewport_size({'width':1280,'height':800})
            self.page.evaluate('document.getElementById("hair-review-gallery").style.display="grid"')
            self.page.wait_for_function('''()=>[...document.querySelectorAll('#hair-review-gallery img[src]')].every(image=>image.complete&&image.naturalWidth>0)''')
            emit(gender+'-hairstyles-pack-02-overview',self.page.locator('#hair-review-gallery'))
            self.page.evaluate('document.getElementById("hair-review-gallery").remove()')
        self.assertEqual(self.page.evaluate('JSON.stringify({stats,inventory,equippedGear,gameProgress,patient:paperDollState.patientLoadout,combat:paperDollState.combatLoadout})'),before)
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.page.evaluate('paperDollState.appearance.hair'),'hair-shoulder-length')
        self.page.evaluate('openCustomization();selectWardrobeCategory("hair")')
        self.assertEqual(wardrobe.locator('[data-wardrobe-card="hair-shoulder-length"]').get_attribute('data-equipped'),'true')
        wardrobe.locator('[data-wardrobe-card="hair-none"]').click()
        wardrobe.locator('[data-wardrobe-action="hair-none"]').click()
        for prefix in ['', 'wardrobe-']:
            layer=self.page.locator(f'#{prefix}layer-hair')
            self.assertIsNone(layer.get_attribute('src'));self.assertTrue(layer.evaluate('e=>e.classList.contains("hidden")'))
        self.assert_patient_tunic_layers('female')
        emit('female-hair-none',wardrobe.locator('.wardrobe-stage'))
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.page.evaluate('paperDollState.appearance.hair'),'hair-none')
        self.page.evaluate('openCustomization();selectWardrobeCategory("hair");setGender("male")')
        self.assertIsNone(self.page.locator('#layer-hair').get_attribute('src'))
        emit('male-hair-none',wardrobe.locator('.wardrobe-stage'))

    def test_trial_faces_are_not_loaded_or_selectable_after_old_save_migration(self):
        requests=[]
        self.page.on('request',lambda request:requests.append(request.url))
        self.load({'palata404_gender':'female','palata404_face':'face_3.png'})
        for index in range(1,7):
            self.page.evaluate('''id=>localStorage.setItem('palata404_paper_doll',JSON.stringify({schemaVersion:2,selectedGender:'female',activeViewMode:'combat',appearance:{face:id,hair:'old-hair'},patientLoadout:{armor:'gear-br1'},combatLoadout:{weapon:'gear-pm'}}))''',f'face_{index}.png')
            self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
            self.page.evaluate('openCustomization(); setWardrobeTab("face");')
            self.assertIsNone(self.page.evaluate('paperDollState.appearance.face'))
            self.assertEqual(self.page.evaluate('paperDollState.appearance.hair'),'old-hair')
            self.assertEqual(self.page.evaluate('paperDollState.patientLoadout.armor'),'gear-br1')
            self.assertEqual(self.page.evaluate('paperDollState.combatLoadout.weapon'),'gear-pm')
            self.assertEqual(self.page.locator('[data-wardrobe-card]').count(),15)
            for prefix in ['', 'wardrobe-']:
                self.assertEqual(self.page.locator(f'#{prefix}layer-face').get_attribute('src'),self.native_head_source())
                host='#wardrobe-paperdoll' if prefix else '#character-paperdoll'
                animated=self.page.locator(host).get_attribute('data-avatar-core-ready')=='true'
                self.assertTrue(self.page.locator(host+' canvas' if animated else f'#{prefix}layer-body').is_visible())
        self.assertFalse(any(re.search(r'/face_[1-6]\.png',url) for url in requests))

    def test_equipment_swap_reload_and_legacy_training_bonus(self):
        self.load({
            'palata404_inventory': json.dumps([
                {'name':'Іржавий ніж','category':'weapon'},
                {'name':'Штурмовий АКС-74У','category':'weapon','damageBonus':35},
                {'name':'Побитий шолом санітара','category':'helmet'},
                {'name':'Бронежилет БР-1','category':'armor'}]),
            'palata404_stats': json.dumps({'damage': 51, 'armor': 40, 'gymRounds': 2}),
            'palata404_equipped': json.dumps({
                'weapon': 'Штурмовий АКС-74У', 'helmet': 'Побитий шолом санітара', 'armor': 'Бронежилет БР-1'}),
        })
        self.assertEqual(self.state()['damage'], 51)
        self.equip('Іржавий ніж')
        self.assertEqual(self.state()['damage'], 24)
        self.equip('Іржавий ніж')
        self.assertEqual(self.state()['damage'], 16)
        self.equip('Побитий шолом санітара')
        self.assertEqual(self.state()['armor'], 28)
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.state()['damage'], 16)
        self.assertEqual(self.state()['armor'], 28)

    def test_shop_and_medicine_effects_match_in_and_out_of_battle(self):
        self.load({'palata404_stats': json.dumps({'silver': 2000, 'bucks': 100})})
        self.page.evaluate('''() => {
            buyMedicalItem('stamina_full', 10, 'bucks');
            buyMedicalItem('hp_10', 30, 'silver');
            buyMedicalItem('hp_full', 150, 'silver');
            buyMedicalItem('madness_pills', 50, 'silver');
            stats.energy = 10; stats.hp = 20; updateUI();
        }''')
        self.assertEqual(self.state()['bucks'], 90)
        self.assertEqual(self.state()['silver'], 1770)
        self.use('Стимулятор')
        self.assertEqual(self.state()['energy'], 100)
        self.use('Мала аптечка')
        self.assertEqual(self.state()['hp'], 30)
        self.page.locator('#stash-items').get_by_role('button', name='Таблетки «Аміназин»').click()
        self.assertTrue(self.page.locator('#item-action-btn').is_disabled())
        self.assertEqual(self.state()['madness'], 0)
        self.assertEqual(self.page.evaluate("inventory.find(i=>i.effectType==='madness').count"), 1)
        self.page.evaluate('closeInventory()')
        self.go_to_trip_boss()
        self.page.locator('#encounter-sheet[open] .encounter-start').click()
        self.page.evaluate('stats.hp = 20; updateBattleUI();')
        self.page.locator('#medkit-btn-big').click()
        self.assertEqual(self.state()['hp'], 100)
        self.assertEqual(self.page.locator('#medkit-count-big').inner_text(), '0')
        self.page.evaluate('openFleeConfirmModal()')
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.state()['hp'], 100)

    def test_invalid_purchase_and_full_health_do_not_spend_resources(self):
        self.load()
        self.page.evaluate("buyMedicalItem('hp_10', -5, 'silver'); buyMedicalItem('unknown', 1, 'silver');")
        self.assertEqual(self.state()['silver'], 150)
        self.page.evaluate("buyMedicalItem('hp_10', 30, 'silver')")
        self.use('Мала аптечка')
        self.assertEqual(self.page.evaluate("inventory.find(i=>i.name==='Мала аптечка').count"), 1)

    def test_gym_energy_psychosis_and_dossier_refresh(self):
        self.load()
        self.page.evaluate('openGym()')
        self.page.locator('#gym-exercises-list button').first.click()
        self.assertEqual(self.state()['energy'], 98)
        self.assertEqual(self.state()['exp'], 5)
        # The current mode belongs to the quest state; writing madness directly
        # is normalized back to Patient. Exercise the real room switch instead.
        self.page.evaluate('closeGym()')
        from tests import quest_ui_support as ui
        ui.switch_mode(self.page)
        self.page.evaluate('doGymExercise("squats"); openDossier();')
        self.assertEqual(self.state()['energy'], 98)
        self.assertEqual(self.page.locator('#dossier-madness-attacks').inner_text(), '4')
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.page.evaluate('gymComplex.exercises[0].current'), 1)

    def test_energy_regeneration_after_offline_time(self):
        self.load({'palata404_stats': '{"energy":90}',
                   'palata404_last_time': str(0)})
        self.page.evaluate('energyLastTime = Date.now()-5*120000; updateEnergyTimer();')
        self.assertEqual(self.state()['energy'], 95)
        self.page.evaluate('updateEnergyTimer()')
        self.assertEqual(self.state()['energy'], 95)
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.state()['energy'], 95)

    def test_map_unlock_is_persistent_and_locked_floor_stays_closed(self):
        self.load({'palata404_stats': '{"madness":100,"energy":100}'})
        self.page.evaluate('toggleMapModal(true); openFloorMap(10);')
        self.assertEqual(self.page.locator('.node-locked').count(), 1)
        self.page.locator('.map-node-pin').filter(has_text='Завал').click()
        self.assertEqual(self.page.locator('.node-locked').count(), 0)
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.page.evaluate('toggleMapModal(true); openFloorMap(10);')
        self.assertEqual(self.page.locator('.node-locked').count(), 0)
        self.page.evaluate('showFloorsList(); openFloorMap(9);')
        self.assertTrue(self.page.locator('#map-floors-view').is_visible())

    def test_battle_damage_armor_victory_and_single_reward(self):
        self.load(query='?dev=1')
        self.go_to_trip_boss(equipment=('Штурмовий АКС-74У', 'Побитий шолом санітара', 'Бронежилет БР-1'))
        self.page.clock.install()
        self.page.locator('#encounter-sheet[open] .encounter-start').click()
        self.page.locator('#battle-arena-screen').click(position={'x': 400, 'y': 200})
        self.assertEqual(self.page.evaluate('bossCurrentHp'), 75)
        self.assertEqual(self.page.locator('#b-boss-hp').inner_text(), '75/120')
        self.page.clock.run_for(600)
        self.assertEqual(self.state()['hp'], 100 - self.page.evaluate('Math.ceil(bossesDatabase.nurse.damage*100/140)'))
        self.page.clock.run_for(4000)
        self.page.evaluate('performPlayerAttack()')
        self.page.clock.run_for(4000)
        self.page.evaluate('performPlayerAttack()')
        self.assertTrue(self.page.locator('#nurse-victory-modal').is_visible())
        earned = self.state()['silver']
        self.page.evaluate('handleVictory()')
        self.assertEqual(self.state()['silver'], earned)
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.state()['bossesKilled'], 1)

    def test_phone_layout_dialogs_rotation_and_keyboard(self):
        self.load()
        load_open_ward(self.page)
        self.page.locator('.room-trip-switch').click()
        for width, height in [(320,568),(390,844),(768,1024),(844,390)]:
            with self.subTest(viewport=(width,height)):
                self.page.set_viewport_size({'width':width,'height':height})
                self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'), width)
                self.page.evaluate('openSettings()')
                self.assertTrue(self.page.locator('#settings-modal').is_visible())
                self.page.keyboard.press('Escape')
                self.assertFalse(self.page.locator('#settings-modal').is_visible())
                self.page.locator('#location-card-box').click()
                self.page.locator('.quest-map-pin[data-room="nurse"]').click()
                button = self.page.locator('#encounter-sheet[open] .encounter-start')
                button.scroll_into_view_if_needed()
                box = button.bounding_box()
                self.assertGreaterEqual(box['x'], 0)
                self.assertLessEqual(box['x']+box['width'], width+1)
                button.click()
                self.assertTrue(self.page.locator('#nurse-battle-modal').is_visible())
                self.page.evaluate('openFleeConfirmModal()')
        self.page.evaluate('closeOtherModals();')
        self.page.locator('.hud-patient-name').focus()
        self.page.keyboard.press('Enter')
        self.assertTrue(self.page.locator('#dossier-modal').is_visible())

    def test_touch_navigation_and_arena_fit(self):
        # A mobile context also exercises coarse-pointer CSS and tap events.
        context = self.browser.new_context(viewport={'width': 390, 'height': 844},
                                           is_mobile=True, has_touch=True, device_scale_factor=3)
        context.add_init_script('window.__PALATA_TEST_DIRECT__=true;')
        context.route('https://**/*', lambda route: route.abort())
        page = context.new_page()
        page.on('pageerror', lambda error: self.errors.append(str(error)))
        page.on('dialog', lambda dialog: dialog.accept())
        try:
            page.goto(self.url, wait_until='networkidle')
            page.get_by_role('button', name='Инвентарь', exact=True).tap()
            self.assertTrue(page.locator('#inventory-modal').is_visible())
            page.locator('#inventory-modal .btn-close-mini').tap()
            load_open_ward(page)
            page.locator('.room-trip-switch').tap()
            page.locator('#location-card-box').tap()
            page.locator('.quest-map-pin[data-room="nurse"]').tap()
            page.locator('#encounter-sheet[open] .encounter-start').tap()
            page.locator('#nurse-battle-modal').wait_for(state='visible')
            box = page.locator('#battle-arena-scale').bounding_box()
            self.assertGreaterEqual(box['x'], -1)
            self.assertGreaterEqual(box['y'], -1)
            self.assertLessEqual(box['x'] + box['width'], 391)
            self.assertLessEqual(box['y'] + box['height'], 845)
            results = ROOT / 'test-results'
            results.mkdir(exist_ok=True)
            page.screenshot(path=str(results / 'mobile-battle.png'), full_page=True)
            # Decorative sprites don't receive pointer events; the arena underneath does.
            target = page.locator('#nurse-boss-sprite').bounding_box()
            x = target['x'] + target['width'] / 2
            y = target['y'] + target['height'] / 2
            self.assertTrue(page.evaluate('''({x,y}) => Boolean(
                document.elementFromPoint(x,y)?.closest('#battle-arena-screen'))''', {'x': x, 'y': y}))
            page.touchscreen.tap(x, y)
            self.assertEqual(page.evaluate('bossCurrentHp'), 110)
            page.evaluate('openFleeConfirmModal()')
            page.screenshot(path=str(results / 'mobile-lobby.png'), full_page=True)
        finally:
            context.close()

    def test_local_icons_render_in_static_and_dynamic_views(self):
        self.load()
        static_icons = re.findall(r'<img[^>]+class="game-icon[^"]*"', (ROOT / 'index.html').read_text())
        self.assertGreater(len(static_icons), 0)
        self.assertGreaterEqual(self.page.locator('img.game-icon').count(), len(static_icons))
        self.assertEqual(self.page.locator('#medkit-btn-small img').get_attribute('src'), 'assets/icons/medkit.svg')
        self.assertEqual(self.page.locator('#medkit-btn-big img').get_attribute('src'), 'assets/icons/surgery.svg')
        load_open_ward(self.page)
        visit_room(self.page, 'procedure')
        self.page.locator('[data-medical-shop="true"]').click()
        small = self.page.get_by_role('button', name='Придбати малу аптечку за 30 срібла', exact=True)
        self.assertEqual(small.count(), 1)
        small.click()
        self.page.evaluate('closeProcedureRoom();openInventory()')
        self.assertEqual(self.page.locator('#stash-items .mc-slot').count(), 1)
        self.assertEqual(self.page.locator('#inventory-modal .filter-btn').count(), 3)
        self.assertEqual(self.page.evaluate("inventory.filter(i=>i.category==='weapon').map(i=>i.modelId)"), ['gear-knife'])
        self.page.evaluate('renderGymModal();renderMedicalRooms()')
        for selector in ['#stash-items', '#gym-exercises-list', '#rooms-list-container']:
            self.assertGreater(self.page.locator(selector + ' img.game-icon').count(), 0)
            self.assertTrue(self.page.evaluate('''selector => [...document.querySelectorAll(selector+' img.game-icon')]
                .every(img => img.getAttribute('src').startsWith('assets/icons/'))''', selector))
        self.page.evaluate('showCustomToast("⚠️ Тест повідомлення")')
        self.assertEqual(self.page.locator('#toast-message .game-icon').get_attribute('src'),
                         'assets/icons/warning.svg')
        self.assertNotIn('⚠', self.page.locator('#toast-message').inner_text())
        self.page.wait_for_function('''() => [...document.querySelectorAll('img.game-icon')]
            .every(img => img.complete && img.naturalWidth > 0)''')

    def test_legacy_item_icons_and_untrusted_icon_urls(self):
        self.load({'palata404_inventory': json.dumps([
            {'name':'Старий ключ','icon':'🗝️','category':'other','count':3},
            {'name':'Невідомий предмет','icon':'https://example.org/track.svg','category':'other','count':2}
        ])})
        self.page.evaluate('openInventory()')
        icons = self.page.locator('#stash-items .game-icon')
        self.assertEqual(icons.nth(0).get_attribute('src'), 'assets/icons/key.svg')
        self.assertEqual(icons.nth(1).get_attribute('src'), 'assets/icons/box.svg')
        self.assertEqual(self.page.locator('#stash-items .item-count').first.inner_text(), '3')
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.page.evaluate('inventory[0].count'), 3)

    def test_victory_protocol_identity_rewards_and_archive_reopen(self):
        self.load()
        self.go_to_trip_boss()
        previous_id = None
        for key, code, number, exp, silver in [('nurse','404-KL','№001',52,31), ('doctor','404-IZ','№002',126,84)]:
            with self.subTest(boss=key):
                if key == 'doctor':
                    self.page.evaluate('closeDetailedBattleReport();toggleMapModal(true)')
                    self.page.locator('.quest-map-pin[data-room="doctor"]').click()
                before = self.state()['silver']
                expected_wallet = before + silver + (100 if key == 'doctor' else 0)
                self.page.evaluate('stats.baseDamage=300; recalculateEquipmentStats()')
                self.page.locator('#encounter-sheet[open] .encounter-start').click()
                self.assertEqual(self.page.evaluate('currentBattleSession.bossKey'),key)
                self.page.evaluate('performPlayerAttack()')
                self.assertTrue(self.page.locator('#nurse-victory-modal').is_visible())
                self.assertEqual(self.page.locator('#victory-summary-exp').inner_text(), f'+{exp}')
                self.assertEqual(self.page.locator('#victory-summary-silver').inner_text(), f'+{silver}')
                self.assertEqual(self.page.locator('#victory-summary-boss').inner_text(), self.page.evaluate('lastBattleResult.boss.name'))
                self.assertTrue(self.page.locator('#victory-summary-mvp').is_visible())
                if self.page.locator('#level-notice').is_visible():
                    self.page.locator('#level-notice button').click()
                self.page.get_by_role('button', name='Детальний звіт', exact=True).click()
                self.assertFalse(self.page.locator('#nurse-victory-modal').is_visible())
                self.assertTrue(self.page.locator('#battle-detail-modal').is_visible())
                self.assertEqual(self.page.locator('#victory-boss-id').inner_text(), key)
                self.assertEqual(self.page.locator('#victory-case-code').inner_text(), code)
                self.assertEqual(self.page.locator('#victory-boss-number').inner_text(), number)
                self.assertEqual(self.page.locator('#victory-total-exp').inner_text(), str(exp))
                self.assertEqual(self.page.locator('#victory-total-silver').inner_text(), str(silver))
                self.assertEqual(self.state()['silver'], expected_wallet)
                current_id = self.page.locator('#victory-report-id').inner_text()
                self.assertNotEqual(current_id, previous_id)
                previous_id = current_id
                self.page.evaluate('handleVictory(); closeDetailedBattleReport(); openDetailedBattleReport();')
                self.assertEqual(self.state()['silver'], expected_wallet)
                self.assertEqual(self.page.locator('#victory-statistics-body tr').count(), 1)
                self.assertEqual(self.page.locator('#victory-rewards').count(), 1)
        after = self.state()
        self.page.reload(wait_until='networkidle')
        self.page.locator('[onclick="openSettings()"]:visible').click()
        self.page.get_by_role('button', name='Останній протокол бою', exact=True).click()
        self.page.get_by_role('button', name='Детальний звіт', exact=True).click()
        self.assertEqual(self.page.locator('#victory-case-code').inner_text(), '404-IZ')
        self.assertEqual(self.state()['silver'], after['silver'])
        self.assertEqual(self.state()['bossesKilled'], after['bossesKilled'])

    def test_victory_protocol_mobile_scroll_and_controls(self):
        self.load()
        self.page.evaluate('stats.baseDamage=300; recalculateEquipmentStats(); startBossFight("doctor"); performPlayerAttack();')
        results = ROOT / 'test-results'
        results.mkdir(exist_ok=True)
        for width, height in [(320,568),(390,844),(844,390),(1280,800)]:
            with self.subTest(viewport=(width,height)):
                self.page.set_viewport_size({'width':width,'height':height})
                self.page.evaluate('openDetailedBattleReport()')
                report = self.page.locator('#victory-detail-document')
                box = report.bounding_box()
                self.assertGreaterEqual(box['x'], 0)
                self.assertGreaterEqual(box['y'], 0)
                self.assertLessEqual(box['x']+box['width'], width+1)
                self.assertLessEqual(box['y']+box['height'], height+1)
                self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'), width)
                if width < 900:
                    self.assertTrue(self.page.locator('.report-table-scroll').evaluate('e=>e.scrollWidth>e.clientWidth'))
                for button in self.page.locator('#battle-detail-modal .report-actions button').all():
                    button.scroll_into_view_if_needed()
                    action = button.bounding_box()
                    self.assertGreaterEqual(action['x'], 0)
                    self.assertLessEqual(action['x']+action['width'], width+1)
                    self.assertGreaterEqual(action['height'], 44)
                report.evaluate('e=>e.scrollTop=0')
                self.page.screenshot(path=str(results/f'victory-{width}x{height}.png'))
                self.page.get_by_role('button', name='Закрити детальний звіт', exact=True).click()
                self.assertFalse(self.page.locator('#battle-detail-modal').is_visible())
                self.assertTrue(self.page.locator('#nurse-victory-modal').is_visible())

    def test_compact_victory_fits_desktop_and_keeps_mobile_actions_visible(self):
        self.load()
        self.page.evaluate('stats.baseDamage=300; recalculateEquipmentStats(); startBossFight("doctor"); performPlayerAttack();')
        results = ROOT / 'test-results'
        results.mkdir(exist_ok=True)
        for width, height in [(1280,800),(1366,768),(1024,600),(320,568),(390,844),(844,390),(320,320)]:
            with self.subTest(viewport=(width,height)):
                self.page.set_viewport_size({'width':width,'height':height})
                self.page.evaluate('openLastBattleResult()')
                report = self.page.locator('.victory-summary')
                box = report.bounding_box()
                self.assertGreaterEqual(box['x'], 0)
                self.assertGreaterEqual(box['y'], 0)
                self.assertLessEqual(box['x']+box['width'], width+1)
                self.assertLessEqual(box['y']+box['height'], height+1)
                self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'), width)
                if width >= 1024:
                    for selector in ['.victory-summary', '#victory-summary-content']:
                        self.assertTrue(self.page.locator(selector).evaluate('e=>e.scrollHeight<=e.clientHeight+1'))
                    self.assertTrue(self.page.locator('#victory-summary-items').is_visible())
                for button in self.page.locator('.victory-summary-actions button').all():
                    action = button.bounding_box()
                    self.assertGreaterEqual(action['x'], 0)
                    self.assertGreaterEqual(action['y'], 0)
                    self.assertLessEqual(action['x']+action['width'], width+1)
                    self.assertLessEqual(action['y']+action['height'], height+1)
                    self.assertGreaterEqual(action['height'], 44)
                    self.assertTrue(button.evaluate('e=>{const r=e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}'))
                self.page.screenshot(path=str(results/f'victory-summary-{width}x{height}.png'))
                self.page.get_by_role('button', name='Детальний звіт', exact=True).click()
                self.assertTrue(self.page.locator('#battle-detail-modal').is_visible())
                self.page.keyboard.press('Escape')
                self.assertTrue(self.page.locator('#nurse-victory-modal').is_visible())

    def test_compact_victory_actions_and_report_reopening_do_not_pay_again(self):
        self.load()
        self.page.evaluate('stats.baseDamage=300; recalculateEquipmentStats(); startBossFight("doctor"); performPlayerAttack();')
        before = self.page.evaluate('JSON.stringify({stats,inventory,bossKillsCount,lastBattleResult,storage:{...localStorage}})')
        for _ in range(3):
            self.page.get_by_role('button', name='Детальний звіт', exact=True).click()
            self.assertTrue(self.page.locator('#victory-conclusion').inner_text())
            self.assertEqual(self.page.locator('#victory-statistics-body tr').count(), 1)
            self.page.get_by_role('button', name='Повернутися до підсумку', exact=True).click()
        self.assertEqual(self.page.evaluate('JSON.stringify({stats,inventory,bossKillsCount,lastBattleResult,storage:{...localStorage}})'), before)
        self.page.get_by_role('button', name='Повернутися на карту', exact=True).click()
        self.assertTrue(self.page.locator('#map-modal').is_visible())
        self.assertFalse(self.page.locator('#nurse-victory-modal').is_visible())
        self.page.evaluate('openLastBattleResult(); currentBossKey="nurse";')
        self.page.get_by_role('button', name='Повторити бій', exact=True).click()
        self.assertTrue(self.page.locator('#nurse-battle-modal').is_visible())
        self.assertEqual(self.page.evaluate('currentBattleSession.bossKey'), 'doctor')
        self.assertEqual(self.state()['silver'], 234)
        self.page.evaluate('performPlayerAttack()')
        self.assertEqual(self.state()['silver'], 318)
        self.assertIn('Вже в інвентарі:', self.page.locator('#victory-summary-items').inner_text())
        self.assertEqual(self.page.evaluate('inventory.filter(i=>i.category==="quest").length'), 1)

    def test_helper_mvp_and_long_report_remain_accessible_in_compact_view(self):
        self.load()
        self.page.evaluate('''() => {
            startBossFight('nurse'); callAllFriends(); Math.random=()=>0;
            for(let i=0;i<10;i++) friendsAutoAttackTick();
        }''')
        self.assertTrue(self.page.locator('#victory-summary-mvp').is_visible())
        self.assertEqual(self.page.locator('#victory-summary-mvp-name').inner_text(), 'MVP: Сліпий Микола')
        self.assertFalse(self.page.locator('#victory-summary-mvp-bonus').is_visible())
        self.assertEqual(self.page.locator('#victory-summary-exp').inner_text(), '+50')
        self.assertEqual(self.page.locator('#victory-summary-silver').inner_text(), '+30')
        self.page.get_by_role('button', name='Детальний звіт', exact=True).click()
        self.assertEqual(self.page.locator('#victory-statistics-body tr').count(), 4)
        self.assertIn('MVP', self.page.locator('#victory-statistics-body').inner_text())
        self.assertIn('Не застосовується', self.page.locator('#victory-statistics-body').inner_text())
        self.page.get_by_role('button', name='Повернутися до підсумку', exact=True).click()
        self.page.set_viewport_size({'width':320,'height':320})
        self.page.evaluate('''() => {
            const preview=JSON.parse(JSON.stringify(lastBattleResult));
            preview.boss.name='Довга назва об’єкта '.repeat(10);
            preview.extraRewards=Array.from({length:12},(_,i)=>({name:'Предмет '+i,icon:'key',granted:true}));
            renderBattleSummary(preview);
        }''')
        self.assertTrue(self.page.locator('#victory-summary-content').evaluate('e=>e.scrollHeight>e.clientHeight'))
        self.page.locator('#victory-summary-items li').last.scroll_into_view_if_needed()
        self.assertTrue(self.page.locator('#victory-summary-items li').last.is_visible())
        for button in self.page.locator('.victory-summary-actions button').all():
            box = button.bounding_box()
            self.assertGreaterEqual(box['y'], 0)
            self.assertLessEqual(box['y']+box['height'], 320)

    def test_raid_archive_hud_snapshots_and_clear_confirmation(self):
        self.load({'palata404_nickname':'Історичний пацієнт'})
        institution = 'ЦЕНТР ІНТЕНСИВНОГО ЛІКУВАННЯ ПСИХІЧНИХ РОЗЛАДІВ № 404'
        self.page.get_by_role('button', name='Архив рейдов', exact=True).click()
        self.assertTrue(self.page.locator('#raid-archive-empty').is_visible())
        self.page.get_by_role('button', name='Закрити архів рейдів', exact=True).click()
        self.page.evaluate('stats.baseDamage=300; recalculateEquipmentStats(); startBossFight("nurse"); performPlayerAttack();')
        first = self.page.evaluate('JSON.parse(JSON.stringify(lastBattleResult))')
        self.assertEqual(self.page.locator('#victory-summary-mvp-name').inner_text(), 'MVP: Історичний пацієнт')
        self.assertTrue(self.page.locator('#victory-summary-mvp-bonus').is_visible())
        self.assertIn(institution, self.page.locator('#nurse-victory-modal .report-institution').inner_text())
        self.page.evaluate('playerName="Новий пацієнт"; startBossFight("doctor"); performPlayerAttack(); openRaidArchive();')
        self.assertEqual(self.page.locator('.raid-archive-card').count(), 2)
        self.assertIn(institution, self.page.locator('#raid-archive-modal .report-institution').inner_text())
        state = self.page.evaluate('JSON.stringify({stats,inventory,bossKillsCount,gameProgress,storage:{...localStorage}})')
        old = self.page.locator('.raid-archive-card').filter(has_text=first['boss']['name'])
        self.assertIn('+52 EXP', old.inner_text())
        self.assertIn('+31 срібла', old.inner_text())
        self.assertIn('Історичний пацієнт', old.inner_text())
        old.click()
        self.assertEqual(self.page.locator('#victory-report-id').inner_text(), first['battleId'])
        self.assertEqual(self.page.locator('#victory-mvp-name').inner_text(), 'Історичний пацієнт')
        self.assertIn(self.page.evaluate("PalataI18n.t('documents.name1')"), self.page.locator('#battle-detail-modal .report-institution').inner_text())
        self.assertIn(self.page.evaluate("PalataI18n.t('documents.name2')"), self.page.locator('#battle-detail-modal .report-institution').inner_text())
        self.assertEqual(self.page.locator('#battle-detail-modal .report-participant-stamp').inner_text(), 'MVP')
        self.page.get_by_role('button', name='Повернутися до архіву', exact=True).click()
        self.assertEqual(self.page.evaluate('JSON.stringify({stats,inventory,bossKillsCount,gameProgress,storage:{...localStorage}})'), state)
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        nav = self.page.get_by_role('button', name='Архив рейдов', exact=True)
        nav.focus()
        self.page.keyboard.press('Enter')
        self.assertEqual(self.page.locator('.raid-archive-card').count(), 2)
        self.page.get_by_role('button', name='Очистити архів', exact=True).click()
        self.assertTrue(self.page.locator('#raid-archive-confirm').is_visible())
        self.page.get_by_role('button', name='Скасувати', exact=True).click()
        self.assertEqual(self.page.locator('.raid-archive-card').count(), 2)
        protected = self.page.evaluate('JSON.stringify({stats,inventory,bossKillsCount,gameProgress,lastBattleResult})')
        self.page.get_by_role('button', name='Очистити архів', exact=True).click()
        self.page.locator('#raid-archive-confirm').get_by_role('button', name='Очистити архів', exact=True).click()
        self.assertEqual(self.page.locator('.raid-archive-card').count(), 0)
        self.assertTrue(self.page.locator('#raid-archive-empty').is_visible())
        self.assertEqual(self.page.evaluate('JSON.stringify({stats,inventory,bossKillsCount,gameProgress,lastBattleResult})'), protected)
        self.page.evaluate('handleVictory(); retryBattleResultSave(); openRaidArchive();')
        self.assertEqual(self.page.locator('.raid-archive-card').count(), 0)
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.page.evaluate('openRaidArchive()')
        self.assertEqual(self.page.locator('.raid-archive-card').count(), 0)
        self.page.get_by_role('button', name='Закрити архів рейдів', exact=True).click()
        self.page.evaluate('stats.baseDamage=300; recalculateEquipmentStats(); startBossFight("doctor"); performPlayerAttack(); openRaidArchive();')
        self.assertEqual(self.page.locator('.raid-archive-card').count(), 1)
        self.assertNotIn('Отримано:', self.page.locator('.raid-archive-card').inner_text())

    def test_raid_archive_limit_mobile_bounds_and_stamps(self):
        self.load()
        self.page.evaluate('''() => {
            const originalNow=Date.now; let now=originalNow(); Date.now=()=>now;
            stats.baseDamage=300; recalculateEquipmentStats();
            for(let i=0;i<51;i++) { startBossFight('nurse'); performPlayerAttack(); now++; }
            Date.now=originalNow; openRaidArchive();
        }''')
        self.assertEqual(self.page.locator('.raid-archive-card').count(), 50)
        self.assertEqual(self.page.locator('#raid-archive-count').inner_text(), '50 / 50')
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.page.evaluate('openRaidArchive()')
        self.assertEqual(self.page.locator('.raid-archive-card').count(), 50)
        results = ROOT / 'test-results'
        results.mkdir(exist_ok=True)
        for width, height in [(1280,800),(320,568),(390,844),(844,390)]:
            with self.subTest(viewport=(width,height)):
                self.page.set_viewport_size({'width':width,'height':height})
                self.page.evaluate('openRaidArchive()')
                box = self.page.locator('.raid-archive-document').bounding_box()
                self.assertGreaterEqual(box['x'], 0)
                self.assertGreaterEqual(box['y'], 0)
                self.assertLessEqual(box['x']+box['width'], width+1)
                self.assertLessEqual(box['y']+box['height'], height+1)
                self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'), width)
                self.page.locator('.raid-archive-card').last.click()
                self.assertTrue(self.page.locator('#battle-detail-modal').is_visible())
                self.page.keyboard.press('Escape')
                self.assertTrue(self.page.locator('#raid-archive-modal').is_visible())
                self.page.locator('.raid-archive-document').evaluate('e=>e.scrollTop=0')
                self.page.screenshot(path=str(results/f'raid-archive-{width}x{height}.png'))
        self.page.evaluate('startBossFight("nurse"); callAllFriends(); Math.random=()=>0; for(let i=0;i<10;i++) friendsAutoAttackTick(); openDetailedBattleReport();')
        self.assertEqual(self.page.get_by_text('УХИЛЯВСЯ ВІД ПРОЦЕДУРИ', exact=True).count(), 1)
        self.assertEqual(self.page.locator('#battle-detail-modal .report-participant-stamp').count(), 2)

    def test_raid_archive_identity_and_shared_tabs(self):
        self.load({'palata404_web_id':'WEB-archive-tabs'})
        other = self.context.new_page()
        other.on('pageerror', lambda error: self.errors.append(str(error)))
        other.on('dialog', lambda dialog: dialog.accept())
        other.goto(self.url, wait_until='networkidle')
        for page, boss in [(self.page,'nurse'),(other,'doctor')]:
            page.evaluate('''boss=>{ stats.baseDamage=300; recalculateEquipmentStats(); startBossFight(boss); performPlayerAttack(); }''',boss)
        self.page.evaluate('openRaidArchive()')
        other.evaluate('openRaidArchive()')
        self.assertEqual(self.page.locator('.raid-archive-card').count(), 2)
        self.assertEqual(other.locator('.raid-archive-card').count(), 2)
        saved = self.page.evaluate('JSON.stringify(readRaidArchive())')
        self.page.evaluate('safeStorageSet("palata404_web_id","WEB-other-account")')
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.page.evaluate('openRaidArchive()')
        self.assertEqual(self.page.locator('.raid-archive-card').count(), 0)
        self.page.evaluate('stats.baseDamage=300; recalculateEquipmentStats(); startBossFight("doctor"); performPlayerAttack(); clearRaidArchive();')
        self.assertEqual(other.evaluate('JSON.stringify(readRaidArchive())'), saved)
        other.close()

    def test_archive_full_dossier_images_and_personal_statuses(self):
        self.load()
        self.page.evaluate('''() => {
            stats.baseDamage=300; recalculateEquipmentStats();
            startBossFight('nurse'); performPlayerAttack();
            startBossFight('doctor'); performPlayerAttack(); openRaidArchive();
        }''')
        results = ROOT / 'test-results'
        results.mkdir(exist_ok=True)
        for width, height in [(1280,800),(320,568),(390,844),(844,390)]:
            with self.subTest(viewport=(width,height)):
                self.page.set_viewport_size({'width':width,'height':height})
                for filename, case in [('nurse_dossier_card.png','404-KL'),('doctor_dossier_card.png','404-IZ')]:
                    card = self.page.locator('.raid-archive-card').filter(has_text=case)
                    image = card.locator('.raid-card-dossier-image')
                    image.scroll_into_view_if_needed()
                    self.page.wait_for_function('(src)=>[...document.querySelectorAll(".raid-card-dossier-image")].some(e=>e.getAttribute("src")===src && e.complete && e.naturalWidth>0)', arg=filename)
                    self.assertEqual(image.get_attribute('src'), filename)
                    self.assertFalse(card.locator('.raid-card-no-dossier').is_visible())
                    self.assertEqual(card.locator('.raid-card-personal-stamp').inner_text(), 'MVP')
                    self.assertTrue(image.evaluate('e=>Math.abs(e.clientWidth/e.clientHeight-e.naturalWidth/e.naturalHeight)<0.02'))
                    self.assertEqual(image.evaluate('e=>getComputedStyle(e).objectFit'), 'contain')
                    self.assertEqual(card.locator('.raid-card-dossier-image').count(), 1)
                    photo = card.locator('.raid-card-visual').bounding_box()
                    text = card.locator('.raid-card-details').bounding_box()
                    if width > 600:
                        self.assertLessEqual(photo['x']+photo['width'], text['x'])
                    else:
                        self.assertLessEqual(photo['y']+photo['height'], text['y'])
                    box = card.bounding_box()
                    self.assertGreaterEqual(box['x'], 0)
                    self.assertLessEqual(box['x']+box['width'], width+1)
                self.page.locator('.raid-archive-document').evaluate('e=>e.scrollTop=0')
                self.page.screenshot(path=str(results/f'raid-dossiers-{width}x{height}.png'))
        before = self.page.evaluate('JSON.stringify({stats,inventory,bossKillsCount,archive:readRaidArchive(),storage:{...localStorage}})')
        old_card = self.page.locator('.raid-archive-card').filter(has_text='404-KL')
        old_card.locator('.raid-card-open').click()
        self.assertEqual(self.page.locator('#victory-case-code').inner_text(), '404-KL')
        self.page.get_by_role('button', name='Повернутися до архіву', exact=True).click()
        self.assertEqual(self.page.evaluate('JSON.stringify({stats,inventory,bossKillsCount,archive:readRaidArchive(),storage:{...localStorage}})'), before)
        self.page.evaluate('''() => {
            startBossFight('nurse'); callAllFriends(); Math.random=()=>0;
            for(let i=0;i<10;i++) friendsAutoAttackTick(); openRaidArchive();
        }''')
        idle = self.page.locator('.raid-archive-card').first
        self.assertEqual(idle.locator('.raid-card-personal-stamp').inner_text(), 'УХИЛЯВСЯ ВІД ПРОЦЕДУРИ')
        self.assertIn('MVP: Сліпий Микола', idle.inner_text())
        self.assertIn('+50 EXP', idle.inner_text())
        self.page.evaluate('''() => {
            startBossFight('nurse'); raidMembers[0].metrics.healing=1;
            callAllFriends(); for(let i=0;i<10;i++) friendsAutoAttackTick(); openRaidArchive();
        }''')
        support = self.page.locator('.raid-archive-card').first
        self.assertEqual(support.locator('.raid-card-personal-stamp').count(), 0)
        self.assertIn('MVP: Сліпий Микола', support.inner_text())
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.page.evaluate('openRaidArchive()')
        self.assertEqual(self.page.locator('.raid-archive-card').first.locator('.raid-card-personal-stamp').count(), 0)

    def test_staff_archive_unknown_cases_first_contact_and_details(self):
        self.load()
        self.page.get_by_role('button', name='Архив персонала', exact=True).click()
        archive = self.page.locator('#staff-archive-modal')
        self.assertEqual(archive.locator('.staff-case-button').count(), 2)
        self.assertEqual(archive.get_by_text('ОСОБУ НЕ ВСТАНОВЛЕНО', exact=True).count(), 3)
        self.assertEqual(archive.locator('img[src*="dossier_card"]').count(), 0)
        self.assertNotIn('Черговий лікар', archive.inner_text())
        self.assertNotIn('Сестра Клара', archive.inner_text())
        self.assertNotIn('Копія наказу', archive.inner_text())
        self.page.evaluate('openBossDossier("doctor")')
        self.page.get_by_role('button', name='ДЕТАЛЬНІ ВІДОМОСТІ', exact=True).click()
        self.assertIn('№002', self.page.locator('#staff-case-sheet').inner_text())
        self.assertIn('ОСОБУ НЕ ВСТАНОВЛЕНО', self.page.locator('#staff-case-sheet').inner_text())
        self.assertEqual(self.page.evaluate('Object.keys(staffArchiveState.cases).length'), 0)
        self.page.evaluate('startBossFight("doctor"); stats.hp=1; performPlayerAttack();')
        self.page.wait_for_function('!isBattleActive')
        self.page.evaluate('openStaffArchive("doctor")')
        self.assertIn('Черговий лікар', self.page.locator('#staff-case-sheet').inner_text())
        image = self.page.locator('.staff-dossier-image')
        self.assertEqual(image.get_attribute('src'), 'doctor_dossier_card.png')
        self.page.get_by_role('button', name='Архівні документи', exact=True).click()
        sheet = self.page.locator('#staff-case-sheet')
        self.assertIn('ДОКУМЕНТ №002-03 — ЗАСЕКРЕЧЕНО', sheet.inner_text())
        self.assertNotIn('Незаповнена графа наказу', sheet.inner_text())
        self.assertNotIn('Копія наказу головного лікаря', sheet.inner_text())
        sheet.get_by_role('button', name='Читати документ', exact=True).first.click()
        self.assertIn('Об’єкт №002 відомий', sheet.inner_text())
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.page.evaluate('openStaffArchive("doctor")')
        self.assertIn('Черговий лікар', self.page.locator('#staff-case-sheet').inner_text())
        self.assertEqual(self.page.evaluate('staffCaseProgress("doctor").opened'), 2)

    def test_staff_pity_rewards_and_clear_preserve_collection(self):
        self.load()
        self.page.evaluate('''() => {
            stats.baseDamage=300; recalculateEquipmentStats(); Math.random=()=>0.5;
            for(let i=0;i<29;i++) { startBossFight('doctor'); performPlayerAttack(); }
        }''')
        self.assertEqual(self.page.evaluate('staffArchiveState.cases.doctor.misses'), 29)
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.page.evaluate('stats.baseDamage=300; recalculateEquipmentStats(); startBossFight("doctor"); performPlayerAttack();')
        self.assertEqual(self.page.evaluate('staffArchiveState.cases.doctor.misses'), 0)
        self.assertEqual(self.page.evaluate('lastBattleResult.extraRewards.filter(r=>r.type==="document").length'), 1)
        self.page.evaluate('''() => {
            Math.random=()=>0; startBossFight('doctor'); performPlayerAttack(); openStaffArchive('doctor'); changeStaffArchiveTab('rewards');
        }''')
        self.assertEqual(self.page.evaluate('staffCaseProgress("doctor").complete'), True)
        self.assertEqual(self.page.locator('.staff-reward-status').all_text_contents(), ['ДОСТУПНО','ДОСТУПНО'])
        before = self.state()['silver']
        buttons = self.page.locator('.staff-claim-button')
        self.assertEqual(buttons.count(), 2)
        buttons.first.click()
        self.assertEqual(self.state()['silver'], before+1)
        self.assertEqual(self.page.locator('.staff-reward-status').all_text_contents(), ['ОТРИМАНО','ДОСТУПНО'])
        self.page.locator('.staff-claim-button').click()
        self.assertEqual(self.state()['silver'], before+2)
        self.assertEqual(self.page.locator('.staff-claim-button').count(), 0)
        self.assertEqual(self.page.locator('.staff-reward-status').all_text_contents(), ['ОТРИМАНО','ОТРИМАНО'])
        self.assertEqual(self.page.locator('.staff-visual-progress progress').evaluate_all('es=>es.map(e=>e.value/e.max)'), [1,1])
        profile = self.page.evaluate('JSON.stringify(staffArchiveState)')
        self.page.evaluate('openRaidArchive(); requestRaidArchiveClear();')
        self.page.locator('#raid-archive-confirm').get_by_role('button', name='Очистити архів', exact=True).click()
        self.assertEqual(self.page.evaluate('readRaidArchive().length'), 0)
        self.assertEqual(self.page.evaluate('JSON.stringify(staffArchiveState)'), profile)
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.page.evaluate('openStaffArchive("doctor"); changeStaffArchiveTab("rewards");')
        self.assertEqual(self.state()['silver'], before+2)
        self.assertEqual(self.page.locator('.staff-claim-button').count(), 0)

    def test_staff_journal_documents_and_reward_cards_are_read_only_and_responsive(self):
        self.load()
        self.go_to_trip_boss()
        self.page.evaluate('stats.baseDamage=300; recalculateEquipmentStats()')
        for boss in ['nurse','doctor']:
            if boss == 'doctor':
                self.page.evaluate('toggleMapModal(true)')
                self.page.locator('.quest-map-pin[data-room="doctor"]').click()
            self.page.locator('#encounter-sheet[open] .encounter-start').click()
            self.assertEqual(self.page.evaluate('currentBattleSession.bossKey'),boss)
            self.page.evaluate('''() => {
                const random = Math.random;
                // Hit first, then grant the first eligible observation.
                const rolls = [0.99, 0.99];
                try { Math.random=()=>rolls.shift() ?? 0; performPlayerAttack(); }
                finally { Math.random=random; }
            }''')
            self.assertIn('Спогад 1/5', self.page.locator('#victory-night-note').inner_text())
            if self.page.locator('#level-notice').is_visible():
                self.page.locator('#level-notice button').click()
            self.page.evaluate('closeLastBattleResult()')
        self.page.evaluate("openStaffArchive('nurse')")
        before=self.page.evaluate('JSON.stringify({stats,inventory,gameProgress,staffArchiveState,storage:{...localStorage}})')
        results=ROOT/'test-results'
        results.mkdir(exist_ok=True)
        for width,height in [(1280,800),(1024,768),(768,1024),(844,390),(390,844),(320,568)]:
            with self.subTest(viewport=(width,height)):
                self.page.set_viewport_size({'width':width,'height':height})
                for boss in ['nurse','doctor']:
                    self.page.evaluate('boss=>openStaffArchive(boss)',boss)
                    for tab in ['identity','observations','documents','rewards']:
                        self.page.locator(f'[data-staff-tab="{tab}"]').click()
                        sheet=self.page.locator('#staff-case-sheet')
                        if tab=='identity':
                            self.assertEqual(sheet.locator('.staff-form-field').count(),8)
                        elif tab in ['observations','documents']:
                            self.assertNotRegex(sheet.inner_text(),r'5%|\d+/30|гаранті|drop rate|chance|pity')
                            self.assertGreater(sheet.locator('.staff-record-open').count(),0)
                            self.assertGreater(sheet.locator('.staff-record-locked').count(),0)
                            self.assertNotIn('Фрагмент журналу експериментів' if boss=='nurse' else 'Незаповнена графа наказу',sheet.inner_text())
                            if tab=='observations':
                                self.assertEqual(sheet.locator('.night-memories li').count(),1)
                                self.assertEqual(sheet.locator('.staff-observation-journal').count(),1)
                                self.assertGreater(sheet.locator('.staff-observation-text').count(),0)
                            sheet.get_by_role('button',name='Читати документ',exact=True).first.click()
                            self.assertTrue(sheet.locator('.staff-document-reading').is_visible())
                        else:
                            self.assertEqual(sheet.locator('.staff-reward-section').count(),2)
                            self.assertEqual(sheet.locator('progress').count(),2)
                            self.assertEqual(sheet.locator('.staff-reward-status').all_text_contents(),['НЕ ЗАВЕРШЕНО','НЕ ЗАВЕРШЕНО'])
                            self.assertEqual(sheet.locator('.staff-claim-button').count(),0)
                            progress=self.page.evaluate('boss=>staffCaseProgress(boss)',boss)
                            self.assertEqual(sheet.locator('progress').first.get_attribute('value'),str(progress['opened']))
                            self.assertIn('Завершено справ: 0/1',sheet.inner_text())
                            self.assertIn('+1 срібла',sheet.inner_text())
                        self.assertLessEqual(sheet.evaluate('e=>e.scrollWidth-e.clientWidth'),1)
                        self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'),width)
                        if width in [1280,390]:
                            self.page.screenshot(path=str(results/f'archive-{boss}-{tab}-{width}.png'))
        self.assertEqual(self.page.evaluate('JSON.stringify({stats,inventory,gameProgress,staffArchiveState,storage:{...localStorage}})'),before)

    def test_folder_hud_navigation_active_tabs_and_mobile_bounds(self):
        self.load()
        self.page.evaluate('stats.madness=100; updateUI();')
        before=self.page.evaluate('JSON.stringify({stats,inventory,staffArchiveState,storage:{...localStorage}})')
        nav=self.page.get_by_role('navigation',name='Игровое меню')
        results=ROOT/'test-results'
        results.mkdir(exist_ok=True)
        for width,height in [(1280,800),(1024,768),(768,1024),(844,390),(390,844),(320,568)]:
            with self.subTest(viewport=(width,height)):
                self.page.set_viewport_size({'width':width,'height':height})
                for button in nav.locator('.hud-menu-tab').all():
                    box=button.bounding_box()
                    self.assertIsNotNone(box)
                    # Production scales one fixed landscape canvas; direct portrait
                    # fallback keeps full-size touch controls.
                    self.assertGreaterEqual(box['height'],44 if width<=900 and height>width else 10)
                    self.assertGreaterEqual(box['x'],0)
                    self.assertLessEqual(box['x']+box['width'],width)
                    self.assertLessEqual(button.evaluate('e=>e.scrollWidth-e.clientWidth'),1)
                    self.assertTrue(button.locator('span').is_visible())
                self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'),width)
                self.assertTrue(self.page.locator('#armor-val').is_visible())
                self.page.screenshot(path=str(results/f'folder-hud-{width}x{height}.png'))
        for name,modal in [('Инвентарь','inventory-modal'),('Соседи','friends-modal'),('Архив рейдов','raid-archive-modal'),('Архив персонала','staff-archive-modal')]:
            button=nav.get_by_role('button',name=name,exact=True)
            button.click()
            self.assertTrue(self.page.locator(f'#{modal}').is_visible())
            self.page.wait_for_function('name=>document.querySelector(`.center-nav [aria-label="${name}"]`).getAttribute("aria-pressed")==="true"',arg=name)
            self.assertEqual(nav.locator('[aria-pressed="true"]').count(),1)
            self.page.keyboard.press('Escape')
            self.page.wait_for_function('()=>!document.querySelector(".center-nav [aria-pressed=true]")')
        self.page.locator('.room-tasks-action').click()
        self.assertTrue(self.page.locator('#tasks-modal').is_visible())
        self.page.keyboard.press('Escape')
        nav.get_by_role('button',name='Рейд',exact=True).click()
        self.assertEqual(self.page.evaluate('JSON.stringify({stats,inventory,staffArchiveState,storage:{...localStorage}})'),before)
        self.page.set_viewport_size({'width':1280,'height':720})
        self.go_to_trip_boss()
        self.page.locator('#encounter-sheet[open] .encounter-start').click()
        self.page.locator('.raid-minimize').click()
        nav.get_by_role('button',name='Рейд',exact=True).click()
        self.assertTrue(self.page.locator('#nurse-battle-modal').is_visible())
        self.assertTrue(self.page.locator('#lobby-raid-subtimer').is_visible())
        self.assertEqual(self.page.locator('#lobby-raid-subtimer').evaluate('e=>getComputedStyle(e).position'),'static')
        self.page.evaluate('openFleeConfirmModal()')

    def test_staff_archive_and_enlarged_dossiers_mobile_bounds(self):
        self.load()
        self.page.evaluate('stats.baseDamage=300; recalculateEquipmentStats(); startBossFight("doctor"); performPlayerAttack(); startBossFight("nurse"); performPlayerAttack(); openStaffArchive("nurse");')
        results = ROOT / 'test-results'
        results.mkdir(exist_ok=True)
        for width, height in [(1280,800),(1024,768),(768,1024),(320,568),(390,844),(844,390)]:
            with self.subTest(viewport=(width,height)):
                self.page.set_viewport_size({'width':width,'height':height})
                self.page.evaluate('openStaffArchive("nurse")')
                paper = self.page.locator('.staff-archive-document')
                box = paper.bounding_box()
                self.assertGreaterEqual(box['x'], 0)
                self.assertGreaterEqual(box['y'], 0)
                self.assertLessEqual(box['x']+box['width'], width+1)
                self.assertLessEqual(box['y']+box['height'], height+1)
                self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'), width)
                for name in ['Архівні документи','Службові спостереження','Винагороди та колекції','Анкетні відомості']:
                    self.page.get_by_role('button', name=name, exact=True).click()
                self.page.screenshot(path=str(results/f'staff-archive-{width}x{height}.png'))
                self.page.evaluate('openBossDossier("doctor")')
                photo = self.page.locator('#universal-dossier-img')
                self.assertEqual(photo.get_attribute('src'), 'doctor_dossier_card.png')
                if width >= 1024:
                    self.assertGreaterEqual(photo.bounding_box()['width'], 290)
                self.page.get_by_role('button', name='ДЕТАЛЬНІ ВІДОМОСТІ', exact=True).click()
                self.assertIn('Черговий лікар', self.page.locator('#staff-case-sheet').inner_text())
                self.page.evaluate('openRaidArchive()')
                image = self.page.locator('.raid-card-dossier-image').first
                image.scroll_into_view_if_needed()
                self.page.wait_for_function('()=>[...document.querySelectorAll(".raid-card-dossier-image")].some(e=>e.complete&&e.naturalWidth>0)')
                if width >= 1024:
                    self.assertGreaterEqual(image.bounding_box()['width'], 315)
                    text = self.page.locator('.raid-card-details').first.bounding_box()
                    visual = self.page.locator('.raid-card-visual').first.bounding_box()
                    self.assertAlmostEqual(visual['y'], text['y'], delta=2)
                    self.assertLessEqual(text['x']-(visual['x']+visual['width']), 13)
                self.assertTrue(image.evaluate('e=>Math.abs(e.clientWidth/e.clientHeight-e.naturalWidth/e.naturalHeight)<0.02'))
                self.page.screenshot(path=str(results/f'raid-enlarged-{width}x{height}.png'))
                self.page.keyboard.press('Escape')
                self.assertFalse(self.page.locator('#raid-archive-modal').is_visible())

    def test_staff_collection_interrupted_claim_recovers_once(self):
        self.context.add_init_script('''
            const nativeSet=Storage.prototype.setItem;
            Storage.prototype.setItem=function(key,value) {
                if(window.blockStaffClaim && key==='palata404_stats') throw new DOMException('Interrupted','QuotaExceededError');
                return nativeSet.call(this,key,value);
            };
        ''')
        self.load()
        self.page.evaluate('''() => {
            stats.baseDamage=300; recalculateEquipmentStats(); Math.random=()=>0;
            for(let i=0;i<5;i++) { startBossFight('doctor'); performPlayerAttack(); }
            openStaffArchive('doctor'); changeStaffArchiveTab('rewards'); window.blockStaffClaim=true;
        }''')
        before = self.state()['silver']
        self.page.locator('.staff-claim-button').first.click()
        self.assertEqual(self.state()['silver'], before+1)
        self.assertTrue(self.page.locator('#staff-save-note').is_visible())
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.state()['silver'], before+1)
        self.page.evaluate('openStaffArchive("doctor"); changeStaffArchiveTab("rewards");')
        self.assertEqual(self.page.locator('.staff-claim-button').count(), 1)
        self.assertFalse(self.page.locator('#staff-save-note').is_visible())

    def test_compact_photo_composition_and_floor_filter_are_read_only(self):
        self.load()
        self.page.evaluate('stats.baseDamage=300; recalculateEquipmentStats(); startBossFight("nurse"); performPlayerAttack(); startBossFight("doctor"); performPlayerAttack();')
        before = self.page.evaluate('JSON.stringify({stats,inventory,staffArchiveState,archive:readRaidArchive(),storage:{...localStorage}})')
        self.page.evaluate('openStaffArchive("doctor")')
        options = self.page.locator('#staff-floor-filter option').all_text_contents()
        self.assertEqual(options, ['Усі поверхи','9 поверх','10 поверх'])
        self.assertEqual(self.page.locator('.staff-form-field').filter(has_text='Відділення:').locator('dd').inner_text(), 'Блок ізоляторів')
        self.assertEqual(self.page.locator('.staff-form-field').filter(has_text='Локація:').locator('dd').inner_text(), 'Кабінет спостереження, 10-й поверх')
        self.page.get_by_label('Поверх', exact=True).select_option('9')
        self.assertEqual(self.page.locator('.staff-case-button').count(), 0)
        self.assertIn('На цьому поверсі справ не зареєстровано', self.page.locator('#staff-case-sheet').inner_text())
        self.page.get_by_label('Поверх', exact=True).select_option('10')
        self.assertEqual(self.page.locator('.staff-case-button').count(), 2)
        self.page.get_by_label('Поверх', exact=True).select_option('')
        self.assertEqual(self.page.locator('.staff-case-button').count(), 2)
        results = ROOT / 'test-results'
        results.mkdir(exist_ok=True)
        for width, height in [(1280,800),(1024,768),(768,1024),(844,390),(390,844),(320,568)]:
            with self.subTest(viewport=(width,height)):
                self.page.set_viewport_size({'width':width,'height':height})
                for boss in ['nurse','doctor']:
                    self.page.evaluate('boss=>openStaffArchive(boss)',boss)
                    visual = self.page.locator('.staff-dossier-visual')
                    visual.scroll_into_view_if_needed()
                    image = visual.locator('img')
                    self.page.wait_for_function('()=>document.querySelector(".staff-dossier-image")?.naturalWidth>0')
                    frame = visual.bounding_box()
                    text = self.page.locator('.staff-identity-details').bounding_box()
                    if width > 600:
                        self.assertAlmostEqual(frame['y'],text['y'],delta=1)
                        self.assertGreaterEqual(text['x']-frame['x']-frame['width'],9)
                        self.assertLessEqual(text['x']-frame['x']-frame['width'],13)
                    else:
                        self.assertGreaterEqual(text['y'],frame['y']+frame['height'])
                    # Project measured source alpha bounds into the CSS viewport.
                    photo = image.bounding_box()
                    source_width = image.evaluate('e=>e.naturalWidth')
                    scale = photo['width']/source_width
                    self.assertAlmostEqual(photo['x']+312*scale,frame['x'],delta=1)
                    self.assertAlmostEqual(photo['x']+1069*scale,frame['x']+frame['width'],delta=1)
                    self.assertGreaterEqual(photo['y']+2*scale,frame['y']-1)
                    self.assertLessEqual(photo['y']+768*scale,frame['y']+frame['height']+1)
                    self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'),width)
                    self.page.screenshot(path=str(results/f'compact-staff-{boss}-{width}x{height}.png'))
                self.page.evaluate('openRaidArchive()')
                for card in self.page.locator('.raid-archive-card').all():
                    visual = card.locator('.raid-card-visual')
                    frame = visual.bounding_box()
                    text = card.locator('.raid-card-details').bounding_box()
                    self.assertEqual(visual.evaluate('e=>getComputedStyle(e).borderTopWidth'),'0px')
                    self.assertEqual(visual.evaluate('e=>getComputedStyle(e).paddingLeft'),'0px')
                    if width > 600:
                        self.assertAlmostEqual(frame['y'],text['y'],delta=1)
                        self.assertLessEqual(text['x']-frame['x']-frame['width'],13)
                    self.assertTrue(card.locator('.raid-card-rewards').is_visible())
                    self.assertTrue(card.locator('.raid-card-personal-stamp').is_visible())
                self.page.screenshot(path=str(results/f'compact-raids-{width}x{height}.png'))
        self.assertEqual(self.page.evaluate('JSON.stringify({stats,inventory,staffArchiveState,archive:readRaidArchive(),storage:{...localStorage}})'),before)

    def test_staff_forms_thumbnail_scale_and_prominent_personal_raid_stamps(self):
        self.load()
        self.page.evaluate('stats.baseDamage=300; recalculateEquipmentStats(); startBossFight("doctor"); performPlayerAttack(); openStaffArchive("doctor");')
        profile = self.page.evaluate('JSON.stringify({stats,staffArchiveState,storage:{...localStorage}})')
        self.page.get_by_role('button', name='Архівні документи', exact=True).click()
        text = self.page.locator('#staff-case-sheet').inner_text()
        self.assertNotRegex(text, r'5%|\d+/30|гаранті|drop chance|pity')
        self.assertIn('після успішного обстеження', text)
        self.page.get_by_role('button', name='Анкетні відомості', exact=True).click()
        self.assertEqual(self.page.locator('.staff-form-field dt').all_text_contents(),
                         ['Ім’я:','Номер справи:','Код:','Посада:','Поверх:','Відділення:','Локація:','Статус / примітка:'])
        self.assertEqual(self.page.locator('.staff-identity-note').count(),1)
        self.assertIn('КОНТАКТ ЗАФІКСОВАНО', self.page.locator('.staff-identity-header').inner_text())
        self.assertEqual(self.page.evaluate('JSON.stringify({stats,staffArchiveState,storage:{...localStorage}})'),profile)
        results=ROOT/'test-results'
        results.mkdir(exist_ok=True)
        for width,height in [(1280,800),(1024,768),(768,1024),(844,390),(390,844),(320,568)]:
            with self.subTest(viewport=(width,height)):
                self.page.set_viewport_size({'width':width,'height':height})
                self.page.evaluate('openStaffArchive("doctor")')
                thumbnail=self.page.locator('.staff-case-photo')
                thumbnail.scroll_into_view_if_needed()
                self.assertGreaterEqual(thumbnail.bounding_box()['width'],69)
                self.assertEqual(self.page.locator('.staff-case-button.selected').evaluate('e=>getComputedStyle(e).gap'),'6px')
                self.assertLessEqual(self.page.evaluate('document.documentElement.scrollWidth'),width)
                self.page.screenshot(path=str(results/f'personnel-form-{width}x{height}.png'))
                self.page.evaluate('openRaidArchive()')
                card=self.page.locator('.raid-archive-card').first
                stamp=card.locator(':scope > .raid-card-personal-stamp')
                self.assertEqual(stamp.count(),1)
                self.assertEqual(stamp.inner_text(),'MVP')
                self.assertIn('MVP: Пацієнт #404',card.inner_text())
                self.assertGreaterEqual(stamp.evaluate('e=>parseFloat(getComputedStyle(e).fontSize)'),30)
                self.assertGreaterEqual(stamp.evaluate('e=>parseInt(getComputedStyle(e).fontWeight)'),700)
                badge=stamp.bounding_box()
                if width>600:
                    detail=card.locator('.raid-card-details').bounding_box()
                    self.assertGreaterEqual(badge['x'],detail['x']+detail['width'])
                else:
                    photo=card.locator('.raid-card-visual').bounding_box()
                    self.assertGreaterEqual(badge['x'],photo['x']+photo['width'])
                self.assertGreaterEqual(badge['x'],0)
                self.assertLessEqual(badge['x']+badge['width'],width+1)
                self.page.screenshot(path=str(results/f'personal-mvp-{width}x{height}.png'))
        self.page.evaluate('''() => {
            startBossFight('nurse'); raidMembers[0].metrics.healing=1; callAllFriends(); Math.random=()=>0;
            for(let i=0;i<10;i++) friendsAutoAttackTick(); openRaidArchive();
        }''')
        card=self.page.locator('.raid-archive-card').first
        self.assertEqual(card.locator('.raid-card-personal-stamp').count(),0)
        self.assertIn('MVP: Сліпий Микола',card.inner_text())
        self.page.evaluate('startBossFight("nurse"); callAllFriends(); for(let i=0;i<10;i++) friendsAutoAttackTick(); openRaidArchive();')
        card=self.page.locator('.raid-archive-card').first
        self.assertEqual(card.locator('.raid-card-personal-stamp').count(),1)
        self.assertEqual(card.locator('.raid-card-personal-stamp').inner_text(),'УХИЛЯВСЯ ВІД ПРОЦЕДУРИ')
        self.assertEqual(card.locator('.raid-personal-mvp').count(),0)

    def test_partial_reward_save_recovers_without_duplicate_credit(self):
        self.context.add_init_script('''
            window.blockRewardSave=false;
            const originalSet=Storage.prototype.setItem;
            Storage.prototype.setItem=function(key,value) {
                if(window.blockRewardSave && key==='palata404_stats') throw new DOMException('Interrupted', 'QuotaExceededError');
                return originalSet.call(this,key,value);
            };
        ''')
        self.load()
        self.go_to_trip_boss()
        self.page.evaluate('stats.baseDamage=300; recalculateEquipmentStats()')
        self.page.locator('#encounter-sheet[open] .encounter-start').click()
        self.page.evaluate('window.blockRewardSave=true; performPlayerAttack()')
        self.assertEqual(self.state()['silver'], 181)
        self.assertTrue(self.page.locator('#victory-save-note').is_visible())
        self.assertEqual(self.page.evaluate('JSON.parse(localStorage.getItem("palata404_stats")).silver'),150)
        self.page.evaluate('typeof applyWardrobeSession === "function" && applyWardrobeSession()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.state()['silver'],181)
        self.assertEqual(self.state()['exp'],52)
        self.assertEqual(self.state()['bossesKilled'],1)
        self.assertIsNone(self.page.evaluate('localStorage.getItem("palata404_pending_battle_reward")'))
        self.page.evaluate('openLastBattleResult(); handleVictory(); retryBattleResultSave();')
        self.assertEqual(self.state()['silver'],181)
        self.assertFalse(self.page.locator('#victory-save-note').is_visible())


if __name__ == '__main__':
    unittest.main()
