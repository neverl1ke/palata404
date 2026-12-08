'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const C = require('../floor09-combat.js');
const R = require('../floor09-report-events.js');

const profile = { damage: 10, miss: 0, critical: 0, criticalMultiplier: 1.5, cooldown: .25 };
const rolls = { hitRoll: .5, criticalRoll: .5 };
const signal = { kind: 'signal' };
const supported = { kind: 'supported' };
const interrupted = { kind: 'interrupted' };
const living = [{ id: 'fixator', hp: 82, alive: true }, { id: 'metronome', hp: 72, alive: true }];
function start(changes = {}, encounter = '912') {
    const result = C.start(encounter, { id: 'report-battle', hp: 100, armor: 0, now: 0, profile, ...changes });
    assert.equal(result.ok, true, result.message);
    return result.state;
}
function step(state, now) {
    const result = C.advance(state, now);
    assert.equal(result.ok, true, result.message);
    return result.state;
}
function attack(state, target, now, values = rolls) {
    const result = C.attack(state, target, now, values);
    assert.equal(result.ok, true, result.message);
    return result.state;
}
function pending(changes = {}) {
    let state = start(changes);
    for (const now of [1000, 4000, 6000]) state = step(state, now);
    return state;
}
function support(changes = {}) { return step(pending(changes), 9000); }
function summary(state) { return R.summarize(state.events, C.view(state).enemies); }
const cue = actor => ({ type: 'cue', actor });
const supportEvent = { type: 'support', actor: 'metronome' };
const interruptEvent = { type: 'interrupt', actor: 'player', target: 'metronome' };
const boostedHit = damage => ({ type: 'enemy-attack', actor: 'fixator', target: 'player', boosted: true, damage });

test('CommonJS and DOM-free browser expose a small pure extraction API', () => {
    assert.equal(globalThis.PalataFloor09ReportEvents, R);
    assert.deepEqual(Object.keys(R), ['summarize']);
    const context = vm.createContext({});
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../floor09-report-events.js'), 'utf8'), context);
    assert.equal(vm.runInContext('typeof PalataFloor09ReportEvents.summarize', context), 'function');
    assert.equal(vm.runInContext('JSON.stringify(PalataFloor09ReportEvents.summarize([]))', context), '[]');
    for (const invalid of [null, undefined, {}, 'events', 12]) assert.deepEqual(R.summarize(invalid, living), []);
});

test('an actual retained duo signal can stand alone, while solo and unknown starts cannot', () => {
    assert.deepEqual(summary(pending()), [signal]);
    let solo = start({}, '906');
    solo = step(solo, 1000);
    assert.deepEqual(summary(solo), []);
    assert.deepEqual(R.summarize([cue('metronome')]), []);
    assert.deepEqual(R.summarize([cue('fixator')], living), []);
});

test('actual zero-damage hit interrupts; a miss and hit on the other sister do not', () => {
    let state = pending({ profile: { ...profile, damage: 0, miss: .8 } });
    state = attack(state, 'metronome', 6100);
    state = attack(state, 'fixator', 6400, { hitRoll: .9, criticalRoll: .5 });
    assert.deepEqual(summary(state), [signal]);
    state = attack(state, 'metronome', 6700, { hitRoll: .9, criticalRoll: .5 });
    assert.equal(state.events.at(-2).damage, 0);
    assert.deepEqual(summary(state), [signal, interrupted]);
});

test('support and the later actual boosted Fixator hit retain the real armor-adjusted damage', () => {
    let state = support({ armor: 40 });
    assert.deepEqual(summary(state), [signal, supported]);
    state = step(state, 11000);
    assert.deepEqual(summary(state), [signal, supported]);
    state = step(state, 14000);
    assert.equal(state.events.at(-1).damage, 13);
    assert.deepEqual(summary(state), [signal, supported, { kind: 'boosted-hit', damage: 13 }]);
});

test('boosted-hit reports actual remaining HP damage, including a lethal result boundary', () => {
    let state = support({ hp: 10, armor: 100 });
    state = step(state, 11000);
    state = step(state, 14000);
    assert.equal(state.outcome, 'defeat');
    assert.equal(state.events.at(-1).type, 'result');
    assert.deepEqual(summary(state), [signal, supported, { kind: 'boosted-hit', damage: 4 }]);
});

test('the latest resolved cycle wins; a newer unresolved start cannot replace it', () => {
    let state = support();
    for (const now of [11000, 14000, 16000]) state = step(state, now);
    const previous = [signal, supported, { kind: 'boosted-hit', damage: 18 }];
    assert.deepEqual(summary(state), previous);
    state = attack(state, 'metronome', 16001);
    assert.deepEqual(summary(state), [signal, interrupted]);
    for (const now of [18001, 21001, 23001]) state = step(state, now);
    assert.deepEqual(summary(state), [signal, interrupted]);
    state = step(state, 26001);
    assert.deepEqual(summary(state), [signal, supported]);
});

test('deadline resolution precedes a late hit and must not become an interruption', () => {
    const state = attack(pending(), 'metronome', 9000);
    assert.equal(state.events.some(event => event.type === 'interrupt'), false);
    assert.deepEqual(state.events.slice(-2).map(event => event.type), ['support', 'attack']);
    assert.deepEqual(summary(state), [signal, supported]);
});

