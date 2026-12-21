"""Real UI consequences: partial work, world records, repeat orders and recovery.

Only explicitly named compatibility cases seed a previous persisted save.
Every other quest state is reached through actual game controls.
"""
from pathlib import Path
import copy
import hashlib
import json
import subprocess
import unittest

from tests import test_game
from tests import test_quest_workbenches as previous
from tests import quest_ui_support as ui


class QuestWorldTests(unittest.TestCase):
    setUpClass=classmethod(test_game.GameTests.setUpClass.__func__)
    tearDownClass=classmethod(test_game.GameTests.tearDownClass.__func__)
    setUp=previous.QuestWorkbenchTests.setUp
    tearDown=test_game.GameTests.tearDown
    load=test_game.GameTests.load
    progress=previous.QuestWorkbenchTests.progress
    ledger=previous.QuestWorkbenchTests.ledger
    reload_home=previous.QuestWorkbenchTests.reload_home

    def world(self):
        return self.progress()['world']

    def accept(self, identifier):
        ui.room(self.page, 'nurse' if identifier == 'k2' else 'doctor')
        ui.action(self.page, 'accept:'+identifier)
        order = self.progress()['jobs'][identifier]
        self.assertTrue(order['active'])
        self.assertEqual(order['revision'], 5)

    def packed_linen(self):
        ui.finish_klara_order(self.page, 'k1')
        self.accept('k2')
        ui.room(self.page,'linen');ui.complete(self.page,'job:linen')
        self.assertIn('linen',self.ledger()['cargo'])

    def finish_linen_order(self):
        ui.room(self.page,'ward406');ui.complete(self.page,'job:deliver')
        if self.progress()['jobs']['k2']['work'].get('returnRequired'):
            ui.pickup_linen(self.page)
            ui.return_laundry(self.page)
        ui.room(self.page,'nurse');ui.action(self.page,'claim:k2')

    def effect(self,id):
        return self.page.locator(f'.quest-world-effect[data-world-effect="{id}"]')

    def assert_room_art(self,mode):
        expected=f'assets/quest-world/ward406-{mode}.webp'
        self.assertEqual(self.page.locator('.scene-painting').get_attribute('src'),expected)
        self.page.wait_for_function('document.querySelector(".scene-painting")?.complete&&document.querySelector(".scene-painting").naturalWidth>0')
        self.assertEqual(self.page.locator('.scene-painting').evaluate('e=>[e.naturalWidth,e.naturalHeight]'),[1536,1024])
        self.assertTrue(self.page.locator('.quest-room-scene').evaluate('e=>e.classList.contains("paired-art")'))
        self.assertEqual(self.page.locator('.scene-painting').evaluate('e=>getComputedStyle(e).filter'),'none')

    def test_bed_uses_both_real_parcel_pieces_and_survives_next_order_and_reload(self):
        self.load();self.packed_linen();before=self.ledger()
        ui.room(self.page,'ward406');self.assert_room_art('patient')
        chair = self.page.locator('.k2-used-linen')
        visitor = self.page.locator('.k2-visitor')
        self.assertTrue(chair.is_hidden())
        self.assertTrue(visitor.is_hidden())
        self.assertEqual(self.page.locator('[data-world-item="pending-bed-linen"]').count(),1)
        self.assertEqual(self.page.locator('[data-world-item="pending-bed-linen"]').get_attribute('data-pending-pieces'),'sheet,pillowcase')
        self.assertEqual(self.page.locator('[data-world-item="prepared-linen"]').count(),0)
        ui.action(self.page,'job:deliver')
        board=ui.board(self.page,'job:deliver')
        self.assertEqual(board['kind'],'bedmaking')
        self.assertEqual({item['id'] for item in board['items']},{'sheet','pillowcase'})
        self.assertEqual(board['placed'],[])
        self.assertFalse(board['preparationStarted'])
        ui.operate(self.page,'startBedPreparation')
        self.assertTrue(ui.board(self.page,'job:deliver')['preparationStarted'])
        chair.wait_for(state='visible')
        self.assertTrue(visitor.is_hidden())
        self.assertFalse(self.world()['linen406'])
        self.assertEqual(self.page.locator('[data-world-item="pending-bed-linen"]').count(),1)
        self.assertEqual(self.page.locator('[data-work-op="chooseMethod"], input[data-sheet-spread], .quest-bed-pending-piece, .quest-bed-service-tag').count(),0)
        self.assertEqual(self.page.locator('[data-work-op="fitLinen"]').get_attribute('data-work-value'),'pillowcase')
        self.page.set_viewport_size({'width':844,'height':390})
        self.assertEqual(self.page.locator('[data-bed-bare-piece]').count(),2)
        self.page.locator('.k2-bed-touch').click()
        visitor.wait_for(state='visible')
        self.assertTrue(chair.is_visible())
        self.assertEqual(ui.board(self.page,'job:deliver')['placed'],['pillowcase'])
        self.assertEqual(self.page.locator('[data-bed-bare-piece="sheet"]').count(),1)
        reply = self.page.locator('[data-ward-talk] [data-ward-reply]')
        reply.wait_for(state='visible')
        self.assertFalse(self.progress()['jobs']['k2']['work'].get('wardTalk'))
        self.assertIn('linen',self.ledger()['cargo'])
        self.assertNotIn('delivery',self.ledger()['cargo'])
        self.assertFalse(self.world()['linen406'])
        self.assertEqual(self.page.locator('[data-world-item="pending-bed-linen"]').get_attribute('data-pending-pieces'),'sheet')
        saved_work=copy.deepcopy(self.progress()['jobs']['k2']['work'])
        self.reload_home()
        self.assertEqual(self.progress()['jobs']['k2']['work'],saved_work)
        self.assertEqual(self.ledger(),before)
        ui.room(self.page,'ward406')
        self.assertTrue(chair.is_visible())
        ui.action(self.page,'job:deliver')
        visitor.wait_for(state='visible')
        self.assertEqual(ui.board(self.page,'job:deliver')['placed'],['pillowcase'])
        self.assertEqual(self.page.locator('[data-world-item="pending-bed-linen"]').get_attribute('data-pending-pieces'),'sheet')
        self.assertEqual(self.page.locator('[data-bed-bare-piece]').count(),1)
        self.assertEqual(self.page.locator('[data-bed-bare-piece]').get_attribute('data-bed-bare-piece'),'sheet')
        ui.finish_ward_talk(self.page)
        self.assertTrue(self.progress()['jobs']['k2']['work']['wardTalk'])
        self.assertEqual(self.ledger(),before)
        self.reload_home()
        self.assertTrue(self.progress()['jobs']['k2']['work']['wardTalk'])
        self.assertEqual(self.ledger(),before)
        self.page.set_viewport_size({'width':1280,'height':720})
        ui.room(self.page,'ward406')
        ui.action(self.page,'job:deliver')
        self.page.locator('[data-work-op="fitLinen"][data-work-value="sheet"]').wait_for(state='visible')
        self.assertTrue(reply.is_hidden())
        self.assertEqual(ui.board(self.page,'job:deliver')['placed'],['pillowcase'])
        ui.operate(self.page,'fitLinen','sheet')
        self.page.locator('.k2-together img:first-child').wait_for(state='visible')
        self.page.wait_for_function("""() => {
            const frames = document.querySelectorAll('.k2-together img');
            return frames.length === 3 && [...frames].every(image => image.complete && image.naturalWidth > 0);
        }""")
        ui.confirm_ward_goodbye(self.page)
        self.assertTrue(visitor.is_hidden())
        self.assertTrue(chair.is_visible())
        self.assertTrue(self.progress()['jobs']['k2']['work']['linenOnChair'])
        self.assertEqual(self.page.locator('.quest-bed-service-tag').count(),0)
        self.assertEqual(self.page.locator('.quest-workbench').count(),0)
        self.assertEqual(self.ledger()['cargo'],[])
        prepared=copy.deepcopy(self.world()['linen406'])
        self.assertTrue(prepared['prepared']);self.assertTrue(prepared['delivered'])
        self.assertEqual(prepared['order'],'k2:1')
        self.assertEqual(self.effect('linen406').count(),1)
        self.assertEqual(self.page.locator('[data-world-item="pending-bed-linen"]').count(),0)
        self.assertEqual(self.page.locator('[data-world-item="prepared-linen"]').count(),1)
        self.assert_room_art('patient')
        self.assertEqual(self.page.locator('[data-action="job:deliver"]').count(),0)
        ui.pickup_linen(self.page)
        self.assertTrue(chair.is_hidden())
        self.assertEqual(self.ledger()['cargo'],['dirtyLinen'])
        ui.return_laundry(self.page)
        self.assertEqual(self.ledger()['cargo'],['delivery'])
        self.assertEqual(self.world()['linen406'],prepared)
        ui.room(self.page,'nurse');ui.action(self.page,'claim:k2')
        claimed=self.ledger()
        self.assertEqual(claimed['silver']-before['silver'],8)
        self.assertEqual(claimed['exp']-before['exp'],15)
        self.assertEqual(claimed['medkits']-before['medkits'],1)
        for key in ['order','prepared','delivered','mark','items']:
            self.assertEqual(self.world()['linen406'][key],prepared[key])
        self.assertTrue(self.world()['linen406']['reviewed'])
        prepared=copy.deepcopy(self.world()['linen406'])
        requests = ui.klara_jobs(self.page)
        self.assertEqual(requests.locator('[data-action="accept:k2"]').count(), 0)
        ui.action(self.page, 'accept:k3')
        self.assertTrue(self.progress()['jobs']['k3']['active'])
        self.assertEqual(self.world()['linen406'],prepared)
        self.reload_home();self.assertEqual(self.world()['linen406'],prepared)
        ui.room(self.page,'ward406')
        self.assertEqual(self.effect('linen406').count(),1)
        self.assertEqual(self.page.locator('[data-world-item="prepared-linen"]').count(),1)
        self.assertEqual(self.page.locator('[data-world-item="pending-bed-linen"]').count(),0)
        self.assertNotIn('linen',self.ledger()['cargo'])
        self.assertEqual(self.page.locator('[data-action="claim:k2"]').count(),0)
        # Use the shipped accessibility switch for a real visit in both modes;
        # it opens sections without altering this unfinished order or rewards.
        before_mode=self.ledger();ui.return_home(self.page)
        self.page.locator('#quest-unlock-all').click()
        self.page.locator('.room-trip-switch').click();ui.room(self.page,'ward406')
        self.assert_room_art('trip')
        self.assertEqual(self.effect('linen406').count(),0)
        self.assertEqual(self.page.locator('[data-world-item="prepared-linen"]').count(),0)
        self.assertEqual(self.world()['linen406'],prepared)
        ui.return_home(self.page);self.page.locator('.room-trip-switch').click();ui.room(self.page,'ward406')
        self.assert_room_art('patient')
        self.assertEqual(self.page.locator('[data-world-item="prepared-linen"]').count(),1)
        self.assertEqual(self.ledger(),before_mode)
        original=Path(__file__).resolve().parents[1]/'assets/quest-scenes/ward406.webp'
        reference=subprocess.check_output(['git','show','47eedf3:assets/quest-scenes/ward406.webp'],cwd=original.parents[2])
        self.assertEqual(hashlib.sha256(original.read_bytes()).digest(),hashlib.sha256(reference).digest())

    def test_legacy_repeat_missing_pillow_requires_real_clara_permission_for_matching_reserve(self):
        self.load();self.packed_linen();self.finish_linen_order()
        ui.load_legacy_klara_order(self.page, self.page, 'k2')
        self.assertEqual(self.progress()['jobs']['k2']['variant'],1)
        ui.room(self.page,'linen');ui.action(self.page,'job:linen')
        packing=ui.board(self.page,'job:linen')
        self.assertTrue(packing['request']['missingComponent'])
        self.assertTrue(any(item.get('unavailable') for item in packing['items']))
        self.assertFalse(self.progress()['jobs']['k2']['work']['reserveGranted'])
        before=self.ledger();ui.operate(self.page,'noteShortage')
        self.assertTrue(self.progress()['jobs']['k2']['work']['shortageNoted'])
        self.page.locator('[data-work-focus="close"]').click()
        ui.return_home(self.page);self.page.locator('.hud-task').click()
        self.page.locator('[data-quest-tab="nurse"]').click()
        card=self.page.locator('[data-quest-id="k2"]')
        toggle = card.locator('.quest-journal-toggle')
        if toggle.get_attribute('aria-expanded') != 'true':
            toggle.click()
        self.assertIn('Клар',card.inner_text())
        card.get_by_role('button',name='Показати на плані',exact=True).click()
        ui.room(self.page,'nurse');ui.action(self.page,'job:linenReserve')
        request=ui.board(self.page,'job:linenReserve')
        self.assertEqual(request['kind'],'clarification')
        bad=next(item for item in request['options'] if item['measure']!=request['request']['neededMeasure'])
        ui.operate(self.page,'select',bad['id']);before_wrong=ui.board(self.page,'job:linenReserve')
        ui.operate(self.page,'submit')
        self.assertEqual(ui.board(self.page,'job:linenReserve'),before_wrong)
        self.assertFalse(self.progress()['jobs']['k2']['work']['reserveGranted'])
        self.assertEqual(self.ledger(),before)
        good=next(item for item in request['options'] if item['measure']==request['request']['neededMeasure'])
        ui.operate(self.page,'select',good['id']);ui.operate(self.page,'submit')
        self.assertTrue(self.progress()['jobs']['k2']['work']['reserveGranted'])
        self.assertNotIn('linen',self.ledger()['cargo'])
        self.reload_home();self.assertTrue(self.progress()['jobs']['k2']['work']['reserveGranted'])
        ui.room(self.page,'linen');ui.action(self.page,'job:linen')
        authorized=ui.board(self.page,'job:linen')
        self.assertTrue(authorized.get('authorizedSubstitution'))
        self.assertIn(request['request']['neededMeasure'],self.page.locator('.quest-workbench').inner_text())
        ui.complete(self.page,'job:linen',open_board=False)
        self.assertIn('linen',self.ledger()['cargo'])
        self.finish_linen_order()
        after=self.ledger()
        self.assertEqual(after['silver']-before['silver'],8)
        self.assertEqual(after['exp']-before['exp'],15)
        self.assertEqual(after['medkits']-before['medkits'],1)
        self.assertEqual(self.progress()['jobs']['k2']['count'],2)
        self.assertEqual(self.world()['linen406']['order'],'k2:2')

    def test_doctor_reviews_original_calls_after_player_confirms_local_retests(self):
        self.load();self.accept('d1');before=self.ledger()
        observations={}
        for room in ['ward407','ward408']:
            action='job:bell'+room[-3:]
            ui.room(self.page,room);ui.action(self.page,action)
            ui.operate(self.page,'inspect','connector');ui.operate(self.page,'test')
            board=ui.board(self.page,action)
            record=self.world()['calls'][room]
            self.assertTrue(record['tested'])
            self.assertEqual(record['connected'],board['connector']['connected'])
            self.assertEqual(record['indicator'],board['indicator'])
            self.assertFalse(self.world()['doctorReview'])
            self.assertNotEqual(self.page.locator(f'[data-call-room="{room}"]').inner_text(),'✓')
            ui.complete(self.page,action,open_board=False)
            self.assertEqual(self.effect('call:'+room).count(),1)
            expected='unassessed' if board['connector']['connected'] is None else 'disconnected' if not board['connector']['connected'] else 'working' if 'вызов принят' in board['response'] else 'noResponse'
            self.assertEqual(self.world()['calls'][room]['report'],expected)
            self.assertEqual(self.page.locator(f'[data-call-room="{room}"]').inner_text(),'✓' if expected=='working' else '!')
            observations[room]=copy.deepcopy(self.world()['calls'][room])
        with_proofs=self.ledger()
        ui.room(self.page,'doctor')
        self.assertEqual(self.page.locator('[data-action="job:callReview"]').count(),0)
        self.assertFalse(self.world()['doctorReview'])
        self.assertNotEqual(self.world()['callEquipment']['ward408']['condition'],'working')
        ui.complete_call_cycle(self.page)
        self.assertFalse(self.world()['doctorReview'])
        self.assertTrue(all(item['condition']=='working' and item['verified'] for item in self.world()['callEquipment'].values()))
        self.assertEqual(self.ledger(),with_proofs)
        ui.room(self.page,'doctor');ui.action(self.page,'claim:d1')
        review=copy.deepcopy(self.world()['doctorReview'])
        self.assertEqual(review['order'],'d1:1')
        self.assertEqual(review['maintenance'],['ward407','ward408'])
        self.assertEqual(review['calls'],{
            room:{**observation,'reviewed':True} for room,observation in observations.items()
        })
        self.assertEqual(self.effect('doctorReview').count(),1)
        self.effect('doctorReview').scroll_into_view_if_needed()
        visible=self.effect('doctorReview').evaluate('''e=>{const r=e.getBoundingClientRect(),paper=e.closest('.scene-paper').getBoundingClientRect();return{top:r.top,bottom:r.bottom,clipTop:Math.max(0,paper.top),clipBottom:Math.min(innerHeight,paper.bottom)}}''')
        self.assertGreaterEqual(visible['top'],visible['clipTop']-.5,visible)
        self.assertLessEqual(visible['bottom'],visible['clipBottom']+.5,visible)
        self.assertIn('Первичные акты сохранены',self.effect('doctorReview').inner_text())
        after=self.ledger()
        self.assertEqual(after['silver']-before['silver'],10)
        self.assertEqual(after['exp']-before['exp'],20)
        self.reload_home();self.assertEqual(self.world()['doctorReview'],review)
        self.accept('d1')
        self.assertEqual(self.world()['doctorReview'],review)
        ui.room(self.page,'ward407');ui.action(self.page,'job:bell407')
        ui.operate(self.page,'inspect','connector');ui.operate(self.page,'test')
        self.assertEqual(self.world()['calls']['ward407']['order'],'d1:2')
        self.assertEqual(self.world()['doctorReview'],review)
        self.assertEqual(self.world()['doctorReview']['order'],'d1:1')

    def test_failed_final_placement_and_laundry_return_roll_back_world_cargo_and_work_together(self):
        self.load();self.packed_linen();ui.room(self.page,'ward406');ui.action(self.page,'job:deliver')
        ui.operate(self.page,'startBedPreparation')
        ui.operate(self.page,'fitLinen','pillowcase')
        ui.finish_ward_talk(self.page)
        self.assertEqual(self.page.locator('[data-world-item="pending-bed-linen"]').get_attribute('data-pending-pieces'),'sheet')
        before={'world':self.world(),'work':self.progress()['jobs']['k2']['work'],'ledger':self.ledger()}
        self.page.evaluate('''()=>{window.worldOriginalSet=safeStorageSet;safeStorageSet=(k,v)=>String(k).startsWith('palata404_floor10_reward:')?false:worldOriginalSet(k,v);}''')
        ui.operate(self.page,'fitLinen','sheet')
        self.assertEqual(self.page.locator('.k2-together').count(),0)
        self.assertIn('Не удалось сохранить',self.page.locator('.workbench-status').inner_text())
        self.assertEqual({'world':self.world(),'work':self.progress()['jobs']['k2']['work'],'ledger':self.ledger()},before)
        self.assertEqual(self.effect('linen406').count(),1)
        self.assertIn('Подготовка кровати продолжается',self.effect('linen406').inner_text())
        self.assertFalse(self.world()['linen406'])
        self.assertEqual(self.page.locator('[data-world-item="pending-bed-linen"]').count(),1)
        self.assertEqual(self.page.locator('[data-world-item="pending-bed-linen"]').get_attribute('data-pending-pieces'),'sheet')
        self.assertEqual(self.page.locator('[data-world-item="prepared-linen"]').count(),0)
        self.page.evaluate('()=>{safeStorageSet=worldOriginalSet;}')
        ui.operate(self.page,'fitLinen','sheet')
        ui.confirm_ward_goodbye(self.page)
        self.assertTrue(self.world()['linen406']['prepared'])
        self.assertEqual(self.page.locator('[data-world-item="pending-bed-linen"]').count(),0)
        self.assertEqual(self.page.locator('[data-world-item="prepared-linen"]').count(),1)
        self.assertEqual(self.ledger()['cargo'],[])
        on_chair = self.progress()
        self.assertTrue(on_chair['jobs']['k2']['work']['linenOnChair'])
        self.page.evaluate("""()=>{safeStorageSet=(k,v)=>String(k).startsWith('palata404_floor10_reward:')?false:worldOriginalSet(k,v);}""")
        self.page.locator(ui.LINEN_PICKUP).click()
        self.assertEqual(self.progress(), on_chair)
        self.assertEqual(self.ledger()['cargo'],[])
        self.assertTrue(self.page.locator(ui.LINEN_PICKUP).is_visible())
        self.page.evaluate('()=>{safeStorageSet=worldOriginalSet;}')
        ui.pickup_linen(self.page)
        self.assertEqual(self.ledger()['cargo'],['dirtyLinen'])
        ui.room(self.page,'linen')
        waiting=self.progress()
        dirty=self.ledger()
        self.page.evaluate('''()=>{safeStorageSet=(k,v)=>String(k).startsWith('palata404_floor10_reward:')?false:worldOriginalSet(k,v);}''')
        ui.action(self.page,'job:laundry')
        self.assertEqual(self.progress(), waiting)
        self.assertEqual(self.ledger(), dirty)
        self.page.evaluate('()=>{safeStorageSet=worldOriginalSet;}')
        ui.action(self.page,'job:laundry')
        self.assertEqual(self.ledger()['cargo'],['delivery'])
        self.assertTrue(self.progress()['jobs']['k2']['work']['returned'])
        ui.room(self.page,'nurse');ui.action(self.page,'claim:k2')
        claimed={'world':self.world(),'ledger':self.ledger()}
        self.reload_home();self.assertEqual({'world':self.world(),'ledger':self.ledger()},claimed)

    def test_explicit_v7_active_v2_parcel_keeps_original_delivery_and_no_fake_bed(self):
        self.load()
        fixture=self.page.evaluate('''()=>{const old={...PalataQuestEngine.initial(),version:7,
            room:'ward406',flags:{unlockB:true,unlockC:true},cargo:['linen'],
            jobs:{k2:{active:true,done:{linen:true},count:2,startTrip:0,revision:2,variant:2,work:{selected:['linen-0','linen-1']}}},
            interactions:{'job:linen':1}};delete old.world;
            return {key:'palata404_floor10_progress:'+encodeURIComponent(raidArchiveOwnerId),raw:JSON.stringify(old)};}''')
        self.context.add_init_script('if(!sessionStorage.getItem("worldLegacyFixtureSeeded")){'
            f'localStorage.setItem({json.dumps(fixture["key"])},{json.dumps(fixture["raw"])});'
            'sessionStorage.setItem("worldLegacyFixtureSeeded","1");}')
        self.reload_home()
        self.assertEqual(self.progress()['version'],11)
        self.assertEqual(self.progress()['jobs']['k2']['revision'],2)
        self.assertFalse(self.world()['linen406'])
        before=self.ledger();ui.room(self.page,'ward406');ui.action(self.page,'job:deliver')
        self.assertEqual(ui.board(self.page,'job:deliver')['kind'],'delivery')
        ui.operate(self.page,'deliver')
        if self.world()['linen406']:
            self.assertFalse(self.world()['linen406']['prepared'])
        self.assertEqual(self.page.locator('[data-world-item="prepared-linen"]').count(),0)
        self.assertEqual(self.page.locator('[data-world-item="delivered-linen"]').count(),1)
        self.assertEqual(self.page.locator('[data-world-item="pending-bed-linen"]').count(),0)
        self.assertNotIn('linen',self.ledger()['cargo']);self.assertIn('delivery',self.ledger()['cargo'])
        ui.room(self.page,'nurse');ui.action(self.page,'claim:k2')
        self.assertEqual(self.ledger()['silver']-before['silver'],8)
        self.assertEqual(self.ledger()['exp']-before['exp'],15)
        self.assertEqual(self.progress()['jobs']['k2']['count'],3)
        self.reload_home();self.assertEqual(self.progress()['jobs']['k2']['revision'],2)
        ui.room(self.page, 'nurse')
        requests = ui.klara_jobs(self.page)
        self.assertEqual(requests.locator('[data-action="accept:k2"],[data-action="claim:k2"]').count(), 0)
        self.assertTrue(requests.locator('[data-action="accept:k1"]').is_visible())
        self.assertEqual(self.progress()['jobs']['k2']['count'], 3)


if __name__=='__main__':
    unittest.main()
