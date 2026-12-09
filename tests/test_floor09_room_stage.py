"""Real room paintings, in-scene controls and the combat roster share one floor save."""
import unittest

from playwright.sync_api import expect

from tests import test_game
from tests import test_floor09_scene_interactions as scenes


class Floor09RoomStageTests(unittest.TestCase):
    setUpClass = classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass = classmethod(test_game.GameTests.tearDownClass.__func__)
    open_floor = scenes.Floor09SceneTests.open_floor
    move = scenes.Floor09SceneTests.move
    activate = scenes.Floor09SceneTests.activate
    reload = scenes.Floor09SceneTests.reload
    snapshot = scenes.Floor09SceneTests.snapshot

    def ready(self):
        self.page.set_default_timeout(90000)
        scenes.Floor09SceneTests.ready(self)

    def assert_painting(self, selector, filename):
        art = self.game.locator(selector + ' > .floor09-room-backdrop')
        expect(art).to_be_visible()
        self.assertTrue(art.get_attribute('src').endswith('/' + filename))
        self.assertGreater(art.evaluate('async i=>{await i.decode();return i.naturalWidth}'), 800)

    def test_rooms_and_recorder_use_the_actual_save(self):
        self.open_floor(after_duo=True)
        for room, patient in [('903', 'fixator'), ('906', 'metronome'), ('912', None)]:
            self.move(room)
            self.assert_painting('.floor09-room-stage', room+'-patient.webp')
            if patient:
                photo = self.game.locator('.floor09-patient-photo img')
                self.assertTrue(photo.get_attribute('src').endswith('/patient/'+patient+'.png'))
        recorder=self.game.locator('.floor09-room-stage [data-floor09-action=record-apparatus]')
        expect(recorder).to_be_enabled()
        recorder.focus()
        recorder.press('Enter')
        self.assertTrue(self.snapshot()['notes']['apparatus'])
        self.reload()
        self.assertTrue(self.snapshot()['notes']['apparatus'])
        expect(self.game.locator('[data-floor09-action=record-apparatus]')).to_be_disabled()

    def test_touch_duo_art_and_buttons_share_the_selected_target(self):
        self.open_floor(touch=True, after_duo=True)
        self.move('901')
        self.activate(self.game.locator('[data-floor09-action=alarm]'))
        self.move('912')
        self.assert_painting('.floor09-room-stage','912-trip.webp')
        self.activate(self.game.locator('[data-floor09-start-encounter=duo]'))
        begin=self.game.locator('[data-floor09-duo-start]')
        if begin.is_visible():
            self.assert_painting('.floor09-duo-prelude-scene','912-trip.webp')
            self.activate(begin)
        self.assert_painting('.floor09-battle-art','912-trip.webp')
        actor=self.game.locator('[data-floor09-actor-target=metronome]')
        self.activate(actor)
        expect(self.game.locator('[data-floor09-target=metronome]')).to_have_attribute('aria-pressed','true')
        self.activate(self.game.locator('[data-floor09-target=fixator]'))
        expect(self.game.locator('[data-floor09-actor-target=fixator]')).to_have_attribute('aria-pressed','true')
        expect(actor).to_have_attribute('aria-pressed','false')
        # A timed response must never move under the user's finger when enabled.
        measure = """enabled => {
            const b=document.querySelector('[data-floor09-battle-action=brace]');
            const rect=b.getBoundingClientRect();
            return (enabled === !b.disabled) && rect.width > 0 && [rect.x,rect.width];
        }"""
        off=self.game.wait_for_function(measure,arg=False,timeout=20000).json_value()
        on=self.game.wait_for_function(measure,arg=True,timeout=20000).json_value()
        self.assertEqual(off,on)
