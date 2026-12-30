"""Real clicks through the scaled game shell, including formerly covered targets.

No forced pointer actions, quest-state injection or collapsing-paper workaround.
"""
import unittest

from tests import quest_ui_support as ui
from tests import test_game
from tests.quest_ui_support import action, complete, inspect_passage_object, complete_call_cycle


class QuestDocumentActionTests(unittest.TestCase):
    setUpClass = classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass = classmethod(test_game.GameTests.tearDownClass.__func__)

    def setUp(self):
        self.errors = []
        self.context = self.browser.new_context(
            viewport={'width': 844, 'height': 390},
            reduced_motion='reduce', is_mobile=True, has_touch=True)
        self.context.route('https://**/*', lambda route: route.abort())
        self.page = self.context.new_page()
        self.page.on('pageerror', lambda error: self.errors.append(str(error)))
        self.page.goto(self.url + 'play.html')
        self.game = self.page.frames[1]
        self.ready()

    def tearDown(self):
        self.context.close()
        self.assertEqual(self.errors, [])

    def ready(self):
        self.game.wait_for_function('window.PalataQuestPrototype && '
            'document.querySelector(".hospital-hud").dataset.assetsReady==="true"')
        self.page.wait_for_timeout(220)

    def room(self, room):
        if self.game.locator('.quest-room-tools').is_visible():
            self.game.locator('.quest-room-tools button').first.click()
        elif not self.game.locator('#map-modal').is_visible():
            self.game.locator('#location-card-box').click()
        self.game.locator(f'.quest-map-pin[data-room="{room}"]').click()
        self.game.wait_for_function('r=>PalataQuestPrototype.snapshot().room===r && '
            '!document.getElementById("quest-location-screen").classList.contains("hidden")', arg=room)

    def click_action(self, action, choice=False):
        mirror = self.game.locator(f'.scene-document-actions [data-scene-action="{action}"]')
        original = self.game.locator(f'[data-{"choice" if choice else "action"}="{action}"]').first
        (mirror if mirror.count() else original).click()

    def action(self, action, choices=()):
        self.click_action(action)
        for choice in choices:
            self.click_action(choice, choice=True)

    def test_trip_key_chain_is_reachable_with_document_open(self):
        # Prerequisite supplied by playing the normal patient clue, not by flags.
        self.room('A')
        inspect_passage_object(self.game, 'inspectDoor')
        self.room('collector')
        inspect_passage_object(self.game, 'supplyNote')
        self.room('procedure')
        self.action('record', ['record', 'copy'])
        self.room('doctor')
        self.action('observation', ['document', 'confirm'])
        self.game.locator('.quest-room-tools button').first.click()
        self.game.locator('#map-modal .btn-close-map').click()
        ui.switch_mode(self.game, touch=True)
        self.room('collector')
        inspect_passage_object(self.game, 'takeHandle')
        self.room('A')
        inspect_passage_object(self.game, 'unlockB')
        self.room('B')
        self.action('unlockC')
        self.assertTrue(self.game.locator('.scene-paper:not(.is-collapsed)').is_visible())
        tray = self.game.locator('.scene-document-actions [data-scene-action="tray"]')
        tray.click()
        self.click_action('keyC', choice=True)
        self.click_action('lock', choice=True)
        self.click_action('frame', choice=True)
        self.assertTrue(self.game.evaluate('PalataQuestPrototype.snapshot().flags.unlockC'))
        self.page.reload()
        self.game = self.page.frames[1]
        self.ready()
        self.assertTrue(self.game.evaluate('PalataQuestPrototype.snapshot().flags.unlockC'))

    def test_touch_call_shows_the_result_above_the_footer(self):
        self.page.set_viewport_size({'width': 640, 'height': 320})
        self.room('doctor')
        action(self.game, 'accept:d1')
        self.room('ward407')
        action(self.game, 'job:bell407')
        self.game.locator('[data-work-focus="inspect:connector"]').tap()
        self.game.locator('[data-work-focus="test"]').tap()
        bounds = self.game.locator('.workbench-call-response').evaluate("""response => {
            const clip = response.closest('.workbench-scroll').getBoundingClientRect();
            const box = response.getBoundingClientRect();
            return [clip.top, box.top, box.bottom, clip.bottom];
        }""")
        self.assertEqual(bounds, sorted(bounds), 'The post response must remain visible after tapping the call button')

    def test_call_workbench_opens_from_collapsed_paper_and_redeems_once(self):
        self.room('doctor')
        action(self.game, 'accept:d1')
        self.room('ward407')
        self.game.locator('[data-room-info-toggle]').click()
        self.assertEqual(self.game.locator('.scene-paper.is-collapsed').count(), 1)
        self.assertTrue(self.game.locator('.scene-paper').is_hidden())
        # The actual bell opens a work surface even when the side paper is shut.
        self.game.locator('[data-action="job:bell407"]').click()
        self.assertTrue(self.game.locator('.quest-workbench').is_visible())
        complete(self.game,'job:bell407',open_board=False)
        self.room('ward408')
        complete(self.game,'job:bell408')
        self.room('doctor')
        before = self.game.evaluate('({silver:stats.silver,exp:stats.exp})')
        # Observations alone cannot finish an order with a faulty call point.
        self.assertFalse(self.game.evaluate('PalataQuestEngine.ready(PalataQuestPrototype.snapshot(),"d1")'))
        self.assertEqual(self.game.locator('[data-action="claim:d1"],[data-scene-action="claim:d1"]').count(), 0)
        self.assertFalse(self.game.evaluate('PalataQuestEngine.actions(PalataQuestPrototype.snapshot()).some(a=>a.id==="claim:d1")'))
        complete_call_cycle(self.game)
        self.assertEqual(self.game.evaluate('({silver:stats.silver,exp:stats.exp})'), before)
        self.assertTrue(self.game.evaluate('''()=>{
            const state=PalataQuestPrototype.snapshot(),job=state.jobs.d1;
            return job.revision===5&&job.active&&job.count===0&&job.work.authorized&&
                ['ward407','ward408'].every(room=>job.work.initial[room].condition==='working'||
                    job.work.services[room].performed&&job.work.services[room].tested&&job.work.services[room].confirmed)&&
                PalataQuestEngine.ready(state,'d1');
        }'''))
        self.room('doctor')
        action(self.game, 'claim:d1')
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().jobs.d1.count'), 1)
        after = self.game.evaluate('({silver:stats.silver,exp:stats.exp})')
        self.assertEqual(after, {'silver': before['silver'] + 10, 'exp': before['exp'] + 20})
        self.assertEqual(self.game.locator('[data-action="claim:d1"]').count(), 0)
        self.page.reload()
        self.game = self.page.frames[1]
        self.ready()
        self.assertEqual(self.game.evaluate('({silver:stats.silver,exp:stats.exp})'), after)

    def test_observation_offer_is_tappable_when_doctor_patrol_is_selected(self):
        self.room('doctor')
        action(self.game, 'accept:d2')
        paper = self.game.locator('.scene-paper')
        paper.locator('.scene-paper-nav').get_by_text('Открыть задания', exact=True).tap()
        self.game.locator('#tasks-modal [data-quest-tab=doctor]').tap()
        self.game.locator('#tasks-modal [data-quest-id=d2]').get_by_text('Показать на карте', exact=True).tap()
        self.room('doctor')

        patrol = paper.locator(':is([data-action="job:log"],[data-scene-action="job:log"])')
        offer = paper.locator(':is([data-action="accept:d3"],[data-scene-action="accept:d3"])')
        self.assertLess(patrol.bounding_box()['y'], offer.bounding_box()['y'])
        for control in (patrol, offer):
            self.assertGreaterEqual(control.bounding_box()['height'], 43.9)
            self.assertTrue(control.evaluate('''button=>{
                const box=button.getBoundingClientRect(),paper=button.closest('.scene-paper');
                return paper.scrollTop===0&&box.bottom<=paper.querySelector('.scene-paper-nav').getBoundingClientRect().top&&
                    button.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
            }'''))
        offer.tap()
        self.assertEqual(self.game.locator('#quest-staff-dialogue').get_attribute('data-job'), 'd3')
        self.assertEqual(self.game.locator('#quest-staff-dialogue').get_attribute('data-phase'), 'offer')


if __name__ == '__main__':
    unittest.main()
