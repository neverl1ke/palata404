"""Drive work surfaces from their public evidence using actual UI controls."""
import json
from pathlib import Path

SOLVER = (Path(__file__).parent / 'quest-workbench-solver.cjs').read_text()
STAFF_DIALOGUE = '#quest-staff-dialogue[open]'
KLARA_DIALOGUE = '#klara-dialogue[open]'
LINEN_PICKUP = '.round-target[data-action="job:pickupLinen"]'


def door(game, destination):
    """Choose the door, leaving the encounter sheet open for Trip bosses."""
    if game.locator('#quest-location-screen').is_visible():
        game.locator('.quest-room-tools button').first.click()
    elif game.locator('#map-modal').is_hidden():
        game.locator('#location-card-box').click()
    game.locator(f'.quest-map-pin[data-room="{destination}"]').click()


def room(game, destination):
    door(game, destination)
    if destination in ('nurse', 'doctor') and game.evaluate("PalataQuestPrototype.snapshot().mode === 'trip'"):
        game.locator('#encounter-sheet[open] .encounter-enter').click()
    game.wait_for_function(
        'id=>PalataQuestPrototype.snapshot().room===id&&'
        '!document.getElementById("quest-location-screen").classList.contains("hidden")',
        arg=destination,
    )


def klara_jobs(game):
    """Reach the current offers and handoffs through Klara on any visit."""
    dialogue = game.locator(KLARA_DIALOGUE)
    if dialogue.is_hidden():
        game.locator('button[data-klara-talk]').click()
    if dialogue.get_attribute('data-beat') != 'jobs':
        dialogue.locator('[data-klara-jobs]').click()
    # A completed story still has a conversation, but no more work buttons.
    game.locator(KLARA_DIALOGUE + '[data-beat="jobs"]').wait_for(state='visible')
    return dialogue


def action(game, id, *, confirm_dialogue=True):
    if id.startswith(('accept:k', 'claim:k')) and game.locator('#map-modal').is_visible():
        room(game, 'nurse')
    if game.locator(f'[data-office-action="{id}"]').is_visible():
        target = game.locator(f'[data-office-action="{id}"]')
    elif game.locator('button[data-klara-talk]').is_visible() or game.locator(KLARA_DIALOGUE).is_visible():
        target = klara_jobs(game).locator(f'button[data-action="{id}"]')
    else:
        mirror = game.locator(f'.scene-document-actions [data-scene-action="{id}"]')
        visible = next((item for item in mirror.all() if item.is_visible()), None)
        target = visible if visible is not None else game.locator(f'[data-action="{id}"]').first
    target.click()
    if id == 'job:linen' and board(game, id):
        # The cabinet opens in the room before its controls are mounted.
        game.locator('.quest-workbench[data-work-kind="packing"]').wait_for(state='visible')
    if confirm_dialogue and id.startswith(('accept:', 'claim:')):
        dialogue = game.locator(STAFF_DIALOGUE)
        dialogue.locator('[data-dialogue-confirm]').click()
        # The acceptance/rejection remains testable through the real state and
        # toast. Dialogue-specific tests can keep the confirmation open.
        dialogue.locator('[data-dialogue-close]').click()


def inspect_passage_object(game, identifier):
    """Use the actual latch or reserve shelf and return to the room."""
    control, steps = {
        'inspectDoor': ('data-latch-part', ['handle', 'leaf']),
        'supplyNote': ('data-compartment', ['crank']),
        'takeHandle': ('data-compartment', ['crank', 'crank']),
        'unlockB': ('data-latch-part', ['leaf', 'handle', 'leaf']),
    }[identifier]
    game.locator(f'[data-c1-direct="{identifier}"]').tap()
    surface = game.locator(f'[data-c1-inspection="{identifier}"]')
    for value in steps:
        surface.locator(f'[{control}="{value}"]').tap()
    surface.locator('[data-c1-close]').tap()
    surface.wait_for(state='hidden')


