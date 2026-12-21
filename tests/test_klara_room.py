"""Klara's Patient scene and first assignment in the scaled play.html game."""
import unittest

from playwright.sync_api import expect

from tests import test_first_latch, test_game
from tests.quest_ui_support import STAFF_DIALOGUE


class KlaraRoomTests(unittest.TestCase):
    setUpClass = classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass = classmethod(test_game.GameTests.tearDownClass.__func__)
    open_game = test_first_latch.FirstLatchTests.open_game
    ready = test_first_latch.FirstLatchTests.ready

    def check_room(self, touch):
        self.open_game(touch)

        def activate(selector):
            button = self.game.locator(selector)
            (button.tap if touch else button.click)()

        activate('#location-card-box')
        activate('.quest-map-pin[data-room="nurse"]')
        scene = self.game.locator('.painted-room.mode-patient[data-scene-room="nurse"]')
        npc = scene.locator('.quest-npc-nurse.quest-npc-patient')
        paper = self.game.locator('#quest-location-screen .scene-paper')
        expect(npc).to_be_visible()
        expect(paper).to_be_visible()
        expect(paper).to_have_attribute('data-paper-position', 'ready')
        npc.evaluate('img => img.decode()')
        room, sprite, sheet = scene.bounding_box(), npc.bounding_box(), paper.bounding_box()
        # The 2:3 Sprite_Normal.png has transparent margins beyond x=21–76%.
        height = min(sprite['height'], sprite['width'] * 1.5)
        center = sprite['x'] + sprite['width'] / 2
        self.assertAlmostEqual(height / room['height'], .72, delta=.01)
        # Leave the clock above the cap and a strip of floor under the shoes.
        top = (sprite['y'] - room['y']) / room['height']
        self.assertGreaterEqual(top, .25)
        self.assertLessEqual(top + height / room['height'], .98)
        self.assertAlmostEqual((center - room['x']) / room['width'], .5, delta=.03)
        left = center - height * 2 / 3 * .29
        right = center + height * 2 / 3 * .26
        self.assertTrue(sheet['x'] >= right or sheet['x'] + sheet['width'] <= left,
                        (sheet, left, right))

        for selector in ('.medpoint-cast', '.medpoint-contact', '.medpoint-light'):
            effect = scene.locator(selector)
            expect(effect).to_be_attached()
            self.assertTrue(effect.evaluate("""el => [null, '::before', '::after'].every(
                part => getComputedStyle(el, part).pointerEvents === 'none')"""), selector)
        projections = scene.locator('.medpoint-cast').evaluate("""el =>
            ['::before', '::after'].map(part => {
                const style = getComputedStyle(el, part);
                return style.maskImage.includes('Sprite_Normal.png') ? style.transform : 'none';
            })""")
        self.assertNotIn('none', projections)
        self.assertNotEqual(*projections)
        light = scene.locator('.medpoint-light')
        animated = """el => [null, '::before', '::after'].some(
            part => getComputedStyle(el, part).animationName !== 'none')"""
        self.assertFalse(light.evaluate(animated))  # open_game starts with reduced motion
        self.page.emulate_media(reduced_motion='no-preference')
        self.assertTrue(light.evaluate(animated))

        target = '.painted-target[data-action="accept:k1"]'
        if touch:
            # The lower line extends beyond the open book in the painted room.
            label = scene.locator(target + ' span').bounding_box()
            self.assertGreaterEqual(label['height'], 43.9)
            self.page.touchscreen.tap(label['x'] + label['width'] / 2, label['y'] + label['height'] - 8)
        else:
            activate(target)
        expect(self.game.locator(STAFF_DIALOGUE)).to_be_visible()
        activate(STAFF_DIALOGUE + ' [data-dialogue-confirm]')
        activate(STAFF_DIALOGUE + ' [data-dialogue-close]')
        self.assertTrue(self.game.evaluate('PalataQuestPrototype.snapshot().jobs.k1.active'))

    def test_desktop(self):
        self.check_room(touch=False)

    def test_touch(self):
        self.check_room(touch=True)
