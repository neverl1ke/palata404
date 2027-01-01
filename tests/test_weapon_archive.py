"""Production integration: independent weapons, real draft, battle and approved UI."""
import json,unittest
from pathlib import Path
from tests import test_game as support
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'test-results/weapon-archive'
class WeaponArchiveBrowserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        support.GameTests.setUpClass.__func__(cls);OUT.mkdir(parents=True,exist_ok=True)
    @classmethod
    def tearDownClass(cls):support.GameTests.tearDownClass.__func__(cls)
    setUp=support.GameTests.setUp
    tearDown=support.GameTests.tearDown
    def load(self, saves=None):
        # This suite examines rarities and modules on local developer samples.
        support.GameTests.load(self, saves, query='?dev=1')
    def ready_pose(self,pose):
        self.page.wait_for_function('''p=>{const h=document.getElementById('wardrobe-paperdoll'),s=avatarCoreGamePreview.instances.get(h);return h.dataset.avatarCoreReady==='true'&&s?.engine.pose===p&&!s.running}''',arg=pose,timeout=60000)
    def open(self):
        self.page.evaluate('openCustomization();setPaperDollView("combat");equipPaperDollItem("upperBody",null)')
    def test_four_rarities_one_sprite_readable_single_tablet_and_saved_avatar(self):
        self.load();self.page.set_viewport_size({'width':1680,'height':1000});self.open()
        self.page.evaluate('setGender("female");equipPaperDollItem("hair","hair-bob");selectWardrobeItem("gear-aks");applyWardrobeItemAction()');self.ready_pose('rifle')
        cards=self.page.locator('#wardrobe-container [data-wardrobe-card]')
        self.assertEqual(cards.count(),6)
        self.assertEqual(cards.evaluate_all('(es)=>es.slice(0,4).map(e=>e.dataset.rarity)'),['common','improved','rare','experimental'])
        self.assertEqual(len(set(cards.locator('img').evaluate_all('(es)=>es.slice(0,4).map(e=>e.getAttribute("src"))'))),1)
        self.assertEqual(self.page.locator('.archive-unified-tablet').count(),1)
        self.assertEqual(self.page.evaluate('getEquippedItem("weapon")'),None)
        self.assertGreaterEqual(self.page.locator('.p404-stats').evaluate('e=>parseFloat(getComputedStyle(e).fontSize)'),10)
        self.assertIn('Palata Typewriter',self.page.locator('body').evaluate('e=>getComputedStyle(e).fontFamily'))
        self.assertEqual(self.page.evaluate("[...document.querySelectorAll('body *')].filter(e=>!e.closest('.archive-handwritten,.p404-hand')&&!getComputedStyle(e).fontFamily.includes('Palata Typewriter')).map(e=>e.tagName+'.'+e.className).slice(0,10)"),[])
        self.page.screenshot(path=str(OUT/'four-rarities-female.png'))
        self.assertTrue(self.page.evaluate('applyWardrobeSession()'))
        self.page.reload(wait_until='networkidle');self.page.evaluate('openCustomization()');self.ready_pose('rifle')
        self.assertEqual(self.page.evaluate('paperDollState.selectedGender'),'female')
        self.assertEqual(self.page.evaluate('getCombatWeaponStats().weaponDamage'),35)
    def test_upgrade_plus_three_modules_and_absolute_use_real_resources(self):
        self.load({'palata404_stats':json.dumps({'silver':10000,'equipmentParts':100,'experimentalComponents':2})});self.page.set_default_timeout(60000);self.page.set_viewport_size({'width':1680,'height':1000});self.open()
        self.page.evaluate('selectWardrobeItem("gear-aks");applyWardrobeItemAction()');self.ready_pose('rifle')
        for level in [1,2,3]:
            self.page.locator('[data-weapon-upgrade]').click(no_wait_after=True);self.page.locator('#weapon-dialog').get_by_role('button',name='Подтвердить',exact=True).click(no_wait_after=True)
            self.assertEqual(self.page.evaluate('weaponInventoryItem("gear-aks").upgradeLevel'),level)
        self.assertEqual(self.page.evaluate('stats.silver'),9050)
        self.assertIn('41',self.page.locator('.p404-stats').inner_text())
        self.page.screenshot(path=str(OUT/'tablet-plus-three.png'))
        # The module counter is temporarily absent from the tablet; exercise its unchanged dialog API.
        self.page.evaluate('openWeaponModules(weaponInventoryItem("gear-aks").instanceId)')
        self.page.locator('[data-install-module="mechanism:accelerated"]').click(no_wait_after=True)
        self.page.locator('#weapon-dialog').get_by_role('button',name='Приобрести и установить',exact=True).click(no_wait_after=True)
        self.page.locator('#weapon-dialog').get_by_role('button',name='Закрыть',exact=True).click(no_wait_after=True)
        self.assertIn('3.8',self.page.locator('.p404-stats').inner_text())
        for _ in range(3):
            self.page.locator('[data-weapon-upgrade]').click(no_wait_after=True);self.page.locator('#weapon-dialog').get_by_role('button',name='Подтвердить',exact=True).click(no_wait_after=True)
        self.assertTrue(self.page.evaluate('weaponInventoryItem("gear-aks").absolute'))
        self.assertIn('54',self.page.locator('.p404-stats').inner_text())
        self.assertIn(self.page.evaluate("PalataI18n.t('insert.absolute')"),self.page.locator('.p404-slip-title').inner_text())
        self.page.screenshot(path=str(OUT/'tablet-absolute.png'))
        self.assertTrue(self.page.locator('[data-weapon-upgrade]').is_disabled())
        self.page.evaluate('applyWardrobeSession()');self.page.reload(wait_until='networkidle');self.page.evaluate('openCustomization()')
        self.assertEqual(self.page.evaluate('getCombatWeaponStats().weaponDamage'),54)
        self.assertAlmostEqual(self.page.evaluate('getCombatWeaponStats().cooldown'),3.8)
    def test_draft_close_keyboard_cancel_apply_and_old_save_migration(self):
        self.load({'palata404_equipped':json.dumps({'weapon':'Штурмовий АКС-74У','helmet':None,'armor':None}),'palata404_gender':'male'})
        before=self.page.evaluate('JSON.stringify(paperDollState)');self.open()
        self.page.evaluate('setGender("female");equipPaperDollItem("weapon","weapon-demo-aks-rare")')
        self.page.keyboard.press('Escape');self.page.locator('#weapon-dialog').get_by_role('button',name='Отменить изменения',exact=True).click(no_wait_after=True)
        self.assertEqual(self.page.evaluate('JSON.stringify(paperDollState)'),before)
        self.assertEqual(self.page.evaluate('getEquippedItem("weapon").rarity'),'common')
        self.open();self.page.evaluate('equipPaperDollItem("weapon","weapon-demo-aks-experimental")')
        self.page.locator('.archive-footer').get_by_role('button',name='Применить',exact=True).click(no_wait_after=True)
        self.assertEqual(self.page.evaluate('stats.damage'),64)
        self.page.evaluate('closeCustomization()');self.page.reload(wait_until='networkidle')
        self.assertEqual(self.page.evaluate('getEquippedItem("weapon").rarity'),'experimental')
    def test_all_instances_keep_approved_poses_both_genders_and_temporary_hide(self):
        self.load();self.open()
        for gender in ['male','female']:
            self.page.evaluate('g=>setGender(g)',gender)
            for id in ['gear-aks','weapon-demo-aks-improved','weapon-demo-aks-rare','weapon-demo-aks-experimental']:
                self.page.evaluate('id=>equipPaperDollItem("weapon",id)',id);self.ready_pose('rifle')
            self.page.locator('[data-hide-slot="weapon"]').click(no_wait_after=True);self.ready_pose('idle')
            self.page.locator('[data-hide-slot="weapon"]').click(no_wait_after=True);self.ready_pose('rifle')
            self.page.evaluate('equipPaperDollItem("weapon","gear-knife")');self.ready_pose('melee')
            self.page.evaluate('equipPaperDollItem("weapon",null)');self.ready_pose('idle')
            self.page.screenshot(path=str(OUT/f'{gender}-idle.png'))
        # The eye must also invalidate the static clothing composition cache.
        self.page.evaluate('setPaperDollView("patient");equipPaperDollItem("upperBody","patient-tunic")')
        self.page.wait_for_function('document.getElementById("wardrobe-paperdoll").dataset.avatarCoreBlocked==="clothing"&&!document.getElementById("wardrobe-paperdoll").hasAttribute("data-paper-loading")')
        self.page.locator('[data-hide-slot="upperBody"]').click(no_wait_after=True);self.ready_pose('idle')
        self.assertEqual(self.page.locator('#wardrobe-layer-upper-body-front').count(),0)
        self.page.locator('[data-hide-slot="upperBody"]').click(no_wait_after=True)
        self.page.wait_for_function('document.getElementById("wardrobe-paperdoll").dataset.avatarCoreBlocked==="clothing"&&!document.getElementById("wardrobe-paperdoll").hasAttribute("data-paper-loading")')
        self.assertEqual(self.page.locator('#wardrobe-layer-upper-body-front').count(),1)
    def test_responsive_rails_catalog_detail_and_upgrade_dialog_stay_accessible(self):
        self.load();self.open();self.page.set_default_timeout(60000)
        for width,height in [(1680,1000),(1280,800),(1024,768),(768,1024),(390,844),(320,568)]:
            print('Responsive viewport',width,height,flush=True)
            self.page.set_viewport_size({'width':width,'height':height})
            self.page.evaluate('document.querySelector(".archive-wardrobe").removeAttribute("data-inspecting")')
            self.assertTrue(self.page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'))
            self.assertTrue(self.page.locator('.archive-footer').get_by_role('button',name='Применить',exact=True).is_visible())
            self.assertTrue(self.page.evaluate('''()=>{const b=document.querySelector('.archive-footer').getBoundingClientRect();return b.bottom<=innerHeight+1}'''))
            self.page.locator('[data-wardrobe-card="gear-aks"]').click(no_wait_after=True)
            self.assertTrue(self.page.locator('.archive-unified-tablet').is_visible())
            self.page.locator('[data-weapon-upgrade]').scroll_into_view_if_needed();self.page.locator('[data-weapon-upgrade]').click(no_wait_after=True)
            self.assertTrue(self.page.locator('#weapon-dialog').is_visible())
            self.page.locator('#weapon-dialog').get_by_role('button',name='Назад',exact=True).click(no_wait_after=True)
            if width==390:self.page.screenshot(path=str(OUT/'mobile-tablet.png'))
            if width<=1100:self.page.locator('.archive-detail-close').click(no_wait_after=True)
            self.page.screenshot(path=str(OUT/f'wardrobe-{width}x{height}.png'))
    def test_browser_manual_cooldown_miss_reload_and_material_reward(self):
        from tests.test_raid_hud import RaidHUDTests
        RaidHUDTests.enter(self, weapon='gear-aks', boss='doctor', freeze_clock=True)
        self.page.locator('#battle-arena-screen').click(position={'x':600,'y':400})
        self.assertEqual(self.page.evaluate('battleWeaponAmmo'),9)
        hp=self.page.evaluate('bossCurrentHp');self.page.locator('#battle-arena-screen').click(position={'x':600,'y':400});self.assertEqual(self.page.evaluate('bossCurrentHp'),hp)
        self.page.clock.fast_forward(4100);self.assertEqual(self.page.evaluate('bossCurrentHp'),hp)
        self.page.locator('#weapon-battle-state button').click(no_wait_after=True);self.page.clock.fast_forward(2600)
        self.assertEqual(self.page.evaluate('battleWeaponAmmo'),10);self.assertEqual(self.page.evaluate('bossCurrentHp'),hp)
        self.page.evaluate('bossCurrentHp=1;performPlayerAttack()')
        self.assertEqual(self.page.evaluate('stats.equipmentParts'),3);self.assertEqual(self.page.evaluate('stats.experimentalComponents'),1)
        self.assertIn('Детали: +3',self.page.locator('#victory-weapon-materials').inner_text())
        self.page.reload(wait_until='networkidle');self.assertEqual(self.page.evaluate('stats.equipmentParts'),3)
    def test_appearance_rails_preserve_full_body_frame_for_both_genders(self):
        self.load();self.page.set_viewport_size({'width':1800,'height':1070});self.open()
        for gender in ['female','male']:
            self.page.evaluate('(g)=>{setGender(g);equipPaperDollItem("weapon","gear-aks");archiveSelectSlot("weapon")}',gender);self.ready_pose('rifle')
            bounds=lambda:self.page.locator('#wardrobe-paperdoll').bounding_box()
            before=bounds()
            self.page.locator('[data-archive-slot="appearance"]').click(no_wait_after=True)
            for slot in ['face','hair']+(['beard'] if gender=='male' else []):
                self.page.locator(f'[data-archive-slot="{slot}"]').click(no_wait_after=True)
                after=bounds()
                for key in ['x','y','width','height']:self.assertAlmostEqual(before[key],after[key],delta=1)
                self.assertEqual(self.page.locator('[data-archive-slot="armor"]').count(),0)
                self.assertEqual(self.page.locator('#wardrobe-registration').get_attribute('data-portrait'),'false')
            frame=self.page.locator('.wardrobe-stage').bounding_box()
            self.assertAlmostEqual(before['x']+before['width']/2,frame['x']+frame['width']/2,delta=1)
            self.assertGreaterEqual(before['y'],frame['y']-1)
            self.page.locator('[data-archive-slot="equipment"]').click(no_wait_after=True)
            self.assertEqual(self.page.locator('[data-archive-slot="armor"]').count(),1)
    def test_group_legacy_rifles_without_deleting_progress_and_inline_description(self):
        self.load();self.page.set_viewport_size({'width':1800,'height':1070});self.open()
        self.page.evaluate('''()=>{const original=weaponInventoryItem('gear-aks');inventory.push({...original,instanceId:'legacy-extra-aks',paperDollId:'weapon-legacy-extra',upgradeLevel:4});initializeWeaponCatalog();selectWardrobeItem('weapon-legacy-extra');}''')
        cards=self.page.locator('#wardrobe-container [data-wardrobe-card]')
        self.assertEqual(cards.count(),6)
        self.assertEqual(cards.evaluate_all('(es)=>es.slice(0,4).map(e=>e.dataset.rarity)'),['common','improved','rare','experimental'])
        self.assertEqual(self.page.evaluate('weaponInventoryItem("legacy-extra-aks").upgradeLevel'),4)
        self.assertEqual(self.page.locator('[data-tablet-inspect]').count(),0)
        self.assertIn('×1,5',self.page.locator('.p404-copy').inner_text())
        self.assertIn(self.page.evaluate("PalataI18n.t('documents.responsible')"),self.page.locator('.p404-signoff').inner_text())
        self.assertIn('drop-shadow',self.page.locator('.p404-mount-gun').evaluate('e=>getComputedStyle(e).filter'))
        self.assertLess(abs(self.page.locator('.p404-backing').bounding_box()['y']-self.page.locator('.wardrobe-items-heading').bounding_box()['y']),5)
        for selector in ['.p404-slip-seal','.p404-actions']:
            inner=self.page.locator(selector).bounding_box();outer=self.page.locator('.p404-slip' if selector=='.p404-slip-seal' else '.p404-board').bounding_box()
            self.assertGreaterEqual(inner['x'],outer['x']);self.assertLessEqual(inner['x']+inner['width'],outer['x']+outer['width']+1)
    def test_weapon_type_filters_resources_and_eye_toggle(self):
        self.load();self.page.set_viewport_size({'width':1800,'height':1070});self.open()
        for kind,models in [('rifles',['gear-aks']*4),('pistols',['gear-pm']),('melee',['gear-knife'])]:
            self.page.locator(f'[data-weapon-type="{kind}"]').click(no_wait_after=True)
            self.assertEqual(self.page.evaluate('wardrobeVisibleItems().map(i=>weaponInventoryItem(i).modelId)'),models)
            self.assertEqual(self.page.locator(f'[data-weapon-type="{kind}"]').get_attribute('aria-pressed'),'true')
            self.page.locator('#wardrobe-container [data-wardrobe-card]').first.click(no_wait_after=True)
            self.assertTrue(self.page.locator('[data-wardrobe-action]').is_enabled())
        self.page.locator('[data-weapon-type="all"]').click(no_wait_after=True)
        self.assertEqual(self.page.locator('#wardrobe-container [data-wardrobe-card]').count(),6)
        resources=self.page.locator('.archive-file-note #archive-resources')
        self.assertEqual(resources.locator('.archive-resource').count(),3)
        self.page.evaluate('stats.silver=9999;stats.equipmentParts=8;stats.experimentalComponents=2;renderWardrobeUI()')
        self.assertEqual(resources.inner_text().split(),['9999','8','2'])
        eye=self.page.locator('[data-hide-slot="weapon"]')
        self.assertEqual(eye.locator('svg').count(),1)
        self.assertEqual(eye.get_attribute('aria-pressed'),'false')
        eye.click(no_wait_after=True)
        self.assertEqual(eye.get_attribute('aria-pressed'),'true')
        self.assertEqual(eye.locator('.eye-strike').count(),1)
        self.assertFalse(eye.is_disabled())
        eye.click(no_wait_after=True)
        self.assertEqual(eye.get_attribute('aria-pressed'),'false')
        self.assertEqual(eye.locator('.eye-strike').count(),0)
        self.assertEqual(self.page.locator('.p404-redacted').count(),1)
        seal=self.page.locator('.p404-slip-seal').bounding_box();paper=self.page.locator('.p404-slip').bounding_box()
        self.assertLess(seal['y']+seal['height'],paper['y']+paper['height']-40)
        self.assertEqual(self.page.locator('#wardrobe-container').evaluate('e=>getComputedStyle(e,"::-webkit-scrollbar").width'),'14px')
        self.assertEqual(self.page.locator('#wardrobe-container').evaluate('e=>getComputedStyle(e,"::-webkit-scrollbar-track").borderTopStyle'),'double')
