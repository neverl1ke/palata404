"""The ninth floor must reveal its own artwork when the ward underneath cannot paint."""
import unittest
from playwright.sync_api import expect
from tests import test_floor09_scene_interactions as floor_scenes


class SavedFloorStartupTests(unittest.TestCase):
    setUpClass = classmethod(floor_scenes.Floor09SceneTests.setUpClass.__func__)
    tearDownClass = classmethod(floor_scenes.Floor09SceneTests.tearDownClass.__func__)
    snapshot = floor_scenes.Floor09SceneTests.snapshot
    ready = floor_scenes.Floor09SceneTests.ready
    open_floor = floor_scenes.Floor09SceneTests.open_floor
    move = floor_scenes.Floor09SceneTests.move
    activate = floor_scenes.Floor09SceneTests.activate
    reload = floor_scenes.Floor09SceneTests.reload

    def test_visible_room_opens_with_paused_underlying_avatar(self):
        self.open_floor()
        self.move('903')
        # Delay the hidden ward portrait independently of the actual room painting.
        self.page.add_init_script("""document.addEventListener('DOMContentLoaded', () => {
            const portrait = document.querySelector('#hud-portrait');
            if (!portrait) return;
            portrait.setAttribute('data-avatar-pending','true');
            new MutationObserver(() => {
                if (!portrait.hasAttribute('data-avatar-pending')) portrait.setAttribute('data-avatar-pending','true');
            }).observe(portrait,{attributes:true,attributeFilter:['data-avatar-pending']});
        });""")
        self.reload()
        expect(self.game.locator('#scene-loading')).to_be_hidden()
        expect(self.game.locator('[data-commission-open=fixator]')).to_be_enabled()
        self.game.locator('[data-commission-open=fixator]').click()
        expect(self.game.locator('dialog.floor09-commission')).to_be_visible()
