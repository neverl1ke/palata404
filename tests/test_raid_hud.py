"""Real raid UI: paired weapon state, saved raids and reference-layout controls."""
from datetime import datetime, timedelta, timezone
from pathlib import Path
import unittest
from tests.quest_ui_support import load_open_ward
from tests import test_game as support
OUT=Path(__file__).resolve().parents[1]/'test-results/raid-hud';OUT.mkdir(parents=True,exist_ok=True)
class RaidHUDTests(unittest.TestCase):
 setUpClass=classmethod(support.GameTests.setUpClass.__func__)
 tearDownClass=classmethod(support.GameTests.tearDownClass.__func__)
 setUp=support.GameTests.setUp
 tearDown=support.GameTests.tearDown
 load=support.GameTests.load
 def plan(self):
  self.load(query="?dev=1");load_open_ward(self.page);self.page.locator('.room-trip-switch').click()
  self.page.locator('#location-card-box').click()
 def enter(self,weapon='gear-aks',boss='nurse',freeze_clock=False):
  if freeze_clock:
   self.page.clock.install()
  self.plan()
  self.page.evaluate('''weapon=>{stats.baseArmor=10000;recalculateEquipmentStats();equipPaperDollItem('weapon',weapon);}''',weapon)
  self.page.locator(f'.quest-map-pin[data-room="{boss}"]').click()
  start=self.page.locator('#encounter-sheet[open] .encounter-start')
  start.wait_for(state='visible')
  self.assertFalse(self.page.evaluate('isBattleActive'))
  if freeze_clock:
   self.page.clock.pause_at(datetime.now(timezone.utc) + timedelta(minutes=1))
  start.click()
  self.page.locator('#nurse-battle-modal').wait_for(state='visible')
  self.assertEqual(self.page.evaluate('currentBattleSession.bossKey'),boss)
  self.assertEqual(self.page.evaluate('PalataQuestPrototype.snapshot().room'),boss)
  self.page.wait_for_function('document.getElementById("raid-player-portrait").querySelector("img")?.complete')
 def test_boss_stage_preserves_pose_on_reduced_motion_and_minimize(self):
  self.page.emulate_media(reduced_motion='reduce')
  self.enter()
  stage=self.page.locator('.raid-arena .battle-figure[data-actor=nurse]')
  stage.locator('#nurse-boss-sprite').wait_for(state='visible')
  self.assertEqual(stage.locator('.actor-foot').count(),2)
  self.assertTrue(stage.locator('.actor-cast').is_visible())
  self.assertIsNone(stage.get_attribute('data-moving'))
  if not self.page.evaluate("Boolean(document.createElement('canvas').getContext('webgl'))"):
   return
  self.page.emulate_media(reduced_motion='no-preference')
  stage.locator('canvas').wait_for(state='visible')
  before=stage.locator('.actor-foot').first.bounding_box()
  self.page.emulate_media(reduced_motion='reduce')
  stage.locator('canvas').wait_for(state='hidden')
  self.assertEqual(stage.locator('#nurse-boss-sprite').evaluate('el=>getComputedStyle(el).opacity'),'1')
  self.assertEqual(stage.locator('.actor-foot').first.bounding_box(),before)
  self.page.emulate_media(reduced_motion='no-preference')
  stage.locator('canvas').wait_for(state='visible')
  self.page.locator('.raid-minimize').click()
  stage.locator('canvas[hidden]').wait_for(state='attached')
  self.assertTrue(self.page.evaluate('isBattleActive'))
 def test_encounter_preview_is_read_only_until_start(self):
  self.plan()
  state='JSON.stringify([PalataQuestPrototype.snapshot(), isBattleActive, raidEndsAt, staffArchiveState])'
  before=self.page.evaluate(state)
  sheet=self.page.locator('#encounter-sheet[open]')
  pin=self.page.locator('.quest-map-pin[data-room="nurse"]')
  for method in ['close','escape']:
   pin.click()
   sheet.locator('.encounter-start').wait_for(state='visible')
   self.assertTrue(self.page.locator('#quest-location-screen').is_hidden())
   self.assertTrue(self.page.locator('#nurse-battle-modal').is_hidden())
   self.assertEqual(self.page.evaluate(state),before)
   if method=='close':
    sheet.locator('.encounter-close').click()
   else:
    self.page.keyboard.press('Escape')
   sheet.wait_for(state='hidden')
   self.assertTrue(pin.is_visible())
   self.assertEqual(self.page.evaluate(state),before)
  # Quarantine and other in-room actions still require physical arrival.
  pin.click()
  sheet.locator('.encounter-enter').click()
  self.page.wait_for_selector('[data-scene-room="nurse"]')
  self.assertEqual(self.page.evaluate('PalataQuestPrototype.snapshot().room'),'nurse')
  self.assertFalse(self.page.evaluate('isBattleActive'))
 def hit(self):self.page.locator('#battle-arena-screen').click(position={'x':500,'y':260})
 def test_switching_keeps_ammo_reload_and_shared_attack_cooldown(self):
  self.enter(boss='doctor',freeze_clock=True);self.hit();self.page.clock.run_for(20)
  ring=self.page.locator('[data-raid-slot="ranged"] .raid-cd-fill');initial=ring.evaluate('e=>parseFloat(e.style.strokeDashoffset)');self.page.clock.run_for(1000);self.assertLess(ring.evaluate('e=>parseFloat(e.style.strokeDashoffset)'),initial)
  self.assertEqual(self.page.evaluate('battleWeaponAmmo'),9)
  hp=self.page.evaluate('bossCurrentHp');end=self.page.evaluate('attackCooldownEndsAt')
  self.page.locator('[data-raid-weapon="melee"]').click();self.hit()
  self.assertEqual(self.page.evaluate('bossCurrentHp'),hp);self.assertEqual(self.page.evaluate('attackCooldownEndsAt'),end)
  self.page.locator('[data-raid-weapon="ranged"]').click();self.assertEqual(self.page.evaluate('battleWeaponAmmo'),9)
  self.page.locator('#weapon-battle-state button').click();self.page.locator('[data-raid-weapon="melee"]').click()
  self.page.clock.fast_forward(2700);self.page.locator('[data-raid-weapon="ranged"]').click()
  self.assertEqual(self.page.evaluate('battleWeaponAmmo'),10);self.assertEqual(self.page.evaluate('bossCurrentHp'),hp)
  self.page.clock.fast_forward(1500);self.page.clock.run_for(20);self.assertFalse(self.page.locator('[data-raid-slot="ranged"] .raid-cooldown').is_visible());self.hit();self.assertEqual(self.page.evaluate('battleWeaponAmmo'),9)
  self.assertLess(self.page.evaluate('bossCurrentHp'),hp)
 def test_journal_sections_medkits_portrait_and_cursor(self):
  self.page.clock.install();self.enter()
  self.page.clock.pause_at((self.page.evaluate('Date.now()')+1000)/1000)
  journal=self.page.locator('#battle-arena-screen .raid-journal-body')
  self.assertTrue(journal.is_hidden())
  self.assertEqual(journal.locator('.raid-observation').count(),0)
  self.assertEqual(self.page.locator('#raid-notes-toggle').count(),0)
  toggle=self.page.locator('#raid-actions-toggle')
  actor=self.page.locator('#battle-arena-screen .battle-figure')
  before=actor.bounding_box()
  toggle.click()
  self.assertEqual(journal.locator('h3').inner_text().lower(),'останні дії')
  self.assertEqual(toggle.get_attribute('aria-expanded'),'true')
  self.assertEqual(before,actor.bounding_box())
  toggle.click()
  self.assertTrue(journal.is_hidden())
  self.assertEqual(toggle.get_attribute('aria-expanded'),'false')
  self.assertEqual(len(self.page.evaluate('currentBattleSession.log')),1)
  self.page.locator('#raid-members-toggle').click();self.assertTrue(self.page.locator('#battle-raid-panel').is_visible())
  self.page.locator('#raid-actions-toggle').click();self.assertFalse(self.page.locator('#battle-raid-panel').is_visible());self.assertTrue(self.page.locator('#raid-actions-panel').is_visible())
  self.page.locator('.raid-invite').click();self.page.locator('#friend-invite-modal').get_by_role('button',name='Пригласить всех',exact=False).click()
  self.hit();self.page.clock.run_for(200)
  alert=journal.locator('.raid-preparation')
  self.assertTrue(alert.is_visible())
  self.assertIn('контратакує',alert.inner_text())
  self.assertNotIn('силовий',alert.inner_text())
  self.page.clock.run_for(450)
  self.assertTrue(alert.is_hidden())
  self.assertIn('атака',self.page.locator('#raid-actions-list').inner_text());self.assertIn('приєднання до рейду',self.page.locator('#raid-actions-list').inner_text())
  self.assertTrue(self.page.locator('#raid-cursor-cooldown').is_visible());self.assertTrue(self.page.locator('[data-raid-slot="ranged"] .raid-cooldown').is_visible())
  self.page.evaluate("stats.hp=50;inventory.push({...MEDICAL_ITEMS.hp_10,count:2});updateUI()")
  self.page.locator('#medkit-btn-small').click();self.assertEqual(self.page.evaluate('stats.hp'),60)
  self.assertEqual(self.page.locator('#medkit-count-small').inner_text(),'1');self.assertIn('відновлено 10 HP',self.page.locator('#raid-actions-list').inner_text())
  self.assertEqual(self.page.locator('#b-player-name').inner_text(),self.page.evaluate('playerName'))
  self.assertRegex(self.page.locator('#battle-timer-display').inner_text(),r'^\d\d:\d\d\.\d{3}$')
  self.assertEqual(self.page.locator('#raid-player-portrait .char-layer').count(),self.page.locator('#hud-portrait .char-layer').count())
  self.page.screenshot(path=str(OUT/'raid-actions.png'))
  self.page.locator('#raid-members-toggle').click();self.assertEqual(self.page.locator('.raid-member').count(),4);self.page.screenshot(path=str(OUT/'raid-members.png'))
 def test_warned_strike_is_live_and_does_not_duplicate_in_journal(self):
  self.enter(freeze_clock=True)
  self.page.evaluate("currentBattleSession.specialization=PalataCombatSpecialization.create('bulwark')")
  toggle=self.page.locator('#raid-actions-toggle')
  toggle.click()
  self.hit()
  alert=self.page.locator('#raid-actions-panel [data-combat-specialization-warning]')
  self.assertTrue(self.page.locator('#raid-actions-panel .raid-preparation').is_hidden())
  self.assertTrue(alert.is_visible())
  self.assertIn('силовий удар',alert.inner_text())
  first=alert.locator('time').inner_text()
  log=self.page.evaluate('currentBattleSession.log')
  toggle.click()
  self.assertTrue(self.page.locator('#battle-arena-screen > [data-combat-specialization-warning]').is_visible())
  self.page.clock.run_for(550)
  toggle.click()
  self.assertTrue(self.page.evaluate('PalataCombatSpecializationUI.warningVisible(currentBattleSession.specialization.warning.dueAt)'))
  self.assertNotEqual(first,alert.locator('time').inner_text())
  self.assertEqual(self.page.evaluate('currentBattleSession.log'),log)
  self.page.clock.run_for(2100)
  self.assertTrue(alert.is_hidden())
  self.assertEqual(self.page.locator('#raid-actions-list [data-kind=counter]').count(),1)
 def test_reload_control_survives_card_rebuilds_and_long_name_fits(self):
  self.enter(boss='doctor')
  # The live control must move with the active card, not be lost to innerHTML.
  for kind in ['melee','ranged','melee','ranged']:
   self.page.locator(f'[data-raid-weapon="{kind}"]').click()
   self.assertEqual(self.page.locator('#weapon-battle-state').count(),1)
   self.assertEqual(self.page.locator('#weapon-battle-state').evaluate('e=>e.closest("[data-raid-slot]").dataset.raidSlot'),kind)
  self.hit()
  self.page.locator('#weapon-battle-state button').click()
  self.assertGreater(self.page.evaluate('weaponReloadEndsAt'),self.page.evaluate('Date.now()'))
  name='Широкоплечий_Пациент_Номер_404_Северного_Отделения_Реабилитации'
  self.page.evaluate('(name)=>{playerName=name;updateBattleUI()}',name)
  self.assertEqual(self.page.locator('#b-player-name').inner_text(),name)
  self.assertTrue(self.page.locator('#b-player-name').evaluate('e=>e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1'))
  self.assertIn('Palata Typewriter',self.page.locator('#b-player-name').evaluate('e=>getComputedStyle(e).fontFamily'))
 def test_reload_restores_both_weapons_and_log_without_refill(self):
  self.enter(boss='doctor');self.hit();self.page.locator('[data-raid-weapon="melee"]').click()
  before=self.page.evaluate('({id:currentBattleSession.id,end:raidEndsAt,cd:attackCooldownEndsAt,hp:bossCurrentHp,ammo:battleWeaponSnapshot().slots.ranged.ammo,log:currentBattleSession.log.length})')
  self.page.reload(wait_until='networkidle');self.assertTrue(self.page.locator('#nurse-battle-modal').is_hidden());self.page.locator('#nav-raid-btn').click();self.page.locator('#nurse-battle-modal').wait_for(state='visible')
  self.assertEqual(self.page.evaluate('currentBattleSession.id'),before['id']);self.assertEqual(self.page.evaluate('raidEndsAt'),before['end']);self.assertEqual(self.page.evaluate('attackCooldownEndsAt'),before['cd'])
  self.assertEqual(self.page.evaluate('battleWeaponSlot'),'melee');self.assertEqual(self.page.evaluate('battleWeaponSnapshot().slots.ranged.ammo'),before['ammo']);self.assertEqual(self.page.evaluate('bossCurrentHp'),before['hp'])
  self.assertGreaterEqual(self.page.evaluate('currentBattleSession.log.length'),before['log'])
  self.page.locator('#raid-members-toggle').click();self.assertTrue(self.page.locator('#battle-raid-panel').is_visible())
  self.page.locator('.raid-minimize').click();self.assertFalse(self.page.locator('#nurse-battle-modal').is_visible());self.assertTrue(self.page.evaluate('isBattleActive'))
  self.page.locator('#nav-raid-btn').click();self.assertTrue(self.page.locator('#nurse-battle-modal').is_visible());self.assertEqual(self.page.evaluate('raidEndsAt'),before['end']);self.assertTrue(self.page.locator('#battle-raid-panel').is_visible());self.assertEqual(self.page.locator('#raid-members-toggle').get_attribute('aria-expanded'),'true')
 def test_responsive_controls_and_legacy_checkpoint(self):
  self.enter(weapon='gear-pm')
  self.page.wait_for_function('''() => {
   const timer = document.getElementById('battle-timer-display');
   const seconds = Math.floor(Number(timer.textContent.split(':')[1]));
   return timer.parentElement.style.getPropertyValue('--hand') === (seconds * 6) + 'deg';
  }''')
  self.assertTrue(self.page.locator('[data-raid-weapon="ranged"] .weapon-icon-frame img').evaluate(
   '''async img => { await img.decode(); return img.src.endsWith('/raid/pm.svg') && img.naturalWidth > 0; }'''))
  for w,h in [(1672,941),(1280,800),(844,390),(390,844),(320,568)]:
   self.page.set_viewport_size({'width':w,'height':h});self.page.wait_for_timeout(80)
   self.page.screenshot(path=str(OUT/f'check-{w}x{h}.png'))
   self.assertTrue(self.page.evaluate('''()=>['.raid-exit','.raid-minimize','.raid-invite','[data-raid-weapon="ranged"]','[data-raid-weapon="melee"]','#raid-members-toggle','#raid-actions-toggle','#medkit-btn-small'].every(s=>{const r=document.querySelector(s).getBoundingClientRect();return r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;})'''), self.page.evaluate('''()=>({w:innerWidth,h:innerHeight,arena:document.getElementById('battle-arena-screen').getBoundingClientRect().toJSON(),buttons:[...document.querySelectorAll('.raid-top-controls button,.raid-invite,#medkit-btn-small')].map(b=>({name:b.textContent,rect:b.getBoundingClientRect().toJSON()}))})'''))
   self.assertTrue(self.page.locator('.raid-weapon-select .weapon-icon-frame>:is(img,svg)').evaluate_all('''imgs=>imgs.every(img=>{const a=img.getBoundingClientRect(),b=img.parentElement.getBoundingClientRect();return a.left>=b.left-1&&a.top>=b.top-1&&a.right<=b.right+1&&a.bottom<=b.bottom+1;})'''))
   self.page.locator('#raid-actions-toggle').click();self.page.locator('#raid-members-toggle').click()
   self.page.screenshot(path=str(OUT/f'raid-{w}x{h}.png'))
  self.page.evaluate('''()=>{const key='palata404_floor10_progress:'+encodeURIComponent(raidArchiveOwnerId),s=JSON.parse(localStorage.getItem(key));delete s.raid.weapons;s.raid.ammo=3;localStorage.setItem(key,JSON.stringify(s));}''')
  # The pagehide checkpoint must not overwrite the deliberately seeded old schema.
  legacy=self.page.evaluate('localStorage.getItem("palata404_floor10_progress:"+encodeURIComponent(raidArchiveOwnerId))')
  self.context.add_init_script('if(!sessionStorage.getItem("legacy-seeded")){localStorage.setItem('+repr(self.page.evaluate('"palata404_floor10_progress:"+encodeURIComponent(raidArchiveOwnerId)'))+','+repr(legacy)+');sessionStorage.setItem("legacy-seeded","yes")}')
  self.page.reload(wait_until='networkidle');self.assertTrue(self.page.locator('#nurse-battle-modal').is_hidden());self.page.locator('#nav-raid-btn').click();self.page.locator('#nurse-battle-modal').wait_for(state='visible');self.assertEqual(self.page.evaluate('battleWeaponAmmo'),3)
