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
        expect(paper).to_be_hidden()
        expect(scene.locator('[data-action],.painted-prop,.painted-target')).to_have_count(0)
        expect(scene.locator('[data-klara-talk]')).to_be_visible()
        activate('[data-room-info-toggle]')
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

        activate('[data-room-info-toggle]')
        expect(paper).to_be_hidden()
        activate('[data-klara-talk]')
        dialogue = self.game.locator('#klara-dialogue[open]')
        expect(dialogue).to_have_attribute('data-beat', 'intro')
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().klara'), '')
        activate('[data-klara-next="again"]')
        activate('[data-klara-next="call"]')
        expect(dialogue).to_contain_text('майже все життя')
        activate('[data-klara-next="file"]')
        expect(dialogue).to_contain_text('Можеш показати')
        activate('[data-klara-next="offer"]')
        expect(dialogue).not_to_contain_text('звільнити', ignore_case=True)
        # Take the actual prop in her hand, independent of the text alternative.
        activate('[data-klara-take]')
        expect(dialogue).to_have_attribute('data-beat', 'folded')
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().klara'), 'met')
        activate('[data-klara-unfold]')
        expect(dialogue).to_contain_text('Звільнити з військової служби')
        expect(dialogue).to_contain_text('Крук')
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().klara'), 'seen')
        activate('[data-klara-zoom]')
        expect(dialogue.locator('[data-klara-zoom]')).to_have_attribute('aria-pressed', 'true')
        activate('[data-klara-return]')
        expect(dialogue).to_contain_text('останню літеру')
        activate('[data-klara-next="where"]')
        activate('[data-klara-next="stay"]')
        activate('[data-klara-jobs]')
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().jobs'), {})
        activate('button[data-action="accept:k1"]')
        expect(self.game.locator(STAFF_DIALOGUE)).to_be_visible()
        activate(STAFF_DIALOGUE + ' [data-dialogue-confirm]')
        activate(STAFF_DIALOGUE + ' [data-dialogue-close]')
        self.assertTrue(self.game.evaluate('PalataQuestPrototype.snapshot().jobs.k1.active'))

        expect(scene.locator('[data-klara-talk]')).to_be_focused()
        activate('[data-klara-talk]')
        expect(dialogue).to_have_attribute('data-beat', 'seen')
        activate('[data-klara-close]')
        expect(dialogue).to_have_count(0)

    def test_reload_before_and_after_reading(self):
        self.open_game()
        def talk(memory, beat):
            self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().klara'), memory)
            self.game.locator('#location-card-box').click()
            self.game.locator('.quest-map-pin[data-room="nurse"]').click()
            self.game.locator('[data-klara-talk]').click()
            expect(self.game.locator('#klara-dialogue')).to_have_attribute('data-beat', beat)

        talk('', 'intro')
        self.game.locator('[data-klara-next="call"]').click()
        self.game.locator('[data-klara-next="file"]').click()
        self.game.locator('[data-klara-next="offer"]').click()
        self.game.locator('[data-klara-take]').click()
        self.page.reload(wait_until='domcontentloaded')
        self.ready()
        talk('met', 'met')
        self.game.locator('[data-klara-next="file"]').click()
        self.game.locator('[data-klara-next="offer"]').click()
        self.game.locator('[data-klara-take]').click()
        self.game.locator('[data-klara-unfold]').click()
        self.page.reload(wait_until='domcontentloaded')
        self.ready()
        talk('seen', 'seen')
        self.game.locator('[data-klara-next="offer"]').click()
        self.page.keyboard.press('Escape')
        expect(self.game.locator('#klara-dialogue')).to_have_count(0)
        expect(self.game.locator('[data-klara-talk]')).to_be_focused()
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().jobs'), {})

    def test_desktop(self):
        self.check_room(touch=False)

    def test_touch(self):
        self.check_room(touch=True)
