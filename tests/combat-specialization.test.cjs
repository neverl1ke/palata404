'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const S = require('../combat-specialization.js');

const warning = () => ({ triggerId: 'raid-one:counter:7', dueAt: 3500 });
const context = changes => ({
    now: 1000, bossKey: 'nurse', activeWeapon: 'ranged', rangedReloadAt: 0,
    hasMelee: true, ammo: 3, cooldownUntil: 0, warningVisible: true, battleVisible: true,
    ...changes
});
const guard = () => ({ ...S.create('bulwark'), warning: warning() });

test('the browser global works without a DOM and shares the CommonJS API contract', () => {
    const browser = vm.createContext({});
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../combat-specialization.js'), 'utf8'), browser);
    assert.equal(vm.runInContext('PalataCombatSpecialization.create("assault").phase', browser), 'ready');
    assert.equal(globalThis.PalataCombatSpecialization, S);
    assert.equal(S.warningMs, 2500);
    assert.deepEqual(Object.keys(S.definitions), ['assault', 'sniper', 'bulwark']);
    assert.deepEqual(Object.values(S.definitions).map(x => [x.name, x.ability, x.cost]), [
        ['Штурмовик', 'Перехоплення', '1 дія · 1 заряд'],
        ['Снайпер', 'Вивірений удар', '1 дія · 1 заряд'],
        ['Броненосець', 'Упор', '1 дія · 1 заряд']
    ]);
    assert.ok(Object.isFrozen(S.definitions));
    for (const definition of Object.values(S.definitions)) assert.ok(Object.isFrozen(definition));
});

test('a new raid starts independently and inherited property names are not specializations', () => {
    for (const id of Object.keys(S.definitions)) {
        const a = S.create(id), b = S.create(id);
        assert.deepEqual(a, { id, phase: 'ready', warning: null });
        assert.notEqual(a, b);
        a.phase = 'spent';
        assert.equal(b.phase, 'ready');
    }
    for (const bad of [null, undefined, '', 'constructor', '__proto__', 'toString', 'doctor', {}, []]) {
        assert.equal(S.create(bad), null);
    }
});

test('each accepted use consumes the only charge and repeated use cannot rearm it', () => {
    for (const id of Object.keys(S.definitions)) {
        const initial = id === 'bulwark' ? guard() : S.create(id);
        const before = JSON.stringify(initial);
        const used = S.use(initial);
        assert.equal(JSON.stringify(initial), before);
        assert.notEqual(used, initial);
        assert.equal(used.phase, id === 'assault' ? 'spent' : 'armed');
        assert.deepEqual(S.use(used), used);
        const spent = S.spend(used);
        assert.deepEqual(spent, { id, phase: 'spent', warning: null });
        assert.deepEqual(S.use(spent), spent);
        assert.deepEqual(S.restore(JSON.parse(JSON.stringify(spent)), []), spent);
        assert.equal(S.status(spent, context()).available, false);
    }
});

test('restore preserves prepared sniper and spent charges, rejects invalid states and strips unrelated data', () => {
    assert.deepEqual(S.restore({ id: 'sniper', phase: 'armed', warning: warning(), charge: 99 }, []), {
        id: 'sniper', phase: 'armed', warning: null
    });
    for (const bad of [null, [], false, 0, {}, { id: 'constructor', phase: 'ready' },
        { id: 'sniper', phase: 'unknown' }, { id: 'assault', phase: 'armed' }]) {
        assert.equal(S.restore(bad, []), null);
    }
    for (const id of Object.keys(S.definitions)) {
        assert.deepEqual(S.restore({ id, phase: 'spent', warning: warning() }, [['raid-one:counter:7', 3500]]), {
            id, phase: 'spent', warning: null
        });
    }
});

