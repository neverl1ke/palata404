'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {existsSync} = require('node:fs');
const {join} = require('node:path');
const R = require('../lower-route.js');
const floor = R.floors['8'];
const fresh = () => ({route: R.initial(floor), mode: 'patient', clears: {}});
const copy = value => JSON.parse(JSON.stringify(value));
const changeMode = ['enter:801', 'mode'];

function play(start, ...actions) {
    let state = start;
    for (const action of actions) {
        const {route, mode, clears} = state;
        const before = copy(state);
        const next = R.apply(floor, route, mode, clears, action);
        assert.ok(next, 'Expected a valid action ' + action);
        assert.deepEqual(state, before);
        assert.ok(R.valid(floor, next.route, clears), action);
        state = copy({...next, clears}); // Exercise the save boundary after every action.
    }
    return state;
}
function reject({route, mode, clears}, ...actions) {
    const before = copy(route);
    for (const action of actions) {
        assert.equal(R.apply(floor, route, mode, clears, action), null, String(action));
        assert.deepEqual(route, before);
    }
}
function fightAllowed({route, mode, clears}, id) {
    return R.canFight(floor, route, mode, clears, id);
}
function win(state, id) {
    assert.equal(fightAllowed(state, id), true);
    return {...state, clears: {...state.clears, [id]: true}};
}
function registration() {
    return play(fresh(), 'enter:802', 'envelope', 'plan', ...changeMode, 'gate:ab', 'frame', 'plan');
}
function introduction() {
    return play(registration(), ...changeMode, 'enter:805', 'deliver', 'negative', 'plan');
}

test('floor data describes exactly three wings, with two existing paintings per room and gate', () => {
    assert.equal(globalThis.PalataLowerRoute, R);
    assert.deepEqual(R.initial('8'), fresh().route);
    assert.deepEqual(floor.sections.map(s => s.id), ['A', 'B', 'C']);
    assert.deepEqual(floor.rooms.map(r => r.id), Array.from({length: 12}, (_, n) => String(801 + n)));
    assert.deepEqual(floor.rooms.filter(r => r.introduction).map(r => r.id), ['805', '809']);
    for (const area of [...floor.rooms, ...floor.sections.map(s => s.gate).filter(Boolean)]) {
        for (const mode of ['patient', 'trip']) assert.ok(existsSync(join(__dirname, '..', area.art[mode])));
    }
});

test('only the switch inside 801 changes mode and no mode change opens a gate', () => {
    const state = fresh();
    assert.equal(state.route.view, 'plan');
    reject(state, 'mode', 'enter:805', 'enter:812', 'gate:bc', 'frame');
    const trip = play(state, ...changeMode);
    assert.equal(trip.mode, 'trip');
    assert.deepEqual(trip.route, state.route);
    reject(trip, 'enter:805', 'enter:809');
    reject(play(trip, 'enter:802'), 'envelope', 'mode');
    reject(play(trip, 'gate:ab'), 'frame', 'mode');
    reject(play(state, 'enter:802', 'envelope', 'plan', 'gate:ab'), 'frame', 'mode');
    const open = registration();
    assert.equal(open.route.room, '801');
    assert.equal(fightAllowed(open, '805'), false);
    reject(open, 'enter:805', 'enter:809');
    reject(play(open, 'gate:ab'), 'frame');
    reject(play(open, ...changeMode, 'enter:805'), 'negative', 'mode');
});

test('the first dossier needs the introduction, Trip and the plan, without entering the arena', () => {
    const partial = play(registration(), ...changeMode, 'enter:805', 'deliver');
    reject(partial, 'deliver');
    assert.equal(fightAllowed(play(partial, 'plan', ...changeMode), '805'), false);
    const patient = play(partial, 'negative', 'plan');
    assert.equal(fightAllowed(patient, '805'), false);
    const trip = play(patient, ...changeMode);
    assert.equal(fightAllowed(trip, '805'), true);
    assert.equal(fightAllowed(trip, '809'), false);
    assert.equal(fightAllowed(play(trip, 'enter:806'), '805'), false);
    reject(trip, 'enter:805', 'enter:809', 'enter:810');
    assert.equal(trip.route.room, '801');
});

