const test = require('node:test');
const assert = require('node:assert/strict');
const combat = require('../floor09-combat.js');

const profile = {damage: 8, critical: 0, criticalMultiplier: 2, miss: 0, cooldown: 1};
const roll = {hitRoll: 0.5, criticalRoll: 0.5};
function start(room, preparation, armor = 0) {
    const result = combat.start(room, {id: 'test-' + room, now: 0, hp: 80, armor, profile, preparation});
    assert.ok(result.ok);
    return result.state;
}
function advance(state, time) {
    const result = combat.advance(state, time);
    assert.ok(result.ok, result.message);
    assert.ok(combat.restore(result.state).ok);
    return result.state;
}

test('an ordinary press permits one deliberate brace and charges its full recovery', () => {
    const initial = start('903');
    assert.equal(combat.brace(initial, 200).ok, false);
    const press = advance(initial, 1000);
    assert.equal(combat.view(press, 1010).canBrace, true);
    assert.equal(combat.brace(press, 4000).ok, false);
    const braced = combat.brace(press, 2200).state;
    assert.ok(combat.restore(braced).ok);
    assert.equal(braced.player.turns, 1);
    assert.equal(combat.view(braced, 2250).canBrace, false);
    assert.equal(combat.brace(braced, 2500).ok, false);
    assert.equal(combat.attack(braced, 'fixator', 3999, roll).ok, false);
    const struck = advance(braced, 4000);
    assert.equal(struck.player.hp, 74);
    assert.equal(combat.attack(struck, 'fixator', 5999, roll).ok, false);
    assert.equal(combat.attack(struck, 'fixator', 6000, roll).ok, true);
    assert.equal(advance(press, 4000).player.hp, 68);
});

test('an impact resolved after a suspended tab cannot also fire a late attack', () => {
    const press = advance(start('903'), 1000);
    const braced = combat.brace(press, 1100).state;
    const catchUp = combat.attack(braced, 'fixator', 9000, roll);
    assert.ok(catchUp.ok);
    assert.equal(catchUp.state.player.hp, 74);
    assert.equal(catchUp.state.enemies[0].hp, 90);
    assert.equal(catchUp.state.player.nextAttackAt, 11000);
});

test('the fitted pad absorbs up to four actual HP after armor and brace once per fight', () => {
    const press = advance(start('912', {pad: true, tempo: true}, 100), 1000);
    const braced = combat.brace(press, 1200).state;
    const first = advance(braced, 4000);
    assert.equal(first.player.hp, 80);
    assert.equal(first.preparation.padReady, false);
    assert.match(first.events.at(-1).message, /поглинула 3/);
    const signal = advance(first, 6000);
    assert.equal(signal.cue.rehearsed, true);
    const supported = advance(signal, 10000);
    const second = advance(supported, 12000);
    assert.equal(second.cue.boosted, true);
    assert.equal(advance(second, 15000).player.hp, 71);
    const fresh = advance(start('903', {pad: true}), 1000);
    assert.equal(advance(fresh, 4000).player.hp, 72);
});

test('the rehearsed signal survives reload and grants one extra second exactly once', () => {
    const original = advance(start('906', {tempo: true}), 1000);
    assert.equal(original.cue.dueAt, 5000);
    assert.equal(combat.brace(original, 2000).ok, false);
    const restored = combat.restore(JSON.parse(JSON.stringify(original))).state;
    const interrupt = combat.attack(restored, 'metronome', 4500, roll);
    assert.ok(interrupt.ok);
    assert.ok(interrupt.state.events.some(event => event.type === 'interrupt'));
    const next = advance(interrupt.state, 6500);
    assert.equal(next.cue.dueAt, 9500);
    assert.equal(next.cue.rehearsed, undefined);
    assert.equal(advance(start('906', {pad: true}), 1000).cue.dueAt, 4000);
});

test('unearned or incompatible equipment preserves existing saves and timing', () => {
    const fixed = start('903', {tempo: true});
    assert.equal(fixed.preparation, undefined);
    assert.ok(combat.restore(fixed).ok);
    assert.equal(advance(advance(fixed, 1000), 4000).player.hp, 68);
    const forged = structuredClone(advance(start('906'), 1000));
    forged.cue.rehearsed = true;
    assert.equal(combat.restore(forged).ok, false);
});
