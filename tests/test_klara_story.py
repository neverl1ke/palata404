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

    def check_dialogue(self, phase, expected, number):
        dialogue = self.game.locator(ui.STAFF_DIALOGUE)
        expect(dialogue).to_have_attribute('data-job', f'k{number}')
        expect(dialogue).to_have_attribute('data-phase', phase)
        slip = dialogue.locator('.kl-slip')
        expect(slip).to_be_visible()
        expect(slip.locator('.kl-folio span')).to_have_text(f'Зміна Клари / {number} з 3')
        final = phase == 'complete' and number == 3
        marks = {'offer': 'Прохання', 'active': 'Прийнято', 'ready': 'До здачі', 'complete': 'Виконано'}
        expect(slip.locator('.kl-mark')).to_have_text('Зміну закрито' if final else marks[phase])
        expect(dialogue.locator('.kl-tag-note')).to_have_count(0)
        portrait = dialogue.evaluate("el => getComputedStyle(el).getPropertyValue('--kl-portrait')")
        if phase in ('offer', 'active'):
            self.check_spoken_lines(dialogue)
            self.assertIn('assets/quest-living/klara/quiet.webp', portrait)
        if final:
            self.assertIn('assets/quest-scenes/rounds/tea-pair.webp', portrait)
            expect(dialogue.locator('[data-klara-continue]')).to_have_count(0)
            expect(dialogue.locator('button').filter(has_text='Журнал')).to_have_count(0)
            expect(dialogue.locator('.quest-dialogue-line')).to_contain_text('чай')
        expect(slip.locator('.quest-dialogue-payout')).to_contain_text(expected[0])
        expect(slip.locator('.quest-dialogue-payout')).to_contain_text(expected[1])
        expect(slip.locator('.kl-kit')).to_have_count(int(expected[2]))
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
        expect(journal.locator('.quest-shift-entry')).to_have_count(count)
        if count == 3:
            expect(journal.locator('.quest-shift')).to_contain_text('Зміну закрито')
            expect(journal.locator('.quest-shift-meetings')).to_contain_text('Зустрічі й доручення')
            expect(journal.locator('.quest-shift-confidence')).to_contain_text('моєї роти')
            expect(journal.locator('[data-quest-id=k2] .quest-shift-entry')).to_contain_text('кошик')
            expect(journal.locator('.quest-journal-primary')).to_have_count(0)
        return journal

    def play_shift(self, touch):
        self.open_game(touch)

        def choose(selector):
            button = self.game.locator(selector)
            (button.tap if touch else button.click)()

        talk = self.game.locator(ui.KLARA_DIALOGUE)

        def ask_klara(entry='[data-klara-talk]'):
            expect(talk).to_be_hidden()
            choose(entry)
            expect(talk).to_be_visible()
            choose('[data-klara-jobs]')
            expect(talk).to_have_attribute('data-beat', 'jobs')

        choose('.hud-task')
        choose('[data-quest-tab=nurse]')
        journal = self.check_journal(0)
        expect(journal.locator('.quest-shift-meetings')).to_be_hidden()
        expect(journal.locator('.quest-shift-tea')).to_be_hidden()
        choose('[data-quest-id=k2] .quest-journal-toggle')
        expect(journal.locator('.quest-shift-reason').first).to_be_visible()
        choose('.quest-journal-head > button')
        ui.room(self.game, 'nurse')
        ask_klara('[data-klara-seat]')
        expect(talk.locator('.kl-line')).to_contain_text('Допоможеш мені?')
        expect(talk.locator('[data-action="accept:k1"]')).to_have_text('Так, допоможу. Що потрібно?')
        cases = [
            ('k1', [('procedure', 'job:tag')], ('10 EXP', '5 срібла', True)),
            ('k2', [('linen', 'job:linen'), ('ward406', 'job:deliver')], ('15 EXP', '8 срібла', True)),
            ('k3', [('procedure', 'job:copies')], ('15 EXP', '8 срібла', False)),
        ]
        for i, (identifier, route, payout) in enumerate(cases):
            expect(talk.locator('button[data-action]')).to_have_count(1)
            self.check_spoken_lines(talk)
            if identifier == 'k2':
                expect(talk.locator('.kl-line')).to_contain_text('переводять пацієнта з нижнього відділення')
                self.assertNotIn('роти', talk.inner_text())
            elif identifier == 'k3':
                expect(talk.locator('.kl-line')).to_contain_text('407-й')
                expect(talk.locator('.kl-line')).to_contain_text('406-ї')
            before = self.money()
            choose(f'[data-action="accept:{identifier}"]')
            offer = self.check_dialogue('offer', payout, i + 1)
            if identifier == 'k1':
                self.assertIn('Б-17 — номер партії', offer.inner_text())
                expect(offer.locator('.quest-dialogue-line')).to_contain_text('звірю партію на посту')
                expect(offer.locator('.kl-slip')).to_contain_text('пломбу залиш цілою')
                choose('[data-dialogue-close]')
                expect(self.game.locator('[data-klara-seat]')).to_be_focused()
                self.assertFalse(self.game.evaluate('PalataQuestPrototype.snapshot().jobs.k1?.active'))
                ask_klara()
                expect(talk.locator('.kl-line')).not_to_contain_text('Допоможеш мені?')
                expect(talk.locator('[data-action="accept:k1"]')).to_have_text('Що принести на пост?')
                choose('[data-action="accept:k1"]')
                self.check_dialogue('offer', payout, i + 1)
            elif identifier == 'k2':
                expect(offer.locator('.kl-whisper')).to_have_count(0)
                self.assertNotIn('роти', offer.inner_text())
                expect(offer.locator('.quest-dialogue-line')).to_contain_text('Я сама зайду в 406-ту')
                self.assertIn('білизнян', offer.inner_text().casefold())
                self.assertIn('Літера «М»', offer.inner_text())
                self.assertIn('наволочку', offer.inner_text())
                self.assertNotIn('квитанці', offer.inner_text())
            else:
                self.assertIn('в листі перев’язки ставлять час і підпис', offer.inner_text())
                self.assertIn('аркуш звірки в лоток', offer.inner_text())
            choose('[data-dialogue-confirm=offer]')
            active = self.check_dialogue('active', payout, i + 1)
            if identifier == 'k2':
                self.assertNotIn('роти', active.inner_text())
            self.assertEqual(self.money(), before)
            choose('[data-klara-continue=active]')
            expect(self.game.locator('.quest-map-pin.is-target')).to_have_attribute('data-room', route[0][0])
            for room, work in route:
                ui.room(self.game, room)
                expect(self.game.locator('[data-room-info-toggle]')).to_have_attribute('aria-expanded', 'false')
                target = f'.round-target[data-action="{work}"]'
                marker = self.game.locator(target).evaluate("""el => {
                    const style = getComputedStyle(el, '::after');
                    return [style.backgroundImage, style.pointerEvents, style.animationName];
                }""")
                self.assertIn('interaction-mark.svg', marker[0])
                self.assertEqual(marker[1:], ['none', 'none'])  # reduced motion
                if work == 'job:tag':
                    self.page.emulate_media(reduced_motion='no-preference')
                    self.assertNotEqual(self.game.locator(target).evaluate(
                        "el => getComputedStyle(el, '::after').animationName"), 'none')
                    self.page.emulate_media(reduced_motion='reduce')
                    boxes = self.game.locator('.round-distance .round-box')
                    expect(boxes).to_have_count(4)
                    self.assertTrue(self.game.locator(target).evaluate("""anchor=>{
                        const r=anchor.getBoundingClientRect();
                        return [...document.querySelectorAll('.round-distance .round-box')].every(box=>{
                            const p=box.getBoundingClientRect();
                            return p.x>=r.x && p.right<=r.right && p.y>=r.y && p.bottom<=r.bottom;
                        });
                    }"""))
                choose(target)
                if work == 'job:linen':
                    expect(self.game.locator('[data-work-kind="packing"]')).to_be_visible()
                if work == 'job:tag':
                    expect(self.game.locator('.round-bin .round-ticket.is-back:visible')).to_have_count(4)
                ui.complete(self.game, work, open_board=False)
                if work == 'job:tag':
                    expect(self.game.locator('.round-distance .round-ticket')).to_have_count(3)
                elif work == 'job:linen':
                    ui.return_home(self.game)
                    choose('.hud-task')
                    choose('[data-quest-tab=nurse]')
                    journal = self.check_journal(i)
                    expect(journal.locator('.quest-shift-confidence')).to_have_count(0)
                    self.assertNotIn('роти', journal.inner_text())
                    choose('.quest-journal-head > button')
            if identifier == 'k2':
                pending = self.game.evaluate('PalataQuestPrototype.snapshot()')
                self.assertTrue(pending['jobs']['k2']['work']['wardTalk'])
                self.assertTrue(pending['jobs']['k2']['work']['linenOnChair'])
                self.assertNotIn('dirtyLinen', pending['cargo'])
                self.assertNotIn('delivery', pending['cargo'])
                ui.pickup_linen(self.game, touch=touch)
                ui.return_laundry(self.game)
            ui.return_home(self.game)
            choose('.hud-task')
            choose('[data-quest-tab=nurse]')
            journal = self.check_journal(i)
            expect(journal.locator('.quest-shift-meetings')).to_be_visible()
            expect(journal.locator('.quest-shift-confidence')).to_have_count(int(i >= 1))
            expect(journal.locator('.quest-shift-tea')).to_be_hidden()
            if identifier == 'k2':
                expect(journal.locator('[data-quest-id=k2] .quest-order-deliverable')).to_contain_text('кошик')
            expect(journal.locator(f'[data-quest-id={identifier}] .quest-journal-status')).to_contain_text('Готово до здачі')
            choose('.quest-journal-head > button')
            ui.room(self.game, 'nurse')
            ask_klara()
            expect(talk.locator('button[data-action]')).to_have_count(1)
            if identifier == 'k2':
                expect(talk.locator('[data-action="claim:k2"]')).to_contain_text('брудну постіль')
            choose(f'[data-action="claim:{identifier}"]')
            self.check_dialogue('ready', payout, i + 1)
            self.assertEqual(self.money(), before)
            choose('[data-dialogue-confirm=ready]')
            self.check_dialogue('complete', payout, i + 1)
            self.assertEqual(self.money(), [a + int(b.split()[0]) for a, b in zip(before, payout[:2])])
            if identifier != 'k3':
                choose('[data-klara-continue=complete]')
                continue
            paid = self.money()
            if touch:
                choose('[data-klara-tea]')
                expect(talk.locator('.kl-line')).to_contain_text('чай')
                expect(talk.locator('[data-klara-journal]')).to_have_count(0)
                expect(talk.locator('button').filter(has_text='журнал')).to_have_count(0)
                self.assertFalse(self.game.evaluate('PalataQuestPrototype.snapshot().klaraTea'))
                for beat, part in [('history', 'дев’ятому'), ('blackout', 'світло'), ('knocks', 'тричі'),
                                   ('lamp', 'рукав'), ('listen', 'чую'), ('sounds', 'чашці'),
                                   ('jobs', 'слухаю'), ('company', 'дорозі'), ('name', 'покличу')]:
                    choose(f'[data-klara-next="{beat}"]')
                    expect(talk.locator('.kl-line')).to_contain_text(part)
                    expect(talk.locator('[data-action]')).to_have_count(0)
                choose('[data-klara-next="leave"]')
            else:
                choose('[data-dialogue-close]')
            expect(self.game.locator('#tasks-modal')).to_be_hidden()
            self.assertEqual(self.money(), paid)
        ui.return_home(self.game)
        choose('.hud-task')
        choose('[data-quest-tab=nurse]')
        journal = self.check_journal(3)
        self.assertEqual(journal.locator('.quest-shift-tea').is_visible(), touch)
        paid = self.money()
        self.page.reload(wait_until='domcontentloaded')
        self.ready()
        choose('.hud-task')
        choose('[data-quest-tab=nurse]')
        journal = self.check_journal(3)
        self.assertEqual(journal.locator('.quest-shift-tea').is_visible(), touch)
        if touch:
            tea_note = journal.locator('.quest-shift-tea')
            tea_note.scroll_into_view_if_needed()
            expect(tea_note).to_be_in_viewport(ratio=.99)
        choose('.quest-journal-head > button')
        ui.room(self.game, 'nurse')
        end = ui.klara_jobs(self.game)
        expect(end.locator('[data-action]')).to_have_count(0)
        expect(end).to_contain_text('чай')
        choose('[data-klara-next="lamp"]')
        expect(end).to_contain_text('лампу')
        choose('[data-klara-next="jobs"]')
        choose('[data-klara-next="leave"]')
        expect(end).to_have_count(0)
        self.assertTrue(self.game.evaluate('PalataQuestPrototype.snapshot().klaraTea'))
        self.assertEqual(self.money(), paid)

    def test_touch(self):
        self.play_shift(True)

    def test_desktop(self):
        self.play_shift(False)