def switch_mode(game, *, touch=False):
    """Follow the post's directions on the first call, then use the 404 button."""
    def activate(target):
        (target.tap if touch else target.click)()

    state = game.evaluate('PalataQuestPrototype.snapshot()')
    call = game.locator('#first-call[open]')
    if call.is_hidden():
        activate(game.locator('.room-trip-switch'))
    if call.is_visible():
        answer = call.locator('.call-answer')
        if game.locator('.hospital-hud').get_attribute('data-call') == 'post':
            activate(answer)
            if not state['flags'].get('doorKnown'):
                activate(game.locator('[data-c1-direct="inspectDoor"]'))
                activate(game.locator('[data-latch-part="handle"]'))
                activate(game.locator('[data-latch-part="leaf"]'))
                activate(game.locator('[data-latch-next]'))
            if not state['flags'].get('reserveKnown'):
                activate(game.locator('[data-c1-direct="supplyNote"]'))
                activate(game.locator('[data-compartment="crank"]'))
                activate(game.locator('[data-reserve-next]'))
        activate(answer)
        activate(answer)
    expected = 'trip' if state['mode'] == 'patient' else 'patient'
    game.wait_for_function('mode => PalataQuestPrototype.snapshot().mode === mode', arg=expected)


def board(game, id):
    return game.evaluate('id=>PalataQuestEngine.workbench(PalataQuestPrototype.snapshot(),id)', id)


def operate(game, op, value=None):
    if isinstance(value, (dict, list)):
        encoded = json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    else:
        encoded = str(value) if value is not None else None
    for button in game.locator('[data-work-op]').all():
        if button.get_attribute('data-work-op') != op:
            continue
        if button.get_attribute('data-work-value') == encoded:
            button.click()
            if op == 'fitLinen' and value == 'pillowcase':
                bed = board(game, 'job:deliver')
                if bed and 'pillowcase' in bed['placed']:
                    target = ('[data-ward-reply]' if bed.get('returnRequired') and not bed.get('wardTalk')
                              else '[data-work-op="fitLinen"][data-work-value="sheet"]')
                    game.locator(target).wait_for(state='visible')
            return
    raise AssertionError('No real UI control for ' + repr((op, value)))


def finish_ward_talk(game, activate=None):
    """Use each reply at the bedside before reaching the sheet control."""
    talk = game.locator('[data-ward-talk]')
    reply = talk.locator('[data-ward-reply]')
    sheet = game.locator('[data-work-op="fitLinen"][data-work-value="sheet"]')
    for step in range(1, 4):
        reply.wait_for(state='visible')
        if sheet.is_visible() and sheet.is_enabled():
            raise AssertionError('The sheet is available during the conversation')
        text = ' '.join(talk.locator('.k2-speech').inner_text().casefold().split())
        if step == 1 and 'роти' in text:
            raise AssertionError(f'Unexpected bedside line {step}: {text}')
        if step == 2:
            if 'третьої роти' not in text or 'ти мені так допомагаєш' not in text or 'по секрету' not in text:
                raise AssertionError(f'Missing bedside confidence or its reason: {text}')
            if not talk.locator('.kl-whisper').is_visible():
                raise AssertionError('The second bedside line should be whispered')
        if activate:
            activate(reply, f'ward-reply-{step}')
        else:
            reply.click()
        if board(game, 'job:deliver')['wardTalk']:
            if step < 2:
                raise AssertionError('The conversation ended before the second line')
            break
    else:
        raise AssertionError('The last bedside reply did not record the conversation')
    reply.wait_for(state='hidden')
    sheet.wait_for(state='visible')


def confirm_ward_goodbye(game, activate=None):
    talk = game.locator('[data-ward-talk]')
    goodbye = talk.locator('[data-ward-goodbye]')
    goodbye.wait_for(state='visible')
    if not all(word in talk.inner_text().casefold() for word in ['зі стільця','кошик']):
        raise AssertionError('Klara did not mention the basket before leaving')
    if activate:
        activate(goodbye, 'ward-goodbye')
    else:
        goodbye.click()
    goodbye.wait_for(state='hidden')
    game.locator('.k2-finish').wait_for(state='hidden')


