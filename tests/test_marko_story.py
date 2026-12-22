"""Follow the optional 406 story from an empty profile through the real room controls."""
import unittest

from playwright.sync_api import expect

from tests import quest_ui_support as ui, test_first_latch, test_game


# Only the gaps need filling. Marko's ink and each new intersection stay on the page.
LETTERS = {
    1: ('ЧАНИ', 'ИТКА', 'СВІЛ', 'ЧАШК'),
    2: ('ОЛО', 'СОВО', 'АКА', 'ХМР'),
}
PATIENT_ART = {
    'B': 'assets/quest-scenes/B-patient.webp',
    'nurse': 'assets/floor10-approved/nurse/Background_Normal.png',
    'ward406': 'assets/quest-world/ward406-patient.webp',
}
ARRIVAL_ART = 'assets/quest-living/marko/arrival.webp?v=3'
DIALOG = '#marko-dialogue[open]'


class MarkoStoryTests(unittest.TestCase):
    setUpClass = classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass = classmethod(test_game.GameTests.tearDownClass.__func__)
    open_game = test_first_latch.FirstLatchTests.open_game
    ready = test_first_latch.FirstLatchTests.ready

    def stage(self):
        return self.game.evaluate('PalataQuestPrototype.snapshot().marko')

    def words(self):
        return self.game.evaluate('PalataQuestPrototype.snapshot().markoWords || []')

    def restart(self):
        before = (self.stage(), self.words())
        self.page.reload(wait_until='domcontentloaded')
        self.ready()
        self.assertEqual((self.stage(), self.words()), before)

    def visit(self, room):
        ui.room(self.game, room)
        painting = self.game.locator('#quest-location-screen .mode-patient .scene-painting')
        arriving = room == 'B' and self.stage() in (None, 'arrival')
        expect(painting).to_have_attribute('src', ARRIVAL_ART if arriving else PATIENT_ART[room])
        if arriving:
            expect(self.game.locator('[data-marko=arrival] :is(.mk-man, .mk-nurse)')).to_have_count(0)
        painting.evaluate('img => img.decode()')
        if room == 'B' and self.stage() in (None, 'bench'):
            # The default travel notice would cover Marko's face.
            expect(self.game.locator('#custom-toast-notification')).to_be_hidden()

    def open_dialogue(self, room):
        self.visit(room)
        if room == 'nurse':
            self.game.locator('[data-klara-talk]').tap()
            self.game.locator('[data-klara-next="marko"]').tap()
            return self.game.locator(ui.KLARA_DIALOGUE)
        target = self.game.locator('[data-marko-target]')
        target.tap()
        # A synthetic hover may persist on the last touched prop.
        expect(target).to_have_css('opacity', '0')
        dialog = self.game.locator(DIALOG)
        if self.stage() in ('delivery', 'missing'):
            # The bedside prop is on the left. The text must sit on the dark right half.
            expect(dialog.locator('.kl-talk')).to_be_visible()
            self.assertTrue(dialog.locator('.kl-talk').evaluate(
                'box => box.getBoundingClientRect().left >= innerWidth / 2'
            ))
        return dialog

    def crossword(self, issue):
        def board():
            # The first reload replaces the entire game frame.
            return self.game.locator(f'.marko-crossword[data-issue="{issue}"]')

        def enter(letters):
            for letter in letters:
                board().locator(f'[data-crossword="{letter}"]').tap()

        self.assertEqual(self.stage(), f'puzzle{issue}')
        self.assertEqual(self.words(), [])
        if issue == 1:
            enter('АААА')
            expect(board().locator('[role="status"]')).to_contain_text('Не сходиться')
            expect(board().locator('[data-crossword="done"]')).to_have_count(0)
            self.assertEqual(self.words(), [])
            board().locator('[data-crossword="hint"]').tap()
            expect(board().locator('[role="status"]')).not_to_be_empty()

        for word, letters in enumerate(LETTERS[issue], start=1):
            expect(board()).to_have_attribute('data-word', str(word))
            enter(letters)
            self.assertEqual(self.words(), list(range(1, word + 1)))
            if issue == 1 and word == 2:
                self.restart()
                self.open_dialogue('ward406')
                expect(board().locator('.mc-label b')).to_have_text('2 / 4')

        self.assertEqual(self.stage(), f'puzzle{issue}')
        board().locator('[data-crossword="done"]').tap()
        self.assertEqual(self.words(), [])

    def speak(self, room, next_stage, *, issue=None, knocks=0):
        dialog = self.open_dialogue(room)
        expect(dialog).to_be_visible()
        for _ in range(20):
            if not dialog.is_visible():
                break
            if room == 'nurse':
                dialog.locator('.kl-answer').first.tap()
            elif dialog.locator('.marko-crossword').is_visible():
                self.assertIsNotNone(issue, 'Unexpected extra crossword')
                self.crossword(issue)
                issue = None
                dialog = self.game.locator(DIALOG)
            elif dialog.locator('[data-marko-knock]').is_visible():
                self.assertGreater(knocks, 0, 'The signal should need three taps')
                dialog.locator('[data-marko-knock]').tap()
                knocks -= 1
            else:
                dialog.locator('[data-marko-next]').first.tap()
        expect(dialog).to_be_hidden()
        self.assertIsNone(issue, 'The newspaper was skipped')
        self.assertEqual(knocks, 0, 'The shared signal was skipped')
        self.assertEqual(self.stage(), next_stage)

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

        self.game.locator('.quest-room-tools button').first.tap()
        expect(self.game.locator('.quest-map-pin.is-target')).to_have_attribute('data-room', 'B')
        self.open_dialogue('B')
        self.page.keyboard.press('Escape')
        expect(self.game.locator('#marko-dialogue')).to_have_count(0)
        self.assertIsNone(self.stage())

        # Seeing the escort does not entitle us to talk to the patient.
        self.speak('B', 'warning')
        expect(self.game.locator('#quest-location-screen .scene-painting')).to_have_attribute('src', PATIENT_ART['B'])
        self.visit('ward406')
        expect(self.game.locator('[data-marko-target]')).to_have_count(0)
        self.assertEqual(self.stage(), 'warning')
        self.speak('nurse', 'first')
        self.speak('ward406', 'space')
        self.speak('nurse', 'paper')

        # First we leave the paper quietly. Only a later invitation opens it.
        self.visit('B')
        self.game.locator('[data-marko-target="paper"]').tap()
        expect(self.game.locator('[data-marko-target]')).to_have_count(0)
        self.assertEqual(self.stage(), 'delivery')
        self.speak('ward406', 'pause')
        self.speak('nurse', 'carrying')
        self.speak('ward406', 'bench', issue=1)

        self.speak('B', 'seat')
        self.game.locator('[data-marko-target="seat"]').tap()
        self.assertEqual(self.stage(), 'signal')
        self.speak('B', 'issue', knocks=3)
        self.speak('nurse', 'second')
        self.speak('ward406', 'walk', issue=2)
        self.speak('B', 'trust')
        self.speak('ward406', 'tomorrow')
        self.visit('B')
        self.game.locator('[data-marko-target="tomorrow"]').tap()
        self.assertEqual(self.stage(), 'missing')
        self.speak('ward406', 'asking')
        self.speak('nurse', 'gone')

        self.restart()
        self.assertEqual(self.game.evaluate('[stats.exp, stats.silver]'), paid)
        self.game.locator('.hud-task').tap()
        self.game.locator('[data-quest-tab=nurse]').tap()
        expect(self.game.locator('.marko-journal')).to_contain_text('Марко зник')
        self.game.locator('.quest-journal-head > button').tap()
        self.visit('ward406')
        expect(self.game.locator('.mk-paper')).to_be_visible()
        expect(self.game.locator('.mk-man, [data-marko-target]')).to_have_count(0)
