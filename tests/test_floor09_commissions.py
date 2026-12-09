"""The optional patient jobs run in the actual scaled play.html shell."""
import unittest
from datetime import datetime, timezone
from http.server import ThreadingHTTPServer

from playwright.sync_api import expect

from tests import test_floor09_scene_interactions as rooms


class CommissionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # The full game fans out asset fetches across the parent and its iframe.
        previous = ThreadingHTTPServer.request_queue_size
        ThreadingHTTPServer.request_queue_size = 128
        try:
            rooms.Floor09SceneTests.setUpClass.__func__(cls)
        finally:
            ThreadingHTTPServer.request_queue_size = previous

    tearDownClass = classmethod(rooms.Floor09SceneTests.tearDownClass.__func__)
    def ready(self):
        self.page.set_default_timeout(60000)
        rooms.Floor09SceneTests.ready(self)

    open_floor = rooms.Floor09SceneTests.open_floor
    reload = rooms.Floor09SceneTests.reload
    snapshot = rooms.Floor09SceneTests.snapshot
    move = rooms.Floor09SceneTests.move
    activate = rooms.Floor09SceneTests.activate

    def open_job(self, giver):
        opener = self.game.locator(f'[data-commission-open="{giver}"]')
        self.activate(opener)
        self.dialog = self.game.locator('dialog.floor09-commission[open]')
        expect(self.dialog).to_be_visible()
        return opener

    def choose(self, step):
        self.activate(self.dialog.locator(f'[data-commission-action="{step}"]'))

    def test_touch_commissions_save_reopen_wrong_inputs_and_unlock_forecast(self):
        self.open_floor(touch=True)
        self.move('912')
        expect(self.game.locator('[data-commission-open=duo]')).to_have_count(0)
        self.move('903')
        self.open_job('fixator')
        self.choose('accept')
        bounds = self.dialog.bounding_box()
        self.assertGreater(bounds['width'], 490)
        self.assertLess(bounds['height'], 320)
        self.assertGreaterEqual(self.dialog.locator('[data-commission-action=washer]').bounding_box()['height'], 37)
        self.choose('washer')
        expect(self.dialog.get_by_role('status')).to_contain_text('немає прорізу')
        self.assertEqual(self.snapshot()['commissions']['fixator'], 1)
        self.choose('split')
        self.reload()
        self.open_job('fixator')
        self.choose('bolt')
        expect(self.dialog.get_by_role('status')).to_contain_text('завісу')
        self.choose('seat')
        expect(self.dialog.locator('.commission-picture')).to_have_attribute('src', 'assets/floor09/commissions/fixed.webp')
        self.choose('close')
        self.move('906')
        self.open_job('metronome')
        self.choose('accept')
        self.choose('listen')
        expect(self.dialog).to_have_attribute('data-stage','2')
        self.choose('step-mode')
        self.choose('beat-3')
        self.choose('check')
        expect(self.dialog.get_by_role('status')).to_contain_text('третю')
        for n in [3,1,2,4]:
            self.choose(f'beat-{n}')
        self.choose('check')
        expect(self.dialog).to_have_attribute('data-stage','3')
        self.choose('listen')
        expect(self.dialog.get_by_role('status')).to_contain_text('Позивний прозвучав')
        self.choose('close')
        self.move('912')
        self.open_job('duo')
        self.choose('accept')
        self.choose('signal')
        expect(self.dialog.get_by_role('status')).to_contain_text('низький поштовх')
        self.choose('pressure')
        self.reload()
        self.open_job('duo')
        self.choose('pressure')
        expect(self.dialog.get_by_role('status')).to_contain_text('уже записаний')
        self.choose('signal')
        self.choose('close')
        self.assertEqual(self.snapshot()['commissions'],dict(fixator=3,metronome=3,duo=3))

    def test_keyboard_can_play_actual_timed_cadence_and_escape_to_opener(self):
        self.open_floor()
        self.move('906')
        self.open_job('metronome')
        self.choose('accept')
        self.choose('listen')
        key = self.dialog.locator('[data-commission-action=tap]')
        expect(key).to_be_visible()
        key.focus()
        # The player chooses the tempo; the second gap should be twice the first.
        # Use Chromium's clock for the intervals so renderer/CI scheduling cannot
        # change the requested rhythm. Each strike remains a native keyboard event.
        self.page.clock.install(time=datetime(2026,1,1,8,0,0,tzinfo=timezone.utc))
        self.page.clock.pause_at(datetime(2026,1,1,8,0,10,tzinfo=timezone.utc))
        for delay in [0, 390, 780]:
            self.page.clock.run_for(delay)
            key.press('Space')
        expect(self.dialog).to_have_attribute('data-stage','3')
        self.page.keyboard.press('Escape')
        expect(self.game.locator('[data-commission-open=metronome]')).to_be_focused()
        self.assertEqual(self.snapshot()['commissions']['metronome'],3)