test('a prepared guard survives reload only with its exact counter ID and deadline', () => {
    const armed = S.use(guard());
    const matching = [['another-counter', 3500], ['raid-one:counter:7', 3500]];
    const restored = S.restore(armed, matching);
    assert.deepEqual(restored, armed);
    assert.notEqual(restored.warning, armed.warning);
    for (const counters of [[], null, {}, [['raid-one:counter:7', 3501]],
        [['different-raid:counter:7', 3500]], [['raid-one:counter:7', '3500']], [null, {}, ['raid-one:counter:7']]]) {
        assert.deepEqual(S.restore(armed, counters), { id: 'bulwark', phase: 'spent', warning: null });
    }
    assert.deepEqual(S.restore({ id: 'bulwark', phase: 'armed', warning: null }, matching), {
        id: 'bulwark', phase: 'spent', warning: null
    });
});

test('restore detaches valid warnings and discards obsolete unspent warnings without mutating saves', () => {
    const saved = guard(), counters = [[saved.warning.triggerId, saved.warning.dueAt]];
    const snapshot = JSON.stringify({ saved, counters });
    const restored = S.restore(saved, counters);
    assert.equal(JSON.stringify({ saved, counters }), snapshot);
    saved.warning.dueAt = 9000;
    assert.equal(restored.warning.dueAt, 3500);
    assert.deepEqual(S.restore(saved, counters), S.create('bulwark'));
    for (const invalid of [{ triggerId: '', dueAt: 3500 }, { triggerId: 'x', dueAt: NaN },
        { triggerId: 'x', dueAt: -1 }, { triggerId: 1, dueAt: 3500 }]) {
        assert.equal(S.restore({ id: 'bulwark', phase: 'armed', warning: invalid }, counters).phase, 'spent');
    }
});

test('interception requires the selected reloading ranged slot and a melee slot, even while action cooldown runs', () => {
    const state = Object.freeze(S.create('assault'));
    const valid = context({ rangedReloadAt: 1001, cooldownUntil: 9000 });
    assert.deepEqual(S.status(state, valid), { available: true, reason: null });
    for (const changes of [{ activeWeapon: 'melee' }, { activeWeapon: null },
        { rangedReloadAt: 1000 }, { rangedReloadAt: 999 }, { rangedReloadAt: NaN },
        { hasMelee: false }, { battleVisible: false }]) {
        const result = S.status(state, { ...valid, ...changes });
        assert.equal(result.available, false, JSON.stringify(changes));
        assert.ok(result.reason.length > 0);
    }
    assert.equal(state.phase, 'ready');
});

test('aim preparation needs a loaded selected ranged weapon and the normal action timer to be ready', () => {
    const state = S.create('sniper');
    assert.equal(S.status(state, context({ ammo: 1, rangedReloadAt: 1000, cooldownUntil: 1000 })).available, true);
    for (const changes of [{ activeWeapon: 'melee' }, { activeWeapon: null }, { ammo: 0 },
        { ammo: NaN }, { rangedReloadAt: 1001 }, { cooldownUntil: 1001 }, { battleVisible: false }]) {
        assert.equal(S.status(state, context(changes)).available, false, JSON.stringify(changes));
    }
    assert.equal(S.status(state, context({ hasMelee: false })).available, true);
});

test('prepared and spent states remain unavailable for different readable reasons', () => {
    for (const state of [S.use(S.create('sniper')), S.use(guard())]) {
        const armed = S.status(state, context());
        const spent = S.status(S.spend(state), context());
        assert.equal(armed.available, false);
        assert.equal(spent.available, false);
        assert.match(armed.reason, /підготовлено/);
        assert.match(spent.reason, /витрачено/);
        assert.notEqual(armed.reason, spent.reason);
    }
});

test('only a ready bulwark may receive one Clara warning', () => {
    assert.equal(S.mayWarn(S.create('bulwark'), 'nurse'), true);
    for (const state of [null, S.create('assault'), S.create('sniper'), guard(), S.use(guard()), S.spend(guard())]) {
        assert.equal(S.mayWarn(state, 'nurse'), false);
    }
    for (const boss of ['doctor', 'other', null, undefined]) {
        assert.equal(S.mayWarn(S.create('bulwark'), boss), false);
    }
});

