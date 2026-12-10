"""First firearm through the real shell, with mouse and emulated touch."""
import os
from pathlib import Path
import unittest

from playwright.sync_api import expect
from tests import test_game


class StoryWeaponTests(unittest.TestCase):
    setUpClass = classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass = classmethod(test_game.GameTests.tearDownClass.__func__)

    def play(self, width, height, touch):
        context = self.browser.new_context(viewport={'width': width, 'height': height},
                                           has_touch=touch, is_mobile=touch, reduced_motion='reduce')
        self.addCleanup(context.close)
        context.route('https://**/*', lambda route: route.abort())
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(self.url + 'play.html')

        def ready():
            page.wait_for_function('PalataProfileSession.state().status === "owner"')
            game = page.locator('#game-canvas').element_handle().content_frame()
            game.wait_for_function('window.PalataQuestPrototype && document.querySelector(".hospital-hud")?.dataset.assetsReady === "true"')
            return game

        game = ready()

        def press(locator):
            locator.tap() if touch else locator.click()

        def map_view():
            if game.locator('#quest-location-screen').is_visible():
                press(game.locator('.quest-room-tools button').first)
            elif game.locator('#map-modal').is_hidden():
                choices = '.compact-map-launch:visible, #location-card-box:visible'
                press(game.locator(choices).first)
            expect(game.locator('#map-modal')).to_be_visible()

        def enter(room):
            map_view()
            overview = game.locator('#floor-map-overview')
            if overview.is_visible():
                press(game.locator('.floor-map-overview-toggle'))
            press(game.locator(f'.quest-map-pin[data-room="{room}"]'))
            game.wait_for_function(
                """room => PalataQuestPrototype.snapshot().room === room &&
                    !document.querySelector('#quest-location-screen').classList.contains('hidden')""", arg=room)

        def switch(mode):
            map_view()
            press(game.locator('#map-modal .btn-close-map'))
            press(game.locator('.room-trip-switch'))
            game.wait_for_function('mode => PalataQuestPrototype.snapshot().mode === mode', arg=mode)

        def inspect_door(identifier, marker, *steps):
            press(game.locator(f'[data-c1-direct="{identifier}"]'))
            pane = game.locator(f'[data-c1-inspection="{identifier}"]')
            for step in steps:
                press(pane.locator(f'[{marker}="{step}"]'))
            press(pane.locator('[data-c1-close]'))
            expect(pane).to_be_hidden()

        def owned():
            return game.evaluate('inventory.filter(i=>i.category==="weapon").map(i=>[i.modelId,i.upgradeLevel,i.absolute,i.instanceId])')

        def capture(name):
            directory = os.getenv('PALATA_STORY_WEAPON_CAPTURES')
            if directory:
                Path(directory).mkdir(parents=True, exist_ok=True)
                expect(game.locator('#custom-toast-notification')).to_be_hidden()
                page.screenshot(path=str(Path(directory) / f'{width}x{height}-{name}.png'))

        def find_target():
            target = game.locator('.weapon-find-target')
            expect(target).to_be_visible()
            box = target.bounding_box()
            self.assertGreaterEqual(min(box['width'], box['height']), 44)
            self.assertTrue(target.evaluate('''element => {
                const rect = element.getBoundingClientRect();
                const hit = document.elementFromPoint(rect.x + rect.width/2, rect.y + rect.height/2);
                return element.contains(hit);
            }'''))
            return target

        self.assertEqual(game.evaluate('[PalataQuestPrototype.snapshot().room, stats.level]'), ['ward404', 1])
        knife = owned()
        self.assertEqual([item[0] for item in knife], ['gear-knife'])
        self.assertEqual(game.evaluate('PAPER_DOLL_ITEMS.filter(i=>i.slot==="weapon"&&isPaperDollItemOwned(i)).map(i=>i.id)'), ['gear-knife'])

        enter('A')
        inspect_door('inspectDoor', 'data-latch-part', 'handle', 'leaf')
        enter('collector')
        inspect_door('supplyNote', 'data-compartment', 'crank')
        switch('trip')
        enter('collector')
        inspect_door('takeHandle', 'data-compartment', 'crank', 'crank')
        enter('A')
        inspect_door('unlockB', 'data-latch-part', 'leaf', 'handle', 'leaf')
        self.assertTrue(game.evaluate('PalataQuestPrototype.snapshot().flags.unlockB'))
        self.assertFalse(game.evaluate('PalataQuestPrototype.snapshot().allSectionsUnlocked'))

        enter('procedure')
        press(find_target())
        self.assertEqual(owned(), knife)
        switch('patient')
        enter('procedure')
        press(find_target())
        expect(game.locator('.weapon-find-slip')).to_contain_text('Під підкладкою')
        self.assertTrue(game.locator('.weapon-find-slip').evaluate('''slip => {
            const paper = document.querySelector('.scene-paper').getBoundingClientRect();
            const note = slip.getBoundingClientRect();
            return note.right <= paper.left || note.left >= paper.right || note.bottom <= paper.top;
        }'''), 'The room description must not cover the printed clue')
        capture('clue')

        switch('trip')
        enter('procedure')
        expect(game.locator('[data-find-phase="collect"] img')).to_be_visible()
        capture('find')
        press(find_target())
        expect(game.locator('[data-find-phase="empty"]')).to_be_visible()
        expect(game.locator('.weapon-find-target')).to_have_count(0)
        result = owned()
        self.assertEqual(result, knife + [['gear-pm', 0, False, 'story-procedure-reserve']])
        capture('empty')

        page.reload()
        game = ready()
        enter('procedure')
        expect(game.locator('[data-find-phase="empty"]')).to_be_visible()
        self.assertEqual(owned(), result)
        controls = game.locator('[data-room-info-toggle]')
        if controls.get_attribute('aria-expanded') == 'false':
            press(controls)
        press(game.locator('.scene-paper').get_by_role('button', name='Открыть инвентарь'))
        stash = game.locator('#inventory-modal')
        press(stash.get_by_role('button', name='ПМ (Пістолет Макарова)', exact=True))
        press(game.locator('#item-action-btn'))
        self.assertEqual(game.evaluate('getEquippedItem("weapon").instanceId'), 'story-procedure-reserve')
        press(stash.locator('[onclick="closeInventory()"]'))
        enter('nurse')
        press(game.locator('[data-action="boss:nurse"]:visible,[data-scene-action="boss:nurse"]:visible').first)
        expect(game.locator('#battle-arena-screen')).to_be_visible()
        self.assertEqual(game.evaluate('battleWeaponSlots.ranged.descriptorId'), 'gear-pm')
        ammunition = game.evaluate('battleWeaponAmmo')
        # The sprite itself is decorative. Its visible center belongs to the arena.
        sprite = game.locator('#nurse-boss-sprite').bounding_box()
        shot = (sprite['x'] + sprite['width']/2, sprite['y'] + sprite['height']/2)
        if touch:
            page.touchscreen.tap(*shot)
        else:
            page.mouse.click(*shot)
        game.wait_for_function('before => battleWeaponAmmo === before - 1', arg=ammunition)
        capture('clara')
        self.assertEqual(errors, [])

    def test_route_with_mouse(self):
        self.play(1280, 720, False)

    def test_route_with_touch(self):
        self.play(640, 320, True)
