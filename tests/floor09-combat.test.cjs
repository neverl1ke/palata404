'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const C = require('../floor09-combat.js');
const profile = { damage: 10, miss: 0, critical: 0, criticalMultiplier: 1.5, cooldown: .25 };
const rolls = { hitRoll: .5, criticalRoll: .5 };
const clone = value => JSON.parse(JSON.stringify(value));
function start(encounter = '912', changes = {}) {
    const r = C.start(encounter, { id: 'battle-one', hp: 100, armor: 0, now: 0, profile, ...changes });
    assert.equal(r.ok, true, r.message);
    assert.equal(C.restore(r.state).ok, true);
    return r.state;
}
function step(state, now) {
    const before = JSON.stringify(state), r = C.advance(state, now);
    assert.equal(r.ok, true, r.message);
    assert.equal(JSON.stringify(state), before);
    assert.equal(C.restore(r.state).ok, true, 'every produced snapshot must restore');
    return r.state;
}
function attack(state, target, now, values = rolls) {
    const before = JSON.stringify(state), r = C.attack(state, target, now, values);
    assert.equal(r.ok, true, r.message);
    assert.equal(JSON.stringify(state), before);
    assert.equal(C.restore(r.state).ok, true, 'every produced attack must restore');
    return r.state;
}
function supportReady() {
    let s = start();
    for (const t of [1000, 4000, 6000, 9000]) s = step(s, t);
    assert.equal(s.supportReady, true);
    return s;
}

test('CommonJS and DOM-free browser export the same model and provisional balance', () => {
    const context = vm.createContext({});
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../floor09-combat.js'), 'utf8'), context);
    assert.equal(vm.runInContext('PalataFloor09Combat.balance.cueMs', context), 3000);
    assert.equal(globalThis.PalataFloor09Combat, C);
    assert.equal(C.balance.provisional, true);
    assert.deepEqual(Object.keys(C.encounters), ['903', '906', '912']);
    assert.ok(Object.isFrozen(C.balance.enemies.fixator));
    assert.equal(C.start('903', null).ok, false);
});

test('start freezes copied weapon data and creates independent exact encounter targets', () => {
    for (const [id, hp] of [['903', [90]], ['906', [80]], ['912', [82, 72]]]) {
        const p = { ...profile }, s = start(id, { profile: p, hp: 80, maxHp: 150 });
        p.damage = 999;
        assert.equal(s.player.profile.damage, 10);
        assert.deepEqual(s.enemies.map(e => e.hp), hp);
        assert.equal(s.player.maxHp, 150);
        assert.ok(Object.isFrozen(s.player.profile));
        assert.ok(Object.isFrozen(C.view(s).enemies));
    }
    for (const bad of [null, {}, [], 'constructor', '909']) assert.equal(C.start(bad, {}).ok, false);
});

test('advance before a deadline is a detached byte-identical no-op, without clock churn', () => {
    const s = start(), r = C.advance(s, 999);
    assert.equal(r.ok, true);
    assert.deepEqual(r.state, s);
    assert.notEqual(r.state, s);
    assert.equal(r.state.now, 0);
    assert.equal(C.view(s, 1000).needsAdvance, true);
    assert.equal(C.view(s, 1000).attackAvailable, false);
});

test('each visible cue lasts three seconds and resolves exactly once; armor matches live formula', () => {
    let s = step(start('903', { armor: 100 }), 1000);
    assert.equal(s.cue.dueAt - s.cue.startedAt, 3000);
    s = step(s, 3999);
    assert.equal(s.player.hp, 100);
    s = step(s, 4000);
    assert.equal(s.player.hp, 94);
    assert.equal(s.nextCueAt, 6000);
    assert.deepEqual(C.advance(s, 4000).state, s);
    assert.equal(s.events.filter(e => e.type === 'enemy-attack').length, 1);
});