test('guard accepts only a future visible Clara counter and does not wait for the action cooldown', () => {
    const state = guard();
    assert.equal(S.status(state, context({ cooldownUntil: 9000 })).available, true);
    assert.equal(S.status(state, context({ activeWeapon: null, ammo: 0, hasMelee: false })).available, true);
    for (const changes of [{ bossKey: 'doctor' }, { bossKey: 'unknown' }, { now: 3500 },
        { now: 3501 }, { warningVisible: false }, { battleVisible: false }]) {
        assert.equal(S.status(state, context(changes)).available, false, JSON.stringify(changes));
    }
    assert.match(S.status(state, context({ bossKey: 'doctor' })).reason, /Клари/);
    assert.equal(S.status(S.create('bulwark'), context()).available, false);
});

test('read-only status and warning checks cannot consume charges or alter a prepared target', () => {
    const state = Object.freeze({ ...guard(), warning: Object.freeze(warning()) });
    const ctx = Object.freeze(context({ cooldownUntil: 9000 }));
    for (let n = 0; n < 20; n++) {
        assert.equal(S.status(state, ctx).available, true);
        assert.equal(S.mayWarn(state, 'nurse'), false);
    }
    assert.deepEqual(state, guard());
    assert.deepEqual(ctx, context({ cooldownUntil: 9000 }));
    assert.equal(S.status(null, ctx).available, false);
    assert.equal(S.status(state, null).available, false);
    assert.equal(S.status(state, { ...ctx, now: NaN }).available, false);
});

test('aim reduces miss by exactly twenty percentage points, never below zero', () => {
    for (const [input, output] of [[0, 0], [0.05, 0], [0.2, 0], [0.3, 0.1], [0.75, 0.55], [1, 0.8]]) {
        assert.ok(Math.abs(S.aimedMiss(input) - output) < 1e-12);
    }
    // The same valid roll misses normally and hits with aim; profile damage/crit stay untouched.
    const profile = Object.freeze({ miss: 0.3, damage: 24, critical: 0.12, criticalMultiplier: 1.5 });
    const roll = 0.15;
    assert.ok(roll < profile.miss);
    assert.ok(roll >= S.aimedMiss(profile.miss));
    assert.deepEqual(profile, { miss: 0.3, damage: 24, critical: 0.12, criticalMultiplier: 1.5 });
});

test('one guarded counter rounds half damage up and never yields healing or invalid damage', () => {
    for (const [damage, result] of [[0, 0], [1, 1], [2, 1], [3, 2], [39, 20], [40, 20]]) {
        assert.equal(S.guardDamage(damage), result);
    }
    for (const invalid of [NaN, Infinity, -Infinity, -10, null, undefined, '20']) {
        assert.equal(S.guardDamage(invalid), 0);
    }
});

test('training points follow completed levels and are shared across persistent branches', () => {
    const base = S.chart([], 4, 'assault');
    assert.equal(base.points, 3);
    assert.deepEqual(base.nodes.map(node => node.available), [true,false,false,false]);
    const saved = ['assault/drill','assault/force','assault/drill'];
    const chart = S.chart(saved, 4, 'assault');
    assert.equal(chart.points, 0);
    assert.deepEqual(chart.nodes.map(node=>node.owned), [true,true,false,false]);
    assert.equal(S.chart(saved, 5, 'sniper').points, 1);
    assert.equal(S.chart(saved, 5, 'sniper').nodes.some(node=>node.owned), false);
    assert.equal(S.chart(['assault/force'],1,'assault').points,0);
});

test('advanced lessons enhance only their own ability and require the correct branch', () => {
    for (const [id, parent, field, value] of [
        ['sniper','force','aim',0.1], ['assault','force','intercept',3], ['bulwark','cover','brace',2]
    ]) {
        const ledger = [id+'/drill',id+'/'+parent];
        const next = S.chart(ledger,6,id);
        assert.equal(next.nodes.at(-1).available,true);
        const done = S.chart([...ledger,id+'/mastery'],6,id);
        assert.equal(done.points,0);
        assert.equal(done.nodes.at(-1)[field],value);
        assert.equal(S.chart([id+'/drill',id+'/mastery'],6,id).nodes.at(-1).owned,false);
    }
});
