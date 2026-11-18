"""Real hold/release input, approved motion, durable completion and cancellation."""
from pathlib import Path
import unittest
from tests import test_game
OUT=Path(__file__).resolve().parents[1]/'test-results/level-rehab/pullups-live';OUT.mkdir(parents=True,exist_ok=True)
class RehabPullupTests(unittest.TestCase):
    setUpClass=classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass=classmethod(test_game.GameTests.tearDownClass.__func__)
    setUp=test_game.GameTests.setUp
    tearDown=test_game.GameTests.tearDown
    load=test_game.GameTests.load
    def gym(self):
        self.page.locator('#location-card-box').click();self.page.locator('.quest-map-pin[data-room="gym"]').dblclick(delay=40)
        self.page.wait_for_function('document.querySelector("[data-scene-room=gym]")?.dataset.rehabRenderer==="webgl"')
        self.page.locator('[data-rehab-equipment=pullup]').click()
        self.page.wait_for_function('document.querySelector(".rehab-pullups")?.dataset.pullupReady==="true"')
    def seed_energy(self):
        self.page.evaluate('stats.energy=100;stats.maxEnergy=100;saveGameProgress()')
    def clock(self):
        self.page.clock.install();self.page.clock.pause_at((self.page.evaluate('Date.now()')+100)/1000)
    def start(self):
        self.page.locator('[data-pullup-start]').click();self.page.locator('[data-pullup-view]').focus()
    def down(self):
        self.page.locator('[data-pullup-view]').focus();self.page.keyboard.down('Space')
    def up(self):
        self.page.keyboard.up('Space')
    def test_hold_target_auto_descent_and_incomplete_attempt_preserve_finished_reps(self):
        self.load();self.seed_energy();self.gym();self.page.emulate_media(reduced_motion='reduce');self.clock();self.start()
        self.down();self.page.clock.run_for(650)
        self.assertGreater(float(self.page.locator('.rehab-pullups').get_attribute('data-pullup-lift')),.3)
        self.up();self.page.clock.run_for(150)
        self.assertEqual(self.page.locator('.rehab-pullups').get_attribute('data-pullup-motion'),'down')
        self.page.clock.run_for(1200)
        self.assertEqual(self.page.locator('.rehab-pullups').get_attribute('data-pullup-reps'),'0')
        self.down();self.page.clock.run_for(1350)
        self.assertEqual(self.page.locator('.rehab-pullups').get_attribute('data-pullup-reps'),'1')
        self.assertEqual(self.page.locator('.rehab-pullups').get_attribute('data-pullup-phase'),'down')
        self.page.clock.run_for(2000)
        self.assertEqual(float(self.page.locator('.rehab-pullups').get_attribute('data-pullup-lift')),0)
        self.assertEqual(self.page.locator('.rehab-pullups').get_attribute('data-pullup-reps'),'1')
        self.up();self.down();self.page.clock.run_for(600);self.up();self.page.clock.run_for(1500)
        self.assertEqual(self.page.locator('.rehab-pullups').get_attribute('data-pullup-reps'),'1')
        self.assertEqual(self.page.locator('.pullup-meters progress').first.evaluate('e=>e.value'),1)
        self.assertEqual(self.page.evaluate('stats.energy'),100)
    def test_both_modes_keep_full_scene_motion_and_cancel_without_cost(self):
        self.load();self.seed_energy()
        for mode in ['patient','trip']:
            if mode=='trip':
                self.page.locator('.quest-room-tools button').first.click();self.page.locator('#map-modal .btn-close-map').click();self.page.locator('.room-trip-switch').click()
            self.gym();self.page.screenshot(path=str(OUT/(mode+'-hanging.png')))
            self.assertIn('pullup-'+mode+'.png',self.page.locator('.pullup-main').get_attribute('src'))
            self.start();box=self.page.locator('[data-pullup-view]').bounding_box();self.page.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2);self.page.mouse.down();self.page.wait_for_timeout(700)
            self.assertGreater(float(self.page.locator('.rehab-pullups').get_attribute('data-pullup-lift')),.3)
            self.assertGreater(self.page.locator('.pullup-world').evaluate('e=>new DOMMatrix(getComputedStyle(e).transform).m42'),0)
            self.page.screenshot(path=str(OUT/(mode+'-rising.png')));self.page.mouse.up()
            self.page.keyboard.press('Escape');self.page.wait_for_timeout(250)
            self.assertEqual(self.page.evaluate('stats.energy'),100)
            self.assertEqual(self.page.evaluate('PalataRehabRules.normalize(stats.rehabTraining).pullup.completed'),0)
    def test_five_holds_grant_one_durable_completion_and_charge_only_once(self):
        self.load();self.seed_energy();self.page.evaluate('stats.rehabTraining=PalataRehabRules.normalize({pullup:{completed:9}});saveGameProgress()');self.gym();self.page.emulate_media(reduced_motion='reduce');self.clock()
        cost=self.page.evaluate('PalataRehabRules.equipment.pullup.energy')
        self.assertIn(str(cost)+' энергии',self.page.locator('[data-pullup-start]').inner_text());self.start()
        for rep in range(5):
            self.down();self.page.clock.run_for(1350);self.up();self.page.clock.run_for(1100)
        self.assertEqual(self.page.evaluate('stats.rehabTraining.pullup.completed'),10)
        self.assertEqual(self.page.evaluate('stats.energy'),100-cost)
        self.assertEqual(self.page.locator('.rehab-pullups').get_attribute('data-pullup-reps'),'5')
        self.down();self.page.clock.run_for(3000);self.up()
        self.assertEqual(self.page.evaluate('stats.rehabTraining.pullup.completed'),10)
        self.assertEqual(self.page.evaluate('stats.energy'),100-cost)
        self.page.clock.resume();self.page.screenshot(path=str(OUT/'completed.png'));self.page.locator('[data-pullup-back]').click();self.page.reload(wait_until='networkidle')
        self.assertEqual(self.page.evaluate('stats.rehabTraining.pullup.completed'),10);self.assertEqual(self.page.evaluate('stats.energy'),100-cost)
    def test_idle_keyboard_touch_landscape_and_missing_art(self):
        self.load();self.seed_energy();self.gym();self.page.emulate_media(reduced_motion='reduce');self.clock();self.start();self.page.clock.run_for(12500)
        self.assertEqual(self.page.evaluate('PalataRehabRules.normalize(stats.rehabTraining).pullup.completed'),0)
        self.assertEqual(self.page.evaluate('stats.energy'),100)
        self.page.set_viewport_size({'width':568,'height':320});self.page.clock.run_for(100)
        box=self.page.locator('[data-pullup-view]').bounding_box();back=self.page.locator('[data-pullup-back]').bounding_box()
        self.assertGreaterEqual(back['y'],0);self.assertLessEqual(back['y']+back['height'],320)
        self.assertGreaterEqual(box['y'],0);self.assertLessEqual(box['y']+box['height'],320)
        cdp=self.context.new_cdp_session(self.page);cdp.send('Emulation.setTouchEmulationEnabled',{'enabled':True,'maxTouchPoints':1})
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':box['x']+box['width']/2,'y':box['y']+box['height']/2}]});self.page.clock.run_for(700)
        self.assertEqual(self.page.locator('.rehab-pullups').get_attribute('data-pullup-held'),'true')
        self.assertGreater(float(self.page.locator('.rehab-pullups').get_attribute('data-pullup-lift')),.3)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});self.page.clock.run_for(150);self.assertEqual(self.page.locator('.rehab-pullups').get_attribute('data-pullup-held'),'false');cdp.detach()
        self.assertEqual(self.page.locator('.pullup-world').evaluate('e=>getComputedStyle(e).transform'),'none')
        self.page.clock.resume();self.page.screenshot(path=str(OUT/'landscape.png'));self.page.keyboard.press('Escape')
        # The remaining scenario tests missing exercise art, after the short touch viewport check.
        self.page.set_viewport_size({'width':1280,'height':800})
        self.page.route('**/assets/rehabilitation/pullup-patient.png',lambda r:r.abort());self.page.reload(wait_until='networkidle')
        self.page.wait_for_function('document.querySelector(".hospital-hud")?.dataset.assetsReady==="true"');self.page.locator('#scene-loading').wait_for(state='hidden')
        self.page.locator('#location-card-box').click();self.page.locator('.quest-map-pin[data-room="gym"]').dblclick(delay=40)
        self.page.wait_for_function('document.querySelector("[data-scene-room=gym]")?.dataset.rehabRenderer==="webgl"');self.page.locator('[data-rehab-equipment=pullup]').click()
        self.page.wait_for_function('document.querySelector(".rehab-pullups").dataset.pullupReady==="error"')
        self.assertTrue(self.page.locator('[data-pullup-start]').is_disabled());self.page.locator('[data-pullup-back]').click();self.assertEqual(self.page.evaluate('stats.energy'),100)
    def test_start_failure_shows_the_current_training_reason(self):
        self.load();self.page.evaluate('stats.energy=0;saveGameProgress()');self.gym();self.page.locator('[data-pullup-start]').click()
        self.assertEqual(self.page.locator('.rehab-pullups [role=status]').inner_text(),self.page.evaluate('PalataRehabUI.pullupState().message'))
        self.assertEqual(self.page.locator('.rehab-pullups').get_attribute('data-pullup-reps'),'0')
        self.page.locator('[data-pullup-back]').click();self.assertEqual(self.page.evaluate('PalataRehabRules.normalize(stats.rehabTraining).pullup.completed'),0)
