"""Keep the active route and class controls reachable in the landscape ward."""
import unittest

from playwright.sync_api import expect

from tests import test_game


class TrainingNavigationTests(unittest.TestCase):
    setUpClass = classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass = classmethod(test_game.GameTests.tearDownClass.__func__)

    def test_focus_follows_the_purchased_route_and_returns_to_class_controls(self):
        context = self.browser.new_context(
            viewport={'width': 640, 'height': 320}, is_mobile=True, has_touch=True,
            reduced_motion='reduce',
        )
        self.addCleanup(context.close)
        context.route('https://**/*', lambda route: route.abort())
        context.add_init_script("""
            if (!sessionStorage.getItem('seeded')) {
                localStorage.setItem('palata404_stats', JSON.stringify({level:10}));
                localStorage.setItem('palata404_boss_kills', JSON.stringify({nurse:1}));
                sessionStorage.setItem('seeded', '1');
            }
        """)
        page = context.new_page()
        page.goto(self.url + 'play.html')
        page.wait_for_function('PalataProfileSession.state().status === "owner"')
        game = page.locator('#game-canvas').element_handle().content_frame()
        game.wait_for_function('document.querySelector(".hospital-hud")?.dataset.assetsReady === "true"')
        opener = game.locator('[data-combat-specialization-open]')
        dialog = game.locator('#combat-specialization-dialog')
        assault = dialog.locator('[data-combat-specialization-choice="assault"]')

        opener.tap()
        assault.tap()
        expect(dialog.locator('.training-balance')).to_have_text('Спільні очки: 10')
        expect(dialog.locator('.combat-specialization-header [role="status"]')).to_contain_text('щоб витратити 1 очко')
        description = dialog.locator('.training-ability-description')
        toggle = dialog.get_by_role('button', name='Опис здібності')
        expect(description).to_be_hidden()
        toggle.tap()
        expect(dialog.get_by_role('button', name='Згорнути опис')).to_have_attribute('aria-expanded', 'true')
        expect(description).to_be_visible()
        expect(dialog.locator('.training-balance')).to_have_text('Спільні очки: 10')
        drill = dialog.locator('[data-path="assault/drill"]')
        drill.press('Enter')
        cover = dialog.locator('[data-path="assault/cover"]')
        cover.press('Enter')
        expect(dialog.locator('[data-path="assault/alternate"]')).to_be_focused()

        dialog.locator('.training-sources summary').tap()
        expect(dialog.locator('.training-sources-totals')).to_contain_text('За Клару: 1/1')
        self.assertGreater(dialog.evaluate('d => d.scrollTop'), 0)
        dialog.locator('.combat-specialization-close').tap()
        expect(opener).to_be_focused()
        opener.tap()
        self.assertEqual(dialog.evaluate('d => d.scrollTop'), 0)
        expect(description).to_be_hidden()
        expect(toggle).to_have_attribute('aria-expanded', 'false')
        expect(game.locator('[data-path="assault/cover"]')).to_have_attribute('data-state', 'owned')

        dialog.locator('[data-combat-specialization-choice="none"]').tap()
        expect(assault).to_be_focused()
        self.assertEqual(dialog.evaluate('d => d.scrollTop'), 0)
        dialog.locator('[data-combat-specialization-choice="sniper"]').tap()
        expect(dialog.locator('.training-chart-heading h3')).to_have_text('Дерево · Снайпер')
        expect(dialog.locator('.training-study-art')).to_have_attribute('src', 'assets/ui/training/sniper-study.webp')
        page.keyboard.press('Escape')
        expect(opener).to_be_focused()
