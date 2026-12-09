"""Keep the active route and class controls reachable in the landscape ward."""
import json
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
        expect(dialog.locator('.training-study-art')).to_have_attribute('src', 'assets/ui/training/sniper-study-male.webp')
        page.keyboard.press('Escape')
        expect(opener).to_be_focused()

    @staticmethod
    def ready_frame(page):
        page.wait_for_function('PalataProfileSession.state().status === "owner"')
        frame = page.locator('#game-canvas').element_handle().content_frame()
        frame.wait_for_function('document.querySelector(".hospital-hud")?.dataset.assetsReady === "true"')
        return frame

    def assert_portrait(self, image, role, gender):
        expect(image).to_have_attribute('src', f'assets/ui/training/{role}-study-{gender}.webp')
        expect(image).to_be_visible()
        self.assertTrue(image.evaluate('async img => { await img.decode(); return img.naturalWidth > 0; }'))

    def check_portrait_tabs(self, dialog, gender):
        for role in ('assault', 'sniper', 'bulwark'):
            tab = dialog.locator(f'[data-combat-specialization-choice="{role}"]')
            self.assert_portrait(tab.locator('.training-choice-portrait'), role, gender)

    def check_selected_portrait(self, dialog, role, gender):
        choice = dialog.locator(f'[data-combat-specialization-choice="{role}"]')
        if choice.is_enabled():
            choice.click()
        self.assert_portrait(dialog.locator('.training-study-art'), role, gender)

    def test_portraits_follow_committed_appearance_across_save_formats(self):
        profiles = [
            ('legacy', 'female', {'palata404_gender': 'female'}),
            ('paper-doll-v1', 'male', {'palata404_gender': 'female', 'palata404_paper_doll':
                json.dumps({'schemaVersion': 1, 'selectedGender': 'male'})}),
            ('paper-doll-v2', 'female', {'palata404_gender': 'male', 'palata404_paper_doll':
                json.dumps({'schemaVersion': 2, 'selectedGender': 'female'})}),
        ]
        for label, gender, profile in profiles:
            with self.subTest(profile=label), self.browser.new_context(
                viewport={'width': 1280, 'height': 720}, reduced_motion='reduce',
            ) as context:
                profile = {**profile, 'palata404_boss_kills': json.dumps({'nurse': 1})}
                context.add_init_script(f"""
                    if (!sessionStorage.getItem('testAppearanceSeeded')) {{
                        for (const [key, value] of Object.entries({json.dumps(profile)}))
                            localStorage.setItem(key, value);
                        sessionStorage.setItem('testAppearanceSeeded', '1');
                    }}
                """)
                page = context.new_page()
                page.goto(self.url + 'play.html')
                game = self.ready_frame(page)
                game.locator('[data-combat-specialization-open]').click()
                dialog = game.locator('#combat-specialization-dialog')
                self.check_portrait_tabs(dialog, gender)
                for role in ('assault', 'sniper', 'bulwark'):
                    self.check_selected_portrait(dialog, role, gender)

                if label == 'paper-doll-v2':
                    dialog.locator('.combat-specialization-close').click()
                    game.locator('.room-cabinet-action').click()
                    wardrobe = game.locator('#custom-modal')
                    wardrobe.locator('[data-archive-slot="appearance"]').click()
                    wardrobe.locator('[data-paper-gender="male"]').click()
                    wardrobe.get_by_role('button', name='Применить', exact=True).click()
                    wardrobe.get_by_role('button', name='Закрыть гардероб').click()
                    game.locator('[data-combat-specialization-open]').click()
                    gender = 'male'
                    self.check_portrait_tabs(dialog, gender)
                    self.check_selected_portrait(dialog, 'bulwark', gender)

                page.reload()
                game = self.ready_frame(page)
                game.locator('[data-combat-specialization-open]').click()
                dialog = game.locator('#combat-specialization-dialog')
                self.check_portrait_tabs(dialog, gender)
                self.check_selected_portrait(dialog, 'bulwark', gender)