test('late restore resolves one overdue cue and queues a fresh full readable warning', () => {
    let s = step(start('903'), 1000);
    const due = s.cue.dueAt, saved = JSON.stringify(s);
    s = C.restore(JSON.parse(saved)).state;
    assert.equal(s.cue.dueAt, due);
    s = step(s, 100000);
    assert.equal(s.player.hp, 88);
    assert.equal(s.nextCueAt, 102000);
    s = step(C.restore(clone(s)).state, 999999);
    assert.equal(s.player.hp, 88);
    assert.equal(s.cue.dueAt, 1002999);
    assert.equal(s.events.filter(e => e.type === 'enemy-attack').length, 1);
});

test('Fixator guards its press only and recovery restores full outgoing damage', () => {
    let s = step(start('903'), 1000);
    assert.equal(C.view(s, 1100).enemies[0].guarded, true);
    s = attack(s, 'fixator', 1100);
    assert.equal(s.enemies[0].hp, 84);
    s = step(s, 4000);
    s = attack(s, 'fixator', 4001);
    assert.equal(s.enemies[0].hp, 74);
});

test('a real hit interrupts solo Metronome before its deadline, then later cycle continues', () => {
    let s = step(start('906'), 1000);
    s = attack(s, 'metronome', 3999);
    assert.equal(s.phase, 'recovery');
    assert.equal(s.player.hp, 100);
    assert.equal(s.nextCueAt, 5999);
    s = step(s, 5999);
    assert.equal(s.cue.actor, 'metronome');
    s = step(s, 8999);
    assert.equal(s.player.hp, 90);
});

test('miss and a hit on the other sister cannot interrupt a signal', () => {
    let s = start('912', { profile: { ...profile, miss: .8 } });
    for (const t of [1000, 4000, 6000]) s = step(s, t);
    const cueId = s.cue.id;
    s = attack(s, 'metronome', 6100);
    assert.equal(s.cue.id, cueId);
    s = attack(s, 'fixator', 6400, { hitRoll: .9, criticalRoll: .5 });
    assert.equal(s.cue.id, cueId);
    s = step(s, 9000);
    assert.equal(s.supportReady, true);
});

test('at the exact deadline enemy resolution precedes the attempted interruption', () => {
    let s = step(start('906'), 1000);
    s = attack(s, 'metronome', 4000);
    assert.equal(s.player.hp, 90);
    assert.equal(s.events.some(e => e.type === 'interrupt'), false);
    assert.equal(s.enemies[0].hp, 70);
});

test('duo alternates actors, signal causes no direct damage, boosts one Fixator strike only', () => {
    let s = supportReady();
    assert.equal(s.player.hp, 88);
    s = step(s, 11000);
    assert.equal(s.cue.actor, 'fixator');
    assert.equal(s.cue.boosted, true);
    s = step(s, 14000);
    assert.equal(s.player.hp, 70);
    assert.equal(s.supportReady, false);
    s = step(s, 16000);
    assert.equal(s.cue.actor, 'metronome');
    s = attack(s, 'metronome', 16001);
    s = step(s, 18001);
    assert.equal(s.cue.actor, 'fixator');
    assert.equal(s.cue.boosted, false);
    s = step(s, 21001);
    assert.equal(s.player.hp, 58);
});

test('partner down clears unused support and leaves an already warned living Fixator strike normal', () => {
    let s = start('912', { profile: { ...profile, damage: 200 } });
    for (const t of [1000, 4000, 6000, 9000, 11000]) s = step(s, t);
    const cueId = s.cue.id;
    s = attack(s, 'metronome', 11001);
    assert.equal(s.outcome, null);
    assert.equal(s.cue.id, cueId);
    assert.equal(s.cue.boosted, false);
    assert.equal(s.supportReady, false);
    s = step(s, 14000);
    assert.equal(s.player.hp, 76);
    s = step(s, 16000);
    assert.equal(s.cue.actor, 'fixator');
});

