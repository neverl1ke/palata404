"""Trade with the quartermaster from the live game and reload the saved profile."""
from pathlib import Path
import unittest

from playwright.sync_api import expect

from tests import quest_ui_support as ui
from tests import test_game


class QuartermasterTests(unittest.TestCase):
    setUpClass = classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass = classmethod(test_game.GameTests.tearDownClass.__func__)

    def setUp(self):
        self.errors = []
        self.dialogs = []
        self.context = self.browser.new_context(
            viewport={'width': 844, 'height': 390}, reduced_motion='reduce',
            is_mobile=True, has_touch=True,
        )
        self.context.route('https://**/*', lambda route: route.abort())
        self.page = self.context.new_page()
        self.page.on('pageerror', lambda error: self.errors.append(str(error)))
        self.page.on('dialog', self.dismiss_dialog)
        self.page.goto(self.url + 'play.html')
        self.game = self.ready()

    def tearDown(self):
        self.context.close()
        self.assertEqual([], self.errors)
        self.assertEqual([], self.dialogs, 'Trade should announce results in its own window')

    def dismiss_dialog(self, dialog):
        self.dialogs.append(dialog.message)
        dialog.dismiss()

    def expose_purchase_callback(self):
        source = (Path(__file__).resolve().parents[1] / 'quartermaster.js').read_text()
        probe = """
        (() => {
            const mount = window.PalataQuartermaster.mount;
            window.PalataQuartermaster = Object.freeze({mount(options) {
                window.purchaseQuartermasterForTest = options.purchase;
                return mount(options);
            }});
        })();
        """
        self.page.route('**/quartermaster.js?*', lambda route: route.fulfill(
            content_type='application/javascript', body=source + probe,
        ))
        self.page.reload()
        self.game = self.ready()

    def ready(self):
        self.page.wait_for_function('PalataProfileSession.state().status === "owner"')
        game = self.page.locator('#game-canvas').element_handle().content_frame()
        game.wait_for_function('window.PalataQuestPrototype && '
                               'document.querySelector(".hospital-hud")?.dataset.assetsReady === "true"')
        return game

    def show_map(self):
        if self.game.locator('#quest-location-screen').is_visible():
            self.game.locator('.quest-room-tools button').first.tap()
        elif self.game.locator('#map-modal').is_hidden():
            self.game.locator('#location-card-box').tap()
        expect(self.game.locator('#map-modal')).to_be_visible()

    def enter_room(self, room):
        self.show_map()
        self.game.locator(f'.quest-map-pin[data-room="{room}"]').tap()
        self.game.wait_for_function(
            'room => PalataQuestPrototype.snapshot().room === room && '
            '!document.getElementById("quest-location-screen").classList.contains("hidden")',
            arg=room,
        )

    def switch_mode(self, mode):
        self.show_map()
        self.game.locator('#map-modal .btn-close-map').tap()
        ui.switch_mode(self.game, touch=True)
        self.game.wait_for_function('mode => PalataQuestPrototype.snapshot().mode === mode', arg=mode)

    def snapshot(self):
        return self.game.evaluate('''() => {
            const quest = PalataQuestPrototype.snapshot();
            const medkitCount = effect => inventory
                .filter(item => item.category === 'meds' && item.effectType === effect)
                .reduce((sum, item) => sum + item.count, 0);
            return {
                room: quest.room, mode: quest.mode, collected: quest.collectorCount,
                collectedAt: quest.collectorAt, silver: stats.silver, pills: stats.pills,
                parts: stats.equipmentParts, smallKits: medkitCount('hp_10'),
                largeKits: medkitCount('hp_full')
            };
        }''')

    def open_stash(self):
        description = self.game.locator('[data-room-info-toggle]')
        if description.get_attribute('aria-expanded') == 'false':
            description.tap()
        self.game.locator('.scene-paper').get_by_role('button', name='Открыть инвентарь').tap()
        return self.game.locator('#inventory-modal')

    def apply_stash_equipment(self, stash, name, action):
        stash.get_by_role('button', name=name, exact=True).tap()
        control = self.game.locator('#item-info-modal #item-action-btn')
        expect(control).to_have_text(action)
        control.tap()
        expect(self.game.locator('#item-info-modal')).to_be_hidden()

    def resize_game(self, viewport):
        self.page.set_viewport_size(viewport)
        displayed_width = min(viewport['width'], viewport['height'] * 16 / 9)
        self.game.wait_for_function(
            """width => Math.abs(Number.parseFloat(
                document.documentElement.style.getPropertyValue('--touch-ui-width')
            ) - width) < 1""",
            arg=displayed_width,
        )

    def assert_docked_trade_layout(self, modal, painting, trigger):
        sheet = modal.locator('.quartermaster-sheet')
        original = self.page.viewport_size
        for viewport in ({'width': 568, 'height': 320}, {'width': 640, 'height': 320},
                         {'width': 736, 'height': 414}, original):
            with self.subTest(viewport=viewport):
                self.resize_game(viewport)
                expect(painting).to_be_visible()
                expect(painting).to_have_css('filter', 'none')
                expect(trigger).to_be_visible()
                expect(sheet).to_be_visible()
                expect(modal.locator('.quartermaster-portrait, img[src*="quartermaster-portrait"]')).to_have_count(0)
                # Measure in one frame while the outer game canvas settles after resizing.
                room, panel, tab_bounds = modal.evaluate("""modal => {
                    const rect = el => el.getBoundingClientRect().toJSON();
                    return [rect(document.querySelector('img.scene-painting[src*="quartermaster-trip-storeroom.webp"]')),
                            rect(modal.querySelector('.quartermaster-sheet')),
                            Array.from(modal.querySelectorAll('[role=tab]'), rect)];
                }""")
                # In the approved painting the merchant's face occupies x=26–33%, y=14–31%.
                self.assertGreater(panel['x'], room['x'] + room['width'] * .33)
                for axis, size in (('x', 'width'), ('y', 'height')):
                    self.assertGreaterEqual(panel[axis], room[axis] - 1)
                    self.assertLessEqual(panel[axis] + panel[size], room[axis] + room[size] + 1)

                tabs = modal.get_by_role('tab')
                expect(tabs).to_have_count(4)
                previous = None
                for name, bounds in zip(('Припаси', 'Бронежилети', 'Шоломи', 'Одяг'), tab_bounds, strict=True):
                    tab = modal.get_by_role('tab', name=name, exact=True)
                    expect(tab).to_have_attribute('title', name)
                    art = tab.locator('img')
                    art.evaluate('image => image.decode()')
                    expect(art).to_be_visible()
                    if previous:
                        self.assertAlmostEqual(previous['y'], bounds['y'], delta=1)
                        self.assertLessEqual(previous['x'] + previous['width'], bounds['x'] + 1)
                    previous = bounds

                modal.get_by_role('tab', name='Бронежилети').tap()
                rows = modal.locator('#quartermaster-catalog-armor .quartermaster-offer')
                expect(rows).to_have_count(2)
                for row in rows.all():
                    art = row.locator('.quartermaster-item-art')
                    art.evaluate('image => image.decode()')
                    for detail in (art, row.locator('.quartermaster-item-description'),
                                   row.locator('.quartermaster-item-origin')):
                        detail.scroll_into_view_if_needed()
                        expect(detail).to_be_in_viewport(ratio=.5)
                    expect(row.locator('.quartermaster-item-description')).to_contain_text('до броні')
                    self.assertTrue(row.locator('.quartermaster-item-origin').inner_text().strip())
                modal.get_by_role('tab', name='Припаси').tap()

    def test_trip_storeroom_trade_persists_and_keeps_patient_supplies(self):
        store_pin = '.quest-map-pin[data-room="quartermaster"]'
        character = 'button[data-quartermaster-character]'
        shop = '#quartermaster-modal'
        expect(self.game.locator(character)).to_have_count(0)
        self.show_map()
        expect(self.game.locator(store_pin)).to_have_count(0)
        self.assertEqual(self.snapshot()['room'], 'ward404')

        # Patient inspection now precedes the first Trip. It must not claim supplies.
        self.enter_room('collector')
        before_inspection = self.snapshot()
        self.game.locator('button[data-c1-direct="supplyNote"]').tap()
        cabinet = self.game.locator('[data-c1-inspection="supplyNote"]')
        expect(cabinet).to_have_attribute('data-c1-stage', '1')
        cabinet.locator('[data-choice="cabinet"]').tap()
        expect(cabinet).to_have_attribute('data-c1-stage', '2')
        cabinet.locator('[data-c1-close]').tap()
        self.assertTrue(self.game.evaluate('PalataQuestPrototype.snapshot().flags.reserveKnown'))
        self.assertEqual(self.snapshot(), before_inspection)

        self.switch_mode('trip')
        self.enter_room('quartermaster')
        toolbar = self.game.locator('[data-quartermaster-open]')
        trigger = self.game.locator(character)
        painting = self.game.locator('img.scene-painting[src*="quartermaster-trip-storeroom.webp"]')
        modal = self.game.locator(shop)
        expect(toolbar).to_be_visible()
        expect(trigger).to_be_visible()
        expect(trigger).to_have_css('background-color', 'rgba(0, 0, 0, 0)')
        expect(trigger).to_have_css('background-image', 'none')
        expect(painting).to_be_visible()
        painting.evaluate('image => image.decode()')
        initial = self.snapshot()
        self.assertEqual(initial['mode'], 'trip')

        close = modal.get_by_role('button', name='Закрити торгівлю')
        original_viewport = self.page.viewport_size
        self.resize_game({'width': 568, 'height': 320})
        toolbar.press('Enter')
        expect(close).to_be_focused()
        close.press('Escape')
        expect(toolbar).to_be_focused()
        self.resize_game(original_viewport)

        original_trigger = trigger.element_handle()
        trigger.tap()
        expect(modal).to_be_visible()
        expect(close).to_be_focused()
        self.assert_docked_trade_layout(modal, painting, trigger)
        self.assertEqual(self.snapshot(), initial)

        modal.locator('[data-quartermaster-buy="small-medkit"]').tap()
        after_kit = dict(initial, silver=initial['silver'] - 30, smallKits=initial['smallKits'] + 1)
        self.assertEqual(self.snapshot(), after_kit)

        modal.locator('[data-quartermaster-buy="equipment-part"]').tap()
        after_trade = dict(after_kit, silver=after_kit['silver'] - 60, parts=initial['parts'] + 1)
        self.assertEqual(self.snapshot(), after_trade)

        large = modal.locator('[data-quartermaster-buy="large-medkit"]')
        expect(large).to_have_attribute('aria-disabled', 'true')
        large.press('Enter')
        feedback = modal.locator('#quartermaster-feedback')
        expect(feedback).to_have_attribute('data-outcome', 'error')
        expect(feedback).to_contain_text('срібла')
        self.assertEqual(self.snapshot(), after_trade)

        # The pager at the bottom can retain its layout box but must not trap focus.
        list_scroll = modal.locator('.quartermaster-list-scroll')
        list_scroll.evaluate('el => el.scrollTo(0, el.scrollHeight)')
        expect(modal.locator('.quartermaster-more')).to_be_hidden()
        close.press('Shift+Tab')
        self.assertTrue(modal.evaluate('element => element.contains(document.activeElement)'))
        expect(modal.locator('[data-quartermaster-buy="equipment-part"]')).to_be_focused()
        self.page.keyboard.press('Tab')
        expect(close).to_be_focused()
        self.page.keyboard.press('Escape')
        expect(modal).to_be_hidden()
        self.assertFalse(original_trigger.evaluate('element => element.isConnected'))
        expect(trigger).to_be_focused()

        self.page.reload()
        self.game = self.ready()
        self.assertEqual(self.snapshot(), after_trade)
        self.enter_room('quartermaster')
        self.game.locator(character).tap()
        expect(self.game.locator(shop)).to_be_visible()
        self.page.keyboard.press('Escape')
        expect(self.game.locator(shop)).to_be_hidden()

        self.switch_mode('patient')
        self.assertEqual(self.snapshot(), dict(after_trade, room='A', mode='patient'))
        self.show_map()
        expect(self.game.locator(store_pin)).to_have_count(0)
        self.enter_room('collector')
        expect(self.game.locator('[data-quartermaster-open]')).to_have_count(0)
        expect(self.game.locator(character)).to_have_count(0)
        expect(self.game.locator(shop)).to_be_hidden()
        before_claim = self.snapshot()

        description = self.game.locator('[data-room-info-toggle]')
        if description.get_attribute('aria-expanded') == 'false':
            description.tap()
        self.game.locator('#quest-location-screen .scene-paper [data-action="collect"]').tap()
        after_claim = self.snapshot()
        self.assertGreater(after_claim['collectedAt'], before_claim['collectedAt'])
        self.assertEqual(after_claim, dict(
            before_claim, silver=before_claim['silver'] + 15, pills=before_claim['pills'] + 1,
            collected=before_claim['collected'] + 1, collectedAt=after_claim['collectedAt'],
        ))

        self.assertTrue(self.game.evaluate('PalataQuestPrototype.snapshot().flags.reserveKnown'))
        self.assertFalse(self.game.evaluate('Boolean(PalataQuestPrototype.snapshot().flags.tripHandle)'))
        expect(self.game.locator('button[data-c1-direct="supplyNote"]')).to_have_count(0)
        self.assertEqual(self.snapshot(), after_claim)


    def test_stock_armor_purchase_equips_real_protection_and_is_unique(self):
        self.switch_mode('trip')
        self.enter_room('quartermaster')

        def armor_state():
            return self.game.evaluate("""() => ({
                silver: stats.silver, protection: stats.armor,
                equipped: getEquippedItem('armor')?.name ?? null,
                appearance: paperDollState.combatLoadout.armor,
                inventory: Object.fromEntries(inventory.filter(item => item.category === 'armor')
                    .map(item => [item.name, [item.count, item.armorBonus]]))
            })""")

        starter, purchased = 'Бронежилет БР-1', 'Бронежилет БР-2'
        stash = self.open_stash()
        self.apply_stash_equipment(stash, starter, 'Надіти спорядження')
        self.assertEqual(armor_state()['protection'], 28)
        self.assertEqual(armor_state()['equipped'], starter)
        stash.locator('.btn-close-mini').tap()

        initial = armor_state()
        self.assertEqual(initial['appearance'], 'gear-br1')
        self.assertEqual(initial['equipped'], starter)
        self.assertEqual(initial['protection'], 28)
        self.assertEqual(initial['inventory'], {starter: [1, 28]})

        self.game.locator('[data-quartermaster-open]').tap()
        modal = self.game.locator('#quartermaster-modal')
        modal.get_by_role('tab', name='Бронежилети').tap()
        catalog = modal.locator('#quartermaster-catalog-armor')
        expect(catalog).to_be_visible()
        for level, price, protection in ((2, 100, 36), (3, 160, 46)):
            buy = self.game.locator(f'[data-quartermaster-buy="armor-br{level}"]')
            row = catalog.locator('li').filter(has=buy)
            expect(row).to_contain_text(f'+{protection} до броні')
            expect(row.locator('.quartermaster-price')).to_have_text(str(price))
            row.locator(f'img[src*="/armor/br{level}/thumbnail.webp"]').evaluate('image => image.decode()')
        expect(catalog.locator('[data-quartermaster-buy]')).to_have_count(2)
        expect(catalog.locator('[data-quartermaster-buy="armor-br5"]')).to_have_count(0)

        expensive = catalog.locator('[data-quartermaster-buy="armor-br3"]')
        expect(expensive).to_have_attribute('aria-disabled', 'true')
        expensive.press('Enter')
        expect(modal.locator('#quartermaster-feedback')).to_contain_text('Бракує срібла')
        self.assertEqual(armor_state(), initial)

        br2 = catalog.locator('[data-quartermaster-buy="armor-br2"]')
        br2.tap()
        after_buy = dict(initial, silver=initial['silver'] - 100,
                         inventory={**initial['inventory'], purchased: [1, 36]})
        self.assertEqual(armor_state(), after_buy)
        expect(br2).to_have_attribute('aria-label', f'Придбано · {purchased}')
        expect(br2).to_have_attribute('aria-disabled', 'true')
        br2.press('Enter')
        expect(modal.locator('#quartermaster-feedback')).to_contain_text('уже є в інвентарі')
        self.assertEqual(armor_state(), after_buy)
        self.page.keyboard.press('Escape')
        expect(modal).to_be_hidden()

        stash = self.open_stash()
        self.apply_stash_equipment(stash, purchased, 'Надіти спорядження')
        equipped = dict(after_buy, protection=36, equipped=purchased, appearance='gear-br2')
        self.assertEqual(armor_state(), equipped)

        self.page.reload()
        self.game = self.ready()
        self.assertEqual(armor_state(), equipped)
        self.enter_room('quartermaster')
        self.game.locator('[data-quartermaster-open]').tap()
        modal = self.game.locator('#quartermaster-modal')
        modal.get_by_role('tab', name='Бронежилети').tap()
        expect(modal.locator('[data-quartermaster-buy="armor-br2"]')).to_have_attribute(
            'aria-label', f'Придбано · {purchased}'
        )
        self.page.keyboard.press('Escape')
        expect(modal).to_be_hidden()
        stash = self.open_stash()
        self.apply_stash_equipment(stash, purchased, 'Зняти')
        removed = dict(after_buy, appearance=None, equipped=None, protection=0)
        self.assertEqual(armor_state(), removed)
        self.page.reload()
        self.game = self.ready()
        self.assertEqual(armor_state(), removed)


    def test_br5_purchase_is_denied_and_an_existing_vest_still_equips(self):
        self.expose_purchase_callback()
        self.switch_mode('trip')
        self.enter_room('quartermaster')
        # Test a legacy-format record, including enough silver to buy the former offer.
        self.game.evaluate("""() => {
            stats.silver = 500;
            inventory.push({name:'Бронежилет БР-5', category:'armor', icon:'shield', count:1, armorBonus:62});
            saveGameProgress();
        }""")
        self.page.reload()
        self.game = self.ready()
        self.enter_room('quartermaster')
        def state():
            return self.game.evaluate("""() => ({silver:stats.silver, armor:stats.armor,
                items:inventory.filter(item => item.category === 'armor'),
                equipped:getEquippedItem('armor')?.name ?? null,
                appearance:paperDollState.combatLoadout.armor})""")
        initial = state()
        self.assertEqual(initial['silver'], 500)
        self.assertEqual([item['name'] for item in initial['items']], ['Бронежилет БР-1', 'Бронежилет БР-5'])
        self.game.locator('[data-quartermaster-open]').tap()
        modal = self.game.locator('#quartermaster-modal')
        modal.get_by_role('tab', name='Бронежилети').tap()
        expect(modal.locator('[data-quartermaster-buy="armor-br5"]')).to_have_count(0)
        result = self.game.evaluate('purchaseQuartermasterForTest("armor-br5")')
        self.assertFalse(result['ok'])
        self.assertIn('I–III', result['message'])
        self.assertEqual(state(), initial)
        self.page.keyboard.press('Escape')
        expect(modal).to_be_hidden()

        stash = self.open_stash()
        self.apply_stash_equipment(stash, 'Бронежилет БР-5', 'Надіти спорядження')
        equipped = dict(initial, armor=62, equipped='Бронежилет БР-5', appearance='gear-br5')
        self.assertEqual(state(), equipped)
        self.page.reload()
        self.game = self.ready()
        self.assertEqual(state(), equipped)

    def test_sand_purchase_rolls_back_when_the_journal_cannot_be_written(self):
        self.switch_mode('trip')
        self.enter_room('quartermaster')
        self.game.locator('[data-quartermaster-open]').tap()
        modal = self.game.locator('#quartermaster-modal')
        modal.get_by_role('tab', name='Одяг').tap()
        buy = modal.locator('[data-quartermaster-buy="colorway-sand"]')
        self.game.evaluate("""() => {
            const original = Storage.prototype.setItem;
            Storage.prototype.setItem = function (key, value) {
                if (key === WEAPON_TRANSACTION_KEY) throw new Error('Journal unavailable');
                return original.call(this, key, value);
            };
            window.restoreJournalWrites = () => { Storage.prototype.setItem = original; };
        }""")
        before = self.game.evaluate('stats.silver')
        buy.tap()
        expect(modal.locator('#quartermaster-feedback')).to_contain_text('Не удалось сохранить')
        self.assertEqual(self.game.evaluate('stats.silver'), before)
        self.assertFalse(self.game.evaluate('PalataOutfitAccess.item("gear-sand-shirt").available'))
        self.game.evaluate('restoreJournalWrites()')

        buy.tap()
        expect(buy).to_have_attribute('aria-disabled', 'true')
        buy.press('Enter')
        expect(modal.locator('#quartermaster-feedback')).to_contain_text('вже доступна')
        self.page.reload()
        self.game = self.ready()
        self.assertEqual(self.game.evaluate('stats.silver'), before - 60)
        self.assertEqual(self.game.evaluate('stats.outfitAccess.unlocked'), ['sand'])

        # A failed script request must not turn a progression profile into a legacy one.
        self.page.route('**/outfit-access.js?*', lambda route: route.abort())
        self.page.reload()
        self.game = self.ready()
        self.assertFalse(self.game.evaluate('profileWritesAllowed()'))
        self.assertFalse(self.game.evaluate('saveGameProgress()'))
        self.page.unroute('**/outfit-access.js?*')
        self.page.reload()
        self.game = self.ready()
        self.assertEqual(self.game.evaluate('stats.outfitAccess.unlocked'), ['sand'])
        self.assertFalse(self.game.evaluate('PalataOutfitAccess.item("gear-burgundy-shirt").available'))

    def test_pending_collector_reward_cannot_overwrite_clothing_access(self):
        self.enter_room('collector')
        description = self.game.locator('[data-room-info-toggle]')
        if description.get_attribute('aria-expanded') == 'false':
            description.tap()
        before = self.game.evaluate("""() => {
            const original = Storage.prototype.setItem;
            const reward = 'palata404_floor10_reward:' + encodeURIComponent(raidArchiveOwnerId);
            window.blockedKey = 'palata404_stats';
            Storage.prototype.setItem = function (key, value) {
                if (key === window.blockedKey) throw new Error('Save unavailable');
                return original.call(this, key, value);
            };
            window.blockRewardWrites = () => { window.blockedKey = reward; };
            window.collectorRewardJournal = () => localStorage.getItem(reward);
            return stats.silver;
        }""")
        self.game.locator('.scene-paper [data-action="collect"]').tap()
        self.assertTrue(self.game.evaluate('collectorRewardJournal()'))
        self.assertEqual(self.game.evaluate('stats.silver'), before + 15)
        self.game.evaluate('blockRewardWrites()')

        self.game.locator('.scene-paper [data-action="issue:outfit"]').tap()
        expect(self.game.locator('#toast-message')).to_contain_text('попередньої нагороди')
        self.assertFalse(self.game.evaluate('PalataOutfitAccess.item("gear-slate-shirt").available'))
        self.switch_mode('trip')
        self.enter_room('quartermaster')
        self.game.locator('[data-quartermaster-open]').tap()
        modal = self.game.locator('#quartermaster-modal')
        modal.get_by_role('tab', name='Одяг').tap()
        modal.locator('[data-quartermaster-buy="colorway-sand"]').tap()
        expect(modal.locator('#quartermaster-feedback')).to_contain_text('попередньої нагороди')
        self.assertEqual(self.game.evaluate('stats.silver'), before + 15)
        self.assertFalse(self.game.evaluate('PalataOutfitAccess.item("gear-sand-shirt").available'))
        self.assertIsNone(self.game.evaluate('readWeaponTransaction()'))

        self.page.reload()
        self.game = self.ready()
        self.assertEqual(self.game.evaluate('stats.silver'), before + 15)
        self.assertEqual(self.game.evaluate('stats.outfitAccess.unlocked'), [])

    def test_helmet_section_preserves_free_fits_and_lists_sand_without_charging(self):
        self.assertTrue(self.game.evaluate('equipPaperDollItem("headwear", "gear-helmet-br3")'))
        self.page.reload()
        self.game = self.ready()
        self.assertEqual(self.game.evaluate('paperDollState.patientLoadout.headwear'), 'gear-helmet-br3')
        self.assertEqual(self.game.evaluate('stats.armor'), 0)
        self.switch_mode('trip')
        self.enter_room('quartermaster')

        def equipment_state():
            return self.game.evaluate("""() => ({
                silver:stats.silver, protection:stats.armor,
                equipped:getEquippedItem('helmet')?.name ?? null,
                combat:paperDollState.combatLoadout.headwear,
                patient:paperDollState.patientLoadout.headwear,
                helmets:Object.fromEntries(inventory.filter(item => item.category === 'helmet')
                    .map(item => [item.name, [item.count,item.armorBonus]]))
            })""")

        self.assertTrue(self.game.evaluate('equipPaperDollItem("headwear", "gear-helmet-br6")'))
        initial = equipment_state()
        self.assertEqual(initial['combat'], 'gear-helmet-br6')
        self.assertEqual(initial['patient'], 'gear-helmet-br3')
        self.assertIsNone(initial['equipped'])
        self.assertEqual(initial['protection'], 0)
        starter = 'Побитий шолом санітара'
        self.assertEqual(initial['helmets'], {starter: [1, 12]})

        self.game.locator('[data-quartermaster-open]').tap()
        modal = self.game.locator('#quartermaster-modal')
        tabs = modal.get_by_role('tablist')
        for index, label in enumerate(('Припаси', 'Бронежилети', 'Шоломи', 'Одяг')):
            expect(tabs.get_by_role('tab').nth(index)).to_have_accessible_name(label)
        tabs.get_by_role('tab', name='Одяг').tap()
        clothes = modal.locator('#quartermaster-catalog-clothing')
        expect(clothes).to_be_visible()
        expect(clothes.locator('[data-quartermaster-buy]')).to_have_count(1)
        expect(clothes.locator('[data-quartermaster-buy="colorway-sand"] .quartermaster-price')).to_have_text('60')
        self.assertEqual(equipment_state(), initial)

        tabs.get_by_role('tab', name='Шоломи').tap()
        helmets = modal.locator('#quartermaster-catalog-helmets')
        expect(helmets).to_be_visible()
        expect(helmets.locator('.quartermaster-price')).to_have_text(['65'])
        expect(helmets.locator('.quartermaster-item-description')).to_have_text(['+16 до броні'])
        expect(helmets.locator('img[src*="/helmets/br"]')).to_have_count(1)
        expect(helmets.locator('[data-quartermaster-buy="helmet-br6"]')).to_have_count(0)
        buy = helmets.locator('[data-quartermaster-buy="helmet-br3"]')
        buy.tap()
        purchased = 'Шолом БР-3'
        bought = dict(initial, silver=initial['silver'] - 65, helmets={**initial['helmets'], purchased: [1, 16]})
        self.assertEqual(equipment_state(), bought)
        expect(buy).to_have_attribute('aria-disabled', 'true')
        buy.press('Enter')
        expect(modal.locator('#quartermaster-feedback')).to_contain_text('уже є в інвентарі')
        self.assertEqual(equipment_state(), bought)
        self.page.keyboard.press('Escape')
        expect(modal).to_be_hidden()

        stash = self.open_stash()
        self.apply_stash_equipment(stash, starter, 'Надіти спорядження')
        self.assertEqual(equipment_state(), dict(bought, protection=12, equipped=starter, combat='gear-helmet'))
        self.apply_stash_equipment(stash, purchased, 'Надіти спорядження')
        equipped = dict(bought, protection=16, equipped=purchased, combat='gear-helmet-br3')
        self.assertEqual(equipment_state(), equipped)
        self.page.reload()
        self.game = self.ready()
        self.assertEqual(equipment_state(), equipped)


if __name__ == '__main__':
    unittest.main()
