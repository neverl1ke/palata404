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

    def test_old_mastery_and_new_training_rank_pay_for_certification_once(self):
        key = 'palata404_combat_specialization:browser%3Achart-patient'
        legacy_nodes = ['sniper/drill', 'sniper/force', 'sniper/mastery']
        self.load({
            'palata404_web_id': 'chart-patient',
            'palata404_stats': json.dumps({
                'level': 7,
                'rehabTraining': {'pullup': {'completed': 10}, 'rope': {'completed': 9}}
            }),
            'palata404_boss_kills': json.dumps({'nurse': 1}),
            key: 'sniper',
            key + ':training': json.dumps(legacy_nodes)
        })
        page = self.page
        def chart():
            return page.evaluate("trainingChart('sniper')")

        initial = chart()
        self.assertEqual(initial['purchases'], legacy_nodes)
        self.assertEqual((initial['levelPoints'], initial['trainingPoints'], initial['points']), (6, 1, 2))
        self.assertEqual(page.evaluate("trainingBonus('sniper','aimedDamage')"), 2)

        page.emulate_media(reduced_motion='reduce')
        page.locator('#location-card-box').click()
        page.locator('.quest-map-pin[data-room="gym"]').click()
        page.locator('[data-rehab-equipment="rope"]').click()
        self.assertIn('1 очко боевой специализации', page.locator('[data-next-bonus]').text_content())
        page.locator('[data-exercise-start]').click()
        # The exercise reports this callback on its final rep. Its input timing
        # is covered by RehabTrainingTests; here we check the resulting point.
        page.evaluate("PalataRehabUI.advanceExercise('rope', 1)")
        page.wait_for_function("trainingChart('sniper').trainingPoints === 2")
        self.assertEqual(chart()['points'], 3)
        self.assertIn('+1 очко', page.locator('.rehab-training > [role="status"]').text_content())
        page.locator('[data-exercise-back]').click()
        back_to_map = page.locator('.quest-room-tools').get_by_role('button', name='К карте', exact=True)
        back_to_map.click()
        page.locator('.quest-map-pin[data-room="ward404"]').click()
        back_to_map.click()
        page.locator('#map-modal .btn-close-map').click()

        page.locator('[data-combat-specialization-open]').click()
        signature = page.locator('[data-path="sniper/signature"]')
        signature.click()
        self.assertTrue(signature.is_disabled())
        self.assertEqual(chart()['points'], 0)
        page.reload(wait_until='networkidle')
        page.locator('.room-trip-switch').click()
        restored = chart()
        self.assertEqual(restored['purchases'], [*legacy_nodes, 'sniper/signature'])
        self.assertEqual((restored['trainingPoints'], restored['points']), (2, 0))
        self.assertFalse(page.evaluate("learnTrainingNode('sniper/signature').ok"))
        page.evaluate("addExperience(stats.nextLvlExp - stats.exp)")
        self.assertTrue(page.locator('#level-notice').is_visible())
        self.assertIn('1 очко боевой специализации', page.locator('#level-notice').inner_text())
        self.assertEqual(chart()['points'], 1)
