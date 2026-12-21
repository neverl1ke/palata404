"""Ward door, floor directory and real stair transfers in the scaled game."""
import json
import unittest

from playwright.sync_api import expect
from tests import test_first_latch, test_game


class FloorDirectoryTests(unittest.TestCase):
    setUpClass = classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass = classmethod(test_game.GameTests.tearDownClass.__func__)
    open_game = test_first_latch.FirstLatchTests.open_game
    ready = test_first_latch.FirstLatchTests.ready

    def activate(self, selector):
        target = self.game.locator(selector)
        (target.tap if self.touch else target.click)()

    def open_directory(self):
        self.activate('.room-door-action')
        directory = self.game.locator('#map-modal #floor-directory')
        expect(directory).to_be_visible()
        for button in directory.locator('button').all():
            expect(button).to_be_in_viewport(ratio=0.99)
            self.assertGreaterEqual(button.bounding_box()['height'], 43.9)
        expect(self.game.locator('.quest-blueprint-viewport')).to_be_hidden()

    def check_locked(self):
        before = self.game.evaluate('PalataQuestPrototype.snapshot()')
        nine = self.game.locator('#floor-directory [data-floor="9"]')
        expect(nine).to_have_attribute('aria-disabled', 'true')
        expect(nine).to_be_in_viewport()
        self.assertTrue(nine.evaluate("""el => {
            const r = el.getBoundingClientRect();
            return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        }"""), 'Another control covers the locked floor')
        # Playwright's locator.click rejects aria-disabled controls. Send a
        # physical click/tap at the rendered card so its guard is exercised.
        box = nine.bounding_box()
        hit = self.page.touchscreen.tap if self.touch else self.page.mouse.click
        hit(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
        note = self.game.locator('#floor-directory-note')
        expect(note).to_be_visible()
        expect(note).to_contain_text('кнопку' if before['flags'].get('exit') else 'A/B')
        expect(self.game.locator('#floor09-screen')).to_be_hidden()
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot()'), before)

    def load_open_stairs(self):
        # Seed only a tenth-floor Patient save with the staircase already
        # earned. Apply once after pagehide; the next reload reads real progress.
        key, saved = self.game.evaluate("""() => {
            const save = PalataQuestPrototype.snapshot();
            Object.assign(save.flags, {unlockB:true, unlockC:true, stairsSeen:true,
                route:true, doctorWon:true, exit:true});
            Object.assign(save.visited, {B:true, C:true});
            return ['palata404_floor10_progress:' + encodeURIComponent(raidArchiveOwnerId),
                    JSON.stringify(save)];
        }""")
        self.page.add_init_script("""if (location.pathname.endsWith('/index.html')
            && !sessionStorage.directoryFixture) {
                sessionStorage.directoryFixture = '1';
                localStorage.setItem(%s, %s);
            }""" % (json.dumps(key), json.dumps(saved)))
        self.page.reload(wait_until='domcontentloaded')
        self.ready()
        state = self.game.evaluate('PalataQuestPrototype.snapshot()')
        self.assertTrue(state['flags']['exit'])
        self.assertEqual((state['mode'], state['room']), ('patient', 'ward404'))

    def check_route(self, touch):
        self.touch = touch
        self.open_game(touch)
        self.open_directory()
        self.check_locked()
        self.activate('#floor-directory [data-floor="10"]')
        expect(self.game.locator('#floor-directory')).to_be_hidden()
        expect(self.game.locator('#map-modal .quest-blueprint-viewport')).to_be_visible()
        self.activate('#map-modal .btn-close-map')

        self.activate('.room-trip-switch')
        self.open_directory()
        self.assertFalse(self.game.locator('#custom-toast-notification').is_visible())
        self.check_locked()
        self.page.keyboard.press('Escape')
        expect(self.game.locator('#map-modal')).to_be_hidden()
        self.activate('#location-card-box')
        expect(self.game.locator('#map-modal .quest-blueprint-viewport')).to_be_visible()
        expect(self.game.locator('#floor-directory')).to_be_hidden()
        self.activate('#map-modal .btn-close-map')
        self.activate('.room-trip-switch')

        self.load_open_stairs()
        self.open_directory()
        self.check_locked()
        self.activate('[data-floor-close]')
        expect(self.game.locator('#map-modal')).to_be_hidden()
        self.activate('.room-trip-switch')
        self.open_directory()
        self.assertFalse(self.game.locator('#custom-toast-notification').is_visible())
        self.activate('#floor-directory [data-floor="9"]')
        for stage in ('arrival', 'reload'):
            if stage == 'reload':
                self.page.reload(wait_until='domcontentloaded')
                self.ready()
            expect(self.game.locator('#floor09-screen')).to_be_visible()
            state = self.game.evaluate('PalataQuestPrototype.snapshot()')
            self.assertEqual((state['room'], state['mode']), ('stairs', 'trip'))
            self.assertTrue(state['floor09']['active'])
            self.assertEqual(state['floor09']['room'], '901')
        if self.game.locator('[data-floor09-panel="room"]').is_visible():
            self.activate('[data-floor09-panel="room"]')
        self.activate('[data-floor09-return]')
        expect(self.game.locator('#floor09-screen')).to_be_hidden()
        expect(self.game.locator('#quest-location-screen')).to_be_visible()
        self.assertFalse(self.game.evaluate('PalataQuestPrototype.snapshot().floor09.active'))
        self.activate('.quest-room-tools button:has-text("К карте")')
        expect(self.game.locator('#map-modal .quest-blueprint-viewport')).to_be_visible()
        expect(self.game.locator('#floor-directory')).to_be_hidden()

    def test_desktop_directory(self):
        self.check_route(touch=False)

    def test_touch_directory(self):
        self.check_route(touch=True)
