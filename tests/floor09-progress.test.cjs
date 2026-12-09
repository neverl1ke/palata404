'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const F = require('../floor09-progress.js');
const clone = x => JSON.parse(JSON.stringify(x));
const entered = () => F.enter(F.initial(), 'trip').state;
function act(state, mode, action) {
    const before = JSON.stringify(state), result = F.apply(state, mode, action);
    assert.equal(JSON.stringify(state), before, 'input changed: ' + action);
    assert.equal(result.ok, true, action + ': ' + result.message);
    return result.state;
}
function at(state, room, mode = 'patient') { return act(state, mode, 'move:' + room); }
function patientA(state = entered()) {
    let s = at(state, '902'); s = act(s, 'patient', 'read-plan');
    s = at(s, '903'); s = act(s, 'patient', 'record-exam');
    s = at(s, '905'); s = act(s, 'patient', 'record-anchor'); return s;
}
function prepareA(state = patientA()) {
    let s = at(state, 'A'); s = act(s, 'patient', 'clear-ab'); return act(s, 'patient', 'test-ab');
}
function win(state, id, room) {
    const s = at(state, room, 'trip'), before = JSON.stringify(s), result = F.recordWin(s, 'trip', id);
    assert.equal(result.ok, true, result.message); assert.equal(JSON.stringify(s), before); return result;
}
function openA() { return win(prepareA(), 'fixator', '903').state; }
function prepareB(state = openA()) {
    let s = at(state, '907'); s = act(s, 'patient', 'read-coordination');
    s = at(s, 'B'); s = act(s, 'patient', 'inspect-bc'); s = act(s, 'patient', 'request-service');
    return act(s, 'patient', 'test-bc');
}
function openB() { return win(prepareB(), 'metronome', '906').state; }

