"""The two physical clues use the real floor controller inside the scaled game shell."""
import json
import unittest

from playwright.sync_api import expect
from tests import test_game


class Floor09SceneTests(unittest.TestCase):
    setUpClass = classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass = classmethod(test_game.GameTests.tearDownClass.__func__)

    def ready(self):
        self.page.wait_for_function("window.PalataProfileSession?.state().status === 'owner'")
        self.game = self.page.locator('#game-canvas').element_handle().content_frame()
        self.game.wait_for_function("window.PalataQuestPrototype && document.querySelector('.hospital-hud')?.dataset.assetsReady === 'true'")

    def open_floor(self, touch=False, after_duo=False):
        self.touch = touch
        w, h = (640, 320) if touch else (1280, 720)
        ctx = self.browser.new_context(viewport={'width': w, 'height': h}, has_touch=touch,
                                       is_mobile=touch, reduced_motion='reduce' if touch else 'no-preference')
        self.addCleanup(ctx.close)
        ctx.route('https://**/*', lambda route: route.abort())
        self.page = ctx.new_page()
        errors = []
        self.page.on('pageerror', lambda error: errors.append(str(error)))
        self.addCleanup(self.assertEqual, errors, [])
        self.page.goto(self.url + 'play.html', wait_until='domcontentloaded')
        self.ready()
        # Build the saved starting point through the same validated progression transitions as the game.
        key, stored = self.game.evaluate("""late => {
            const F = PalataFloor09Progress;
            let floor = F.enter(F.initial(), 'trip').state;
            function step(result) { if (!result.ok) throw Error(result.message); floor = result.state; }
            function move(id, mode='patient') { step(F.apply(floor, mode, 'move:'+id)); }
            function prepare(room, ...ops) {
                move(room); for (const id of ops) step(F.apply(floor, 'patient', id));
            }
            function win(room, id) { move(room, 'trip'); step(F.recordWin(floor, 'trip', id)); }
            if (late) {
                prepare('902','read-plan'); prepare('903','record-exam'); prepare('905','record-anchor');
                prepare('A','clear-ab','test-ab'); win('903','fixator'); prepare('907','read-coordination');
                prepare('B','inspect-bc','request-service','test-bc'); win('906','metronome');
                prepare('908','record-activity'); prepare('910','record-workshop');
                prepare('911','record-household'); win('912','duo');
            }
            move('905');
            const save = PalataQuestPrototype.snapshot();
            Object.assign(save, {version:12, floor09:floor, mode:'patient', room:'stairs'});
            Object.assign(save.flags, {unlockB:true,unlockC:true,route:true,doctorWon:true,exit:true});
            return ['palata404_floor10_progress:'+encodeURIComponent(raidArchiveOwnerId), JSON.stringify(save)];
        }""", after_duo)
        self.page.add_init_script("""if (location.pathname.endsWith('/index.html') && !sessionStorage.testObjectRooms) {
            sessionStorage.testObjectRooms='1'; localStorage.setItem(%s, %s);
        }""" % (json.dumps(key), json.dumps(stored)))
        self.reload()

    def reload(self):
        self.page.reload(wait_until='domcontentloaded')
        self.ready()
        expect(self.game.locator('#floor09-screen')).to_be_visible()

    def activate(self, target):
        (target.tap if self.touch else target.click)()

    def move(self, room):
        plan = self.game.locator('[data-floor09-panel=plan]')
        if plan.is_visible():
            self.activate(plan)
        self.activate(self.game.locator('[data-floor09-map-room="' + room + '"] [data-floor09-map-hit]'))
        self.assertEqual(self.snapshot()['room'], room)
        if room in ("903", "906") and self.game.locator("#quest-staff-dialogue[open]").count():
            self.activate(self.game.locator("[data-office-inspect]"))

    def snapshot(self):
        return self.game.evaluate('PalataQuestPrototype.snapshot().floor09')

    def search(self, room, prop, key, choice, image, wrong_hint):
        self.move(room)
        stage = self.game.locator('.floor09-object-stage')
        first = stage.locator(f'[data-room-prop="{prop}"]')
        wrong = stage.locator('[data-room-wrong]')
        pickup = self.game.locator(f'[data-floor09-action="{choice}"]')
        before = self.snapshot()
        expect(pickup).to_have_count(0)
        self.activate(self.game.locator('[data-floor09-panel=plan]'))
        self.activate(self.game.locator('[data-floor09-map-room="913"] [data-floor09-map-hit]'))
        expect(pickup).to_have_count(0)
        self.activate(self.game.locator('[data-floor09-current]'))
        self.activate(wrong)
        expect(self.game.locator('[data-scene-feedback]')).to_contain_text(wrong_hint)
        self.assertEqual(self.snapshot(), before)
        self.activate(first)
        expect(stage).to_have_attribute('data-step', 'uncovered')
        pic = stage.locator('img')
        self.assertTrue(pic.get_attribute('src').endswith(image))
        self.assertGreater(pic.evaluate('async i => {await i.decode(); return i.naturalWidth;}'), 500)
        expect(pickup).to_have_count(1)
        self.assertEqual(self.snapshot(), before)
        self.activate(pickup)
        expect(stage).to_have_attribute('data-step', 'reading')
        expect(stage.locator('[data-knocks-note]')).to_be_focused()
        self.assertTrue(self.snapshot()['notes'][key])
        expect(self.game.locator('[data-knocks-signal]')).to_have_count(0)
        self.reload()
        stage = self.game.locator('.floor09-object-stage')
        expect(stage).to_have_attribute('data-step', 'found')
        after = self.snapshot()
        self.activate(stage.locator('[data-room-note-pickup]'))
        self.activate(stage.get_by_role('button', name='Згорнути'))
        self.assertEqual(self.snapshot(), after)

    def run_clues(self, touch):
        self.open_floor(touch)
        self.activate(self.game.locator('[data-room-prop=lantern]'))
        expect(self.game.locator('[data-room-note-pickup]')).to_be_disabled()
        expect(self.game.locator('[data-scene-feedback]')).to_contain_text('902')
        self.move('902')
        self.activate(self.game.locator('[data-floor09-action="read-plan"]'))
        self.search('905', 'lantern', 'anchor', 'record-anchor', 'lantern-moved.webp', 'вазоні')
        for room, action in [('903', 'record-exam'), ('907', 'read-coordination'),
                             ('908', 'record-activity'), ('910', 'record-workshop')]:
            self.move(room)
            self.activate(self.game.locator(f'[data-floor09-action="{action}"]'))
        self.search('911', 'cup', 'household', 'record-household', 'cups-moved.webp', 'Ліва чашка')
        drawer = self.game.locator('.floor09-evidence-drawer')
        self.activate(drawer.locator('summary'))
        expect(drawer).to_contain_text('іди на звук')
        expect(drawer).to_contain_text('зачекай на мене')

    def test_desktop_search_and_unfold(self):
        self.run_clues(False)

    def test_touch_search_and_unfold(self):
        self.run_clues(True)

    def finish(self, touch, ending):
        self.open_floor(touch, after_duo=True)
        scene = self.game.locator('[data-knocks-signal]')
        expect(scene).to_be_visible()
        self.activate(scene.locator('[data-knocks-listen]'))
        expect(self.game.locator('[data-scene-feedback]')).to_contain_text('Тук. Тук. Тук.')
        self.assertFalse(self.snapshot()['story'].get('knocksEnding'))
        self.move('902')
        self.move('905')
        pick = scene.locator('[data-floor09-story-object="knocks-' + ending + '"]')
        if touch:
            self.activate(pick)
        else:
            pick.focus()
            self.page.keyboard.press('Enter')
        caption = self.game.locator('[data-floor09-ending="' + ending + '"]')
        expect(caption).to_be_focused()
        panel = self.game.locator('.floor09-paper').bounding_box()
        visible = caption.bounding_box()
        self.assertGreaterEqual(visible['y'], panel['y'] - 1)
        self.assertLessEqual(visible['y'] + visible['height'], panel['y'] + panel['height'] + 1)
        self.reload()
        expect(self.game.locator(f'[data-floor09-ending="{ending}"]')).to_be_visible()
        expect(self.game.locator('[data-knocks-signal]')).to_have_count(0)
        self.assertEqual(self.snapshot()['story']['knocksEnding'], ending)

    def test_door_keyboard(self):
        self.finish(False, 'sound')

    def test_window_touch(self):
        self.finish(True, 'window')


if __name__ == '__main__':
    unittest.main()
