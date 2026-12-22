"""Compatibility of live raid checkpoints, including separate profile and raid writes."""
import json
import unittest

from tests import test_game


class MedicCheckpointTests(unittest.TestCase):
    setUpClass = classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass = classmethod(test_game.GameTests.tearDownClass.__func__)
    setUp = test_game.GameTests.setUp
    tearDown = test_game.GameTests.tearDown
    load = test_game.GameTests.load
    go_to_trip_boss = test_game.GameTests.go_to_trip_boss

    owner = 'browser%3Amedic-checkpoint'
    key = 'palata404_floor10_progress:' + owner

    def enter(self):
        self.load({
            'palata404_web_id': 'medic-checkpoint',
            'palata404_boss_kills': '{"nurse":1}',
            'palata404_combat_specialization:' + self.owner: 'medic',
        })
        self.go_to_trip_boss('doctor')
        self.page.locator('#encounter-sheet[open] .encounter-start').click()
        self.page.locator('#nurse-battle-modal').wait_for(state='visible')
        self.assertEqual(self.page.evaluate('currentBattleSession.specialization.charges'), 2)

    def seed_next_checkpoint(self, snapshot):
        # Install the test copy only after pagehide saved the preceding live state.
        self.page.evaluate('data => sessionStorage.setItem("next-raid",data)', json.dumps(snapshot))
        self.context.add_init_script(f'''{{
            const data = sessionStorage.getItem("next-raid");
            if (data) {{
                localStorage.setItem({json.dumps(self.key)}, data);
                sessionStorage.removeItem("next-raid");
            }}
        }}''')
        self.page.reload(wait_until='networkidle')

    def test_restores_addressed_counter_old_members_and_knockouts(self):
        self.enter()
        snapshot = self.page.evaluate('PalataQuestPrototype.snapshot()')
        raid = snapshot['raid']
        members = {member['id']: member for member in raid['members']}
        # Older checkpoint shapes omit ally HP. A present zero must survive.
        members['friend_1'].update(hp=0, maxHp=50, called=True, active=True)
        members['friend_2'].update(hp=18, maxHp=40, called=True, active=True)
        del members['friend_3']['hp'], members['friend_3']['maxHp']
        raid['session']['specialization']['charges'] = 1
        trigger = raid['session']['id'] + ':1:helper-attack'
        raid['session']['serial'] = 1
        raid['session']['events'].append(trigger)
        raid['counters'] = [[trigger, self.page.evaluate('Date.now() + 25000'), 'friend_2']]
        self.seed_next_checkpoint(snapshot)
        self.assertTrue(self.page.evaluate('isBattleActive'))
        team = self.page.evaluate('PalataCombatSpecializationGame.raidTeam()')
        self.assertEqual(team['threat']['targetId'], 'friend_2')
        members = {member['id']: member for member in team['members']}
        self.assertEqual((members['friend_1']['hp'], members['friend_1']['active']), (0, False))
        self.assertEqual(members['friend_2']['hp'], 18)
        self.assertEqual((members['friend_3']['hp'], members['friend_3']['maxHp']), (60, 60))
        self.assertEqual(self.page.evaluate('currentBattleSession.specialization.charges'), 1)
        # A fired timer can only credit its original target and event once.
        self.assertEqual(self.page.evaluate('''trigger => {
            const entry = bossCounterQueue.get(trigger), hp = stats.hp;
            const first = resolveBossCounter(trigger, entry);
            const second = resolveBossCounter(trigger, entry);
            return [first, second, stats.hp === hp, raidMembers[2].hp, raidMembers[2].metrics.damageTaken];
        }''', trigger), [True, False, True, 0, 18])

    def test_invalid_target_preserves_original_checkpoint_for_recovery(self):
        self.enter()
        snapshot = self.page.evaluate('PalataQuestPrototype.snapshot()')
        raid = snapshot['raid']
        trigger = raid['session']['id'] + ':1:helper-attack'
        raid['session']['events'].append(trigger)
        raid['session']['serial'] = 1
        # Mary was never invited, so a counter could not have been queued against her.
        raid['counters'] = [[trigger, self.page.evaluate('Date.now() + 25000'), 'friend_2']]
        self.seed_next_checkpoint(snapshot)
        self.assertFalse(self.page.evaluate('isBattleActive'))
        recovered = self.page.evaluate('key => JSON.parse(localStorage.getItem(key))', self.key + ':recovery')
        self.assertEqual(recovered, snapshot)

    def test_independent_save_failures_cannot_duplicate_or_lose_a_bandage(self):
        self.enter()
        self.page.evaluate('stats.hp=50; updateUI()')
        for failed_key, expected_ok, expected_hp, expected_charges in [
            (self.key, False, 50, 2),
            ('palata404_stats', True, 62, 1),
        ]:
            with self.subTest(failed_key=failed_key):
                result = self.page.evaluate('''failedKey => {
                    const original = Storage.prototype.setItem;
                    Storage.prototype.setItem = function(key, value) {
                        if (key === failedKey) throw new Error('Simulated failed write');
                        return original.call(this, key, value);
                    };
                    const game = PalataCombatSpecializationGame;
                    return game.use({targetId:'player', expectedCharges:2, battleId:game.raidTeam().battleId});
                }''', failed_key)
                self.assertEqual(result['ok'], expected_ok)
                durable = self.page.evaluate('key => JSON.parse(localStorage.getItem(key)).raid', self.key)
                self.assertEqual((durable['playerHp'], durable['session']['specialization']['charges']),
                                 (expected_hp, expected_charges))
                self.assertEqual(self.page.evaluate('JSON.parse(localStorage.getItem("palata404_stats")).hp'), 50)
                self.page.reload(wait_until='networkidle')
                self.assertEqual(self.page.evaluate('[stats.hp,currentBattleSession.specialization.charges]'),
                                 [expected_hp, expected_charges])
                self.page.locator('#nav-raid-btn').click()
