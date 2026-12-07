"""Trade with the quartermaster from the live game and reload the saved profile."""
import unittest

from playwright.sync_api import expect

from tests import test_game


class QuartermasterTests(unittest.TestCase):
    setUpClass = classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass = classmethod(test_game.GameTests.tearDownClass.__func__)

    def setUp(self):
        self.errors = []
        self.dialogs = []
        self.context = self.browser.new_context(
            viewport={'width': 844, 'height': 390}, reduced_motion='reduce',
            is_mobile=True, has_touch=True,
        )
        self.context.route('https://**/*', lambda route: route.abort())
        self.page = self.context.new_page()
        self.page.on('pageerror', lambda error: self.errors.append(str(error)))
        self.page.on('dialog', self.dismiss_dialog)
        self.page.goto(self.url + 'play.html')
        self.game = self.ready()

    def tearDown(self):
        self.context.close()
        self.assertEqual([], self.errors)
        self.assertEqual([], self.dialogs, 'Trade should announce results in its own window')

    def dismiss_dialog(self, dialog):
        self.dialogs.append(dialog.message)
        dialog.dismiss()

    def ready(self):
        self.page.wait_for_function('PalataProfileSession.state().status === "owner"')
        game = self.page.locator('#game-canvas').element_handle().content_frame()
        game.wait_for_function('window.PalataQuestPrototype && '
                               'document.querySelector(".hospital-hud")?.dataset.assetsReady === "true"')
        return game

    def show_map(self):
        if self.game.locator('#quest-location-screen').is_visible():
            self.game.locator('.quest-room-tools button').first.tap()
        elif self.game.locator('#map-modal').is_hidden():
            self.game.locator('#location-card-box').tap()
        expect(self.game.locator('#map-modal')).to_be_visible()

    def enter_room(self, room):
        self.show_map()
        self.game.locator(f'.quest-map-pin[data-room="{room}"]').tap()
        self.game.wait_for_function(
            'room => PalataQuestPrototype.snapshot().room === room && '
            '!document.getElementById("quest-location-screen").classList.contains("hidden")',
            arg=room,
        )

    def switch_mode(self, mode):
        self.show_map()
        self.game.locator('#map-modal .btn-close-map').tap()
        self.game.locator('.room-trip-switch').tap()
        self.game.wait_for_function('mode => PalataQuestPrototype.snapshot().mode === mode', arg=mode)

    def snapshot(self):
        return self.game.evaluate('''() => {
            const quest = PalataQuestPrototype.snapshot();
            const medkitCount = effect => inventory
                .filter(item => item.category === 'meds' && item.effectType === effect)
                .reduce((sum, item) => sum + item.count, 0);
            return {
                room: quest.room, mode: quest.mode, collected: quest.collectorCount,
                collectedAt: quest.collectorAt, silver: stats.silver, pills: stats.pills,
                parts: stats.equipmentParts, smallKits: medkitCount('hp_10'),
                largeKits: medkitCount('hp_full')
            };
        }''')

    def resize_game(self, viewport):
        self.page.set_viewport_size(viewport)
        displayed_width = min(viewport['width'], viewport['height'] * 16 / 9)
        self.game.wait_for_function(
            """width => Math.abs(Number.parseFloat(
                document.documentElement.style.getPropertyValue('--touch-ui-width')
            ) - width) < 1""",
            arg=displayed_width,
        )

    def assert_docked_trade_layout(self, modal, painting, trigger):
        sheet = modal.locator('.quartermaster-sheet')
        original = self.page.viewport_size
        for viewport in ({'width': 568, 'height': 320}, {'width': 736, 'height': 414}, original):
            with self.subTest(viewport=viewport):
                self.resize_game(viewport)
                expect(painting).to_be_visible()
                expect(painting).to_have_css('filter', 'none')
                expect(trigger).to_be_visible()
                expect(sheet).to_be_visible()
                expect(modal.locator('.quartermaster-portrait, img[src*="quartermaster-portrait"]')).to_have_count(0)
                room, actor, panel = (item.bounding_box() for item in (painting, trigger, sheet))
                self.assertGreaterEqual(panel['x'], room['x'] + room['width'] / 2)
                self.assertGreaterEqual(panel['x'], actor['x'] + actor['width'],
                                        'The buying panel covers the seated merchant')
                self.assertLessEqual(panel['x'] + panel['width'], room['x'] + room['width'] + 1)

    def test_trip_storeroom_trade_persists_and_keeps_patient_supplies(self):
        store_pin = '.quest-map-pin[data-room="quartermaster"]'
        character = 'button[data-quartermaster-character]'
        shop = '#quartermaster-modal'
        expect(self.game.locator(character)).to_have_count(0)
        self.show_map()
        expect(self.game.locator(store_pin)).to_have_count(0)
        self.assertEqual(self.snapshot()['room'], 'ward404')

        self.switch_mode('trip')
        self.enter_room('quartermaster')
        toolbar = self.game.locator('[data-quartermaster-open]')
        trigger = self.game.locator(character)
        painting = self.game.locator('img.scene-painting[src*="quartermaster-trip-storeroom.webp"]')
        modal = self.game.locator(shop)
        expect(toolbar).to_be_visible()
        expect(trigger).to_be_visible()
        expect(trigger).to_have_css('background-color', 'rgba(0, 0, 0, 0)')
        expect(trigger).to_have_css('background-image', 'none')
        expect(painting).to_be_visible()
        painting.evaluate('image => image.decode()')
        initial = self.snapshot()
        self.assertEqual(initial['mode'], 'trip')

        close = modal.get_by_role('button', name='Закрити торгівлю')
        original_viewport = self.page.viewport_size
        self.resize_game({'width': 568, 'height': 320})
        toolbar.press('Enter')
        expect(close).to_be_focused()
        close.press('Escape')
        expect(toolbar).to_be_focused()
        self.resize_game(original_viewport)

        original_trigger = trigger.element_handle()
        trigger.tap()
        expect(modal).to_be_visible()
        expect(close).to_be_focused()
        self.assert_docked_trade_layout(modal, painting, trigger)
        self.assertEqual(self.snapshot(), initial)

        modal.locator('[data-quartermaster-buy="small-medkit"]').tap()
        after_kit = dict(initial, silver=initial['silver'] - 30, smallKits=initial['smallKits'] + 1)
        self.assertEqual(self.snapshot(), after_kit)

        modal.locator('[data-quartermaster-buy="equipment-part"]').tap()
        after_trade = dict(after_kit, silver=after_kit['silver'] - 60, parts=initial['parts'] + 1)
        self.assertEqual(self.snapshot(), after_trade)

        large = modal.locator('[data-quartermaster-buy="large-medkit"]')
        expect(large).to_have_attribute('aria-disabled', 'true')
        large.press('Enter')
        feedback = modal.locator('#quartermaster-feedback')
        expect(feedback).to_have_attribute('data-outcome', 'error')
        expect(feedback).to_contain_text('срібла')
        self.assertEqual(self.snapshot(), after_trade)

        close.press('Shift+Tab')
        self.assertTrue(modal.evaluate('element => element.contains(document.activeElement)'))
        expect(close).not_to_be_focused()
        self.page.keyboard.press('Escape')
        expect(modal).to_be_hidden()
        self.assertFalse(original_trigger.evaluate('element => element.isConnected'))
        expect(trigger).to_be_focused()

        self.page.reload()
        self.game = self.ready()
        self.assertEqual(self.snapshot(), after_trade)
        self.enter_room('quartermaster')
        self.game.locator(character).tap()
        expect(self.game.locator(shop)).to_be_visible()
        self.page.keyboard.press('Escape')
        expect(self.game.locator(shop)).to_be_hidden()

        self.switch_mode('patient')
        self.assertEqual(self.snapshot(), dict(after_trade, room='A', mode='patient'))
        self.show_map()
        expect(self.game.locator(store_pin)).to_have_count(0)
        self.enter_room('collector')
        expect(self.game.locator('[data-quartermaster-open]')).to_have_count(0)
        expect(self.game.locator(character)).to_have_count(0)
        expect(self.game.locator(shop)).to_be_hidden()
        before_claim = self.snapshot()

        description = self.game.locator('[data-room-info-toggle]')
        if description.get_attribute('aria-expanded') == 'false':
            description.tap()
        self.game.locator('#quest-location-screen .scene-paper [data-action="collect"]').tap()
        after_claim = self.snapshot()
        self.assertGreater(after_claim['collectedAt'], before_claim['collectedAt'])
        self.assertEqual(after_claim, dict(
            before_claim, silver=before_claim['silver'] + 15, pills=before_claim['pills'] + 1,
            collected=before_claim['collected'] + 1, collectedAt=after_claim['collectedAt'],
        ))

        self.game.locator('button[data-c1-direct="supplyNote"]').tap()
        cabinet = self.game.locator('[data-c1-inspection="supplyNote"]')
        expect(cabinet).to_have_attribute('data-c1-stage', '1')
        cabinet.locator('[data-choice="cabinet"]').tap()
        expect(cabinet).to_have_attribute('data-c1-stage', '2')
        cabinet.locator('[data-c1-close]').tap()
        self.assertTrue(self.game.evaluate('PalataQuestPrototype.snapshot().flags.reserveKnown'))
        self.assertEqual(self.snapshot(), after_claim)


if __name__ == '__main__':
    unittest.main()