test('legacy absence creates independent progress without accepting foreign versions', () => {
    assert.deepEqual(F.restore(undefined), F.initial()); assert.deepEqual(F.restore(null), F.initial());
    const a = F.initial(), b = F.initial(); a.notes.plan = true; assert.equal(b.notes.plan, false);
    for (const raw of [{ version: 2 }, [], 'snapshot', { ...F.initial(), future: true }, { ...F.initial(), active: 'yes' }]) {
        assert.equal(F.restore(raw), null);
    }
});
test('descent starts in901 Trip; ascent works only at901 in either mode and keeps all progress', () => {
    assert.equal(F.enter(F.initial(), 'patient').ok, false);
    let s = entered(); assert.equal(s.room, '901'); assert.equal(s.active, true);
    assert.equal(F.enter(s, 'trip').ok, false);
    s = patientA(s); assert.equal(F.leave(s, 'patient').ok, false);
    s = at(s, '901'); const exit = F.leave(s, 'patient'); assert.equal(exit.ok, true); assert.equal(exit.state.active, false);
    const again = F.enter(exit.state, 'trip'); assert.equal(again.state.room, '901'); assert.deepEqual(again.state.notes, s.notes);
    assert.equal(F.leave(entered(), 'trip').ok, true);
});
test('Patient public A/B/C stays accessible immediately while913 is always staff-only', () => {
    const s = entered(), v = F.view(s, 'patient');
    assert.equal(v.rooms.filter(r => /^9\d\d$/.test(r.id)).length, 14);
    assert.equal(v.rooms.filter(r => /^9\d\d$/.test(r.id) && r.available).length, 13);
    for (const room of ['906', '910', '912', '914', 'A', 'B', 'C']) assert.equal(F.apply(s, 'patient', 'move:' + room).ok, true);
    for (const mode of ['patient', 'trip']) assert.equal(F.apply(s, mode, 'move:913').ok, false);
    assert.equal(F.restore({ ...s, room: '913' }), null);
});
test('Trip cannot cross either gate with preparation alone or a first solo alone', () => {
    assert.equal(F.apply(entered(), 'trip', 'move:906').ok, false);
    const prepared = prepareA(); assert.equal(F.view(prepared, 'trip').gates.AB.prepared, true);
    assert.equal(F.apply(prepared, 'trip', 'move:B').ok, false);
    const soloFirst = win(patientA(), 'fixator', '903').state;
    assert.equal(F.view(soloFirst, 'trip').gates.AB.open, false);
    const opened = prepareA(soloFirst); assert.equal(F.view(opened, 'trip').gates.AB.open, true);
    const b = prepareB(opened); assert.equal(F.view(b, 'trip').gates.BC.prepared, true);
    assert.equal(F.apply(b, 'trip', 'move:910').ok, false);
    assert.equal(F.apply(openB(), 'trip', 'move:910').ok, true);
});
test('save reconciliation returns an inaccessible Trip room to 901 without erasing preparation', () => {
    for (const room of ['906', '912']) {
        const s = at(prepareA(), room), before = clone(s), r = F.reconcileMode(s, 'trip');
        assert.equal(r.ok, true); assert.equal(r.state.room, '901'); assert.deepEqual(s, before);
        assert.deepEqual(r.state.notes, s.notes); assert.deepEqual(r.state.preparation, s.preparation);
    }
    const b = at(openA(), '906'); assert.equal(F.reconcileMode(b, 'trip').state.room, '906');
    const c = at(openB(), '912'); assert.equal(F.reconcileMode(c, 'trip').state.room, '912');
    assert.equal(F.reconcileMode(c, 'unknown').ok, false);
});
test('the alarm changes mode only in the actual stairwell and preserves prepared gates', () => {
    const initial = F.initial(), s = at(prepareB(), '901');
    assert.equal(F.view(initial, 'trip').actions.some(action => action.id === 'alarm'), false);
    assert.equal(F.apply(initial, 'trip', 'alarm').ok, false);
    for (const room of ['902', '906', '912', 'A']) {
        for (const mode of ['trip', 'patient']) {
            const away = at(s, room);
            assert.equal(F.view(away, mode).actions.some(action => action.id === 'alarm'), false);
            const denied = F.apply(away, mode, 'alarm');
            assert.equal(denied.ok, false);
            assert.deepEqual(denied.state, away);
        }
    }
    assert.equal(F.view(s, 'trip').actions.find(action => action.id === 'alarm').enabled, true);
    const patient = F.apply(s, 'trip', 'alarm');
    assert.equal(patient.ok, true);
    assert.equal(patient.mode, 'patient');
    const trip = F.apply(patient.state, 'patient', 'alarm');
    assert.equal(trip.ok, true);
    assert.equal(trip.mode, 'trip');
    assert.deepEqual(trip.state, s);
});
test('gate work is ordered, local and Patient-only; the service window never grants a C shortcut', () => {
    let s = at(entered(), 'A'); const before = clone(s);
    assert.equal(F.apply(s, 'patient', 'test-ab').ok, false); assert.deepEqual(s, before);
    assert.equal(F.apply(s, 'patient', 'clear-ab').ok, false);
    s = at(patientA(), 'A'); assert.equal(F.apply(s, 'trip', 'clear-ab').ok, false);
    s = at(prepareB(), 'B'); assert.equal(s.preparation.BC.tested, true);
    assert.equal(F.apply(s, 'trip', 'move:C').ok, false);
    assert.equal(F.apply(s, 'patient', 'move:913').ok, false);
    assert.ok(F.view(s, 'trip').gates.BC.missing.some(x => x.includes('Метронома')));
});
test('actual909 preparation then906 walking grants only olive-footwear once', () => {
    let s = at(entered(), '906'); assert.equal(F.apply(s, 'patient', 'test-walk').ok, false);
    s = at(s, '909'); assert.equal(F.apply(s, 'patient', 'fit-support').ok, false);
    s = act(s, 'patient', 'inspect-support'); s = act(s, 'patient', 'fit-support');
    assert.equal(F.apply(s, 'patient', 'test-walk').ok, false, 'not a bench completion in909');
    s = at(s, '906'); const r = F.apply(s, 'patient', 'test-walk');
    assert.equal(r.ok, true); assert.equal(r.reward, 'olive-footwear');
    assert.equal(r.state.preparation.support.completed, true);
    assert.equal(F.apply(r.state, 'patient', 'test-walk').reward, undefined);
    const restored = F.restore(clone(r.state)); assert.equal(F.apply(restored, 'patient', 'test-walk').reward, undefined);
    assert.equal(Object.hasOwn(r, 'silver'), false); assert.equal(Object.hasOwn(r, 'inventory'), false);
});
test('distinct solo victories are validated against mode, exact room and access without invented rewards', () => {
    const s = patientA();
    for (const mode of ['patient', 'trip']) assert.equal(F.recordWin(s, mode, 'metronome').ok, false);
    assert.equal(F.recordWin(at(s, '903'), 'patient', 'fixator').ok, false);
    assert.equal(F.recordWin(at(entered(), '903'), 'trip', 'fixator').ok, false);
    const a = win(s, 'fixator', '903'); assert.equal(a.reward, undefined); assert.equal(a.state.clears.metronome, false);
    const repeatedSolo = F.recordWin(a.state, 'trip', 'fixator');
    assert.equal(repeatedSolo.reward, undefined); assert.doesNotMatch(repeatedSolo.message, /відзнаку.*отримано/);
    assert.equal(F.encounterAvailable(at(a.state, '903'), 'trip', 'duo').available, false);
    const b = win(prepareB(prepareA(a.state)), 'metronome', '906'); assert.equal(b.reward, undefined);
    assert.deepEqual(b.state.clears, { fixator: true, metronome: true, duo: false });
});
test('the first valid duo victory awards burgundy exactly once across visits, mode changes and reload', () => {
    const first = win(openB(), 'duo', '912'); assert.equal(first.reward, 'burgundy');
    assert.deepEqual(first.state.clears, { fixator: true, metronome: true, duo: true });
    let s = F.restore(clone(first.state)); s = F.reconcileMode(s, 'patient').state;
    s = at(s, '901'); s = F.leave(s, 'patient').state; s = F.enter(s, 'trip').state;
    assert.equal(win(s, 'duo', '912').reward, undefined);
});
test('restore rejects forged work and victories, while preserving every honest partial state', () => {
    const honest = [entered(), patientA(), prepareA(), openA(), prepareB(), openB()];
    for (const state of honest) assert.deepEqual(F.restore(clone(state)), state);
    const cases = [
        s => { s.notes.apparatus = true; }, s => { s.preparation.AB.tested = true; },
        s => { s.preparation.BC.serviced = true; }, s => { s.preparation.support.completed = true; },
        s => { s.clears.fixator = true; }, s => { s.clears.metronome = true; }, s => { s.clears.duo = true; },
        s => { s.notes.plan = 1; }, s => { s.clears.unknown = true; }, s => { s.room = '__proto__'; }
    ];
    for (const mutate of cases) { const state = entered(); mutate(state); const before = clone(state); assert.equal(F.restore(state), null); assert.deepEqual(state, before); }
});
test('missing fields in a version1 save cannot reset one-time footwear or duo rewards', () => {
    let support = at(entered(), '909');
    support = act(support, 'patient', 'inspect-support'); support = act(support, 'patient', 'fit-support');
    support = F.apply(at(support, '906'), 'patient', 'test-walk').state;
    const duo = win(openB(), 'duo', '912').state;
    for (const [state, remove] of [
        [support, s => delete s.preparation.support.completed],
        [support, s => delete s.preparation.support],
        [support, s => delete s.preparation],
        [duo, s => delete s.clears.duo],
        [duo, s => delete s.clears],
        [duo, s => delete s.notes.apparatus],
        [duo, s => delete s.active]
    ]) {
        const damaged = clone(state); remove(damaged); const before = JSON.stringify(damaged);
        assert.equal(F.restore(damaged), null); assert.equal(JSON.stringify(damaged), before);
    }
    const inherited = Object.create(support); inherited.version = 1;
    assert.equal(F.restore(inherited), null);
    assert.deepEqual(F.restore(clone(support)), support); assert.deepEqual(F.restore(clone(duo)), duo);
});
test('notes accumulate in observed order without locking the public map or explaining blackouts', () => {
    let s = at(entered(), '912');
    const missingPrior = F.apply(s, 'patient', 'record-apparatus');
    assert.equal(missingPrior.ok, false); assert.match(missingPrior.message, /911/);
    s = patientA(s);
    for (const [room, action] of [['907','read-coordination'],['908','record-activity'],['910','record-workshop'],['911','record-household'],['912','record-apparatus']]) {
        s = at(s, room); s = act(s, 'patient', action);
    }
    const v = F.view(s, 'patient'); assert.equal(v.notes.length, 8);
    assert.equal(v.rooms.find(r => r.id === '912').available, true);
    assert.equal(v.gates.AB.open, false); assert.equal(v.gates.BC.open, false);
    assert.ok(v.notes.every(n => typeof n.text === 'string' && n.text.length > 0));
});
test('queries and unsupported actions never mutate the caller or expose mutable rule data', () => {
    const s = openB(), before = clone(s), v = F.view(s, 'patient');
    v.preparation.AB.tested = false; v.clears.fixator = false; v.rooms[0].name = 'changed'; v.gates.AB.missing.push('changed');
    assert.deepEqual(s, before); assert.notEqual(F.view(s, 'patient').rooms[0].name, 'changed');
    for (const action of [null, {}, 'unknown', 'move:constructor', 'move:913']) {
        assert.equal(F.apply(s, 'patient', action).ok, false); assert.deepEqual(s, before);
    }
    assert.equal(F.view({ version: 99 }, 'patient'), null);
    assert.equal(F.recordWin(s, 'trip', '__proto__').ok, false);
});
test('version1 records without story migrate without losing partial work, wins or one-time rewards', () => {
    for (const state of [entered(), patientA(), prepareA(), openA(), prepareB(), openB(), win(openB(), 'duo', '912').state]) {
        const legacy = clone(state); delete legacy.story; const before = JSON.stringify(legacy);
        const migrated = F.restore(legacy);
        assert.ok(migrated); assert.equal(JSON.stringify(legacy), before);
        const { story, ...preserved } = migrated;
        assert.deepEqual(preserved, legacy);
        assert.deepEqual(story, { fixator: false, metronome: false, preludeSeen: false, archiveRecorded: false, fixatorReactionHeard: false });
    }
});
test('a present story requires the original four own booleans and validates every present reaction flag', () => {
    const good = F.initial().story;
    for (const story of [null, undefined, false, [], {}, { ...good, fixator: 1 },
        { ...good, extra: false }, { fixator: false, metronome: false, preludeSeen: false },
        Object.create(good), { ...good, archiveRecorded: true }, { ...good, preludeSeen: true }]) {
        assert.equal(F.restore({ ...entered(), story }), null);
    }
    for (const key of Object.keys(good).filter(key => key !== 'fixatorReactionHeard')) {
        const story = { ...good }; delete story[key];
        assert.equal(F.restore({ ...entered(), story }), null);
    }
});
test('optional story objects require their actual Patient room and accept either discovery order', () => {
    const discoveries = [['903', 'story:exam-couch', 'fixator', 'Картку Фіксатора збережено.'],
        ['907', 'story:rhythm-card', 'metronome', 'Картку вправ збережено.']];
    for (const order of [discoveries, [...discoveries].reverse()]) {
        let s = entered();
        for (const [room, action, flag, message] of order) {
            assert.equal(F.apply(s, 'patient', action).ok, false);
            s = at(s, room);
            assert.equal(F.apply(s, 'trip', action).ok, false);
            const before = clone(s), result = F.apply(s, 'patient', action);
            assert.equal(result.ok, true); assert.equal(result.message, message); assert.deepEqual(s, before);
            assert.equal(result.state.story[flag], true); assert.equal(result.reward, undefined);
            assert.deepEqual(result.state.notes, s.notes); assert.deepEqual(result.state.preparation, s.preparation);
            s = result.state;
        }
        assert.equal(s.story.fixator, true); assert.equal(s.story.metronome, true);
        assert.equal(s.notes.plan, false, 'discoveries do not require or silently complete clinical records');
    }
});
test('duplicate discoveries remain denied after reload and view story is detached', () => {
    for (const [room, action, flag] of [['903','story:exam-couch','fixator'],['907','story:rhythm-card','metronome']]) {
        const discovered = F.apply(at(entered(), room), 'patient', action).state;
        const loaded = F.restore(clone(discovered)), before = clone(loaded);
        const result = F.apply(loaded, 'patient', action);
        assert.equal(result.ok, false); assert.equal(result.reward, undefined);
        assert.deepEqual(result.state, before); assert.deepEqual(loaded, before);
        const view = F.view(loaded, 'patient');
        assert.equal(view.actions.find(a => a.id === action).enabled, false);
        view.story[flag] = false; assert.equal(loaded.story[flag], true);
    }
    assert.equal(F.apply(entered(), 'patient', 'story:constructor').ok, false);
});
test('optional discoveries do not alter gates, encounter requirements, preparation or existing rewards', () => {
    const base = openB(); let withStory = at(base, '903');
    withStory = act(withStory, 'patient', 'story:exam-couch');
    withStory = at(withStory, '907'); withStory = act(withStory, 'patient', 'story:rhythm-card');
    assert.deepEqual(F.view(withStory, 'trip').gates, F.view(base, 'trip').gates);
    assert.deepEqual(withStory.preparation, base.preparation); assert.deepEqual(withStory.clears, base.clears);
    for (const [id, room] of [['fixator','903'],['metronome','906'],['duo','912']]) {
        assert.deepEqual(F.encounterAvailable(at(withStory, room), 'trip', id), F.encounterAvailable(at(base, room), 'trip', id));
    }
    assert.equal(win(base, 'duo', '912').reward, 'burgundy');
    assert.equal(win(withStory, 'duo', '912').reward, 'burgundy');
});
test('prelude is persisted only at an eligible actual duo start, independent of both findings', () => {
    for (const [state, mode] of [[entered(),'trip'],[at(entered(),'912'),'patient'],[at(entered(),'912'),'trip'],[openB(),'trip']]) {
        const before = clone(state), r = F.markPreludeSeen(state, mode);
        assert.equal(r.ok, false); assert.deepEqual(state, before); assert.equal(r.state.story.preludeSeen, false);
    }
    const s = at(openB(), '912', 'trip'), before = clone(s), first = F.markPreludeSeen(s, 'trip');
    assert.equal(first.ok, true); assert.deepEqual(s, before); assert.equal(first.state.story.preludeSeen, true);
    assert.equal(first.state.story.fixator, false); assert.equal(first.state.story.metronome, false);
    assert.equal(first.reward, undefined); assert.equal(first.archiveNote, undefined);
    const loaded = F.restore(clone(first.state)), repeat = F.markPreludeSeen(loaded, 'trip');
    assert.equal(repeat.ok, true); assert.equal(repeat.unchanged, true); assert.deepEqual(repeat.state, loaded);
});
test('duo archive marker is awarded independently once, including an older already-cleared profile', () => {
    const fresh = win(openB(), 'duo', '912');
    assert.equal(fresh.archiveNote, true); assert.equal(fresh.reward, 'burgundy');
    assert.equal(fresh.state.story.archiveRecorded, true); assert.equal(fresh.state.story.preludeSeen, false);
    const repeat = F.recordWin(F.restore(clone(fresh.state)), 'trip', 'duo');
    assert.equal(repeat.archiveNote, undefined); assert.equal(repeat.reward, undefined);
    const legacy = clone(fresh.state); delete legacy.story;
    const oldWinner = F.restore(legacy);
    assert.equal(F.markPreludeSeen(oldWinner, 'trip').state.story.preludeSeen, true);
    const revisit = F.recordWin(oldWinner, 'trip', 'duo');
    assert.equal(revisit.ok, true); assert.equal(revisit.archiveNote, true); assert.equal(revisit.reward, undefined);
    assert.equal(F.recordWin(revisit.state, 'trip', 'duo').archiveNote, undefined);
    assert.equal(win(patientA(), 'fixator', '903').archiveNote, undefined);
    assert.equal(win(prepareB(), 'metronome', '906').archiveNote, undefined);
});
test('generic clinical records do not reveal the optional cards or assert three sounds were heard', () => {
    const state = at(entered(), '902');
    let s = act(state, 'patient', 'read-plan'); s = at(s, '903');
    const exam = F.apply(s, 'patient', 'record-exam');
    assert.doesNotMatch(exam.message, /Сестра|сестра|три удари|Три удари|Фіксатор/);
    s = at(exam.state, '907'); const coordination = F.apply(s, 'patient', 'read-coordination');
    assert.equal(coordination.ok, true);
    assert.doesNotMatch(coordination.message, /Сестра|сестра|три удари|Три удари|Фіксатор/);
    assert.equal(coordination.state.story.fixator, false); assert.equal(coordination.state.story.metronome, false);
});
test('legacy missing story and original four-field story migrate a fresh reaction without losing progress', () => {
    for (const state of [entered(), patientA(), win(patientA(), 'fixator', '903').state, openB()]) {
        const old = clone(state); delete old.story.fixatorReactionHeard;
        const before = clone(old), restored = F.restore(old);
        assert.ok(restored); assert.deepEqual(old, before); assert.equal(restored.story.fixatorReactionHeard, false);
        const withoutReaction = clone(restored); delete withoutReaction.story.fixatorReactionHeard;
        assert.deepEqual(withoutReaction, old);
        delete old.story;
        assert.equal(F.restore(old).story.fixatorReactionHeard, false);
    }
});
test('a present reaction flag must be boolean and heard requires an actual Fixator clear', () => {
    for (const flag of [null, undefined, 0, 1, 'true', [], {}]) {
        const bad = entered(); bad.story.fixatorReactionHeard = flag;
        assert.equal(F.restore(bad), null);
    }
    const noWin = entered(); noWin.story.fixatorReactionHeard = true;
    assert.equal(F.restore(noWin), null);
    const won = win(patientA(), 'fixator', '903').state;
    won.story.fixatorReactionHeard = true;
    assert.deepEqual(F.restore(clone(won)), won);
});
test('Fixator dialogue requires actual Patient903 and cannot be triggered by a preview or another mode', () => {
    const won = win(patientA(), 'fixator', '903').state;
    for (const [state, mode] of [[F.initial(),'patient'],[at(won,'901'),'patient'],[at(won,'907'),'patient'],[won,'trip']]) {
        const before = clone(state), result = F.apply(state, mode, 'talk:fixator');
        assert.equal(result.ok, false); assert.deepEqual(state, before); assert.deepEqual(result.state, before);
        assert.equal(F.view(state, mode).canTalkFixator, false);
    }
    assert.equal(F.view(won, 'patient').canTalkFixator, true);
});
test('normal dialogue and optional clue discovery do not consume a reaction before victory', () => {
    let s = entered(); assert.equal(s.story.fixatorReactionHeard, false);
    s = at(s, '907'); s = act(s, 'patient', 'story:rhythm-card');
    s = at(s, '903'); s = act(s, 'patient', 'story:exam-couch');
    const before = clone(s);
    for (let n = 0; n < 3; n++) {
        const result = F.apply(s, 'patient', 'talk:fixator');
        assert.equal(result.ok, true); assert.equal(result.reaction, false);
        assert.deepEqual(result.state, before); assert.deepEqual(s, before);
        assert.equal(result.reward, undefined); assert.equal(result.archiveNote, undefined);
    }
    assert.equal(F.apply(s, 'patient', 'battle:defeat').ok, false);
    assert.equal(s.story.fixatorReactionHeard, false);
    const fixator = win(patientA(), 'fixator', '903').state;
    assert.equal(fixator.story.fixatorReactionHeard, false, 'victory itself does not play the reaction');
    const metronome = win(prepareB(prepareA(fixator)), 'metronome', '906').state;
    assert.equal(metronome.story.fixatorReactionHeard, false, 'another encounter does not play the reaction');
});
test('first eligible talk marks only the durable reaction flag and repeats normally after reload', () => {
    const oldWinner = win(patientA(), 'fixator', '903').state;
    delete oldWinner.story.fixatorReactionHeard;
    const migrated = F.restore(oldWinner), before = clone(migrated);
    assert.equal(migrated.story.fixator, false, 'optional card is not a prerequisite');
    Object.freeze(migrated.story); Object.freeze(migrated);
    const first = F.apply(migrated, 'patient', 'talk:fixator');
    assert.equal(first.ok, true); assert.equal(first.reaction, true); assert.deepEqual(migrated, before);
    const expected = clone(before); expected.story.fixatorReactionHeard = true;
    assert.deepEqual(first.state, expected); assert.equal(first.reward, undefined); assert.equal(first.archiveNote, undefined);
    let loaded = F.restore(clone(first.state));
    loaded = at(loaded, '901'); loaded = F.leave(loaded, 'patient').state;
    loaded = F.enter(loaded, 'trip').state; loaded = at(loaded, '903');
    const again = F.apply(loaded, 'patient', 'talk:fixator');
    assert.equal(again.ok, true); assert.equal(again.reaction, false); assert.deepEqual(again.state, loaded);
    assert.deepEqual(F.view(again.state, 'trip').gates, F.view(first.state, 'trip').gates);
});

