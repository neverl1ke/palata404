"""Regression for a completed pre-commissions ward and exiting mid-performance."""
import json
import unittest

from playwright.sync_api import expect
from tests import test_floor09_scene_interactions as scenes


class WardUpgradeTests(unittest.TestCase):
    setUpClass = classmethod(scenes.Floor09SceneTests.setUpClass.__func__)
    tearDownClass = classmethod(scenes.Floor09SceneTests.tearDownClass.__func__)
    open_floor = scenes.Floor09SceneTests.open_floor
    ready = scenes.Floor09SceneTests.ready
    reload = scenes.Floor09SceneTests.reload
    activate = scenes.Floor09SceneTests.activate
    move = scenes.Floor09SceneTests.move
    snapshot = scenes.Floor09SceneTests.snapshot

    def test_old_completed_floor_can_take_jobs_without_resetting_or_repaying(self):
        self.open_floor(after_duo=True)
        old = self.snapshot()
        old.pop('commissions', None)
        before = self.game.evaluate('[stats.level, stats.exp, stats.silver]')
        storage_key, saved = self.game.evaluate("""floor => {
            const saved = PalataQuestPrototype.snapshot();
            saved.floor09 = floor;
            return ['palata404_floor10_progress:' + encodeURIComponent(raidArchiveOwnerId), JSON.stringify(saved)];
        }""", old)
        # Write the historical payload after the previous document finishes persisting.
        self.page.add_init_script("""if (location.pathname.endsWith('/index.html')
            && !sessionStorage.installedHistoricalWard) {
                sessionStorage.installedHistoricalWard = '1';
                localStorage.setItem(%s, %s);
            }""" % (json.dumps(storage_key), json.dumps(saved)))
        self.reload()
        restored = self.snapshot()
        self.assertEqual(restored.pop('commissions'), {'fixator': 0, 'metronome': 0, 'duo': 0})
        self.assertEqual(restored, old)
        self.move('906')
        opener = self.game.locator('[data-commission-open=metronome]')
        opener.click()
        dialog = self.game.locator('dialog.floor09-commission[open]')
        dialog.locator('[data-commission-action=accept]').click()
        dialog.locator('[data-commission-action=listen]').click()
        self.page.keyboard.press('Escape')
        expect(opener).to_be_focused()
        # Completing playback after the player has left must not credit the exercise.
        self.page.wait_for_timeout(2200)
        self.assertEqual(self.snapshot()['commissions']['metronome'], 1)
        stored = self.game.evaluate('key => JSON.parse(localStorage.getItem(key)).floor09', storage_key)
        self.assertEqual(stored['clears'], old['clears'])
        self.assertEqual(stored['commissions']['metronome'], 1)
        self.assertEqual(self.game.evaluate('[stats.level, stats.exp, stats.silver]'), before)
