"""Follow the optional 406 story from an empty profile through the real room controls."""
import unittest

from playwright.sync_api import expect

from tests import quest_ui_support as ui, test_first_latch, test_game


# Only the gaps need filling. Marko's ink and each new intersection stay on the page.
LETTERS = {
    1: ('ПЧАТА', 'ЛТОПС', 'КЛОНА', 'НГЛС'),
    2: ('НЕРЦІЯ', 'БОЛОНКА', 'ААЛЕЬ', 'АТНИ'),
    3: ('ЕТЕКТОР', 'АМЕРТОН', 'ОГІКА', 'ЕЗОАНС'),
}
MEDICAL_GAPS = 'КМНЗЯ'  # ЕКМНЕЗІЯ has three intersections.
PATIENT_ART = {
    'B': 'assets/quest-living/marko/hall.webp',
    'nurse': 'assets/floor10-approved/nurse/Background_Normal.png',
    'ward404': 'assets/quest-scenes/ward404.webp',
    'ward406': 'assets/quest-world/ward406-patient.webp',
    'doctor': 'assets/floor10-approved/doctor/Background_Normal.png',
    'collector': 'assets/quest-scenes/collector-patient-pilot.webp',
}
ARRIVAL_ART = 'assets/quest-living/marko/arrival.webp?v=4'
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

    def recorded_choice(self):
        return self.game.evaluate('PalataQuestPrototype.snapshot().markoTestimony')

    def referral_room(self):
        return self.game.evaluate('PalataQuestPrototype.snapshot().markoVisit || null')

    def restart(self):
        def progress():
            return self.stage(), self.words(), self.recorded_choice(), self.referral_room()

        before = progress()
        self.page.reload(wait_until='domcontentloaded')
        self.ready()
        self.assertEqual(progress(), before)

    def visit(self, room):
        ui.room(self.game, room)
        painting = self.game.locator('#quest-location-screen .mode-patient .scene-painting')
        arriving = room == 'B' and self.stage() in (None, 'arrival')
        expect(painting).to_have_attribute('src', ARRIVAL_ART if arriving else PATIENT_ART[room])
        if arriving:
            expect(self.game.locator('[data-marko=arrival] :is(.mk-man, .mk-nurse)')).to_have_count(0)
        painting.evaluate('img => img.decode()')
        if (room == 'B' and self.stage() in (None, 'bench')) or (room == 'ward406' and self.stage() == 'dazed'):
            # The default travel notice would cover Marko's face.
            expect(self.game.locator('#custom-toast-notification')).to_be_hidden()
        if self.stage() in ('missed', 'where', 'absence', 'missing'):
            expect(self.game.locator('.mk-man, .mk-sitting')).to_have_count(0)
        if room == 'ward406' and self.stage() in ('absence', 'dazed', 'lastPaper', 'medical', 'missing',
                                                 'overnight', 'asking', 'gone'):
            pose = 'ward' if self.stage() in ('dazed', 'lastPaper') else 'empty'
            ward = self.game.locator('img.mk-ward').last
            expect(ward).to_have_attribute('src', f'assets/quest-living/marko/{pose}.webp?v=2')
            ward.evaluate('img => img.decode()')

    def open_dialogue(self, room, *, action=None):
        self.visit(room)
        if room == 'nurse':
            self.game.locator('[data-klara-next="marko"]').tap()
            if self.stage() == 'where':
                expect(self.game.locator(ui.KLARA_DIALOGUE)).to_contain_text('Черговий лікар')
            return self.game.locator(ui.KLARA_DIALOGUE)
        target = self.game.locator('[data-marko-target]')
        expect(target).to_have_attribute('data-marko-target', action or self.stage() or 'arrival')
        if room in ('ward406', 'doctor') and self.stage() not in ('delivery','missing','medical','lastPaper'):
            expect(self.game.locator(DIALOG)).to_be_visible()
        else:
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

    def revisit(self, *replies):
        dialog = self.open_dialogue('ward406', action='revisit')
        before = self.game.evaluate('PalataQuestPrototype.snapshot()')
        self.assertEqual(self.words(), [1, 2, 3, 4])
        for reply in (*replies, 'leave'):
            expect(dialog.locator('.kl-name')).to_have_text('Марко')
            self.assertNotIn('екмнезія', dialog.inner_text().casefold())
            dialog.locator(f'[data-marko-next="{reply}"]').tap()
        expect(dialog).to_be_hidden()
        expect(self.game.locator('#map-modal')).to_be_visible()
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot()'), before)

    def inspect_newspaper(self, step):
        self.assertEqual(self.stage(), step)
        self.visit('ward406')
        expect(self.game.locator('.mk-man, .mk-occupied')).to_have_count(0)
        expect(self.game.locator('.mk-paper')).to_be_visible()
        before = self.game.evaluate('PalataQuestPrototype.snapshot()')
        target = self.game.locator('[data-marko-target]')
        expect(target).to_have_attribute('data-marko-target', 'proof')
        target.tap()
        paper = self.game.locator('.marko-crossword[data-proof=true]')
        expect(paper.locator('.mc-masthead')).to_contain_text('№ 26')
        expect(paper.locator('.mc-inscription')).to_have_text('По вертикалі наступного разу — мої. Марко')
        expect(paper.locator('[data-crossword]')).to_have_count(1)
        self.assertIn('ЕКМНЕЗІЯ', ''.join(paper.locator('.mc-grid i').all_text_contents()))
        paper.locator('[data-crossword="done"]').tap()
        expect(self.game.locator(DIALOG)).to_be_hidden()
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot()'), before)

    def crossword(self, issue):
        def board():
            # The first reload replaces the entire game frame.
            return self.game.locator(f'.marko-crossword[data-issue="{issue}"]')

        def enter(letters):
            for letter in letters:
                board().locator(f'[data-crossword="{letter}"]').tap()

        medical = self.stage() == 'medical'
        if medical:
            self.assertEqual(issue, 3)
            self.assertEqual(self.words(), [1, 2, 3, 4])
            expect(board().locator('.mc-label b')).to_have_text('4 / 5')
            expect(board().locator('.mc-active i')).to_have_count(3)
            expect(board().locator('[role="status"]')).to_contain_text('екмнезія', ignore_case=True)
            expect(board().locator('[data-crossword="hint"]')).to_have_count(0)
            enter(MEDICAL_GAPS[0] * len(MEDICAL_GAPS))
            expect(board().locator('[role="status"]')).to_contain_text('Не сходиться')
            self.assertEqual(self.words(), [1, 2, 3, 4])
        else:
            self.assertEqual(self.stage(), f'puzzle{issue}')
            self.assertEqual(self.words(), [])
        if issue == 3:
            expect(board().locator('.mc-masthead')).to_contain_text('№ 26')
        if issue == 1:
            first = LETTERS[1][0]
            enter(first[0] * len(first))
            expect(board().locator('[role="status"]')).to_contain_text('Не сходиться')
            expect(board().locator('[data-crossword="done"]')).to_have_count(0)
            self.assertEqual(self.words(), [])
            board().locator('[data-crossword="hint"]').tap()
            hint = board().locator('[role="status"]').inner_text()
            self.assertTrue(hint)
            board().locator('[data-crossword="hint"]').tap()
            expect(board().locator('[role="status"]')).to_have_text(hint)

        answers = [(5, MEDICAL_GAPS)] if medical else enumerate(LETTERS[issue], start=1)
        for word, letters in answers:
            expect(board()).to_have_attribute('data-word', str(word))
            expect(board().locator('[data-crossword="done"]')).to_have_count(0)
            enter(letters)
            self.assertEqual(self.words(), list(range(1, word + 1)))
            if issue in (1, 3) and word == 2:
                self.restart()
                self.open_dialogue('ward406')
                expect(board().locator('.mc-label b')).to_have_text('2 / 4' if issue == 1 else '2 / 5')
            if issue == 3 and word == 3:
                # Reopen from the same room without a redraw from map travel.
                self.game.locator(f'{DIALOG} .kl-close').tap()
                expect(self.game.locator('#marko-dialogue')).to_have_count(0)
                self.game.locator('[data-marko-target="puzzle3"]').tap()
                expect(board().locator('.mc-label b')).to_have_text('3 / 5')

        stopped = issue == 3 and not medical
        if stopped:
            # The last clue is visible, but no key or hint can give it away yet.
            expect(board()).to_have_attribute('data-word', '5')
            expect(board().locator('.mc-label b')).to_have_text('4 / 5')
            expect(board().locator('.mc-active i')).to_have_count(3)
            expect(board().locator('[data-crossword]')).to_have_count(1)
            self.assertNotIn('екмнезія', board().inner_text().casefold())
        if medical:
            self.restart()
            self.open_dialogue('doctor')
            expect(board()).to_have_attribute('data-word', 'done')
            expect(board().locator('.mc-label b')).to_have_text('5 / 5')
        self.assertEqual(self.stage(), 'medical' if medical else f'puzzle{issue}')
        board().locator('[data-crossword="done"]').tap()
        self.assertEqual(self.words(), [1, 2, 3, 4] if stopped else [])

    def listen_to_recording(self, dialog):
        recorder = dialog.locator('.mk-recorder')
        expect(recorder).to_have_attribute('data-fragment', '0')
        # The right clipping alone is not enough. Find all three sounds first.
        recorder.locator('[data-recorder="paper"]').tap()
        recorder.locator('[data-recorder="quarters"]').tap()
        self.assertEqual(self.stage(), 'errand')
        recorder.locator('[data-recorder="return"]').tap()
        for fragment in ('1', '2', '3'):
            recorder.locator('[data-recorder="next"]').tap()
            expect(recorder).to_have_attribute('data-fragment', fragment)
        recorder.locator('[data-recorder="paper"]').tap()
        recorder.locator('[data-recorder="hour"]').tap()
        self.assertEqual(self.stage(), 'errand')
        self.assertEqual(self.words(), [1, 2, 3, 4])
        recorder.locator('[data-recorder="quarters"]').tap()
        expect(dialog.locator('[data-marko-next="leave"]')).to_be_visible()
        self.assertEqual(self.stage(), 'dispatch')

    def door(self, number):
        self.game.locator(f'[data-floor09-room="{number}"] [data-floor09-map-hit]').tap()

    def descend(self):
        ui.door(self.game, 'stairs')
        self.game.locator('[data-marko-target="referral"]').tap()
        expect(self.game.locator('[data-floor09-return]')).to_be_visible()
        self.assertEqual(self.referral_room(), '901')
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().mode'), 'patient')
        expect(self.game.locator('[data-floor09-action="alarm"]')).to_be_hidden()

    def ascend(self):
        if self.game.locator(DIALOG).is_visible():
            self.page.keyboard.press('Escape')
        if self.game.locator('[data-referral-plan]').is_visible():
            self.game.locator('[data-referral-plan]').tap()
        self.door('901')
        self.game.locator('[data-floor09-return]').tap()
        self.assertIsNone(self.referral_room())
        self.assertEqual(self.words(), [1, 2, 3, 4])

    def advance_to(self, beat):
        dialog = self.game.locator(DIALOG)
        for _ in range(8):
            if dialog.get_attribute('data-beat') == beat:
                return dialog
            dialog.locator('[data-marko-next]').first.tap()
        self.fail(f'Did not reach {beat}')

    def trace_number(self):
        self.door('903')
        self.assertEqual(self.referral_room(), '903')
        dialog = self.game.locator(DIALOG)
        expect(dialog.locator('.kl-name')).to_have_text('Фіксатор')
        dialog.locator('[data-marko-next="hand"]').tap()
        dialog = self.advance_to('trace')
        expect(dialog.locator('[data-trace]')).to_have_count(6)
        for area in (5, 0, 4, 1, 3, 3):
            dialog.locator(f'[data-trace="{area}"]').tap()
        expect(dialog.locator('[data-trace][aria-pressed="true"]')).to_have_count(5)
        expect(dialog.locator('[data-marko-next="end"]')).to_be_hidden()
        self.assertEqual(self.stage(), 'rounds')
        dialog.locator('[data-trace="2"]').tap()
        dialog.locator('[data-marko-next="end"]').tap()
        expect(dialog).to_have_attribute('data-beat', 'afterRounds')
        expect(dialog.locator('.kl-line')).to_contain_text('906')
        self.advance_to('recognition')
        dialog.locator('[data-marko-next="leave"]').tap()
        expect(dialog).to_be_hidden()
        self.assertEqual(self.stage(), 'lights')
        self.assertEqual(self.referral_room(), '903')

    def align_strip(self):
        self.door('906')
        self.assertEqual(self.referral_room(), '906')
        dialog = self.game.locator(DIALOG)
        expect(dialog.locator('.kl-name')).to_have_text('Метроном')
        dialog.locator('[data-marko-next="pace"]').tap()
        dialog = self.advance_to('align')
        strip = dialog.get_by_role('slider')
        expect(strip).to_have_attribute('aria-valuenow', '2')
        # Neither a lucky guess before alignment nor the receiving room is sufficient.
        dialog.locator('[data-align="406"]').tap()
        self.assertEqual(self.stage(), 'lights')
        for _ in range(2):
            dialog.locator('[data-align="left"]').tap()
        expect(strip).to_have_attribute('aria-valuenow', '0')
        dialog.locator('[data-align="906"]').tap()
        expect(dialog).to_have_attribute('data-beat', 'align')
        self.assertEqual(self.stage(), 'lights')
        dialog.locator('[data-align="406"]').tap()
        self.assertEqual(self.stage(), 'callback')

    def dial_and_knock(self):
        dialog = self.advance_to('dial')
        for digit in '222':
            dialog.locator(f'[data-dial="{digit}"]').tap()
        expect(dialog.locator('[data-marko-next="end"]')).to_be_hidden()
        self.assertEqual(self.stage(), 'callback')
        dialog.locator('[data-dial="clear"]').tap()
        for digit in '831':
            dialog.locator(f'[data-dial="{digit}"]').tap()
        dialog.locator('[data-tap="pause"]').tap()
        expect(dialog.locator('[data-marko-next="end"]')).to_be_hidden()
        for beat in ('knock', 'knock', 'pause', 'knock'):
            dialog.locator(f'[data-tap="{beat}"]').tap()
        expect(dialog).to_have_attribute('data-beat', 'connected')
        dialog.locator('[data-marko-next="end"]').tap()
        expect(dialog).to_have_attribute('data-beat', 'afterCall')
        expect(dialog.locator('.kl-line')).to_contain_text('901')
        dialog.locator('[data-marko-next="leave"]').tap()
        expect(dialog).to_be_hidden()
        self.assertEqual(self.stage(), 'answer')

    def follow_referral(self):
        before = self.game.evaluate('PalataQuestPrototype.snapshot()')
        self.assertFalse(before['flags']['exit'])
        self.descend()
        self.door('906')
        self.assertEqual(self.referral_room(), '901')
        expect(self.game.locator('[role="status"]:visible').filter(has_text='903')).to_be_visible()
        self.trace_number()
        self.restart()
        self.ascend()

        # The referral survives a visit to Marko between appointments.
        self.revisit('trees')
        self.descend()
        self.align_strip()
        self.dial_and_knock()
        self.ascend()

        # A supervised visit grants no Trip doors, raid wins or floor progress.
        after = self.game.evaluate('PalataQuestPrototype.snapshot()')
        for key in ('mode', 'flags', 'allSectionsUnlocked', 'floor09'):
            self.assertEqual(after.get(key), before.get(key), key)

    def speak(self, room, next_stage, *, issue=None, knocks=0):
        dialog = self.open_dialogue(room)
        expect(dialog).to_be_visible()
        if room == 'nurse' and self.stage() == 'asking':
            dialog.locator('[data-klara-next="bed"]').tap()
            expect(dialog).to_contain_text('в журналі 406-та порожня')
        if room == 'ward406' and self.stage() == 'missing':
            dialog.locator('[data-marko-next="silence"]').tap()
            expect(dialog.locator('.kl-line')).to_contain_text('закреслив рядок')
        if room == 'collector':
            self.listen_to_recording(dialog)
        if room == 'doctor' and self.stage() == 'answer':
            expect(dialog.locator('[data-testimony]')).to_have_count(3)
            dialog.locator('[data-testimony="name"]').tap()
            self.assertEqual(self.stage(), 'answer')
            dialog.locator('[data-marko-next="term"]').tap()
            expect(dialog.locator('.kl-line')).to_contain_text('Екмнезія')
            self.assertEqual(self.stage(), 'medical')
            self.assertEqual(self.recorded_choice(), 'name')
            # The doctor spoke. Closing before we even unfold the paper must be final.
            self.restart()
            self.visit('ward406')
            expect(self.game.locator('.mk-occupied, [data-marko-target]')).to_have_count(0)
            dialog = self.open_dialogue('doctor')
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

        expect(self.game.locator('#map-modal')).to_be_visible()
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
        self.speak('B', 'delivery')
        expect(self.game.locator('[data-marko-target]')).to_have_count(0)
        self.speak('ward406', 'pause')
        self.speak('nurse', 'carrying')
        self.speak('ward406', 'bench', issue=1)

        self.speak('B', 'seat')
        self.game.locator('[data-marko-target="seat"]').tap()
        self.assertEqual(self.stage(), 'signal')
        self.speak('B', 'missed', knocks=3)
        self.speak('B', 'where')
        self.speak('nurse', 'absence')
        self.restart()
        self.visit('ward406')
        expect(self.game.locator('[data-marko-target]')).to_have_count(0)
        self.game.locator('.quest-room-tools button').first.tap()
        self.game.locator('.quest-map-pin.is-locked[data-room="doctor"]').tap()
        expect(self.game.locator('.quest-room-preview')).to_contain_text('прийому немає')
        expect(self.game.locator('[data-enter-room="doctor"]')).to_be_disabled()
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().room'), 'ward406')
        self.game.locator('[data-compact-map-view="plan"]').tap()
        self.visit('B')
        self.game.locator('[data-marko-target="absence"]').tap()
        self.assertEqual(self.stage(), 'dazed')
        self.visit('doctor')
        expect(self.game.locator('[data-marko-target]')).to_have_count(0)
        self.game.locator('[data-office-inspect]').tap()
        self.speak('ward406', 'tea')
        self.visit('B')
        self.game.locator('[data-marko-target="tea"]').tap()
        self.assertEqual(self.stage(), 'ease')
        self.speak('ward406', 'issue')
        self.speak('nurse', 'second')
        self.speak('ward406', 'walk', issue=2)
        self.speak('B', 'trust')
        self.speak('ward406', 'tomorrow')
        self.speak('B', 'lastPaper')
        self.speak('ward406', 'askWord', issue=3)
        self.revisit('taps', 'cold')
        self.speak('nurse', 'bargain')
        self.speak('doctor', 'errand')
        self.assertEqual(self.words(), [1, 2, 3, 4])
        self.restart()
        self.speak('collector', 'dispatch')
        self.restart()
        self.speak('doctor', 'rounds')
        self.follow_referral()
        self.revisit()
        self.speak('doctor', 'missing', issue=3)
        self.assertEqual(self.recorded_choice(), 'name')
        self.speak('ward406', 'overnight')
        self.assertIsNone(self.recorded_choice())
        self.restart()
        self.inspect_newspaper('overnight')
        self.speak('ward404', 'asking')
        self.inspect_newspaper('asking')
        self.speak('nurse', 'gone')

        self.restart()
        self.assertEqual(self.game.evaluate('[stats.exp, stats.silver]'), paid)
        self.game.locator('.hud-task').tap()
        self.game.locator('[data-quest-tab=nurse]').tap()
        journal = self.game.locator('.marko-journal')
        expect(journal).to_contain_text('газет', ignore_case=True)
        expect(journal).not_to_contain_text('Марко')
        self.game.locator('.quest-journal-head > button').tap()
        self.inspect_newspaper('gone')
