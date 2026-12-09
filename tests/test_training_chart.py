"""Training in a pre-tree profile uses the existing experience and save owner."""
import json
import unittest

from tests import test_game


class TrainingChartTests(unittest.TestCase):
    setUpClass = classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass = classmethod(test_game.GameTests.tearDownClass.__func__)
    setUp = test_game.GameTests.setUp
    tearDown = test_game.GameTests.tearDown
    load = test_game.GameTests.load

    def test_legacy_points_switch_reload_failure_and_level_up(self):
        self.load({'palata404_stats':json.dumps({'level':4}),
                   'palata404_boss_kills':json.dumps({'nurse':1})})
        page = self.page
        page.locator('[data-combat-specialization-open]').click()
        page.locator('[data-combat-specialization-choice=bulwark]').click()
        root = page.locator('[data-path="bulwark/drill"]')
        guard = page.locator('[data-path="bulwark/cover"]')
        self.assertTrue(guard.is_disabled())
        root.click()
        page.evaluate("""() => {window.originalSet = Storage.prototype.setItem;
            Storage.prototype.setItem = function(key, value) {
                if (key.endsWith(':training')) throw new Error('simulated failed write');
                return originalSet.call(this, key, value);
            }}""")
        guard.click()
        self.assertEqual(page.evaluate("trainingChart('bulwark').points"), 2)
        page.evaluate('() => {Storage.prototype.setItem = originalSet}')
        guard.click()
        self.assertTrue(guard.is_disabled())
        self.assertEqual(page.evaluate("trainingBonus('bulwark','guard')"), 2)
        page.locator('[data-combat-specialization-choice=assault]').click()
        self.assertEqual(page.evaluate("trainingChart('assault').points"), 0)
        self.assertEqual(page.evaluate("trainingBonus('assault','guard')"), 0)
        page.reload(wait_until='networkidle')
        self.assertEqual(page.evaluate("trainingChart('bulwark').points"), 0)
        page.evaluate("addExperience(stats.nextLvlExp - stats.exp, false)")
        self.assertEqual(page.evaluate("trainingChart('bulwark').points"), 1)
        self.assertFalse(page.evaluate("learnTrainingNode('bulwark/cover').ok"))