def complete(game, id, open_board=True):
    if open_board:
        action(game, id)
    for _ in range(40):
        current = board(game, id)
        if current is None:
            return
        visit = current['kind'] == 'bedmaking' and current.get('returnRequired')
        if visit and 'pillowcase' in current['placed'] and not current.get('wardTalk'):
            finish_ward_talk(game)
            continue
        instruction = '(board)=>{const module={exports:{}};' + SOLVER + ';return module.exports.nextOperation(board)}'
        operation = game.evaluate(instruction, current)
        if operation.get('navigate'):
            # Resolve shortages and observe a chosen subject by entering the
            # actual room, without modifying the stored progress in the driver.
            close = game.locator('[data-work-focus="close"]')
            if close.count():
                close.click()
            room(game, operation['navigate'])
            complete(game, operation['action'])
            if operation.get('completeOnly'):
                return
            room(game, operation['resumeRoom'])
            action(game, operation['resume'])
            continue
        operate(game, operation['op'], operation.get('value'))
        if visit and operation.get('value') == 'sheet':
            confirm_ward_goodbye(game)
    raise AssertionError('Workbench did not finish: ' + id)


def return_home(game):
    dialogue = game.locator(STAFF_DIALOGUE)
    if dialogue.is_visible():
        dialogue.locator('[data-dialogue-close]').click()
    if game.locator('[data-work-focus="close"]').count():
        game.locator('[data-work-focus="close"]').click()
    if game.locator('#quest-location-screen').is_visible():
        game.locator('.quest-room-tools button').first.click()
    if game.locator('#map-modal').is_visible():
        game.locator('#map-modal .btn-close-map').click()


def complete_call_cycle(game):
    """Finish outstanding diagnosis, service and retest through public routing."""
    for _ in range(8):
        state = game.evaluate('PalataQuestPrototype.snapshot()')
        if state['jobs']['d1'].get('revision') not in (4, 5):
            return
        if game.evaluate('PalataQuestEngine.ready(PalataQuestPrototype.snapshot(),"d1")'):
            return
        route = game.evaluate('PalataQuestEngine.jobStage(PalataQuestPrototype.snapshot(),"d1")')
        if not route or not route.get('action'):
            raise AssertionError('An unfinished call cycle has no actionable player route: ' + repr(route))
        room(game, route['room'])
        complete(game, route['action'])
    raise AssertionError('Authorized call cycle did not reach final verified submission')


def pickup_linen(game, *, touch=False):
    """Take the bundle from the chair only after the room is interactive again."""
    game.locator('.k2-finish').wait_for(state='hidden')
    pile = game.locator(LINEN_PICKUP)
    pile.wait_for(state='visible')
    state = game.evaluate('PalataQuestPrototype.snapshot()')
    if state['room'] != 'ward406' or not state['jobs']['k2']['work']['linenOnChair'] or 'dirtyLinen' in state['cargo']:
        raise AssertionError('The linen should still be on the chair in 406')
    (pile.tap if touch else pile.click)()
    pile.wait_for(state='hidden')
    game.locator('.k2-used-linen').wait_for(state='hidden')
    state = game.evaluate('PalataQuestPrototype.snapshot()')
    if state['jobs']['k2']['work'].get('linenOnChair') or state['cargo'].count('dirtyLinen') != 1:
        raise AssertionError('The chair should yield exactly one bundle')


def return_laundry(game):
    """Take the used linen to the basket as a separate in-room action."""
    room(game, 'linen')
    action(game, 'job:laundry')
    game.wait_for_function('PalataQuestPrototype.snapshot().jobs.k2.work.returned === true')


def finish_klara_order(game, identifier):
    """Perform a prerequisite through Klara and the actual work surfaces."""
    steps = {
        'k1': [('procedure', 'job:tag')],
        'k2': [('linen', 'job:linen'), ('ward406', 'job:deliver')],
    }
    room(game, 'nurse')
    action(game, 'accept:' + identifier)
    for destination, work in steps[identifier]:
        room(game, destination)
        complete(game, work)
    if identifier == 'k2':
        pickup_linen(game)
        return_laundry(game)
    room(game, 'nurse')
    action(game, 'claim:' + identifier)
    job = game.evaluate('id => PalataQuestPrototype.snapshot().jobs[id]', identifier)
    if job['active'] or job['count'] != 1:
        raise AssertionError(f'Klara did not receive {identifier}: {job}')


