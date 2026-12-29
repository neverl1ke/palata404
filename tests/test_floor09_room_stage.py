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

    def assert_painting(self, selector, filename, directory='rooms'):
        art = self.game.locator(selector + ' > .floor09-room-backdrop')
        expect(art).to_be_visible()
        self.assertGreater(art.evaluate('async i=>{await i.decode();return i.naturalWidth}'), 800)
        self.assertTrue(art.get_attribute('src').endswith(f'/floor09/{directory}/{filename}'))

    def assert_arena(self, room, actor, soles):
        self.assert_painting('.floor09-battle-art', room + '-trip.webp', directory='arenas')
        figure = self.game.locator(f'.floor09-battle-art .battle-figure[data-actor="{actor}"]')
        expect(figure.locator('.actor-cast')).to_be_visible()
        # Contact points belong to the static frame even when WebGL is unavailable.
        feet = figure.locator('.actor-foot')
        expect(feet).to_have_count(len(soles))
        bounds = figure.bounding_box()
        for i, x in enumerate(soles):
            footprint = feet.nth(i).bounding_box()
            self.assertIsNotNone(footprint)
            cx = footprint['x'] + footprint['width'] / 2
            cy = footprint['y'] + footprint['height'] / 2
            self.assertAlmostEqual((cx - bounds['x']) / bounds['width'], x, delta=.025)
            self.assertTrue(.93 <= (cy - bounds['y']) / bounds['height'] <= 1)
        # The actor must have a clear column even when the log is open.
        arena = self.game.locator('.floor09-raid')
        expect(arena.locator('.raid-hud-art')).to_be_visible()
        expect(arena.locator('.raid-room b')).to_have_text(room)
        room_label = arena.locator('.raid-room').bounding_box()
        badge = arena.locator('.raid-boss-tag').bounding_box()
        self.assertLess(room_label['x'] + room_label['width'], badge['x'])
        self.assertTrue(arena.locator('.raid-clock').evaluate('''clock =>
            clock.style.getPropertyValue('--hand') ===
            (Number(clock.querySelector('time').textContent.split(':')[1]) * 6) + 'deg'
        '''))
        rail = arena.locator('.raid-boss').bounding_box()
        actions = arena.locator('.raid-loadout').bounding_box()
        journal = arena.locator('.raid-journal').bounding_box()
        card = arena.locator('.raid-player').bounding_box()
        self.assertGreaterEqual(bounds['y'], rail['y'] + rail['height'])
        self.assertLess(bounds['y'] + bounds['height'], actions['y'])
        self.assertLess(bounds['x'] + bounds['width'], journal['x'])
        self.assertGreater(bounds['x'], card['x'] + card['width'])
        # The lowest marker used to disappear underneath the weapon card.
        for marker in arena.locator('.floor09-pair-figures button span').all():
            box = marker.bounding_box()
            self.assertLess(box['y'] + box['height'], actions['y'])
        toggle = arena.locator('.raid-log-toggle')
        expect(arena.locator('#floor09-log-drawer')).to_be_hidden()
        if room in ('903', '912'):
            # Sample during a real press. A retrying hidden assertion could pass
            # after the timer expires, even if the overlay appeared for 3 seconds.
            snapshot = self.game.wait_for_function("""() => {
                const arena = document.querySelector('.floor09-raid');
                if (!arena.querySelector('.raid-brace:enabled')) return false;
                return {
                    overlay: !!arena.querySelector('[data-floor09-cue]:not([hidden])'),
                    journal: arena.querySelector('#floor09-log-drawer .raid-preparation:not([hidden]) strong')?.textContent
                };
            }""", timeout=20000).json_value()
            self.assertFalse(snapshot['overlay'])
            self.assertIn('натиск', snapshot['journal'])
        self.activate(toggle)
        expect(arena.locator('#floor09-hit-log')).to_be_visible()
        expect(arena.locator('.raid-recent h3')).to_have_text('Останні дії')
        # The live preparation is pinned once, never echoed in the event list.
        kind = 'signal' if room == '906' else 'heavy'
        live = arena.locator(f'#floor09-log-drawer .raid-preparation[data-kind={kind}]')
        expect(live).to_be_visible(timeout=15000)
        expect(live.locator('strong')).to_contain_text('сигнал' if room=='906' else 'натиск')
        self.assertTrue(live.locator('time').inner_text().endswith(' с'))
        self.assertNotIn('NaN',arena.locator('#floor09-hit-log').inner_text())
        self.activate(toggle)
        expect(arena.locator('#floor09-log-drawer')).to_be_hidden()
        expect(arena.locator('.raid-observation')).to_be_visible()
        self.assertEqual(bounds, figure.bounding_box())
        return bounds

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

    def test_solo_arenas_revert_to_room_paintings_after_retreat(self):
        self.open_floor(after_duo=True)
        self.move('901')
        self.activate(self.game.locator('[data-floor09-action=alarm]'))
        plan = self.game.locator('[data-floor09-panel=plan]')
        for room, actor, soles in [('903', 'fixator', [.14, .69]), ('906', 'metronome', [.465])]:
            if plan.is_visible():
                self.activate(plan)
            self.activate(self.game.locator(f'[data-floor09-map-room="{room}"] [data-floor09-map-hit]'))
            self.activate(self.game.locator('#encounter-sheet[open] .encounter-start'))
            self.assert_arena(room, actor, soles)
            self.activate(self.game.locator('[data-floor09-battle-action=retreat]'))
            self.activate(self.game.locator('[data-floor09-battle-action=continue]'))
            self.assert_painting('.floor09-room-stage', room + '-trip.webp')

    def test_touch_duo_art_and_buttons_share_the_selected_target(self):
        self.open_floor(touch=True, after_duo=True)
        self.move('901')
        self.activate(self.game.locator('[data-floor09-action=alarm]'))
        plan = self.game.locator('[data-floor09-panel=plan]')
        self.activate(plan)
        before = self.snapshot()
        sheet = self.game.locator('dialog#encounter-sheet[open]')
        for room, name in [('903', 'Фіксатор'), ('906', 'Метроном'), ('912', 'Фіксатор і Метроном')]:
            self.activate(self.game.locator(f'[data-floor09-map-room="{room}"] [data-floor09-map-hit]'))
            expect(sheet).to_contain_text(name)
            expect(sheet).to_contain_text('Першу нагороду вже отримано')
            self.assertEqual(self.snapshot(), before)
            self.assertFalse(self.game.evaluate('PalataQuestPrototype.snapshot().floor09Battle'))
            self.activate(sheet.locator('.encounter-close'))
            expect(plan).to_have_attribute('aria-selected', 'true')
            self.assertEqual(self.snapshot(), before)
        self.activate(self.game.locator('[data-floor09-map-room="912"] [data-floor09-map-hit]'))
        self.activate(sheet.locator('.encounter-start'))
        self.assert_painting('.floor09-duo-prelude-scene','912-trip.webp')
        self.assertEqual(self.snapshot(), before)
        self.assertFalse(self.game.evaluate('PalataQuestPrototype.snapshot().floor09Battle'))
        self.activate(self.game.locator('[data-floor09-duo-start]'))
        bounds = self.assert_arena('912', 'duo', [.14, .34, .53])
        self.assertEqual(self.snapshot()['room'], '912')
        self.assertTrue(self.snapshot()['story']['preludeSeen'])
        actor=self.game.locator('[data-floor09-actor-target=metronome]')
        # Tap the actual torsos so a misplaced but still clickable hit zone fails.
        for target, x in [('metronome', .56), ('fixator', .22)]:
            self.page.touchscreen.tap(bounds['x'] + x * bounds['width'], bounds['y'] + .23 * bounds['height'])
            expect(self.game.locator(f'[data-floor09-target={target}]')).to_have_attribute('aria-pressed', 'true')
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
        self.activate(self.game.locator('[data-floor09-battle-action=retreat]'))
        self.activate(self.game.locator('[data-floor09-battle-action=continue]'))
        self.assert_painting('.floor09-room-stage','912-trip.webp')
        self.activate(self.game.locator('[data-floor09-start-encounter=duo]'))
        self.activate(sheet.locator('.encounter-start'))
        self.assert_arena('912', 'duo', [.14, .34, .53])
        expect(self.game.locator('[data-floor09-duo-prelude]')).to_have_count(0)

    def test_unprepared_trip_door_keeps_player_on_the_plan(self):
        self.open_floor()
        self.move('901')
        self.activate(self.game.locator('[data-floor09-action=alarm]'))
        before = self.snapshot()
        plan = self.game.locator('[data-floor09-panel=plan]')
        if plan.is_visible():
            self.activate(plan)
        self.activate(self.game.locator('[data-floor09-map-room="903"] [data-floor09-map-hit]'))
        expect(self.game.locator('.floor09-message')).to_contain_text('огляд у 903')
        expect(self.game.locator('dialog#encounter-sheet[open]')).to_have_count(0)
        self.assertEqual(self.snapshot(), before)
