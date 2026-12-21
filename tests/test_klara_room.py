"""Klara's Patient scene, callsign and first assignment through play.html."""
import re
import unittest

from playwright.sync_api import expect

from tests import test_first_latch, test_game
from tests.quest_ui_support import STAFF_DIALOGUE


class KlaraRoomTests(unittest.TestCase):
    setUpClass = classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass = classmethod(test_game.GameTests.tearDownClass.__func__)
    open_game = test_first_latch.FirstLatchTests.open_game
    ready = test_first_latch.FirstLatchTests.ready

    def reload(self):
        self.page.reload(wait_until='domcontentloaded')
        self.ready()

    def talk(self, memory=''):
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().klara'), memory)
        self.game.locator('#location-card-box').click()
        self.game.locator('.quest-map-pin[data-room="nurse"]').click()
        self.game.locator('[data-klara-talk]').click()
        dialogue = self.game.locator('#klara-dialogue[open]')
        expect(dialogue).to_have_attribute('data-beat', memory or 'intro')
        return dialogue

    def read_order(self, dialogue):
        dialogue.locator('[data-klara-next="offer"]').click()
        dialogue.locator('[data-klara-take]').click()
        dialogue.locator('[data-klara-unfold]').click()
        expect(dialogue).to_have_attribute('data-beat', 'read')

    def check_room(self, touch):
        self.open_game(touch)

        def activate(selector):
            button = self.game.locator(selector)
            (button.tap if touch else button.click)()

        activate('#location-card-box')
        activate('.quest-map-pin[data-room="nurse"]')
        scene = self.game.locator('.painted-room.mode-patient[data-scene-room="nurse"]')
        npc = scene.locator('.quest-npc-nurse.quest-npc-patient')
        paper = self.game.locator('#quest-location-screen .scene-paper')
        expect(npc).to_be_visible()
        expect(paper).to_be_hidden()
        expect(scene.locator('[data-action],.painted-prop,.painted-target')).to_have_count(0)
        expect(scene.locator('[data-klara-talk]')).to_be_visible()
        seat = scene.locator('[data-klara-seat]')
        expect(seat).to_be_visible()
        expect(seat).to_have_accessible_name('Сісти за стіл і поговорити з Кларою')
        dialogue = self.game.locator('#klara-dialogue[open]')
        if not touch:
            seat.hover()
            self.game.wait_for_function("() => getComputedStyle(document.querySelector('[data-klara-seat]'), '::before').opacity === '1'", timeout=2500)
        expect(dialogue).to_have_count(0)
        activate('[data-room-info-toggle]')
        expect(paper).to_be_visible()
        expect(paper).to_have_attribute('data-paper-position', 'ready')
        npc.evaluate('img => img.decode()')
        room, sprite, sheet = scene.bounding_box(), npc.bounding_box(), paper.bounding_box()
        chair = seat.bounding_box()
        self.assertGreaterEqual(min(chair['width'], chair['height']), 44)
        self.assertLessEqual(sheet['x'] + sheet['width'], chair['x'])
        # The 2:3 Sprite_Normal.png has transparent margins beyond x=21–76%.
        height = min(sprite['height'], sprite['width'] * 1.5)
        center = sprite['x'] + sprite['width'] / 2
        self.assertAlmostEqual(height / room['height'], .72, delta=.01)
        # Leave the clock above the cap and a strip of floor under the shoes.
        top = (sprite['y'] - room['y']) / room['height']
        self.assertGreaterEqual(top, .25)
        self.assertLessEqual(top + height / room['height'], .98)
        self.assertAlmostEqual((center - room['x']) / room['width'], .5, delta=.03)
        left = center - height * 2 / 3 * .29
        right = center + height * 2 / 3 * .26
        self.assertTrue(sheet['x'] >= right or sheet['x'] + sheet['width'] <= left,
                        (sheet, left, right))

        for selector in ('.medpoint-cast', '.medpoint-contact', '.medpoint-light'):
            effect = scene.locator(selector)
            expect(effect).to_be_attached()
            self.assertTrue(effect.evaluate("""el => [null, '::before', '::after'].every(
                part => getComputedStyle(el, part).pointerEvents === 'none')"""), selector)
        projections = scene.locator('.medpoint-cast').evaluate("""el =>
            ['::before', '::after'].map(part => {
                const style = getComputedStyle(el, part);
                return style.maskImage.includes('Sprite_Normal.png') ? style.transform : 'none';
            })""")
        self.assertNotIn('none', projections)
        self.assertNotEqual(*projections)
        light = scene.locator('.medpoint-light')
        animated = """el => [null, '::before', '::after'].some(
            part => getComputedStyle(el, part).animationName !== 'none')"""
        self.assertFalse(light.evaluate(animated))  # open_game starts with reduced motion
        # The chair remains usable while the room card is open.
        activate('[data-klara-seat]')
        expect(dialogue).to_have_attribute('data-beat', 'intro')
        expect(dialogue.locator('.kl-view')).to_have_attribute('data-shot', 'quiet')
        self.assertFalse(scene.evaluate(animated))
        activate('[data-klara-close]')
        expect(dialogue).to_have_count(0)
        expect(seat).to_be_focused()
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().klara'), '')
        self.page.emulate_media(reduced_motion='no-preference')
        self.assertTrue(light.evaluate(animated))

        activate('[data-room-info-toggle]')
        expect(paper).to_be_hidden()
        activate('[data-klara-talk]')
        expect(dialogue).to_have_attribute('data-beat', 'intro')
        self.assertTrue(scene.evaluate(animated))
        expect(dialogue.locator('.kl-view')).to_have_attribute('data-shot', 'quiet')
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().klara'), '')
        # Both Klara's lines and the player's answers precede the revelation.
        spoilers = re.compile(r'Крук|Круче|вою[вює]|війн|військ|майже все життя|звільнити', re.I)
        for beat in ('again', 'call', 'file', 'offer'):
            expect(dialogue).not_to_contain_text(spoilers)
            activate(f'[data-klara-next="{beat}"]')
            expect(dialogue).to_have_attribute('data-beat', beat)
        expect(dialogue).not_to_contain_text(spoilers)
        # Take the actual prop in her hand, independent of the text alternative.
        activate('[data-klara-take]')
        expect(dialogue).to_have_attribute('data-beat', 'folded')
        expect(dialogue).not_to_contain_text(spoilers)
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().klara'), 'met')
        activate('[data-klara-unfold]')
        expect(dialogue).to_contain_text('Звільнити з військової служби')
        expect(dialogue).to_contain_text('за станом здоров’я')
        expect(dialogue).to_contain_text('3-тя рота')
        order = dialogue.locator('.kl-order')
        expect(order).not_to_contain_text('404')
        expect(order.locator('.kl-stub')).to_contain_text('Особова справа № 17')
        seal = order.locator('.kl-seal')
        expect(seal).to_be_visible()
        expect(seal.locator('b')).to_have_text('ВАРТА')
        expect(seal.locator('span')).to_have_text(order.locator('.kl-division span b').inner_text())
        board = dialogue.locator('.kl-board')
        expect(board).to_contain_text('Висновок ВЛК')
        expect(board).to_contain_text('Наслідки контузії. Ретроградна амнезія.')
        expect(board).to_contain_text('Непридатність до військової служби.')
        expect(board).to_contain_text('Направити на реабілітацію.')
        # The photo is the player's avatar. Its layers must not replace the HUD's.
        photo = dialogue.locator('.kl-photo .character-paperdoll')
        photo.evaluate('host => host.paperDollReady')
        portrait = photo.locator('#kl-order-layer-body')
        expect(portrait).to_be_visible()
        self.assertEqual(portrait.get_attribute('src'), self.game.locator('#hud-layer-body').get_attribute('src'))
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().klara'), 'seen')
        field = dialogue.locator('input[data-klara-callsign]')
        expect(field).to_have_value('')
        player = self.game.locator('#player-name')
        original = player.text_content()
        field.press('Enter')
        expect(field).to_have_attribute('aria-invalid', 'true')
        field.fill('   ')
        field.press('Enter')
        expect(dialogue).to_have_attribute('data-beat', 'read')
        expect(field).to_have_attribute('aria-invalid', 'true')
        expect(dialogue.locator('[data-klara-return]')).to_be_hidden()
        expect(player).to_have_text(original)

        activate('[data-klara-callsign]')
        if touch:
            # Approximate the outer viewport shrinking under a landscape keyboard.
            self.page.evaluate("""() => {
                Object.defineProperty(visualViewport, 'height', {configurable: true, value: 125});
                visualViewport.dispatchEvent(new Event('resize'));
            }""")
            try:
                for part in (field, dialogue.locator('[data-klara-save]')):
                    bounds = part.bounding_box()
                    self.assertGreaterEqual(bounds['y'], 0)
                    self.assertLessEqual(bounds['y'] + bounds['height'], 125)
            finally:
                self.page.evaluate("""() => {
                    delete visualViewport.height;
                    visualViewport.dispatchEvent(new Event('resize'));
                }""")
        field.fill('Сивий')
        field.press('End')
        field.press('Space')
        self.page.keyboard.insert_text('Яструб')
        expect(field).to_have_value('Сивий Яструб')
        if touch:
            activate('[data-klara-save]')
        else:
            field.press('Enter')
        expect(player).to_have_text('Сивий Яструб')
        expect(field).to_have_value('Сивий Яструб')
        expect(field).not_to_be_editable()
        signature = dialogue.locator('[data-klara-zoom]').bounding_box()
        findings = board.bounding_box()
        self.assertLess(findings['y'] + findings['height'], signature['y'])
        self.assertLess(signature['y'] + signature['height'], dialogue.locator('.kl-cert').bounding_box()['y'])
        activate('[data-klara-zoom]')
        expect(dialogue.locator('[data-klara-zoom]')).to_have_attribute('aria-pressed', 'true')
        activate('[data-klara-zoom]')
        activate('[data-klara-return]')
        expect(dialogue).to_have_attribute('data-beat', 'return')
        expect(dialogue).to_contain_text('Сивий Яструб')
        expect(dialogue).to_contain_text('майже все життя')
        activate('[data-klara-next="where"]')
        activate('[data-klara-next="stay"]')
        expect(dialogue.locator('.kl-line')).to_contain_text('допоможеш мені?')
        expect(dialogue.locator('[data-klara-jobs]')).to_have_text('Так, допоможу. Що потрібно?')
        expect(dialogue.locator('[data-klara-next="leave"]')).to_be_visible()
        activate('[data-klara-jobs]')
        expect(dialogue.locator('.kl-line')).not_to_contain_text(re.compile('допоможеш', re.I))
        expect(dialogue.locator('.kl-line')).to_contain_text('металеві контейнери')
        expect(dialogue.locator('.kl-line')).to_contain_text('406-ї')
        expect(dialogue.locator('[data-action="accept:k1"]')).to_have_text('Що принести на пост?')
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().jobs'), {})
        activate('button[data-action="accept:k1"]')
        expect(self.game.locator(STAFF_DIALOGUE)).to_be_visible()
        activate(STAFF_DIALOGUE + ' [data-dialogue-confirm]')
        activate(STAFF_DIALOGUE + ' [data-dialogue-close]')
        self.assertTrue(self.game.evaluate('PalataQuestPrototype.snapshot().jobs.k1.active'))

        expect(scene.locator('[data-klara-talk]')).to_be_focused()
        # Reopening the extract after a change of appearance must take a fresh photo.
        self.game.evaluate("""female => {
            setGender(female ? 'female' : 'male');
            equipPaperDollItem('upperBody', 'patient-pajama-top');
            equipPaperDollItem('face', female ? 'face-female-new-almond-eyes' : 'face-male-new-neutral');
            equipPaperDollItem('hair', female ? 'hair-female-braids' : 'hair-textured-short');
            if (!female) equipPaperDollItem('beard', 'beard-01');
        }""", touch)
        activate('[data-klara-seat]')
        expect(dialogue).to_have_attribute('data-beat', 'seen')
        expect(dialogue).to_contain_text('Сивий Яструб')
        expect(dialogue.locator('.kl-line')).to_contain_text('Я запам’ятала')
        expect(dialogue).not_to_contain_text('Так, допоможу. Що потрібно?')
        activate('[data-klara-next="offer"]')
        activate('[data-klara-take]')
        activate('[data-klara-unfold]')
        layers = photo.evaluate("""async host => {
            const hud = document.getElementById('hud-portrait');
            await Promise.all([host.paperDollReady, hud.paperDollReady]);
            return [...host.querySelectorAll('.char-layer:not(.hidden)')].map(img => {
                const key = img.id.replace('kl-order-', '');
                const original = document.getElementById('hud-' + key);
                return img.naturalWidth && original?.src === img.src ? key : null;
            });
        }""")
        self.assertNotIn(None, layers)
        for key in ('layer-body', 'layer-face', 'layer-hair', 'layer-upper-body'):
            self.assertTrue(any(layer.startswith(key) for layer in layers), layers)
        self.assertEqual(any(layer.startswith('layer-beard') for layer in layers), not touch)
        # Show down to the chest, including the collar of the chosen shirt.
        self.assertTrue(photo.evaluate('host => host.parentNode.clientHeight > host.clientHeight * .23'))
        expect(field).to_have_value('Сивий Яструб')
        expect(field).not_to_be_editable()
        expect(dialogue.locator('[data-klara-return]')).to_be_visible()
        activate('[data-klara-callsign]')
        expect(field).to_be_editable()
        expect(dialogue.locator('[data-klara-save]')).to_be_visible()
        field.fill('Ш' * 20)
        activate('[data-klara-save]')
        expect(field).to_have_value('Ш' * 20)
        self.assertTrue(field.evaluate('el => el.scrollWidth <= el.clientWidth + 1'))
        activate('[data-klara-close]')
        expect(dialogue).to_have_count(0)
        self.reload()
        dialogue = self.talk('seen')
        expect(dialogue.locator('.kl-line')).not_to_contain_text('запам’ятала')
        next_greeting = dialogue.locator('.kl-line').inner_text()
        activate('[data-klara-close]')
        activate('[data-klara-seat]')
        expect(dialogue.locator('.kl-line')).not_to_have_text(next_greeting)
        expect(dialogue.locator('.kl-line')).not_to_contain_text('запам’ятала')

    def test_reload_before_and_after_reading(self):
        self.open_game()
        dialogue = self.talk()
        dialogue.locator('[data-klara-next="call"]').click()
        dialogue.locator('[data-klara-next="file"]').click()
        dialogue.locator('[data-klara-next="offer"]').click()
        dialogue.locator('[data-klara-take]').click()
        self.reload()
        dialogue = self.talk('met')
        expect(dialogue.locator('.kl-line')).to_contain_text('допоможеш мені?')
        expect(dialogue.locator('[data-klara-jobs]')).to_have_text('Так, допоможу. Що потрібно?')
        dialogue.locator('[data-klara-next="file"]').click()
        self.read_order(dialogue)
        # A saved 'seen' without a callsign also occurs on older profiles.
        self.reload()
        dialogue = self.talk('seen')
        self.read_order(dialogue)
        field = dialogue.locator('input[data-klara-callsign]')
        expect(field).to_have_value('')
        field.fill('Сивий Яструб')
        dialogue.locator('[data-klara-save]').click()
        expect(self.game.locator('#player-name')).to_have_text('Сивий Яструб')
        self.reload()
        expect(self.game.locator('#player-name')).to_have_text('Сивий Яструб')
        dialogue = self.talk('seen')
        expect(dialogue).to_contain_text('Сивий Яструб')
        expect(dialogue.locator('.kl-line')).to_contain_text('допоможеш мені?')
        dialogue.locator('[data-klara-next="leave"]').click()
        expect(dialogue).to_have_count(0)
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().jobs'), {})
        self.game.locator('[data-klara-seat]').click()
        expect(dialogue.locator('[data-klara-jobs]')).to_have_text('Так, допоможу. Що потрібно?')
        self.read_order(dialogue)
        expect(dialogue.locator('[data-klara-callsign]')).to_have_value('Сивий Яструб')
        dialogue.locator('[data-klara-return]').click()
        expect(dialogue).to_have_attribute('data-beat', 'seen')
        self.page.keyboard.press('Escape')
        expect(self.game.locator('#klara-dialogue')).to_have_count(0)
        # This time the conversation was opened by sitting at the desk.
        expect(self.game.locator('[data-klara-seat]')).to_be_focused()
        self.assertEqual(self.game.evaluate('PalataQuestPrototype.snapshot().jobs'), {})

    def test_previous_nickname_and_failed_write_then_literal_text(self):
        self.open_game()
        self.game.locator('[onclick="openSettings()"]:visible').click()
        self.page.once('dialog', lambda prompt: prompt.accept('Обрій'))
        self.game.locator('[onclick="changeNickname()"]').click()
        player = self.game.locator('#player-name')
        expect(player).to_have_text('Обрій')
        dialogue = self.talk()
        dialogue.locator('[data-klara-next="call"]').click()
        dialogue.locator('[data-klara-next="file"]').click()
        self.read_order(dialogue)
        field = dialogue.locator('input[data-klara-callsign]')
        expect(field).to_have_value('Обрій')
        field.fill('Нове ім’я')
        restore = self.game.evaluate_handle("""() => {
            const write = Storage.prototype.setItem;
            Storage.prototype.setItem = function (key, value) {
                if (key === 'palata404_nickname') throw new DOMException('Full', 'QuotaExceededError');
                return write.call(this, key, value);
            };
            return () => { Storage.prototype.setItem = write; };
        }""")
        try:
            dialogue.locator('[data-klara-save]').click()
            expect(field).to_have_value('Нове ім’я')
            expect(dialogue).to_contain_text('Не вдалося зберегти')
            expect(player).to_have_text('Обрій')
            self.assertEqual(self.game.evaluate("localStorage.getItem('palata404_nickname')"), 'Обрій')
        finally:
            restore.evaluate('undo => undo()')
            restore.dispose()

        literal = '<b>Сич</b>'
        field.fill(literal)
        field.press('Enter')
        expect(player).to_have_text(literal)
        expect(player.locator('b')).to_have_count(0)
        expect(field).to_have_value(literal)
        dialogue.locator('[data-klara-return]').click()
        expect(dialogue).to_contain_text(literal)
        self.reload()
        expect(self.game.locator('#player-name')).to_have_text(literal)

    def test_desktop(self):
        self.check_room(touch=False)

    def test_touch(self):
        self.check_room(touch=True)
