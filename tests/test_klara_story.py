"""Klara's three requests from a new profile, through the actual map and work surfaces."""
import unittest

from playwright.sync_api import expect

from tests import quest_ui_support as ui, test_first_latch, test_game


class KlaraStoryTests(unittest.TestCase):
    setUpClass = classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass = classmethod(test_game.GameTests.tearDownClass.__func__)
    open_game = test_first_latch.FirstLatchTests.open_game
    ready = test_first_latch.FirstLatchTests.ready

    def money(self):
        return self.game.evaluate('() => [stats.exp,stats.silver]')

    def check_spoken_lines(self, dialogue):
        text = ' '.join(dialogue.inner_text().split())
        self.assertNotRegex(text, r'Покажи мені заявку|Дай глянути на запис|Ось такий комплект')

    def check_dialogue(self, phase, expected):
        dialogue = self.game.locator(ui.STAFF_DIALOGUE)
        expect(dialogue).to_have_attribute('data-phase', phase)
        if phase in ('offer', 'active'):
            self.check_spoken_lines(dialogue)
            portrait = dialogue.evaluate("el => getComputedStyle(el).getPropertyValue('--kl-portrait')")
            self.assertIn('assets/quest-living/klara/quiet.webp', portrait)
            expect(dialogue.locator('.kl-tag-note, .kl-slip')).to_have_count(0)
        expect(dialogue.locator('.quest-dialogue-payout')).to_contain_text(expected[0])
        expect(dialogue.locator('.quest-dialogue-payout')).to_contain_text(expected[1])
        expect(dialogue.locator('.kl-kit')).to_have_count(int(expected[2]))
        panel = dialogue.locator('.kl-shift')
        self.assertTrue(panel.evaluate('e => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1'),
                        (phase, panel.inner_text()))
        return dialogue

    def check_journal(self, count):
        journal = self.game.locator('#tasks-modal')
        expect(journal.locator('.quest-shift')).to_contain_text(f'{count}/3')
        expect(journal.locator('.quest-card[data-state=complete]')).to_have_count(count)
        expect(journal.locator('.quest-card[data-state=locked]')).to_have_count(max(0, 2 - count))
        expect(journal.locator('[data-state=locked] .quest-journal-primary')).to_have_count(0)
        if count == 3:
            expect(journal.locator('.quest-shift')).to_contain_text('Зміну закрито')
            expect(journal.locator('.quest-journal-primary')).to_have_count(0)
        return journal

    def play_shift(self, touch):
        self.open_game(touch)

        def choose(selector):
            button = self.game.locator(selector)
            (button.tap if touch else button.click)()

        choose('.hud-task')
        choose('[data-quest-tab=nurse]')
        journal = self.check_journal(0)
        choose('[data-quest-id=k2] .quest-journal-toggle')
        expect(journal.locator('.quest-shift-reason').first).to_be_visible()
        choose('.quest-journal-head > button')
        ui.room(self.game, 'nurse')
        choose('[data-klara-talk]')
        choose('[data-klara-jobs]')
        cases = [
            ('k1', [('procedure', 'job:tag')], ('10 EXP', '5 срібла', True)),
            ('k2', [('linen', 'job:linen'), ('ward406', 'job:deliver')], ('15 EXP', '8 срібла', True)),
            ('k3', [('procedure', 'job:copies')], ('15 EXP', '8 срібла', False)),
        ]
        for i, (identifier, route, payout) in enumerate(cases):
            talk = self.game.locator(ui.KLARA_DIALOGUE)
            expect(talk.locator('button[data-action]')).to_have_count(1)
            self.check_spoken_lines(talk)
            before = self.money()
            choose(f'[data-action="accept:{identifier}"]')
            offer = self.check_dialogue('offer', payout)
            if identifier == 'k1':
                self.assertIn('Б-17', offer.inner_text())
                choose('[data-dialogue-close]')
                self.assertFalse(self.game.evaluate('PalataQuestPrototype.snapshot().jobs.k1?.active'))
                choose('[data-klara-talk]')
                choose('[data-klara-jobs]')
                choose('[data-action="accept:k1"]')
                self.check_dialogue('offer', payout)
            elif identifier == 'k2':
                self.assertIn('білизнян', offer.inner_text().casefold())
            choose('[data-dialogue-confirm=offer]')
            self.check_dialogue('active', payout)
            self.assertEqual(self.money(), before)
            choose('[data-klara-continue=active]')
            expect(self.game.locator('.quest-map-pin.is-target')).to_have_attribute('data-room', route[0][0])
            for room, work in route:
                ui.room(self.game, room)
                ui.complete(self.game, work)
            ui.return_home(self.game)
            choose('.hud-task')
            choose('[data-quest-tab=nurse]')
            journal = self.check_journal(i)
            expect(journal.locator(f'[data-quest-id={identifier}] .quest-journal-status')).to_contain_text('Готово до здачі')
            choose('.quest-journal-head > button')
            ui.room(self.game, 'nurse')
            choose('[data-klara-talk]')
            choose('[data-klara-jobs]')
            expect(talk.locator('button[data-action]')).to_have_count(1)
            choose(f'[data-action="claim:{identifier}"]')
            self.check_dialogue('ready', payout)
            self.assertEqual(self.money(), before)
            choose('[data-dialogue-confirm=ready]')
            self.check_dialogue('complete', payout)
            self.assertEqual(self.money(), [a + int(b.split()[0]) for a, b in zip(before, payout[:2])])
            choose('[data-klara-continue=complete]')
        self.check_journal(3)
        paid = self.money()
        self.page.reload(wait_until='domcontentloaded')
        self.ready()
        choose('.hud-task')
        choose('[data-quest-tab=nurse]')
        self.check_journal(3)
        choose('.quest-journal-head > button')
        ui.room(self.game, 'nurse')
        end = ui.klara_jobs(self.game)
        expect(end.locator('[data-action]')).to_have_count(0)
        expect(end).to_contain_text('чай')
        self.assertEqual(self.money(), paid)

    def test_touch(self):
        self.play_shift(True)

    def test_desktop(self):
        self.play_shift(False)
