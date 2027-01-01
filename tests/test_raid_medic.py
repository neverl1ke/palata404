"""Medic progression and shared bandages through the production play.html shell."""
import json
import unittest
from tests.quest_ui_support import load_open_ward

from playwright.sync_api import expect

from tests import test_game
from tests.quest_ui_support import action, door, return_home, room


class RaidMedicTests(unittest.TestCase):
    setUpClass = classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass = classmethod(test_game.GameTests.tearDownClass.__func__)

    def open_game(self, saves=None, touch=False):
        viewport = {'width': 640, 'height': 320} if touch else {'width': 1280, 'height': 720}
        context = self.browser.new_context(viewport=viewport, has_touch=touch, is_mobile=touch,
                                           reduced_motion='reduce')
        self.addCleanup(context.close)
        context.route('https://**/*', lambda route: route.abort())
        if saves:
            context.add_init_script(f"""
                if (!sessionStorage.getItem('raidMedicProfile')) {{
                    for (const [key, value] of Object.entries({json.dumps(saves)}))
                        localStorage.setItem(key, value);
                    sessionStorage.setItem('raidMedicProfile', '1');
                }}
            """)
        self.page = context.new_page()
        errors = []
        self.page.on('pageerror', lambda error: errors.append(str(error)))
        self.addCleanup(self.assertEqual, errors, [], 'Unexpected browser runtime errors')
        self.page.goto(self.url + 'play.html')
        self.ready()

    def ready(self):
        self.page.wait_for_function("PalataProfileSession.state().status === 'owner'")
        self.game = self.page.locator('#game-canvas').element_handle().content_frame()
        self.game.wait_for_function("document.querySelector('.hospital-hud')?.dataset.assetsReady === 'true'")

    def open_chart(self):
        self.game.locator('[data-combat-specialization-open]').click()
        return self.game.locator('#combat-specialization-dialog')

    def inspect(self, location, identifier, choices):
        room(self.game, location)
        action(self.game, identifier)
        for choice in choices:
            controls = self.game.locator(
                f'[data-c1-inspection] [data-choice="{choice}"]:visible, '
                f'.scene-document-actions [data-scene-action="{choice}"]:visible, '
                f'[data-choice="{choice}"]:visible')
            controls.first.click()

    def pause_battle_clock(self):
        self.page.clock.install()
        self.page.clock.pause_at((self.page.evaluate('Date.now()') + 60000) / 1000)

    def test_first_clara_opens_the_medic_on_a_new_profile(self):
        self.open_game()
        g = self.game
        chart = self.open_chart()
        tab = chart.locator('[data-combat-specialization-choice=medic]')
        tab.click()
        expect(chart).to_contain_text('після першої перемоги над Кларою')
        expect(chart.locator('.training-map')).to_be_hidden()
        expect(tab).to_have_attribute('data-selected', 'false')
        portrait = chart.locator('.training-study-art')
        expect(portrait).to_have_attribute('src', 'assets/ui/training/medic-study-male.webp')
        self.assertTrue(portrait.evaluate('async img => { await img.decode(); return img.naturalWidth > 0 }'))
        chart.locator('.combat-specialization-close').click()

        # Follow the real A/B story from an empty profile. No debug unlocks,
        # injected equipment, scripted damage, purchases or victory flags.
        self.inspect('A', 'inspectDoor', ['door', 'door'])
        self.inspect('collector', 'supplyNote', ['cabinet'])
        g.locator('[data-reserve-next]').click()
        for _ in range(2):
            g.locator('#first-call[open] .call-answer').click()
        g.wait_for_function("PalataQuestPrototype.snapshot().mode === 'trip'")
        self.inspect('collector', 'takeHandle', ['cabinet', 'cabinet'])
        self.inspect('A', 'unlockB', ['door', 'handle', 'door'])
        door(g, 'nurse')
        self.pause_battle_clock()
        g.locator('#encounter-sheet[open] .encounter-start').click()
        g.locator('.raid-invite').click()
        g.locator('#friend-invite-modal [onclick="callAllFriends()"]').click()
        # Advance ordinary ally volleys; leave hit rolls and combat rules intact.
        for _ in range(10):
            self.page.clock.fast_forward(3500)
            if g.locator('#victory-training-unlock').is_visible():
                break
        expect(g.locator('#victory-training-unlock')).to_be_visible()
        self.page.clock.resume()
        g.locator('[onclick="victoryContinueToMap()"]').click()
        room(g, 'ward404')
        return_home(g)
        chart = self.open_chart()
        chart.locator('[data-combat-specialization-choice=medic]').click()
        expect(chart.locator('.training-balance')).to_have_text('Спільні очки: 1')
        root = chart.locator('[data-path="medic/drill"]')
        root.click()
        expect(root).to_have_attribute('data-state', 'owned')
        expect(chart.locator('.training-balance')).to_have_text('Спільні очки: 0')

    def test_returning_patient_pays_once_and_keeps_the_chosen_branch(self):
        self.open_game({'palata404_stats': json.dumps({'level': 8}),
                        'palata404_boss_kills': json.dumps({'nurse': 1}),
                        'palata404_gender': 'female'}, touch=True)
        chart = self.open_chart()
        chart.locator('[data-combat-specialization-choice=medic]').tap()
        expect(chart.locator('.training-node')).to_have_count(6)
        portrait = chart.locator('.training-study-art')
        expect(portrait).to_have_attribute('src', 'assets/ui/training/medic-study-female.webp')
        self.assertTrue(portrait.evaluate('async img => { await img.decode(); return img.naturalWidth > 0 }'))
        def nodes(key):
            return chart.locator(f'[data-path="medic/{key}"]')

        expect(nodes('signature')).to_be_disabled()
        for key, points in [('drill', 7), ('cover', 5), ('alternate', 3), ('signature', 0)]:
            node = nodes(key)
            node.tap()
            expect(node).to_have_attribute('data-state', 'owned')
            expect(node).to_be_disabled()
            expect(chart.locator('.training-balance')).to_have_text(f'Спільні очки: {points}')
        self.page.reload()
        self.ready()
        chart = self.open_chart()
        expect(chart.locator('[data-combat-specialization-choice=medic]')).to_have_attribute('data-selected', 'true')
        expect(chart.locator('.training-node[data-state=owned]')).to_have_count(4)
        expect(chart.locator('.training-balance')).to_have_text('Спільні очки: 0')
        expect(nodes('force')).to_be_disabled()

    def start_medic_raid(self):
        chart = self.open_chart()
        chart.locator('[data-combat-specialization-choice=medic]').click()
        chart.locator('.combat-specialization-close').click()
        # This returning-patient scenario skips door work, already exercised
        # from the fresh profile above. Start the fight from the same dossier.
        load_open_ward(self.game)
        self.game.locator('.room-trip-switch').click()
        door(self.game, 'nurse')
        self.pause_battle_clock()
        self.game.locator('#encounter-sheet[open] .encounter-start').click()
        expect(self.game.locator('#nurse-battle-modal')).to_be_visible()

    def invite_mary(self):
        self.game.locator('.raid-invite').click()
        modal = self.game.locator('#friend-invite-modal')
        modal.locator('input[value=friend_2]').check()
        modal.locator('[onclick="callSelectedFriends()"]').click()

    def target_list(self):
        self.game.locator('[data-combat-specialization-use]').click()
        chooser = self.game.locator('[data-medic-targets]')
        expect(chooser).to_be_visible()
        return chooser

    def test_solo_and_mary_share_charges_cooldown_and_resume_without_refills(self):
        self.open_game({'palata404_boss_kills': json.dumps({'nurse': 1})})
        self.start_medic_raid()
        g = self.game
        chooser = self.target_list()
        solo = chooser.locator('[data-medic-target=player]')
        expect(solo).to_be_disabled()
        expect(solo).to_contain_text('повне')
        chooser.locator('[data-medic-cancel]').click()
        self.assertEqual(g.evaluate('currentBattleSession.specialization.charges'), 2)
        # Hit Clara through the arena, then let her scheduled response wound us.
        g.locator('#battle-arena-screen').click(position={'x': 400, 'y': 225})
        self.page.clock.fast_forward(5100)
        before = g.evaluate("stats.hp")
        self.assertLess(before, 100)
        chooser = self.target_list()
        expect(chooser.locator('[data-medic-target]')).to_have_count(1)
        chooser.locator('[data-medic-cancel]').click()
        expect(chooser).to_be_hidden()
        chooser = self.target_list()
        chooser.locator('[data-medic-target=player]').click()
        self.assertEqual(g.evaluate('stats.hp'), min(100, before + 12))
        self.assertEqual(g.evaluate('currentBattleSession.specialization.charges'), 1)
        expect(g.locator('[data-medic-feedback]')).to_contain_text('HP')
        boss_hp = g.locator('#b-boss-hp').inner_text()
        g.locator('#battle-arena-screen').click(position={'x': 400, 'y': 225})
        self.assertEqual(g.locator('#b-boss-hp').inner_text(), boss_hp)

        self.invite_mary()
        g.locator('#raid-members-toggle').click()
        mary_hp = g.locator('[data-raid-member=friend_2] [data-member-hp]')
        expect(mary_hp).to_contain_text('40 / 40')
        self.page.clock.fast_forward(3500)
        expect(g.locator('[data-raid-threat]')).to_contain_text('Мері')
        self.page.clock.fast_forward(5100)
        chooser = self.target_list()
        mary = chooser.locator('[data-medic-target=friend_2]')
        expect(mary).to_be_enabled()
        hp = g.evaluate("PalataCombatSpecializationGame.raidTeam().members.find(m => m.id === 'friend_2').hp")
        self.assertLess(hp, 40)
        mary.click()
        expect(mary_hp).to_contain_text(f'{min(40, hp + 12)} / 40')
        self.assertEqual(g.evaluate('currentBattleSession.specialization.charges'), 0)
        for _ in range(8):
            self.page.clock.fast_forward(3500)
            if 'Вибув' in mary_hp.inner_text():
                break
        expect(mary_hp).to_contain_text('0 / 40')
        g.locator('.raid-invite').click()
        invite = g.locator('#friend-invite-modal')
        expect(invite.locator('input[value=friend_2]')).to_be_disabled()
        invite.locator('[onclick="callSelectedFriends()"]').click()
        # With the sole ally out of combat, resuming real time and reloading
        # cannot introduce another volley while the shell rebuilds the scene.
        self.page.clock.fast_forward(5100)
        self.page.clock.resume()
        self.page.reload()
        self.ready()
        g = self.game
        g.locator('#nav-raid-btn').click()
        expect(g.locator('#nurse-battle-modal')).to_be_visible()
        self.assertEqual(g.evaluate('currentBattleSession.specialization.charges'), 0)
        chooser = self.target_list()
        expect(chooser.locator('[data-medic-target]')).to_have_count(2)
        expect(chooser.locator('[data-medic-target]:enabled')).to_have_count(0)
        expect(chooser).to_contain_text('0/2')
        lost_ally = chooser.locator('[data-medic-target=friend_2]')
        expect(lost_ally).to_contain_text('0/40 HP')
        expect(lost_ally).to_contain_text('вибув')
