"""Actual UI lifecycle for the approved case and read-only quest dossier.

Native controls, no forced clicks, seeded saves, engine dispatch or storage
write. The shared UI driver handles prerequisites. Only DOM facts determine
the three approved case conclusions.
"""
from pathlib import Path
import json
import re
import unittest
from tests import test_game
from tests import test_floor10_orientation as orientation
from tests import test_floor10_quest_revisions as revisions
from tests import test_quest_player_guidance as guidance
from tests.quest_ui_support import action, finish_klara_order, klara_jobs, operate

OUT = Path('/dev/shm/quest-depth-20261117/k3-save/browser')


class QuestDossierTests(unittest.TestCase):
    setUpClass = classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass = classmethod(test_game.GameTests.tearDownClass.__func__)
    open_game = orientation.Floor10OrientationTests.open_game
    progress = orientation.Floor10OrientationTests.progress
    ledger = orientation.Floor10OrientationTests.ledger
    assert_touch_target = orientation.Floor10OrientationTests.assert_touch_target
    assert_readable_font = orientation.Floor10OrientationTests.assert_readable_font
    plan = orientation.Floor10OrientationTests.plan
    open_map = orientation.Floor10OrientationTests.open_map
    preview = orientation.Floor10OrientationTests.preview
    close_workbench = orientation.Floor10OrientationTests.close_workbench
    back_to_map = orientation.Floor10OrientationTests.back_to_map
    show_map = orientation.Floor10OrientationTests.show_map
    room = orientation.Floor10OrientationTests.room
    home = orientation.Floor10OrientationTests.home
    reload_home = revisions.QuestRevisionTests.reload_home
    assert_target_exposed_without_test_scroll = guidance.QuestPlayerGuidanceTests.assert_target_exposed_without_test_scroll

    def setUp(self):
        self.context = None
        self.errors = []
        self.measurements = []
        self.notes = []
        self.maxDiff = None

    def capture(self, label='last'):
        if not getattr(self, 'page', None) or self.page.is_closed():
            return
        OUT.mkdir(parents=True, exist_ok=True)
        viewport = self.page.viewport_size
        stem = f'{self._testMethodName}-{viewport["width"]}x{viewport["height"]}-{label}'
        self.page.screenshot(path=str(OUT/(stem+'.png')))
        OUT.joinpath(stem+'.json').write_text(json.dumps({
            'viewport': viewport, 'progress': self.progress(), 'ledger': self.ledger(),
            'notes': self.notes, 'measurements': self.measurements, 'pageErrors': self.errors,
        }, ensure_ascii=False, indent=2))

    def tearDown(self):
        if self.context:
            try:
                self.capture()
            finally:
                self.context.close()
        self.assertEqual(self.errors, [])

    def open_dossier(self, identifier):
        self.home()
        self.game.locator('.hud-task').tap()
        self.game.locator('#tasks-modal').wait_for(state='visible')
        self.game.locator('[data-quest-tab="'+('doctor' if identifier.startswith('d') else 'nurse')+'"]').tap()
        toggle = self.game.locator(f'[data-quest-id="{identifier}"] .quest-journal-toggle')
        if toggle.get_attribute('aria-expanded') != 'true':
            toggle.tap()
        launch = self.game.locator(f'[data-open-dossier="{identifier}"]')
        self.assert_touch_target(launch, 'open-dossier:'+identifier)
        launch.tap()
        dossier = self.game.locator(f'section[data-quest-dossier="{identifier}"]')
        self.assertTrue(dossier.is_visible())
        self.assert_touch_target(dossier.locator('[data-dossier-back]'), 'dossier-back')
        self.assert_touch_target(dossier.locator('[data-dossier-close]'), 'dossier-close')
        return dossier

    def no_overflow(self, dossier):
        self.assertTrue(dossier.evaluate('e=>e.scrollWidth<=e.clientWidth+1'))
        self.assertTrue(dossier.locator('.quest-dossier-body').evaluate('e=>e.scrollWidth<=e.clientWidth+1'))
        self.assertTrue(self.game.locator('#tasks-modal .quest-sheet').evaluate('e=>e.scrollWidth<=e.clientWidth+1'))

    def choice(self, field, choice):
        control = self.game.locator(f'[data-case-field="{field}"] [data-case-choice="{choice}"]')
        self.assert_touch_target(control, 'case-choice:'+field+':'+choice)
        control.tap()
        self.assertEqual(self.progress()['jobs']['k3']['work']['conclusions'][field], choice)
        if control.is_visible():
            self.assertEqual(control.get_attribute('aria-pressed'), 'true')

    def source_facts(self):
        return self.game.locator('[data-case-source]').evaluate_all('''cards=>Object.fromEntries(cards.map(card=>[
            card.dataset.caseSource,Object.fromEntries([...card.querySelectorAll('dt')].map(term=>[
                term.textContent.trim(),term.nextElementSibling.textContent.trim()]))]))''')

    def test_new_k3_case_wrong_conclusions_partial_reload_dossier_and_single_original_reward(self):
        self.open_game(844, 390)
        finish_klara_order(self.game, 'k1')
        finish_klara_order(self.game, 'k2')
        action(self.game, 'accept:k3')
        self.assertEqual(self.progress()['jobs']['k3']['revision'], 3)
        before = self.ledger()
        dossier = self.open_dossier('k3')
        self.assertEqual(dossier.locator('[data-dossier-record]').count(), 0)
        self.assertFalse(self.progress()['jobs']['k3']['work']['sourcesRead'])
        self.assertEqual(self.ledger(), before)
        dossier.locator('[data-dossier-close]').tap()
        self.room('procedure')
        action(self.game, 'job:copies')
        self.game.wait_for_function('PalataQuestPrototype.snapshot().jobs.k3.work.sourcesRead===true')
        self.assertEqual(self.game.locator('.quest-workbench').get_attribute('data-work-kind'), 'caseCompare')
        self.assertEqual(self.game.locator('[data-case-source]').count(), 3)
        facts = self.source_facts()
        self.assertEqual(facts['source-1']['Палата'], facts['source-2']['Палата'])
        self.assertNotEqual(facts['source-2']['Палата'], facts['source-3']['Палата'])
        self.assertEqual(facts['source-2']['Факт'], facts['source-3']['Факт'])
        self.assertNotEqual(facts['source-1']['План'], facts['source-2']['Факт'])
        self.assertEqual(facts['source-2']['Підпис'], 'Нерозбірливо')
        self.notes.append({'renderedSourceFacts': facts})
        # A mistaken answer stays on that line. Correcting it reveals the
        # next pair of facts, without recording an answer for the player.
        self.assertIn('бирку Б-17', self.game.locator('.case-task').inner_text())
        self.assertEqual(self.game.locator('[data-route-tray]').count(), 0)
        self.choice('room', 'matches')
        self.assertIn('Номер палати', self.game.locator('.case-correction').inner_text())
        self.assertEqual(self.game.locator('.case-actions').get_attribute('data-case-field'), 'room')
        self.choice('room', 'differs')
        self.assertEqual(self.game.locator('.case-actions').get_attribute('data-case-field'), 'time')
        self.assertEqual(self.game.locator('dd.case-compare').all_text_contents(), [
            facts['source-1']['План'], facts['source-2']['Факт'], facts['source-3']['Факт']])
        self.assertEqual(self.progress()['jobs']['k3']['work']['conclusions'], {'room': 'differs'})
        self.choice('time', 'error')
        self.assertEqual(self.game.locator('[data-route-tray]').count(), 0)
        partial = self.progress()['jobs']['k3']
        self.assertTrue(self.game.locator('.quest-workbench').is_visible())
        self.assertNotIn('copies', self.progress()['cargo'])
        feedback = self.game.locator('.workbench-status').inner_text()
        self.assertRegex(feedback, 'час за планом')
        self.notes.append({'wrongConclusionFeedback': feedback})
        self.capture('wrong-conclusion-preserved')
        self.reload_home()
        self.assertEqual(self.progress()['jobs']['k3'], partial)
        dossier = self.open_dossier('k3')
        self.assertGreaterEqual(dossier.locator('[data-dossier-record]').count(), 4)
        reading = self.ledger()
        record = dossier.locator('[data-dossier-record]').filter(has_text='Направлення').first
        self.assert_touch_target(record, 'dossier-source-direction')
        record.tap()
        copy = dossier.locator('[data-dossier-note]')
        self.assertIn(facts['source-1']['План'], copy.inner_text())
        self.assertIn('План', copy.inner_text())
        self.assertEqual(self.ledger(), reading)
        self.assertEqual(dossier.locator('[data-work-op],[data-action],[data-choice]').count(), 0)
        self.no_overflow(dossier)
        self.capture('sources-readable-after-reload')
        target = dossier.locator('[data-dossier-map]')
        self.assert_touch_target(target, 'dossier-map-view-only')
        target.tap()
        self.plan()
        self.assert_target_exposed_without_test_scroll('procedure')
        self.assertEqual(self.ledger(), reading)
        self.room('procedure')
        action(self.game, 'job:copies')
        self.assertEqual(self.progress()['jobs']['k3'], partial)
        self.assertEqual(self.game.locator('[data-case-choice="error"]').get_attribute('aria-pressed'), 'true')
        self.assertIn('час за планом', self.game.locator('.case-correction').inner_text())
        self.choice('time', 'matchesActual')
        self.assertEqual(self.game.locator('.case-actions').get_attribute('data-case-field'), 'author')
        self.assertEqual(self.game.locator('dd.case-compare').all_text_contents(), [
            facts['source-2']['Підпис'], facts['source-3']['Підпис']])
        self.choice('author', 'clara')
        self.assertIn('підпис', self.game.locator('.case-correction').inner_text())
        self.assertEqual(self.game.locator('[data-route-tray]').count(), 0)
        self.choice('author', 'unknown')
        self.assertEqual(self.game.locator('[data-route-tray]').count(), 2)
        self.assertEqual(self.game.locator('.case-amendment span').all_text_contents(), ['406', '09:25', 'Нерозбірливо'])
        self.assertEqual(self.game.locator('.case-amendment del').all_text_contents(), ['407', '', 'Клара'])
        before_tray = self.ledger()
        self.game.locator('[data-route-tray="407"]').tap()
        self.assertIn('407 є лише в журналі', self.game.locator('.workbench-status').inner_text())
        self.assertEqual(self.ledger(), before_tray)
        operate(self.game, 'submit')
        self.assertTrue(self.progress()['jobs']['k3']['done']['copies'])
        self.assertIn('copies', self.progress()['cargo'])
        self.assertEqual(self.game.evaluate('({exp:stats.exp,silver:stats.silver})'), {'exp': before['exp'], 'silver': before['silver']})
        self.room('nurse')
        action(self.game, 'claim:k3')
        expected = {'exp': before['exp']+15, 'silver': before['silver']+8}
        self.assertEqual(self.game.evaluate('({exp:stats.exp,silver:stats.silver})'), expected)
        self.assertEqual(self.progress()['jobs']['k3']['count'], 1)
        self.assertFalse(self.progress()['jobs']['k3']['active'])
        self.assertNotIn('copies', self.progress()['cargo'])
        dossier = self.open_dossier('k3')
        self.assertIn('ПОРУЧЕНИЕ СДАНО', dossier.inner_text())
        result = dossier.locator('[data-dossier-record="result:copies"]')
        self.assertEqual(result.count(), 1)
        result.tap()
        qualified = dossier.locator('[data-dossier-note="result:copies"]').inner_text()
        self.assertIn('Хто зробив перев’язку, невідомо', qualified)
        self.assertIn('записано правильно', qualified)
        self.assertEqual(dossier.locator('[data-dossier-map]').count(), 0)
        self.capture('qualified-result-after-payout')
        dossier.locator('[data-dossier-close]').tap()
        self.reload_home()
        self.assertEqual(self.game.evaluate('({exp:stats.exp,silver:stats.silver})'), expected)
        self.assertEqual(self.progress()['jobs']['k3']['count'], 1)
        self.room('nurse')
        topics = klara_jobs(self.game)
        self.assertEqual(topics.locator('[data-action]').count(), 0)
        self.capture('nonrepeat-reload-no-extra-reward')

    def test_cta_contrast_and_case_source_reference_remain_view_only(self):
        self.open_game(640, 320)
        finish_klara_order(self.game, 'k1')
        finish_klara_order(self.game, 'k2')
        action(self.game, 'accept:k3')
        dossier = self.open_dossier('k3')
        target = dossier.locator('[data-dossier-map]')
        self.assert_touch_target(target, 'final-dossier-map-contrast')
        get_contrast = r"""e=>{
            const css=getComputedStyle(e),rgb=value=>value.match(/[\d.]+/g).slice(0,3).map(Number),
                luminance=value=>rgb(value).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4})
                    .reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0),
                foreground=luminance(css.color),background=luminance(css.backgroundColor);
            return{color:css.color,backgroundColor:css.backgroundColor,backgroundImage:css.backgroundImage,
                contrast:(Math.max(foreground,background)+.05)/(Math.min(foreground,background)+.05)};
        }"""
        style = target.evaluate(get_contrast)
        self.notes.append({'finalCtaStyle': style})
        self.assertEqual(style['backgroundImage'], 'none')
        self.assertGreaterEqual(style['contrast'], 4.5)
        self.capture('final-640-cta-readable')
        before = self.progress()
        economic = self.ledger()
        target.tap()
        self.plan()
        self.assert_target_exposed_without_test_scroll('procedure')
        self.assertEqual(self.progress(), before)
        self.assertEqual(self.ledger(), economic)
        self.room('procedure')
        action(self.game, 'job:copies')
        self.game.wait_for_function('PalataQuestPrototype.snapshot().jobs.k3.work.sourcesRead===true')
        before = self.progress()
        economic = self.ledger()
        self.game.locator('#custom-toast-notification').wait_for(state='hidden')
        originals = self.game.get_by_role('button', name='Усі аркуші', exact=True)
        self.assert_touch_target(originals, 'case-originals')
        style = originals.evaluate(get_contrast)
        self.assertEqual(style['backgroundImage'], 'none')
        self.assertGreaterEqual(style['contrast'], 4.5)
        facts = self.source_facts()
        highlights = [facts[f'source-{n}']['Палата'] for n in range(1, 4)]
        self.assertEqual(self.game.locator('dd.case-compare').all_text_contents(), highlights)
        self.assertEqual(self.game.locator('[data-case-source] dd:visible').all_text_contents(), highlights)
        self.capture('case-evidence-by-verdict')
        originals.tap()
        self.assertEqual(self.game.locator('[data-case-source] dd:visible').count(), 12)
        self.assertFalse(self.game.locator('.case-actions').is_visible())
        self.assertEqual(self.progress(), before)
        self.assertEqual(self.ledger(), economic)
        self.capture('case-reference-is-navigation-only')
        back = self.game.get_by_role('button', name='До звірки', exact=True)
        self.assert_touch_target(back, 'case-return-from-source')
        back.focus()
        self.page.keyboard.press('Enter')
        self.assertTrue(originals.evaluate('button=>document.activeElement===button'))
        self.assertTrue(self.game.locator('.case-actions').is_visible())
        self.assertEqual(self.game.locator('[data-case-source] dd:visible').all_text_contents(), highlights)
        self.assertEqual(self.progress(), before)
        self.assertEqual(self.ledger(), economic)

        # At 640×320 the task, evidence and available decisions should be
        # visible together on each step, with no automatic scrolling.
        for field, choice, expected in [
            ('room', 'differs', highlights),
            ('time', 'matchesActual', [facts['source-1']['План'], facts['source-2']['Факт'], facts['source-3']['Факт']]),
            ('author', 'unknown', [facts['source-2']['Підпис'], facts['source-3']['Підпис']]),
            ('filing', None, []),
        ]:
            self.assertEqual(self.game.locator('[data-case-source] dd:visible').all_text_contents(), expected)
            self.assertTrue(self.game.locator('.workbench-scroll').evaluate(
                'e=>e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1'))
            self.capture('case-' + field)
            if choice:
                self.choice(field, choice)
        for ward in ('406', '407'):
            self.assert_touch_target(self.game.locator(f'[data-route-tray="{ward}"]'), 'case-tray:'+ward)

    def test_dossier_reading_selection_back_context_and_close_are_native_view_only(self):
        for width, height in [(640, 320), (844, 390)]:
            with self.subTest(viewport=(width, height)):
                self.open_game(width, height)
                self.room('nurse')
                action(self.game, 'accept:k1')
                self.room('procedure')
                action(self.game, 'job:tag')
                operate(self.game, 'inspect', 'pack-1')
                self.close_workbench()
                dossier = self.open_dossier('k1')
                self.assertEqual(dossier.locator('[data-dossier-record]').count(), 2)
                before = self.progress()
                economic = self.ledger()
                for note in ['pack-1', 'request', 'pack-1']:
                    control = dossier.locator(f'[data-dossier-record="{note}"]')
                    self.assert_touch_target(control, 'dossier-copy-selector:'+note)
                    control.tap()
                    copy = dossier.locator(f'[data-dossier-note="{note}"]')
                    self.assertTrue(copy.is_visible())
                    self.assertEqual(control.get_attribute('aria-pressed'), 'true')
                    self.assertEqual(self.progress(), before)
                    self.assertEqual(self.ledger(), economic)
                    self.assert_readable_font(copy.locator('p').first, 14, 'dossier-source-provenance')
                self.no_overflow(dossier)
                self.capture('copied-marking-readable')
                back = dossier.locator('[data-dossier-back]')
                back.tap()
                self.assertTrue(dossier.is_hidden())
                self.game.wait_for_function('document.activeElement?.dataset.openDossier==="k1"')
                self.assertTrue(self.game.locator('[data-quest-tab="nurse"]').get_attribute('aria-pressed') == 'true')
                self.assertEqual(self.ledger(), economic)
                self.game.locator('[data-open-dossier="k1"]').tap()
                dossier = self.game.locator('section[data-quest-dossier="k1"]')
                self.game.locator('[data-dossier-back]').focus()
                self.page.keyboard.press('Escape')
                self.assertTrue(dossier.is_hidden())
                self.assertTrue(self.game.locator('#tasks-modal').is_visible())
                self.game.locator('[data-open-dossier="k1"]').tap()
                self.game.locator('[data-dossier-close]').tap()
                self.assertTrue(self.game.locator('#tasks-modal').is_hidden())
                self.assertEqual(self.progress(), before)
                self.assertEqual(self.ledger(), economic)
                self.capture('back-and-close-preserve-context')


if __name__ == '__main__':
    unittest.main()
