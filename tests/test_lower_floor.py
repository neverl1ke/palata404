"""The tenth-floor reward journal must commit the lower-floor ledger and stats together."""
import json
import unittest

from playwright.sync_api import expect

from tests import test_floor09_room_stage as stage


class LowerFloorTests(unittest.TestCase):
    setUpClass = classmethod(stage.Floor09RoomStageTests.setUpClass.__func__)
    tearDownClass = classmethod(stage.Floor09RoomStageTests.tearDownClass.__func__)
    open_floor = stage.Floor09RoomStageTests.open_floor
    ready = stage.Floor09RoomStageTests.ready
    reload = stage.Floor09RoomStageTests.reload
    activate = stage.Floor09RoomStageTests.activate
    move = stage.Floor09RoomStageTests.move
    snapshot = stage.Floor09RoomStageTests.snapshot

    def resume_save(self):
        self.page.reload(wait_until='domcontentloaded')
        self.ready()
        expect(self.game.locator('#lower-screen')).to_be_visible()

    def counters(self):
        return self.game.evaluate("""() => {
            const {silver, exp, hp, maxHp, bossesKilled} = stats;
            return {silver, exp, hp, maxHp, bossesKilled, bonus: PalataCollectionBonus};
        }""")

    def test_final_trophy_retry_and_reload(self):
        self.open_floor(after_duo=True, touch=True)
        self.move('901')
        self.activate(self.game.locator('[data-floor09-return]'))
        # Build both routes and prior wins with the real model. Use fixed draws to
        # put the final trophy one successful attack away, independent of RNG.
        key, stored, battle_id = self.game.evaluate("""() => {
            const P = PalataLowerProgress, F = PalataLowerCombat;
            const [negative, sleepless] = PalataLowerCatalog.bosses;
            const save = PalataQuestPrototype.snapshot();
            let s = P.enter(P.initial(), '8'), mode = 'patient';
            let now = Date.now() - 11000;
            function move(...actions) {
                for (const action of actions) {
                    const result = P.move(s, mode, action);
                    s = result.progress;
                    mode = result.mode;
                }
            }
            function strike(boss, ticket, last = false) {
                const profile = {damage:last ? boss.hp / 2 : boss.hp, cooldown:1};
                s = P.begin(s, mode, boss, 'normal', {
                    id:'test', hp:100, maxHp:100, armor:0, now, profile
                });
                s.ticket = ticket;
                s.battle = F.step(s.battle, {type:'attack', target:0}, now + 1);
                if (!last) s = P.settle(s, s.battle.id, raidArchiveOwnerId, 'Test');
                now += 1000;
            }
            const change = ['enter:801','mode'];
            const fromRoom = ['plan', ...change];
            move('enter:802','envelope',...fromRoom,'gate:ab','frame',...fromRoom,
                 'enter:805','deliver','negative',...fromRoom);
            for (const ticket of [0,700,1150,1400,1530]) strike(negative, ticket);
            move(...change,'enter:807','compare','plan','enter:810','tape','plan',
                 'enter:809','sleepless',...fromRoom);
            for (const ticket of [0,700,1150,1400]) strike(sleepless, ticket);
            strike(sleepless, 1530, true);
            s.minimized = true;
            if (!P.valid(s, mode)) throw Error('Invalid test checkpoint');
            Object.assign(save, {mode, lower:s});
            return ['palata404_floor10_progress:'+encodeURIComponent(raidArchiveOwnerId),
                    JSON.stringify(save), s.battle.id];
        }""")
        # Hold the current attack window open while the page loads on slow CI.
        self.page.add_init_script("""if (location.pathname.endsWith('/index.html') && !sessionStorage.testLower) {
            sessionStorage.testLower = '1';
            const save = %s;
            localStorage.setItem(%s, save);
            const readyAt = JSON.parse(save).lower.battle.nextAttackAt;
            Date.now = () => readyAt;
        }""" % (json.dumps(stored), json.dumps(key)))
        self.resume_save()
        before = self.counters()
        self.assertEqual(before['bonus']['damage'], 3)
        self.assertEqual(before['bonus']['maxHp'], 0)
        self.activate(self.game.locator('[data-lower-resume]'))
        self.game.evaluate("""() => {
            const write = Storage.prototype.setItem;
            Storage.prototype.setItem = function(key, value) {
                if (key.startsWith('palata404_floor10_reward:')) {
                    Storage.prototype.setItem = write;
                    throw new DOMException('test', 'QuotaExceededError');
                }
                return write.call(this, key, value);
            };
        }""")
        self.activate(self.game.locator('[data-lc=attack]:enabled'))
        retry = self.game.locator('.lower-error')
        expect(retry).to_be_visible()
        self.assertEqual(self.counters(), before)
        checkpoint = self.game.evaluate('key => JSON.parse(localStorage.getItem(key)).lower', key)
        self.assertEqual(checkpoint['battle']['id'], battle_id)
        self.assertEqual(checkpoint['battle']['outcome'], 'victory')
        self.assertEqual(checkpoint['ticket'], 1530)
        self.assertEqual(checkpoint['settled'], 9)
        self.activate(retry)
        expect(self.game.locator('.lower-report')).to_be_visible()
        after = self.counters()
        self.assertEqual(after['exp'], before['exp'] + 30)
        self.assertEqual(after['silver'], before['silver'] + 17)
        self.assertEqual(after['bossesKilled'], before['bossesKilled'] + 1)
        self.assertEqual(after['hp'], before['hp'])
        self.assertEqual(after['maxHp'], before['maxHp'] + 8)
        self.assertEqual(after['bonus']['damage'], 3)
        self.assertEqual(after['bonus']['maxHp'], 8)
        self.resume_save()
        self.assertEqual(self.counters(), after)
        result = self.game.evaluate('PalataQuestPrototype.snapshot().lower')
        self.assertIsNone(result['battle'])
        self.assertEqual(result['settled'], 10)
        self.assertEqual(result['lastReport']['battleId'], battle_id)
        self.assertEqual(result['lastReport']['trophyId'], 'floor08-sleepless:v1:5')
        self.assertEqual(self.game.evaluate('readRaidArchive().map(r => r.battleId)').count(battle_id), 1)
        self.assertTrue(self.snapshot()['clears']['duo'])
        self.activate(self.game.locator('[data-lower-trophies]'))
        album = self.game.locator('.ld-album')
        expect(album.locator('.ld-full')).to_have_count(2)
        expect(album.locator('.ld-slot .ld-stamp')).to_have_count(10)

    def test_gate_and_dossier_from_legacy_directory(self):
        self.open_floor(after_duo=True)
        self.move('901')
        self.activate(self.game.locator('[data-floor09-return]'))

        def action(name):
            self.activate(self.game.locator(f'[data-lower-action="{name}"]'))

        def lower():
            return self.game.evaluate('PalataQuestPrototype.snapshot().lower')

        def switch():
            action('plan')
            action('enter:801')
            action('mode')

        # Returning to ten opens its existing stair scene. Leave through the
        # plan, just as the player would, before using the ward door.
        self.activate(self.game.locator('.quest-room-tools button:has-text("К карте")'))
        self.activate(self.game.locator('#map-modal .btn-close-map'))
        trip = self.game.evaluate('PalataQuestPrototype.snapshot().trip')
        self.assertIsNone(lower())
        self.activate(self.game.locator('.room-door-action'))
        card = self.game.locator('#floor-list [data-floor="8"]')
        card.scroll_into_view_if_needed()
        self.activate(card)
        initial = lower()
        self.activate(self.game.locator('[data-lower-locked="805"]'))
        expect(self.game.locator('.lr-message')).to_contain_text('802')
        self.assertEqual(lower(), initial)
        action('enter:802')
        action('envelope')
        switch()
        action('gate:ab')
        # Trip has no ordinary character layer. Both choices must still render.
        self.activate(self.game.locator('[data-lower-miss="frame"]'))
        self.assertFalse(lower()['routes']['8']['steps']['frame'])
        expect(self.game.locator('.lr-hint')).to_contain_text('тіні')
        action('frame')
        self.resume_save()
        self.assertTrue(lower()['routes']['8']['steps']['frame'])
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().trip'), trip + 1)
        switch()
        action('enter:805')
        dialogue = self.game.locator('#negative-dialogue[open]')
        self.activate(self.game.locator('[data-consult]'))
        expect(dialogue).to_have_attribute('data-pose', 'request')
        self.activate(dialogue.locator('.kl-answer').last)
        expect(dialogue).to_have_attribute('data-pose', 'recognition')
        self.assertFalse(lower()['routes']['8']['steps']['deliver'])
        self.activate(self.game.locator('.consult-leave'))
        self.assertFalse(lower()['routes']['8']['steps']['deliver'])
        self.activate(self.game.locator('[data-consult]'))
        action('deliver')
        expect(dialogue).to_have_attribute('data-pose', 'open')
        self.assertTrue(lower()['routes']['8']['steps']['deliver'])
        self.activate(self.game.locator('.consult-leave'))
        self.resume_save()
        self.assertTrue(lower()['routes']['8']['steps']['deliver'])
        # The reloaded play shell owns a new game frame.
        dialogue = self.game.locator('#negative-dialogue[open]')
        self.activate(self.game.locator('[data-consult]'))
        expect(dialogue).to_have_attribute('data-pose', 'examine')
        expect(dialogue.locator('[data-lower-action=deliver]')).to_have_count(0)
        action('negative')
        expect(dialogue).to_have_attribute('data-pose', 'handover')
        completed = lower()
        self.activate(self.game.locator('.consult-leave'))
        self.activate(self.game.locator('[data-consult]'))
        expect(dialogue).to_have_attribute('data-pose', 'light')
        expect(dialogue.locator('[data-lower-action]')).to_have_count(0)
        self.page.keyboard.press('Escape')
        expect(dialogue).to_have_count(0)
        self.assertEqual(lower(), completed)
        switch()
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().trip'), trip + 2)
        before = lower()
        self.activate(self.game.locator('[data-lower-dossier="805"]'))
        self.activate(self.game.locator('[data-difficulty="hard"]'))
        expect(self.game.locator('.ld-start')).to_be_disabled()
        self.page.keyboard.press('Escape')
        expect(self.game.locator('.ld-dossier')).to_have_count(0)
        expect(self.game.locator('.lr-plan')).to_be_visible()
        self.assertEqual(lower(), before)
        self.assertIsNone(lower()['battle'])

    def test_legacy_lining_handoff_and_atomic_stair_descent(self):
        self.open_floor(after_duo=True, touch=True)
        self.move('901')
        before = self.counters()

        def tap(selector):
            self.activate(self.game.locator(selector))

        def snapshot():
            return self.game.evaluate('PalataQuestPrototype.snapshot()')

        tap('[data-floor09-diagnostic]')
        tap('[data-diagnostic=read]')
        expect(self.game.locator('.diagnostic-slip')).to_contain_text('406 → 805')
        self.reload()
        self.assertEqual(snapshot()['diagnostic'], 'legacy-read')
        tap('[data-floor09-panel=room]')
        tap('[data-floor09-diagnostic]')
        expect(self.game.locator('.diagnostic-slip')).not_to_contain_text('не повернули')
        tap('[data-diagnostic=sealed]')
        self.assertEqual(snapshot()['diagnostic'], 'sealed')
        self.game.evaluate("""() => {
            const write = Storage.prototype.setItem;
            Storage.prototype.setItem = function(key, value) {
                if (key.startsWith('palata404_floor10_progress:') && JSON.parse(value).lower?.active) {
                    Storage.prototype.setItem = write;
                    throw new DOMException('test', 'QuotaExceededError');
                }
                return write.call(this, key, value);
            };
        }""")
        tap('[data-floor09-diagnostic]')
        self.assertTrue(self.snapshot()['active'])
        self.assertNotIn('lower', snapshot())
        tap('[data-floor09-diagnostic]')
        self.resume_save()
        self.assertFalse(self.snapshot()['active'])
        self.assertEqual(snapshot()['lower']['routes']['8']['room'], '801')
        tap('[data-lower-action="enter:802"]')
        tap('[data-lower-action="envelope"]')
        self.resume_save()
        expect(self.game.locator('[data-lower-action="envelope"]')).to_have_count(0)
        tap('[data-lower-notes]')
        expect(self.game.locator('.diagnostic-notes strong')).to_have_count(2)
        self.assertEqual(self.counters(), before)
