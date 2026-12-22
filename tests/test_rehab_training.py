"""Manual rope input, durable rank saves, cancellation and transaction recovery."""
import json
from pathlib import Path
import math
import unittest
from tests import quest_ui_support as ui
from tests import test_game

class RehabTrainingTests(unittest.TestCase):
    setUpClass=classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass=classmethod(test_game.GameTests.tearDownClass.__func__)
    setUp=test_game.GameTests.setUp
    tearDown=test_game.GameTests.tearDown
    load=test_game.GameTests.load

    def gym(self):
        self.page.locator('#location-card-box').click()
        self.page.locator('.quest-map-pin[data-room="gym"]').click()
        self.page.locator('[data-rehab-equipment="rope"]').click()
        self.page.wait_for_function('document.querySelector(".rehab-exercise")?.dataset.exerciseReady==="true"')

    def complete_rope(self):
        clock=self.page.clock
        clock.install()
        # Pause before starting the exercise, allowing time for the browser round trip.
        clock.pause_at((self.page.evaluate('Date.now()')+5000)/1000)
        self.page.locator('[data-exercise-start]').click()
        clock.run_for(20)
        exercise=self.page.locator('.rehab-exercise')
        view=self.page.locator('[data-exercise-view]')
        period=self.page.evaluate('PalataExerciseModel.PERIOD')
        for i in range(10):
            if i:
                rotation=float(exercise.get_attribute('data-exercise-time'))/period
                tempo=self.page.evaluate('i=>PalataExerciseModel.ropeTempo(i).speed', i)
                wait=(math.floor(rotation)+1+.87-rotation)*period/tempo
                clock.run_for(round(wait*1000))
            view.press('Space')
            clock.run_for(20)
            self.assertEqual(exercise.get_attribute('data-exercise-count'),str(i+1))
        clock.run_for(1500)
        clock.resume()

    def test_legacy_partial_rank_energy_reload_and_shared_mode(self):
        self.load({'palata404_stats':json.dumps({'rehabTraining':{'rope':{'completed':9},'pullup':{'completed':10},'bench':{'completed':20},'bag':{'completed':30}}})})
        self.assertEqual(self.page.evaluate('getCombatWeaponStats().damage'),13)
        self.assertAlmostEqual(self.page.evaluate('getCombatWeaponStats().critical'),.03)
        self.gym()
        self.assertEqual(self.page.evaluate('stats.energy'),100)
        self.complete_rope()
        self.page.wait_for_function('stats.rehabTraining.rope.completed===10',timeout=16000)
        self.assertEqual(self.page.evaluate('stats.maxEnergy'),101)
        self.assertEqual(self.page.evaluate('stats.energy'),94)
        self.assertEqual(self.page.evaluate('stats.silver'),150)
        self.page.locator('[data-exercise-start]').click()
        self.assertIn('60 секунд',self.page.locator('.rehab-exercise [role="status"]').inner_text())
        out=Path(__file__).resolve().parents[1]/'test-results/level-rehab';out.mkdir(parents=True,exist_ok=True)
        self.page.screenshot(path=str(out/'training-real-preview.png'))
        self.page.locator('[data-exercise-back]').click()
        self.page.reload(wait_until='networkidle')
        self.assertEqual(self.page.evaluate('stats.rehabTraining.rope.completed'),10)
        self.assertEqual(self.page.evaluate('stats.maxEnergy'),101)
        self.assertTrue(self.page.locator('#quest-location-screen').is_hidden())
        ui.switch_mode(self.page)
        self.assertEqual(self.page.evaluate('stats.rehabTraining.rope.completed'),10)
        self.gym();self.assertTrue(self.page.locator('.rehab-exercise').is_visible())

    def test_cancellation_and_failed_transaction_do_not_charge_or_grant(self):
        self.load();self.gym();self.page.locator('[data-exercise-start]').click();self.page.locator('[data-exercise-back]').click()
        self.assertEqual(self.page.evaluate('stats.energy'),100)
        self.assertEqual(self.page.evaluate('PalataRehabRules.normalize(stats.rehabTraining).rope.completed'),0)
        # Deny the atomic profile journal; normal UI timing still runs fully.
        self.page.evaluate('window.rehabOriginalSet=safeStorageSet;safeStorageSet=(k,v)=>k===WEAPON_TRANSACTION_KEY?false:rehabOriginalSet(k,v)')
        self.page.locator('[data-rehab-equipment="rope"]').click();self.page.wait_for_function('document.querySelector(".rehab-exercise")?.dataset.exerciseReady==="true"');self.complete_rope()
        self.page.wait_for_function('document.querySelector(".rehab-training>[role=status]").textContent.toLowerCase().includes("ресурсы не списаны")',timeout=16000)
        self.assertEqual(self.page.evaluate('stats.energy'),100)
        self.assertEqual(self.page.evaluate('PalataRehabRules.normalize(stats.rehabTraining).rope.completed'),0)

    def test_interrupted_profile_write_recovers_one_rank_only(self):
        self.load({'palata404_stats':json.dumps({'rehabTraining':{'rope':{'completed':9}}})})
        self.gym()
        # Time spent sitting at full energy must not refill a rank-up spend.
        self.page.evaluate('energyLastTime=Date.now()-3600000;safeStorageSet("palata404_last_time",String(energyLastTime))')
        self.page.evaluate('window.rehabOriginalSet=safeStorageSet;safeStorageSet=(k,v)=>k==="palata404_stats"?false:rehabOriginalSet(k,v)')
        self.complete_rope()
        self.page.wait_for_function('stats.rehabTraining.rope.completed===10',timeout=16000)
        self.assertTrue(self.page.evaluate('Boolean(readWeaponTransaction())'))
        for _ in range(2):
            self.page.reload(wait_until='networkidle')
            self.assertEqual(self.page.evaluate('stats.rehabTraining.rope.completed'),10)
            self.assertEqual(self.page.evaluate('stats.maxEnergy'),101)
            self.assertEqual(self.page.evaluate('stats.energy'),94)