test('locker and equipment inspection share one support check and one finishing reward', () => {
    let s=at(entered(),'904');
    assert.equal(F.apply(s,'trip','locker-support').ok,false);
    s=act(s,'patient','locker-support');
    s=at(F.restore(clone(s)),'909');
    assert.equal(F.apply(s,'patient','inspect-support').ok,false);
    s=act(s,'patient','fit-support');
    s=at(s,'906');
    const done=F.apply(s,'patient','test-walk');
    assert.equal(done.reward,'olive-footwear');
    assert.equal(F.apply(done.state,'patient','test-walk').ok,false);
});

test('three knocks requires both notes and the duo, remains optional, and saves either ending once', () => {
    const notes = s => {
        s = act(at(s,'908'),'patient','record-activity');
        s = act(at(s,'910'),'patient','record-workshop');
        return act(at(s,'911'),'patient','record-household');
    };
    const prepared = notes(openB());
    const fight = win(prepared,'duo','912');
    assert.match(fight.invitation,/905/);
    const missingNote = win(openB(),'duo','912');
    assert.match(missingNote.invitation,/911/);
    assert.equal(F.view(notes(missingNote.state),'patient').threeKnocks.available,true);
    for (const s of [entered(), prepared, missingNote.state]) {
        const blocked=at(s,'905');
        assert.equal(F.view(blocked,'trip').threeKnocks.available,false);
        assert.equal(F.apply(blocked,'patient','story:knocks-sound').ok,false);
    }
    assert.equal(F.apply(fight.state,'trip','story:knocks-window').ok,false);
    const exit=F.leave(at(fight.state,'901'),'trip').state;
    assert.match(F.enter(exit,'trip').message,/905/);
    const ancient = clone(fight.state); delete ancient.story;
    const migrated = F.restore(ancient);
    assert.deepEqual(F.view(migrated,'trip').threeKnocks,{available:true,ending:null});
    for (const [mode, ending] of [['trip','sound'],['patient','window']]) {
        const s=at(migrated,'905',mode);
        const choice=F.apply(s,mode,'story:knocks-'+ending);
        assert.ok(choice.ok); assert.equal(choice.reward,undefined);
        assert.equal(F.view(s,mode).threeKnocks.ending,null);
        const loaded=F.restore(clone(choice.state));
        assert.equal(F.view(loaded,mode).threeKnocks.ending,ending);
        for (const other of ['sound','window']) assert.equal(F.apply(loaded,mode,'story:knocks-'+other).ok,false);
        const repeat=win(loaded,'duo','912');
        assert.equal(repeat.reward,undefined);assert.equal(repeat.invitation,undefined);
        const returned=F.enter(F.leave(at(loaded,'901'),'trip').state,'trip');
        assert.doesNotMatch(returned.message,/905/);
        assert.equal(F.view(returned.state,'trip').threeKnocks.ending,ending);
    }
    const invalid=clone(fight.state);invalid.story.knocksEnding='else';assert.equal(F.restore(invalid),null);
    const premature=clone(prepared);premature.story.knocksEnding='sound';assert.equal(F.restore(premature),null);
});
