"""Drive work surfaces from their public evidence using actual UI controls."""
import json
from pathlib import Path

SOLVER = (Path(__file__).parent / 'quest-workbench-solver.cjs').read_text()
STAFF_DIALOGUE = '#quest-staff-dialogue[open]'
KLARA_DIALOGUE = '#klara-dialogue[open]'


def room(game, destination):
    if game.locator('#quest-location-screen').is_visible():
        game.locator('.quest-room-tools button').first.click()
    elif game.locator('#map-modal').is_hidden():
        game.locator('#location-card-box').click()
    game.locator(f'.quest-map-pin[data-room="{destination}"]').click()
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
    first_topic = dialogue.locator('button[data-action]').first
    if not first_topic.is_visible():
        dialogue.locator('[data-klara-jobs]').click()
    first_topic.wait_for(state='visible')
    return dialogue


def action(game, id, *, confirm_dialogue=True):
    if game.locator('button[data-klara-talk]').is_visible() or game.locator(KLARA_DIALOGUE).is_visible():
        target = klara_jobs(game).locator(f'button[data-action="{id}"]')
    else:
        mirror = game.locator(f'.scene-document-actions [data-scene-action="{id}"]')
        visible = next((item for item in mirror.all() if item.is_visible()), None)
        target = visible if visible is not None else game.locator(f'[data-action="{id}"]').first
    target.click()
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


def board(game, id):
    return game.evaluate('id=>PalataQuestEngine.workbench(PalataQuestPrototype.snapshot(),id)', id)


def operate(game, op, value=None):
    if op == 'spreadSheet':
        game.locator('input[data-sheet-spread]').press('End')
        return
    if isinstance(value, (dict, list)):
        encoded = json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    else:
        encoded = str(value) if value is not None else None
    for button in game.locator('[data-work-op]').all():
        if button.get_attribute('data-work-op') != op:
            continue
        if button.get_attribute('data-work-value') == encoded:
            button.click()
            return
    raise AssertionError('No real UI control for ' + repr((op, value)))


def complete(game, id, open_board=True):
    if open_board:
        action(game, id)
    for _ in range(40):
        current = board(game, id)
        if current is None:
            return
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