def load_legacy_klara_order(page, game, identifier):
    """Reload one previously issued v11 order, preserving the real prior play."""
    raw = game.evaluate('PalataQuestPrototype.snapshot()')
    jobs = raw['jobs']
    if identifier == 'k2' and jobs['k2']['count'] and not jobs['k2']['active']:
        # A previous build had already issued another order after the receipt.
        count = jobs['k2']['count']
        revision = 5
        work = {
            'selected': [], 'shortageNoted': False, 'reserveGranted': False,
            'selectedReserve': [], 'selectedPiece': None, 'placed': [],
            'preparationStarted': False,
            'draftScene': {'required': False, 'phase': 'pending', 'method': None,
                           'spread': False, 'windowState': 'open'},
        }
        raw['interactions'].update({'job:linen': 0, 'job:deliver': 0})
    elif identifier == 'k3' and jobs['k1']['active'] and 'k3' not in jobs:
        # Previously K1 and K3 could both be active in the procedure room.
        count, revision = 0, 3
        work = {'sourcesRead': False, 'conclusions': {}}
        raw['interactions']['job:copies'] = 0
    else:
        raise AssertionError(f'Invalid legacy order scenario for {identifier}: {jobs}')
    raw['version'] = 11
    jobs[identifier] = {'active': True, 'count': count, 'startTrip': raw['trip'],
                        'revision': revision, 'variant': count % 3, 'done': {}, 'work': work}
    if not game.evaluate('progress => PalataQuestEngine.supportsSave(progress)', raw):
        raise AssertionError('Legacy order is not a supported v11 save')
    key = game.evaluate("'palata404_floor10_progress:' + encodeURIComponent(raidArchiveOwnerId)")
    # Seed once on the next navigation, after the departing game has saved.
    page.add_init_script('if (window === top && !sessionStorage.getItem("oldKlaraOrder")) {'
                         f'localStorage.setItem({json.dumps(key)}, JSON.stringify({json.dumps(raw)}));'
                         'sessionStorage.setItem("oldKlaraOrder", "1"); }')
    page.reload(wait_until='networkidle')
    restored = page if page is game else page.locator('#game-canvas').element_handle().content_frame()
    restored.wait_for_function("document.querySelector('.hospital-hud')?.dataset.assetsReady === 'true'")
    if restored.evaluate('id => PalataQuestPrototype.snapshot().jobs[id]', identifier) != jobs[identifier]:
        raise AssertionError(f'The previously issued {identifier} did not survive reload')
    return restored


def load_open_ward(game):
    """Fixture for isolated UI tests which begin after both tenth-floor gates."""
    key, raw = game.evaluate("""() => [
        'palata404_floor10_progress:' + encodeURIComponent(raidArchiveOwnerId),
        PalataQuestPrototype.snapshot()
    ]""")
    raw['flags'].update(unlockB=True, unlockC=True, doorKnown=True, reserveKnown=True)
    # The old document flushes its state on pagehide. Seed only the next load.
    page = getattr(game, 'page', game)
    page.add_init_script("""if (location.href === %s && sessionStorage.wardFixture) {
        localStorage.setItem(%s, sessionStorage.wardFixture);
        sessionStorage.removeItem('wardFixture');
    }""" % (json.dumps(game.url), json.dumps(key)))
    game.evaluate("save => sessionStorage.wardFixture = JSON.stringify(save)", raw)
    game.goto(game.url, wait_until='domcontentloaded')
    game.wait_for_function("""window.PalataQuestPrototype?.snapshot().flags.unlockC &&
        document.querySelector('.hospital-hud')?.dataset.assetsReady==='true'""", timeout=60000)