test('killing Fixator during a support cue cancels that cue; surviving Metronome must warn again', () => {
    let s = start('912', { profile: { ...profile, damage: 200 } });
    for (const t of [1000, 4000, 6000]) s = step(s, t);
    s = attack(s, 'fixator', 6100);
    assert.equal(s.phase, 'recovery');
    assert.equal(s.cue, null);
    s = step(s, 9000);
    assert.equal(s.cue.actor, 'metronome');
    assert.equal(s.cue.supportOnly, false);
    assert.equal(s.cue.dueAt, 12000);
    s = step(s, 12000);
    assert.equal(s.player.hp, 78);
});

test('victory requires every target down and yields one durable result, with no loot fields', () => {
    let s = start('912', { profile: { ...profile, damage: 200 } });
    s = attack(s, 'fixator', 0);
    assert.equal(s.outcome, null);
    s = attack(C.restore(clone(s)).state, 'metronome', 250);
    assert.equal(s.outcome, 'victory');
    assert.deepEqual(s.result, { id: 'battle-one:victory', battleId: 'battle-one', outcome: 'victory', at: 250 });
    assert.equal(s.events.filter(e => e.type === 'result').length, 1);
    assert.deepEqual(C.advance(C.restore(clone(s)).state, 100000).state, s);
    assert.equal(C.attack(s, 'fixator', 100000, rolls).ok, false);
    for (const key of ['loot', 'silver', 'exp', 'inventory']) assert.equal(key in s, false);
});

test('a lethal due cue defeats the player before a same-frame attack can win', () => {
    let s = step(start('903', { hp: 5, profile: { ...profile, damage: 999 } }), 1000);
    s = attack(s, 'fixator', 4000);
    assert.equal(s.outcome, 'defeat');
    assert.equal(s.enemies[0].hp, 90);
    assert.equal(s.player.hp, 0);
    assert.equal(C.view(s).attackAvailable, false);
});

test('hit/critical probabilities, damage and cooldown come from frozen profile', () => {
    let s = start('903', { profile: { ...profile, damage: 11, critical: .25, criticalMultiplier: 2, miss: .2, cooldown: 4 } });
    s = attack(s, 'fixator', 0, { hitRoll: .2, criticalRoll: .249 });
    assert.equal(s.enemies[0].hp, 68);
    assert.equal(s.player.nextAttackAt, 4000);
    assert.equal(C.attack(s, 'fixator', 3999, rolls).ok, false);
    assert.equal(C.view(s, 3999).cooldownMs, 1);
});

test('manual ranged reload preserves partial magazine and exact deadline through restore', () => {
    let s = start('903', { profile: { ...profile, capacity: 3, reload: 2 } });
    s = attack(s, 'fixator', 0);
    assert.equal(s.player.ammo, 2);
    assert.equal(C.view(s).reloadAvailable, true);
    const r = C.reload(s, 100);
    assert.equal(r.ok, true);
    s = C.restore(clone(r.state)).state;
    assert.equal(s.player.reloadingUntil, 2100);
    assert.equal(C.attack(s, 'fixator', 2099, rolls).ok, false);
    s = step(s, 1000);
    s = step(s, 2100);
    assert.equal(s.player.ammo, 3);
    assert.equal(s.player.reloadingUntil, 0);
    assert.deepEqual(C.advance(s, 2100).state, s);
    assert.equal(s.events.filter(e => e.type === 'reloaded').length, 1);
});

test('last round including a miss auto-reloads and due reload resolves before next shot', () => {
    let s = start('903', { profile: { ...profile, capacity: 1, reload: 1, miss: 1 } });
    s = attack(s, 'fixator', 0);
    assert.equal(s.player.ammo, 0);
    assert.equal(s.player.reloadingUntil, 1000);
    assert.equal(C.view(s, 1000).needsAdvance, true);
    s = attack(C.restore(clone(s)).state, 'fixator', 1000);
    assert.equal(s.player.ammo, 0);
    assert.equal(s.player.reloadingUntil, 2000);
    assert.equal(s.enemies[0].hp, 90);
    assert.equal(s.events.filter(e => e.type === 'reloaded').length, 1);
    assert.equal(s.events.filter(e => e.type === 'attack').length, 2);
});

