'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const F = require('../lower-combat.js');
const catalog = require('../lower-catalog.js');
const negative = catalog.byId['floor08-negative'];
const sleepless = catalog.byId['floor08-sleepless'];
const load = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const clone = s => JSON.parse(JSON.stringify(s));
const knife = { damage: 18, cooldown: 4, miss: 0, critical: 0, criticalMultiplier: 1.5, capacity: 0, reload: 0 };
const tick = { type: 'tick' }, guard = { type: 'guard' };
const attack = target => ({ type: 'attack', target });
const mute = target => ({ type: 'interrupt', target });

function begin(boss, overrides = {}) {
    const difficulty = overrides.difficulty || 'normal';
    const offer = catalog.preview(boss, catalog.emptyEntry(boss), difficulty);
    const s = F.start(boss, {
        id: 'battle-test', difficulty, now: 0, hp: 100, maxHp: 100, armor: 0, profile: knife,
        enemyHp: offer.hp, enemyDamage: offer.damage, ...overrides
    });
    assert.ok(F.valid(s, boss));
    return s;
}
function act(state, action, now) {
    const before = clone(state), next = F.step(state, action, now);
    assert.deepEqual(state, before, 'the old checkpoint is unchanged');
    assert.ok(F.valid(clone(next), catalog.byId[state.bossId]), 'the new checkpoint must survive JSON restore');
    return next;
}

test('classic script and CommonJS both run without a DOM or inventory', () => {
    const context = vm.createContext({});
    vm.runInContext(load('lower-combat.js'), context);
    assert.equal(globalThis.PalataLowerCombat, F);
    assert.deepEqual(Object.keys(context.PalataLowerCombat), ['start', 'valid', 'step', 'render']);
    const profile = { ...knife };
    const s = begin(negative, { profile, hp: 72 });
    profile.damage = 100;
    assert.equal(s.profile.damage, 18);
    assert.equal(s.hp, 72);
    assert.equal(context.PalataLowerCombat.valid(clone(s), negative), true);
    assert.equal(F.start(negative, null), null);
    assert.equal(F.start({ ...negative, mechanic: 'unknown' }, {}), null);
});

test('idle ticks, impossible actions, duplicate taps and obsolete inputs do not trigger saves', () => {
    const s = begin(negative, { now: 1000 });
    for (const action of [tick, guard, attack(2), mute(0), { type: 'reload' }, { type: 'unknown' }]) {
        assert.equal(act(s, action, 1200), s);
    }
    const next = act(s, attack(0), 1400);
    assert.notEqual(next, s);
    assert.equal(next.enemyHp, negative.hp - knife.damage);
    assert.equal(act(next, attack(0), 1400), next);
    assert.equal(act(next, attack(1), 1399), next);
    assert.equal(act(next, attack(1), next.nextAttackAt - 1), next);
    assert.equal(F.step(next, attack(0), NaN), next);
});

test('only the shadowed projection deals damage and a wrong target briefly reflects a fraction', () => {
    let s = begin(negative);
    s = act(s, attack(s.target), 0);
    const remaining = s.enemyHp;
    s = act(s, attack(1 - s.target), 4000);
    assert.equal(s.enemyHp, remaining);
    assert.equal(s.hp, 100 - Math.ceil(negative.damage / 4));
    assert.match(s.message, /Відбиття/);
    const warning = act(s, tick, s.nextSignalAt);
    assert.equal(warning.shift, false);
    const defended = act(warning, guard, warning.now);
    assert.equal(act(defended, guard, warning.now), defended);
    const clear = act(defended, tick, defended.signals[0].dueAt);
    assert.equal(clear.target, warning.target);
    assert.equal(clear.hp, warning.hp);
});

test('the phase-two lamp can move only after a full warning, including after reload of the page', () => {
    let s = begin(negative, { profile: { ...knife, damage: 180 } });
    s = act(s, tick, s.nextSignalAt);
    s = act(s, attack(s.target), s.now + 500);
    assert.equal(s.phase, 2);
    assert.equal(s.shift, false, 'do not repurpose a pending flash');
    s = act(s, tick, s.signals[0].dueAt);
    assert.equal(s.target, 0);
    s = act(s, tick, s.nextSignalAt);
    assert.equal(s.shift, true);
    s = act(s, guard, s.now);
    const due = s.signals[0].dueAt;
    assert.equal(act(s, tick, due - 1), s);
    const restored = act(clone(s), tick, due);
    assert.equal(restored.target, 1);
    assert.equal(restored.hp, s.hp);
    assert.equal(act(restored, attack(1), due).outcome, 'victory');
});

test('one indicator blocks attacks until muted, with no class or ammunition check', () => {
    let s = begin(sleepless);
    s = act(s, tick, s.nextSignalAt);
    assert.equal(s.signals.length, 1);
    const { target } = s.signals[0];
    assert.equal(act(s, attack(), s.now + 200), s);
    assert.equal(act(s, mute((target + 1) % 3), s.now + 250), s);
    s = act(s, mute(target), s.now + 500);
    assert.deepEqual(s.signals, []);
    assert.equal(act(s, mute(target), s.now), s);
    const hit = act(s, attack(), s.now + 200);
    assert.equal(hit.enemyHp, sleepless.hp - 18);
    assert.equal(hit.hp, 100);
    s = act(hit, tick, hit.nextSignalAt);
    assert.notEqual(s.signals[0].target, target);
});