test('attack, interrupt, death and auto-reload at one timestamp preserve their real outcome', () => {
    let state = pending({ profile: { ...profile, damage: 200, capacity: 1, reload: 1 } });
    state = attack(state, 'metronome', 6100);
    assert.deepEqual(state.events.slice(-4).map(event => [event.type, event.at]),
        ['attack', 'interrupt', 'defeated', 'reload'].map(type => [type, 6100]));
    assert.deepEqual(summary(state), [signal, interrupted]);
    state = attack(state, 'fixator', 7100);
    assert.equal(state.outcome, 'victory');
    assert.deepEqual(summary(state), [signal, interrupted]);
});

test('killing Fixator cancels a pending signal without inventing an interruption', () => {
    const state = attack(pending({ profile: { ...profile, damage: 200 } }), 'fixator', 6100);
    assert.equal(state.events.some(event => event.type === 'interrupt'), false);
    assert.deepEqual(summary(state), []);
});

test('a fallen partner cancels unused support, so a later normal strike is not a boosted hit', () => {
    let state = support({ profile: { ...profile, damage: 200 } });
    state = step(state, 11000);
    state = attack(state, 'metronome', 11001);
    state = step(state, 14000);
    assert.equal(state.events.at(-1).boosted, false);
    assert.deepEqual(summary(state), [signal, supported]);
});

test('a retained later Fixator death proves an earlier interruption, not later solo signals', () => {
    let state = pending({ profile: { ...profile, damage: 40 } });
    state = attack(state, 'metronome', 6100);
    for (const now of [6400, 6700, 7000]) state = attack(state, 'fixator', now);
    state = step(state, 8100);
    state = attack(state, 'metronome', 8200);
    assert.equal(state.outcome, 'victory');
    assert.equal(state.events.filter(event => event.type === 'interrupt').length, 2);
    assert.deepEqual(summary(state), [signal, interrupted]);
    const lastStart = state.events.findLastIndex(event => event.type === 'cue' && event.actor === 'metronome');
    assert.deepEqual(R.summarize(state.events.slice(lastStart), state.enemies), []);
    assert.deepEqual(R.summarize([cue('metronome'), interruptEvent], state.enemies), []);
});

test('actual support is duo evidence even if final enemy identity is unavailable', () => {
    const state = support();
    assert.deepEqual(R.summarize(state.events, []), [signal, supported]);
    assert.deepEqual(R.summarize([supportEvent, cue('metronome'), interruptEvent], []), []);
});

test('truncated orphan outcomes are omitted and a newer retained start can still be used', () => {
    let state = support();
    state = step(state, 11000);
    state = step(state, 14000);
    const startIndex = state.events.findIndex(event => event.type === 'cue' && event.actor === 'metronome');
    const orphan = state.events.slice(startIndex + 1);
    assert.deepEqual(R.summarize(orphan, living), []);
    assert.deepEqual(R.summarize([...orphan, cue('metronome'), interruptEvent], living), [signal, interrupted]);
    assert.deepEqual(R.summarize([interruptEvent], living), []);
});

test('no boosted hit is joined across a new signal, death, result or missing Fixator press', () => {
    const prefix = [cue('metronome'), supportEvent];
    for (const boundary of [cue('metronome'), { type: 'defeated', target: 'metronome' }, { type: 'result' }]) {
        assert.deepEqual(R.summarize([...prefix, boundary, cue('fixator'), boostedHit(99)], living), [signal, supported]);
    }
    assert.deepEqual(R.summarize([...prefix, boostedHit(99)], living), [signal, supported]);
    assert.deepEqual(R.summarize([...prefix, cue('fixator'), cue('fixator'), boostedHit(99)], living), [signal, supported]);
    assert.deepEqual(R.summarize([...prefix, cue('fixator'), { ...boostedHit(99), boosted: false }], living), [signal, supported]);
    for (const damage of [NaN, Infinity, -1, 1.5, '18']) {
        assert.deepEqual(R.summarize([...prefix, cue('fixator'), boostedHit(damage)], living), [signal, supported]);
    }
});

test('the bounded real journal can omit an older cycle but never fabricate its missing signal', () => {
    let state = pending({ profile: { ...profile, damage: 0 } });
    for (let index = 0; index < 30; index++) state = attack(state, 'fixator', 6100 + index * 250);
    assert.equal(state.events.length, 24);
    assert.ok(state.events.some(event => event.type === 'support'));
    assert.equal(state.events.some(event => event.type === 'cue' && event.actor === 'metronome'), false);
    assert.deepEqual(summary(state), []);
});

test('extraction does not mutate frozen sources and returns detached immutable rows', () => {
    const state = support(), before = JSON.stringify(state);
    const result = summary(state);
    assert.equal(JSON.stringify(state), before);
    assert.ok(Object.isFrozen(result));
    assert.ok(result.every(Object.isFrozen));
    assert.notEqual(result, summary(state));
    assert.deepEqual(R.summarize([{ type: 'cue', actor: 'metronome', at: 2 },
        { ...interruptEvent, at: 1 }], living), []);
    assert.deepEqual(R.summarize([cue('metronome'), null, interruptEvent], living), []);
});
