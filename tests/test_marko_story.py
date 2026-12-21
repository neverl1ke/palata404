"""Follow the optional 406 story from an empty profile through the real room controls."""
import unittest

from playwright.sync_api import expect

from tests import quest_ui_support as ui, test_first_latch, test_game


class MarkoStoryTests(unittest.TestCase):
    setUpClass = classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass = classmethod(test_game.GameTests.tearDownClass.__func__)
    open_game = test_first_latch.FirstLatchTests.open_game
    ready = test_first_latch.FirstLatchTests.ready

    def stage(self):
        return self.game.evaluate('PalataQuestPrototype.snapshot().marko')

    def restart(self):
        stage = self.stage()
        self.page.reload(wait_until='domcontentloaded')
        self.ready()
        self.assertEqual(self.stage(), stage)

    def speak(self, room, *, puzzle=False):
        ui.room(self.game, room)
        if room == 'nurse':
            self.game.locator('[data-klara-talk]').tap()
            dialog = self.game.locator(ui.KLARA_DIALOGUE)
            dialog.locator('[data-klara-next="marko"]').tap()
            reply = dialog.locator('.kl-answer').first
        else:
            self.game.locator('[data-marko-target]').tap()
            dialog = self.game.locator('#marko-dialogue[open]')
            reply = dialog.locator('[data-marko-next]').first
        expect(dialog).to_be_visible()
        if room != 'nurse':
            # A synthetic hover may persist on the last touched prop.
            expect(self.game.locator('[data-marko-target]')).to_have_css('opacity','0')
        for _ in range(12):
            if not dialog.is_visible():
                break
            if puzzle and dialog.locator('[data-crossword]').count():
                before = self.stage()
                dialog.locator('[data-crossword="КІРКА"]').tap()
                expect(dialog.locator('[data-crossword="done"]')).to_have_count(0)
                self.assertEqual(self.stage(), before)
                dialog.locator('[data-crossword="ДІРКА"]').tap()
                dialog.locator('[data-crossword="done"]').tap()
                puzzle = False
            else:
                reply.tap()
        expect(dialog).to_be_hidden()
        self.assertFalse(puzzle, 'The newspaper was skipped')

    def test_from_klara_shift_to_empty_ward(self):
        self.open_game(touch=True)
        for order in ('k1', 'k2'):
            ui.finish_klara_order(self.game, order)
        ui.action(self.game, 'accept:k3')
        ui.room(self.game, 'procedure')
        ui.complete(self.game, 'job:copies')
        ui.room(self.game, 'nurse')
        ui.action(self.game, 'claim:k3')
        paid = self.game.evaluate('[stats.exp, stats.silver]')

        # Seeing the escort does not entitle us to talk to the patient.
        self.game.locator('.quest-room-tools button').first.tap()
        expect(self.game.locator('.quest-map-pin.is-target')).to_have_attribute('data-room', 'B')
        ui.room(self.game, 'B')
        self.game.locator('[data-marko-target]').tap()
        self.page.keyboard.press('Escape')
        expect(self.game.locator('#marko-dialogue')).to_have_count(0)
        self.assertIsNone(self.stage())
        self.speak('B')
        waiting = self.stage()
        ui.room(self.game, 'ward406')
        expect(self.game.locator('[data-marko-target]')).to_have_count(0)
        self.assertEqual(self.stage(), waiting)
        self.speak('nurse')
        self.speak('ward406')
        self.speak('nurse')
        ui.room(self.game, 'B')
        self.game.locator('[data-marko-target]').tap()
        expect(self.game.locator('[data-marko-target]')).to_have_count(0)
        self.restart()
        self.speak('ward406', puzzle=True)
        self.speak('B')
        self.speak('nurse')
        self.speak('ward406')
        self.speak('nurse')
        self.assertEqual(self.stage(), 'gone')
        self.restart()
        self.assertEqual(self.game.evaluate('[stats.exp, stats.silver]'), paid)
        self.game.locator('.hud-task').tap()
        self.game.locator('[data-quest-tab=nurse]').tap()
        expect(self.game.locator('.marko-journal')).to_contain_text('Марко зник')
        self.game.locator('.quest-journal-head > button').tap()
        ui.room(self.game, 'ward406')
        expect(self.game.locator('.mk-paper')).to_be_visible()
        expect(self.game.locator('.mk-man, [data-marko-target]')).to_have_count(0)
