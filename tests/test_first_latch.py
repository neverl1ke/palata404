"""Use the physical A/B inspection in the ordinary scaled game, from an empty profile."""
import re
import unittest

from playwright.sync_api import expect

from tests import test_game
from tests.quest_ui_support import action, room


class FirstLatchTests(unittest.TestCase):
    setUpClass = classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass = classmethod(test_game.GameTests.tearDownClass.__func__)

    def open_game(self, touch=False):
        width, height = (640, 320) if touch else (1280, 720)
        context = self.browser.new_context(viewport={'width': width, 'height': height},
                                           has_touch=touch, is_mobile=touch, reduced_motion='reduce')
        self.addCleanup(context.close)
        context.route('https://**/*', lambda route: route.abort())
        self.page = context.new_page()
        errors = []
        self.page.on('pageerror', lambda error: errors.append(str(error)))
        self.addCleanup(self.assertEqual, errors, [], 'Unexpected browser runtime errors')
        self.page.goto(self.url + 'play.html', wait_until='domcontentloaded')
        self.ready()

    def ready(self):
        self.page.wait_for_function("PalataProfileSession.state().status === 'owner'")
        self.game = self.page.locator('#game-canvas').element_handle().content_frame()
        self.game.wait_for_function("""() => {
            const state = document.querySelector('.hospital-hud')?.dataset;
            return state?.assetsReady === 'true' || state?.loadError === 'true';
        }""", timeout=70000)
        self.assertEqual(self.game.locator('.hospital-hud').get_attribute('data-assets-ready'), 'true',
                         self.game.evaluate('PalataSceneLoading.failedAssets'))
        self.board = self.game.locator('[data-c1-inspection="inspectDoor"]')

    def enter_inspection(self, activate):
        activate(self.game.locator('#location-card-box'))
        activate(self.game.locator('.quest-map-pin[data-room="A"]'))
        activate(self.game.locator('[data-c1-direct="inspectDoor"]'))
        expect(self.board).to_be_visible()

    def part(self, name):
        return self.board.locator(f'[data-latch-part="{name}"]')

    def progress(self):
        return self.game.evaluate("""() => {
            const state = PalataQuestPrototype.snapshot();
            return {step: state.interactions.inspectDoor || 0,
                    known: Boolean(state.flags.doorKnown), unlocked: Boolean(state.flags.unlockB),
                    reserve: Boolean(state.flags.reserveKnown), transaction: state.transaction,
                    silver: stats.silver, experience: stats.exp};
        }""")

    def tab_to(self, target):
        # Exercise the actual tab order inside the scaled iframe.
        for _ in range(24):
            if target.evaluate('button => document.activeElement === button'):
                return
            self.page.keyboard.press('Tab')
        self.fail(f'Cannot reach {target} through Tab')

    def touch_part(self, name):
        part = self.part(name)
        box = part.bounding_box()
        self.assertIsNotNone(box)
        for dimension in ('width', 'height'):
            self.assertGreaterEqual(box[dimension], 43.9, name + ' ' + dimension)
        self.assertTrue(part.evaluate("""button => {
            const box = button.getBoundingClientRect();
            const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
            return button.contains(hit);
        }"""), name + ' is covered by another element')
        part.tap()

    def test_touch_wrong_attempt_resume_then_follow_the_reserve(self):
        self.open_game(touch=True)
        self.enter_inspection(lambda target: target.tap())
        expect(self.board).to_have_attribute('data-c1-stage', '0')
        before = self.progress()
        note = self.board.locator('[data-latch-feedback]')
        original = note.inner_text()
        self.touch_part('leaf')
        expect(note).not_to_have_text(original)
        self.assertEqual(self.progress(), before)

        self.touch_part('handle')
        expect(self.board).to_have_attribute('data-c1-stage', '1')
        self.assertEqual(self.progress(), {**before, 'step': 1})
        self.page.reload(wait_until='domcontentloaded')
        self.ready()
        self.enter_inspection(lambda target: target.tap())
        expect(self.board).to_have_attribute('data-c1-stage', '1')
        original = self.board.locator('[data-latch-feedback]').inner_text()
        self.touch_part('bolt')
        expect(self.board.locator('[data-latch-feedback]')).not_to_have_text(original)
        self.assertEqual(self.progress(), {**before, 'step': 1})

        self.touch_part('leaf')
        expect(self.board).to_have_attribute('data-c1-stage', '2')
        completed = self.progress()
        self.assertTrue(completed['known'])
        self.assertFalse(completed['unlocked'])
        self.assertEqual(completed['step'], 2)
        self.assertEqual(completed['silver'], before['silver'])
        self.assertEqual(completed['experience'], before['experience'])
        self.board.locator('[data-latch-next]').tap()
        expect(self.game.locator('[data-c1-direct="supplyNote"]')).to_be_visible()
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().room'), 'collector')

    def test_keyboard_controls_have_names_tab_stops_and_a_completion_action(self):
        self.open_game()
        self.enter_inspection(lambda target: target.press('Enter'))
        handle, bolt = self.part('handle'), self.part('bolt')
        for target in (handle, bolt, self.part('leaf')):
            expect(target).to_have_accessible_name(re.compile('.+'))
        expect(handle).to_be_focused()
        # Tab and Shift+Tab stay inside the open inspection. Escape returns
        # focus to the real door in the corridor and permits reopening.
        self.tab_to(self.part('leaf'))
        self.page.keyboard.press('Tab')
        expect(self.board.locator('[data-c1-close]')).to_be_focused()
        self.page.keyboard.press('Shift+Tab')
        expect(self.part('leaf')).to_be_focused()
        self.page.keyboard.press('Escape')
        expect(self.board).to_be_hidden()
        expect(self.game.locator('[data-c1-direct="inspectDoor"]')).to_be_focused()
        self.page.keyboard.press('Enter')
        expect(handle).to_be_focused()
        self.tab_to(bolt)
        self.page.keyboard.press('Enter')
        expect(self.board).to_have_attribute('data-c1-stage', '0')
        self.page.keyboard.press('Shift+Tab')
        expect(handle).to_be_focused()
        self.page.keyboard.press('Enter')
        expect(self.board).to_have_attribute('data-c1-stage', '1')
        expect(self.part('handle')).to_be_focused()
        self.tab_to(self.part('leaf'))
        self.page.keyboard.press('Space')
        expect(self.board).to_have_attribute('data-c1-stage', '2')
        follow = self.board.locator('[data-latch-next]')
        self.tab_to(follow)
        self.page.keyboard.press('Enter')
        expect(self.game.locator('[data-c1-direct="supplyNote"]')).to_be_visible()

    def test_mouse_can_operate_both_parts_by_drag(self):
        self.open_game()
        self.enter_inspection(lambda target: target.click())
        self.page.emulate_media(reduced_motion='no-preference')
        # Neither a short upward drag nor a sideways swipe can become a click.
        lever_box = self.part('handle').bounding_box()
        x, y = lever_box['x'] + lever_box['width'] / 2, lever_box['y'] + lever_box['height'] / 2
        for dx, dy in [(0, -15), (60, 0)]:
            self.page.mouse.move(x, y)
            self.page.mouse.down()
            self.page.mouse.move(x + dx, y + dy, steps=8)
            self.page.mouse.up()
            expect(self.board).to_have_attribute('data-c1-stage', '0')
        for name, dx, dy, stage, moving in [('handle', 0, 62, '1', '.latch-lever'),
                                          ('leaf', 75, 0, '2', '.latch-plate')]:
            box = self.part(name).bounding_box()
            self.assertIsNotNone(box)
            x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
            transform = """element => {
                const style = getComputedStyle(element);
                return [style.transform, style.rotate, style.translate];
            }"""
            before = self.board.locator(moving).evaluate(transform)
            self.page.mouse.move(x, y)
            self.page.mouse.down()
            self.page.mouse.move(x + dx, y + dy, steps=10)
            self.assertNotEqual(self.board.locator(moving).evaluate(transform), before,
                                name + ' should visibly move before release')
            self.page.mouse.up()
            expect(self.board).to_have_attribute('data-c1-stage', stage)
        self.assertTrue(self.progress()['known'])

    def follow_crank_to_passage(self, touch):
        self.open_game(touch)
        activate = (lambda target: target.tap()) if touch else (lambda target: target.click())
        self.enter_inspection(activate)
        activate(self.part('handle'))
        activate(self.part('leaf'))
        activate(self.board.locator('[data-latch-next]'))
        activate(self.game.locator('[data-c1-direct="supplyNote"]'))
        shelf = self.game.locator('[data-c1-inspection="supplyNote"]')
        activate(shelf.locator('[data-compartment="cloth"]'))
        self.assertFalse(self.progress()['reserve'])
        activate(shelf.locator('[data-compartment="crank"]'))
        self.assertTrue(self.progress()['reserve'])
        activate(shelf.locator('[data-reserve-next]'))
        call = self.game.locator('#first-call[open]')
        expect(call).to_be_visible()
        activate(call.locator('.call-answer'))
        expect(call.locator('#call-line')).to_contain_text('Червона кнопка')
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().mode'), 'patient')
        activate(call.locator('.call-answer'))
        self.game.wait_for_function('PalataQuestPrototype.snapshot().mode === "trip"')
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().trip'), 1)
        switch = self.game.locator('.room-trip-switch')
        note = switch.locator('.room-action-label')
        activate(switch)
        self.game.wait_for_function('PalataQuestPrototype.snapshot().mode === "patient"')
        expect(self.game.locator('.hospital-hud')).to_have_attribute('data-switch-clue', 'true')
        if not touch:
            self.page.mouse.move(100, 250)
        expect(note).to_have_css('opacity', '0')
        if not touch:
            switch.hover()
            expect(note).to_have_css('opacity', '1')
            self.page.mouse.move(100, 250)
            expect(note).to_have_css('opacity', '0')
        activate(switch)
        self.game.wait_for_function('PalataQuestPrototype.snapshot().mode === "trip"')
        if touch:
            expect(note).to_have_css('opacity', '0')
        room(self.game, 'collector')
        action(self.game, 'takeHandle')
        pickup = self.game.locator('[data-c1-inspection="takeHandle"]')
        # Release the binding first. The crank only becomes available after
        # the second action, when the player actually removes it from the shelf.
        activate(pickup.locator('[data-compartment="crank"]'))
        self.assertFalse(self.game.evaluate('Boolean(PalataQuestPrototype.snapshot().flags.tripHandle)'))
        activate(pickup.locator('[data-compartment="crank"]'))
        self.assertTrue(self.game.evaluate('PalataQuestPrototype.snapshot().flags.tripHandle'))
        activate(pickup.locator('[data-reserve-next]'))
        board = self.game.locator('[data-c1-inspection="unlockB"]')
        initial = self.progress()
        for index, (wrong, right) in enumerate([('handle', 'leaf'), ('leaf', 'handle'), ('bolt', 'leaf')]):
            if touch and index == 1:
                self.page.reload(wait_until='domcontentloaded')
                self.ready()
                room(self.game, 'A')
                action(self.game, 'unlockB')
                board = self.game.locator('[data-c1-inspection="unlockB"]')
            expect(board).to_have_attribute('data-c1-stage', str(index))
            feedback = board.locator('[data-latch-feedback]')
            message = feedback.inner_text()
            activate(board.locator(f'[data-latch-part="{wrong}"]'))
            expect(feedback).not_to_have_text(message)
            expect(board).to_have_attribute('data-c1-stage', str(index))
            self.assertFalse(self.progress()['unlocked'])
            target = board.locator(f'[data-latch-part="{right}"]')
            if touch:
                activate(target)
            else:
                box = target.bounding_box()
                x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
                if right == 'handle':
                    bolt = board.locator('[data-latch-part="bolt"]').bounding_box()
                    end_x, end_y = bolt['x'] + bolt['width'] / 2, bolt['y'] + bolt['height'] / 2
                else:
                    end_x, end_y = x + (65 if index == 0 else -65), y
                self.page.mouse.move(x, y)
                self.page.mouse.down()
                self.page.mouse.move(end_x, end_y, steps=14)
                self.page.mouse.up()
        expect(board).to_have_attribute('data-c1-stage', '3')
        self.assertTrue(self.progress()['unlocked'])
        activate(board.locator('[data-latch-next]'))
        expect(self.game.locator('[data-scene-room="B"]')).to_be_visible()
        self.page.reload(wait_until='domcontentloaded')
        self.ready()
        room(self.game, 'B')
        expect(self.game.locator('[data-scene-room="B"]')).to_be_visible()
        restored = self.progress()
        self.assertTrue(restored['unlocked'])
        self.assertEqual((restored['silver'], restored['experience']),
                         (initial['silver'], initial['experience']))

    def test_follow_the_crank_to_a_persistent_trip_passage_on_desktop(self):
        self.follow_crank_to_passage(touch=False)

    def test_follow_the_crank_to_a_persistent_trip_passage_on_touch(self):
        self.follow_crank_to_passage(touch=True)


if __name__ == '__main__':
    unittest.main()