test('terminal shot does not schedule reload and no-ammo profiles keep melee behavior', () => {
    let s = start('903', { profile: { ...profile, damage: 999, capacity: 1, reload: 2 } });
    s = attack(s, 'fixator', 0);
    assert.equal(s.outcome, 'victory');
    assert.equal(s.player.ammo, 0);
    assert.equal(s.player.reloadingUntil, 0);
    assert.equal(C.reload(s, 1).ok, false);
    for (const p of [profile, { ...profile, capacity: 0, reload: 0 }]) {
        s = start('903', { profile: p });
        assert.equal(C.reload(s, 0).ok, false);
        s = attack(s, 'fixator', 0);
        assert.equal(s.player.ammo, 0);
        assert.equal(s.player.reloadingUntil, 0);
    }
});

test('invalid actions preserve all state including cue and resources', () => {
    const s = step(start('903'), 1000), snapshot = JSON.stringify(s);
    for (const r of [C.attack(s, 'constructor', 1100, rolls), C.attack(s, 'metronome', 1100, rolls),
        C.attack(s, 'fixator', 999, rolls), C.attack(s, 'fixator', 1100, null),
        C.attack(s, 'fixator', 1100, { hitRoll: 1, criticalRoll: 0 }), C.advance(s, NaN), C.reload(s, 1000)]) {
        assert.equal(r.ok, false);
        assert.equal(JSON.stringify(r.state), snapshot);
    }
    assert.equal(JSON.stringify(s), snapshot);
});

test('malformed or forged restore fields fail closed, including event sequencing and partial reloads', () => {
    const initial = start(), cue = step(initial, 1000);
    const modifications = [s => { s.brand = 'other'; }, s => { s.player.hp = NaN; },
        s => { s.phaseAt = -1; }, s => { s.enemies[0].hp = 999; },
        s => { s.supportReady = true; s.encounter = '903'; }, s => { s.cue.dueAt++; },
        s => { s.events[0].id = 'battle-one:event:2'; }, s => { s.eventSerial = 0; },
        s => { s.player.ammo = 1; }, s => { s.player.profile.capacity = 3; },
        s => { s.outcome = 'victory'; }];
    for (const change of modifications) { const raw = clone(cue); change(raw); assert.equal(C.restore(raw).ok, false); }
    for (const raw of [null, [], {}, false, 'x']) assert.equal(C.restore(raw).ok, false);
    assert.equal(C.start('903', { id: 'max', hp: 100, armor: 0, profile, now: Number.MAX_SAFE_INTEGER }).ok, false);
    const nearLimit = start('903', { now: Number.MAX_SAFE_INTEGER - 60000 });
    assert.equal(C.restore(nearLimit).ok, true);
});

test('bounded event history remains sequential/restorable across many interrupted cycles', () => {
    let s = start('906', { profile: { ...profile, damage: 0 } });
    for (let index = 0; index < 30; index++) {
        s = step(s, s.nextCueAt);
        s = attack(s, 'metronome', s.now + 1);
    }
    assert.equal(s.events.length, 24);
    assert.ok(s.eventSerial > 24);
    assert.equal(C.restore(clone(s)).ok, true);
    assert.equal(s.player.hp, 100);
});

test('target forecast matches actual non-critical damage against open and guarded targets', () => {
    for (const state of [start('903'),step(start('903'),1000)]) {
        const target=C.view(state).enemies[0];
        const next=attack(state,target.id,state.now);
        assert.equal(target.normalHit,target.hp-next.enemies[0].hp);
    }
});
