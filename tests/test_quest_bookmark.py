"""A bookmarked staff order follows its next room across reloads and profiles."""
import unittest

from playwright.sync_api import Locator, expect

from tests import test_game
from tests.quest_ui_support import action, complete, load_legacy_klara_order, return_home, room


class QuestBookmarkTests(unittest.TestCase):
    setUpClass = classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass = classmethod(test_game.GameTests.tearDownClass.__func__)

    def open_game(self, touch=False):
        width, height = (640, 320) if touch else (1280, 720)
        context = self.browser.new_context(
            viewport={'width': width, 'height': height},
            has_touch=touch, is_mobile=touch, reduced_motion='reduce',
        )
        self.addCleanup(context.close)
        context.route('https://**/*', lambda route: route.abort())
        self.activate = Locator.tap if touch else Locator.click
        self.page = context.new_page()
        errors = []
        self.page.on('pageerror', lambda error: errors.append(str(error)))
        self.addCleanup(self.assertEqual, errors, [], 'Unexpected browser runtime errors')
        self.page.goto(self.url + 'play.html')
        self.ready()

    def ready(self):
        self.page.wait_for_function("PalataProfileSession.state().status === 'owner'")
        self.game = self.page.locator('#game-canvas').element_handle().content_frame()
        self.game.wait_for_function("document.querySelector('.hospital-hud')?.dataset.assetsReady === 'true'")

    def reload(self):
        self.page.reload()
        self.ready()

    def open_journal(self):
        return_home(self.game)
        self.activate(self.game.locator('.hud-task'))
        journal = self.game.locator('#tasks-modal')
        expect(journal).to_be_visible()
        return journal

    def load_parallel_orders(self):
        room(self.game, 'nurse')
        action(self.game, 'accept:k1')
        self.game = load_legacy_klara_order(self.page, self.game, 'k3')
        jobs = self.game.evaluate('PalataQuestPrototype.snapshot().jobs')
        self.assertTrue(jobs['k1']['active'] and jobs['k3']['active'])

    def mark_k3(self):
        journal = self.open_journal()
        self.activate(journal.locator('[data-quest-tab=nurse]'))
        card = journal.locator('[data-quest-id=k3]')
        toggle = card.locator('.quest-journal-toggle')
        if toggle.get_attribute('aria-expanded') != 'true':
            self.activate(toggle)
        self.activate(card.get_by_role('button', name='Показати на плані', exact=True))
        self.expect_map_target('procedure')
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().bookmarkedJob'), 'k3')

    def expect_map_target(self, room_id):
        game_map = self.game.locator('#map-modal')
        if game_map.is_hidden():
            self.activate(self.game.locator('#location-card-box'))
        target = game_map.locator('.quest-map-pin.is-target')
        expect(target).to_have_count(1)
        expect(target).to_have_attribute('data-room', room_id)

    def expect_journal_order(self, tab, job):
        journal = self.open_journal()
        expect(journal.locator('[data-quest-tab][aria-pressed="true"]')).to_have_attribute('data-quest-tab', tab)
        card = journal.locator(f'.quest-card[data-quest-id="{job}"]')
        expect(card.locator('.quest-journal-toggle')).to_have_attribute('aria-expanded', 'true')
        return card

    def follow_order(self, touch):
        self.open_game(touch)
        self.load_parallel_orders()
        self.mark_k3()
        room(self.game, 'procedure')
        action(self.game, 'job:copies')
        expect(self.game.locator('[data-case-source]')).to_have_count(3)

        self.reload()
        self.expect_map_target('procedure')
        card = self.expect_journal_order('nurse', 'k3')
        expect(card.locator('[data-quest-unpin]')).to_be_visible()
        self.activate(self.game.locator('#tasks-modal').get_by_role('button', name='Закрыть задания'))
        room(self.game, 'procedure')
        complete(self.game, 'job:copies')
        self.reload()
        self.expect_map_target('nurse')
        card = self.expect_journal_order('nurse', 'k3')
        expect(card).to_contain_text('Готово до здачі')

        self.game.locator('#tasks-modal').get_by_role('button', name='Закрыть задания').click()
        room(self.game, 'nurse')
        action(self.game, 'claim:k3')
        self.reload()
        self.expect_map_target('A')
        self.expect_journal_order('story', 'С1')
        state = self.game.evaluate('PalataQuestPrototype.snapshot()')
        self.assertNotIn('bookmarkedJob', state)
        self.assertTrue(state['jobs']['k1']['active'])
        self.assertEqual(state['jobs']['k3']['count'], 1)

    def test_return_and_hand_in_desktop(self):
        self.follow_order(touch=False)

    def test_return_and_hand_in_landscape_touch(self):
        self.follow_order(touch=True)

    def test_old_save_in_same_browser_keeps_its_own_route_and_can_unpin(self):
        self.open_game()
        self.load_parallel_orders()
        self.mark_k3()
        # The historical save has both live jobs but no bookmark; it shares
        # the browser's origin with a different patient's bookmarked save.
        owner = self.game.evaluate("""() => {
            const id = localStorage.getItem('palata404_web_id');
            const prefix = 'palata404_floor10_progress:';
            const original = JSON.parse(localStorage.getItem(prefix + encodeURIComponent('browser:' + id)));
            delete original.bookmarkedJob;
            const otherId = id + '-returning';
            localStorage.setItem(prefix + encodeURIComponent('browser:' + otherId), JSON.stringify(original));
            localStorage.setItem('palata404_web_id', otherId);
            return id;
        }""")
        self.reload()
        self.expect_map_target('A')
        self.expect_journal_order('story', 'С1')
        self.assertTrue(self.game.evaluate('PalataQuestPrototype.snapshot().jobs.k3.active'))

        self.game.evaluate("id => localStorage.setItem('palata404_web_id', id)", owner)
        self.reload()
        self.expect_map_target('procedure')
        card = self.expect_journal_order('nurse', 'k3')
        card.locator('[data-quest-unpin]').click()
        self.reload()
        self.expect_map_target('A')
        self.expect_journal_order('story', 'С1')
        self.assertNotIn('bookmarkedJob', self.game.evaluate('PalataQuestPrototype.snapshot()'))
