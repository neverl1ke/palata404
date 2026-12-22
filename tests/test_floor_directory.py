"""Ward door, floor directory and real stair transfers in the scaled game."""
import json
import unittest

from playwright.sync_api import expect
from tests import quest_ui_support as ui
from tests import test_first_latch, test_game


class FloorDirectoryTests(unittest.TestCase):
    setUpClass = classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass = classmethod(test_game.GameTests.tearDownClass.__func__)
    open_game = test_first_latch.FirstLatchTests.open_game
    ready = test_first_latch.FirstLatchTests.ready

    def activate(self, selector):
        target = self.game.locator(selector)
        (target.tap if self.touch else target.click)()

    def open_directory(self, art):
        self.activate('.room-door-action')
        directory = self.game.locator('#map-modal #floor-directory')
        expect(directory).to_be_visible()
        background = directory.locator('.directory-landing').evaluate("""async el => {
            const image = new Image();
            image.src = getComputedStyle(el).backgroundImage.slice(5, -2);
            await image.decode();
            return new URL(image.src).pathname;
        }""")
        self.assertTrue(background.endswith('/stairs-' + art + '.webp'), background)
        for selector in ('[data-floor="10"]', '[data-floor="9"]', '[data-floor-close]'):
            button = directory.locator(selector)
            expect(button).to_be_in_viewport(ratio=0.99)
            self.assertGreaterEqual(button.bounding_box()['height'], 43.9)
        expect(self.game.locator('.quest-blueprint-viewport')).to_be_hidden()

    def check_locked(self, floor=9):
        before = self.game.evaluate('PalataQuestPrototype.snapshot()')
        card = self.game.locator(f'#floor-directory [data-floor="{floor}"]')
        expect(card).to_have_attribute('aria-disabled', 'true')
        expect(card).to_be_in_viewport(ratio=0.99)
        self.assertTrue(card.evaluate("""el => {
            const r = el.getBoundingClientRect();
            return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        }"""), 'Another control covers the locked floor')
        # Playwright's locator.click rejects aria-disabled controls. Send a
        # physical click/tap at the rendered card so its guard is exercised.
        box = card.bounding_box()
        hit = self.page.touchscreen.tap if self.touch else self.page.mouse.click
        hit(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
        note = self.game.locator('#floor-directory-note')
        expect(note).to_be_visible()
        if floor == 9:
            expect(note).to_contain_text('кнопку' if before['flags'].get('exit') else 'A/B')
        expect(self.game.locator('#floor09-screen')).to_be_hidden()
        expect(self.game.locator('.quest-blueprint-viewport')).to_be_hidden()
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot()'), before)

    def swipe_up(self, box):
        # Playwright exposes tap only. Send a native swipe in the outer shell's
        # CSS pixels, without manipulating scrollTop or the range value.
        session = self.page.context.new_cdp_session(self.page)
        try:
            for step in range(7):
                point = {'x': box['x'] + box['width'] / 2,
                         'y': box['y'] + box['height'] * (.89 - step * .13)}
                session.send('Input.dispatchTouchEvent', {
                    'type': 'touchMove' if step else 'touchStart', 'touchPoints': [point]})
            self.page.wait_for_timeout(100)  # End the drag without a fling.
            session.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        finally:
            session.detach()

    def check_scrolling(self):
        listing = self.game.locator('#floor-directory .directory-list')
        buttons = listing.locator('button[data-floor]')
        self.assertEqual(buttons.evaluate_all('items => items.map(b => +b.dataset.floor)'),
                         list(range(10, 0, -1)))
        self.assertTrue(buttons.evaluate_all(
            'items => items.slice(2).every(b => b.getAttribute("aria-disabled") === "true")'))
        slider = self.game.locator('#floor-directory input.directory-slider[type=range]')
        expect(slider).to_be_in_viewport(ratio=.99)
        box = slider.bounding_box()
        self.assertGreater(box['height'], box['width'])
        start = slider.input_value()
        expect(buttons.last).not_to_be_in_viewport()

        if self.touch:
            area = listing.bounding_box()
            for _ in range(10):
                self.swipe_up(area)
                if listing.evaluate('e => e.scrollTop + e.clientHeight >= e.scrollHeight - 1'):
                    break
        else:
            listing.hover()
            self.page.mouse.wheel(0, listing.evaluate('e => e.scrollHeight'))
        expect(slider).not_to_have_value(start)
        expect(buttons.first).not_to_be_in_viewport()
        self.check_locked(1)

        hit = self.page.touchscreen.tap if self.touch else self.page.mouse.click
        hit(box['x'] + box['width'] / 2, box['y'] + 3)
        expect(slider).to_have_value(start)
        expect(buttons.first).to_be_in_viewport(ratio=.99)
        expect(buttons.nth(1)).to_be_in_viewport(ratio=.99)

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
        self.load_directory_save(key, saved)
        state = self.game.evaluate('PalataQuestPrototype.snapshot()')
        self.assertTrue(state['flags']['exit'])
        self.assertEqual((state['mode'], state['room']), ('patient', 'ward404'))

    def load_directory_save(self, key, saved):
        self.page.add_init_script("""if (location.pathname.endsWith('/index.html')
            && !sessionStorage.directoryFixture) {
                sessionStorage.directoryFixture = '1';
                localStorage.setItem(%s, %s);
            }""" % (json.dumps(key), json.dumps(saved)))
        self.page.reload(wait_until='domcontentloaded')
        self.ready()

    def test_patient_referral_round_trip_from_directory(self):
        self.touch = True
        self.open_game(self.touch)
        # A player can receive the referral without ever visiting the landing.
        key, saved = self.game.evaluate("""() => {
            const save = PalataQuestPrototype.snapshot();
            Object.assign(save, {marko:'rounds', markoWords:[1,2,3,4], room:'doctor'});
            for (const id of ['k1','k2','k3']) save.jobs[id]={active:false,count:1};
            return ['palata404_floor10_progress:' + encodeURIComponent(raidArchiveOwnerId),
                    JSON.stringify(save)];
        }""")
        self.load_directory_save(key, saved)
        self.open_directory('patient')
        ninth = '#floor-directory [data-floor="9"]'
        expect(self.game.locator(ninth)).to_contain_text('направленням')
        self.activate(ninth)
        expect(self.game.locator('[data-visit-room="906"]')).to_have_attribute('aria-disabled', 'true')
        self.activate('[data-visit-room="903"]')
        self.activate('[data-referral-plan]')
        self.activate('[data-visit-room="901"]')
        self.activate('[data-floor09-return]')
        expect(self.game.locator('[data-action="stairsPatient"]')).to_be_visible()
        # Returning must not obscure the descent with the inspection sheet.
        self.activate('[data-marko-target="referral"]')
        state = self.game.evaluate('PalataQuestPrototype.snapshot()')
        self.assertEqual((state['mode'], state['markoVisit']), ('patient', '901'))
        self.assertFalse(state['flags']['exit'])
        self.assertFalse(state['flags']['stairsSeen'])
        self.assertFalse(state.get('floor09'))

    def check_route(self, touch):
        self.touch = touch
        self.open_game(touch)
        self.open_directory('patient')
        self.check_locked()
        self.check_scrolling()
        self.activate('#floor-directory [data-floor="10"]')
        expect(self.game.locator('#floor-directory')).to_be_hidden()
        expect(self.game.locator('#map-modal .quest-blueprint-viewport')).to_be_visible()
        self.activate('#map-modal .btn-close-map')

        ui.switch_mode(self.game, touch=self.touch)
        self.open_directory('trip-closed')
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
        self.open_directory('patient')
        self.check_locked()
        self.activate('[data-floor-close]')
        expect(self.game.locator('#map-modal')).to_be_hidden()
        self.activate('.room-trip-switch')
        self.open_directory('trip-open')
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
