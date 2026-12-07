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

    def enter_staff_room(self):
        if self.game.locator('#map-modal').is_hidden():
            self.game.locator('#location-card-box').click()
        self.game.locator('.quest-map-pin[data-room="collector"]').click()
        self.game.wait_for_function('PalataQuestPrototype.snapshot().room === "collector" && '
                                    '!document.getElementById("quest-location-screen").classList.contains("hidden")')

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

    def test_scene_trade_preserves_the_supply_claim_and_reserve_cabinet(self):
        toolbar = self.game.locator('[data-quartermaster-open]')
        trigger = self.game.locator('button[data-quartermaster-character]')
        sprite = self.game.locator('img[data-quartermaster-sprite]')
        modal = self.game.locator('#quartermaster-modal')
        expect(trigger).to_have_count(0)
        self.enter_staff_room()
        expect(toolbar).to_be_visible()
        expect(trigger).to_be_visible()
        expect(trigger).to_have_css('background-color', 'rgba(0, 0, 0, 0)')
        expect(trigger).to_have_css('background-image', 'none')
        expect(sprite).to_be_visible()
        sprite.evaluate('image => image.decode()')
        initial = self.snapshot()

        close = modal.get_by_role('button', name='Закрити торгівлю')
        toolbar.press('Enter')
        expect(close).to_be_focused()
        close.press('Escape')
        expect(toolbar).to_be_focused()

        original_trigger = trigger.element_handle()
        trigger.tap()
        expect(modal).to_be_visible()
        expect(close).to_be_focused()
        self.game.wait_for_function('document.querySelector(".quartermaster-portrait")?.naturalWidth > 0')
        self.assertEqual(self.snapshot(), initial)

        small = modal.locator('[data-quartermaster-buy="small-medkit"]')
        small.tap()
        after_kit = dict(initial, silver=initial['silver'] - 30, smallKits=initial['smallKits'] + 1)
        self.assertEqual(self.snapshot(), after_kit)

        part = modal.locator('[data-quartermaster-buy="equipment-part"]')
        part.tap()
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

        description = self.game.locator('[data-room-info-toggle]')
        if description.get_attribute('aria-expanded') == 'false':
            description.tap()
        self.game.locator('#quest-location-screen .scene-paper [data-action="collect"]').tap()
        after_claim = self.snapshot()
        self.assertGreater(after_claim['collectedAt'], initial['collectedAt'])
        self.assertEqual(after_claim, dict(
            after_trade, silver=after_trade['silver'] + 15, pills=initial['pills'] + 1,
            collected=initial['collected'] + 1, collectedAt=after_claim['collectedAt'],
        ))

        self.game.locator('button[data-c1-direct="supplyNote"]').tap()
        cabinet = self.game.locator('[data-c1-inspection="supplyNote"]')
        expect(cabinet).to_have_attribute('data-c1-stage', '1')
        cabinet.locator('[data-choice="cabinet"]').tap()
        expect(cabinet).to_have_attribute('data-c1-stage', '2')
        cabinet.locator('[data-c1-close]').tap()
        self.assertTrue(self.game.evaluate('PalataQuestPrototype.snapshot().flags.reserveKnown'))
        self.assertEqual(self.snapshot(), after_claim)

        self.page.reload()
        self.game = self.ready()
        self.assertEqual(self.snapshot(), after_claim)
        self.enter_staff_room()
        expect(self.game.locator('[data-room-info-toggle]')).to_have_attribute('aria-expanded', 'false')
        self.game.locator('[data-quartermaster-character]').tap()
        expect(self.game.locator('#quartermaster-modal')).to_be_visible()
        self.page.keyboard.press('Escape')
        self.game.locator('.quest-room-tools button').first.tap()
        self.game.locator('#map-modal .btn-close-map').tap()

        self.game.locator('.room-trip-switch').tap()
        self.enter_staff_room()
        self.assertEqual(self.snapshot()['mode'], 'trip')
        expect(self.game.locator('[data-quartermaster-open]')).to_have_count(0)
        expect(self.game.locator('[data-quartermaster-character]')).to_have_count(0)
        expect(self.game.locator('[data-quartermaster-sprite]')).to_have_count(0)
        expect(self.game.locator('#quartermaster-modal')).to_be_hidden()


if __name__ == '__main__':
    unittest.main()