test('paired impulses use distinct independent deadlines, guard covers both, late input cannot undo a hit', () => {
    let s = begin(sleepless, { profile: { ...knife, damage: 270 }, armor: 40 });
    s = act(s, attack(), 0);
    s = act(s, tick, s.nextSignalAt);
    const [first, second] = s.signals;
    assert.equal(s.phase, 2);
    assert.notEqual(first.target, second.target);
    assert.ok(second.dueAt > first.dueAt);
    const muted = act(s, mute(first.target), s.now + 400);
    assert.deepEqual(muted.signals, [second]);
    assert.deepEqual(act(s, mute(second.target), s.now + 400).signals, [first]);
    const exposed = act(muted, mute(second.target), second.dueAt);
    assert.equal(exposed.hp, 100 - Math.ceil(sleepless.damage * 100 / 140));
    const shield = act(s, guard, s.now + 100);
    const defended = act(shield, tick, second.dueAt);
    assert.equal(defended.hp, 100);
    assert.equal(defended.guarded, false);
    assert.equal(act(defended, attack(), defended.now).outcome, 'victory');
});

test('manual and automatic reloading leave defence and interruption available, misses and crits use the profile', () => {
    const gun = { ...knife, capacity: 2, reload: 2.5, miss: 1 };
    let s = begin(sleepless, { profile: gun });
    s = act(s, attack(), 0);
    assert.equal(s.ammo, 1);
    assert.equal(s.enemyHp, sleepless.hp);
    const manual = act(s, { type: 'reload' }, 500);
    assert.equal(manual.reloadingUntil, 3000);
    assert.equal(act(manual, tick, 3000).ammo, 2);
    s = act(s, attack(), 4000);
    assert.equal(s.ammo, 0);
    assert.equal(s.reloadingUntil, 6500);
    s = act(s, tick, s.nextSignalAt);
    assert.equal(act(s, guard, 5100).guarded, true);
    s = act(s, mute(s.signals[0].target), 5200);
    assert.equal(s.reloadingUntil, 6500);
    assert.equal(act(s, tick, 6500).ammo, 2);
    const critical = begin(negative, { profile: { ...gun, miss: 0, critical: 1 } });
    assert.equal(act(critical, attack(0), 0).enemyHp, negative.hp - 27);
});

test('inactive time is resolved in order and all terminal outcomes are final', () => {
    const s = begin(sleepless, { now: 500 });
    let replay = s;
    while (!replay.outcome) replay = act(replay, tick, replay.nextSignalAt || replay.signals[0].dueAt);
    const defeat = act(clone(s), { type: 'retreat' }, 1000000);
    assert.deepEqual(defeat, replay);
    assert.equal(defeat.outcome, 'defeat');
    const durable = begin(negative, { hp: 5000, maxHp: 5000, now: 120 });
    const timeout = act(durable, attack(0), 300120);
    assert.equal(timeout.outcome, 'timeout');
    assert.equal(timeout.now, 300120);
    assert.equal(timeout.enemyHp, negative.hp);
    const exit = act(s, { type: 'retreat' }, 900);
    assert.equal(exit.outcome, 'fled');
    const win = act(begin(sleepless, { enemyHp: 1 }), attack(), 0);
    for (const result of [defeat, timeout, exit, win]) {
        assert.equal(act(result, attack(0), 600000), result);
        assert.equal(act(result, tick, 600000), result);
    }
});

test('reject swapped bosses, corrupt timers, impossible ammunition, duplicate indicators and forged outcome flags', () => {
    let s = begin(sleepless, { profile: { ...knife, damage: 270 } });
    s = act(s, attack(), 0);
    s = act(s, tick, s.nextSignalAt);
    assert.equal(F.valid(s, negative), false);
    for (const bad of [null, {}, ...[
        { id: '' }, { startedAt: -1 }, { now: NaN }, { difficulty: 'constructor' },
        { phase: 3 }, { signals: [null] }, { signals: [s.signals[0], s.signals[0]] },
        { signals: [{ ...s.signals[0], dueAt: 1 }] }, { nextSignalAt: 21000 },
        { profile: { ...s.profile, cooldown: 0 } }, { ammo: 1 }, { hp: 110 },
        { outcome: 'victory' }, { enemyHp: 0 }, { shift: true }
    ].map(patch => ({ ...s, ...patch }))]) {
        assert.equal(F.valid(bad, sleepless), false);
    }
});

test('both normal fights fit target times with the starter knife and all three modes can be cleared unarmored', () => {
    const context = vm.createContext({});
    vm.runInContext(load('weapon-system.js'), context);
    const profile = context.calculateWeaponStats({ modelId: 'gear-knife' }, { damage: 10 });
    profile.critical = 0; // Worst case for the starter knife, independent of luck.
    for (const boss of [negative, sleepless]) {
        for (const difficulty of Object.keys(catalog.modes)) {
            let s = begin(boss, { profile, difficulty });
            for (let t = 0; !s.outcome && t <= 300000; t += 500) {
                s = F.step(s, tick, t);
                const response = boss === negative ? guard : mute(s.signals[0]?.target);
                s = F.step(s, s.signals.length && !s.guarded ? response : attack(s.target), t);
            }
            assert.equal(s.outcome, 'victory', boss.id + ' ' + difficulty);
            assert.equal(s.hp, 100);
            assert.ok(F.valid(s, boss));
            if (difficulty === 'normal') {
                const [min, max] = boss === negative ? [45000, 90000] : [75000, 150000];
                assert.ok(s.now >= min && s.now <= max, 'normal fight took ' + s.now + ' ms');
            }
        }
    }
});