test('B/C requires both the 807 comparison and 805 victory, in either order', () => {
    const patient = introduction();
    const trip = play(patient, ...changeMode);
    reject(play(trip, 'enter:807'), 'compare');
    reject(play(registration(), ...changeMode, 'enter:807'), 'compare');
    const compared = play(patient, 'enter:807', 'compare', 'plan');
    const won = win(trip, '805');
    for (const state of [patient, compared, won, play(won, ...changeMode)]) {
        reject(state, 'enter:809', 'enter:810', 'enter:811', 'enter:812');
        assert.equal(fightAllowed(state, '809'), false);
        assert.equal(play(state, 'gate:bc').route.view, 'gate:bc');
    }
    const first = play(won, ...changeMode, 'enter:807', 'compare', 'plan');
    const second = play(win(play(compared, ...changeMode), '805'), ...changeMode);
    assert.deepEqual(play(first, 'enter:810'), play(second, 'enter:810'));
});

test('the tape and second introduction unlock 809, then 812 closes the story with both dossiers replayable', () => {
    const prepared = play(introduction(), 'enter:807', 'compare', 'plan', ...changeMode);
    const trip = win(prepared, '805');
    reject(play(trip, 'enter:810'), 'tape');
    const patient = play(trip, ...changeMode);
    reject(play(patient, 'enter:809'), 'sleepless');
    const tape = play(patient, 'enter:810', 'tape', 'plan');
    assert.equal(fightAllowed(play(tape, ...changeMode), '809'), false);
    const ready = play(tape, 'enter:809', 'sleepless', 'plan', ...changeMode);
    reject(play(ready, 'enter:812'), 'complete');
    reject(ready, 'enter:809');
    for (const state of [win(ready, '809'), play(win(ready, '809'), ...changeMode)]) {
        const done = play(state, 'enter:812', 'complete');
        assert.equal(done.route.steps.complete, true);
        reject(done, 'complete');
        const map = play(done, 'plan');
        reject(map, 'enter:701', 'down');
        const returnTrip = state.mode === 'trip' ? map : play(map, ...changeMode);
        for (const id of ['805', '809']) assert.equal(fightAllowed(returnTrip, id), true);
        reject(play(returnTrip, ...changeMode, 'enter:805'), 'deliver', 'negative');
        assert.equal(play(map, 'enter:801').route.room, '801');
    }
});

test('optional observations are local, persistent and cannot substitute for required evidence', () => {
    const hints = play(fresh(), 'enter:803', 'eeg', 'plan', 'enter:804', 'guide', 'plan');
    reject(hints, 'enter:805');
    reject(play(hints, 'enter:804'), 'guide');
    const waiting = play(introduction(), 'enter:806', 'batch', 'plan', 'enter:808', 'ticket', 'plan');
    reject(waiting, 'enter:809');
    const after = win(play(waiting, 'enter:807', 'compare', 'plan', ...changeMode), '805');
    const clue = play(after, 'enter:811', 'call', 'plan');
    assert.equal(fightAllowed(clue, '809'), false);
    assert.equal(clue.route.steps.call, true);
});

test('reject malformed routes, inaccessible positions, false clears and non-route actions', () => {
    const clean = fresh().route;
    for (const route of [
        null, {}, {...clean, room: 801}, {...clean, room: '901'}, {...clean, room: '810'},
        {...clean, view: 'gate:bc'}, {...clean, view: 'battle'}, {...clean, steps: null},
        {...clean, steps: {...clean.steps, tape: true}}, {...clean, steps: {...clean.steps, frame: true}},
        {...clean, steps: {...clean.steps, guide: 'true'}}, {...clean, steps: {...clean.steps, unknown: false}}
    ]) assert.equal(R.valid(floor, route), false);
    const beforeC = play(introduction(), 'enter:807', 'compare', 'plan');
    assert.equal(R.valid(floor, {...beforeC.route, room: '809'}, {'805': 1}), false);
    reject(fresh(), null, {}, ['enter:801'], '', 'enter:801:bad', 'gate:zz', 'report', 'plan', '__proto__');
    assert.equal(R.apply(floor, clean, 'unknown', {}, 'enter:802'), null);
    assert.equal(R.canFight(floor, clean, 'trip', {}, '801'), false);
});

test('reserved addresses include the longer fifth wing and the 421 landing, never 404', () => {
    const all = new Set();
    for (const [id, plan] of Object.entries(R.plans)) {
        assert.deepEqual(Object.keys(plan.addresses), ['A','B','C']);
        const rooms = Object.values(plan.addresses).flat();
        assert.equal(rooms[0], plan.start);
        assert.equal(rooms.at(-1), plan.exit);
        for (const room of rooms) {
            assert.equal(room[0],id);
            assert.ok(!all.has(room));
            all.add(room);
        }
        assert.ok(plan.encounters.every(id => rooms.includes(id)));
    }
    assert.ok(!all.has('404'));
    assert.equal(R.plans['4'].start,'421');
    assert.equal(R.plans['5'].exit,'513');
    assert.ok(R.plans['1'].addresses.A.includes('102'));
});
