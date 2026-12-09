'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const S = require('../combat-specialization.js');
const unit = (id, hp, maxHp = 100) => ({id, hp, maxHp});
const player = unit('player', 50);
const ally = unit('friend_2', 18, 40);
const context = (patient, target) => ({now:100, battleVisible:true, cooldownUntil:100, patient, target});
const start = S.create('medic');
const bonuses = {};
const keys = ['heal','selfHeal','allyHeal','criticalSelfHeal','sharedHeal','firstHeal'];
for (const lesson of S.chart([], 13, 'medic').nodes) {
    for (const key of keys) if (lesson[key]) bonuses[key] = lesson[key];
}

test('two bandages may be shared or both spent solo; stale or missing tokens never spend', () => {
    for (const firstTarget of [player, ally]) {
        const first = S.bandage(start, context(player, firstTarget), {}, 2);
        assert.equal(first.targetHealing, 12);
        assert.equal(first.selfHealing, 0);
        assert.equal(start.charges, 2);
        const resumed = S.restore(JSON.parse(JSON.stringify(first.state)), []);
        assert.equal(resumed.charges, 1);
        assert.equal(S.bandage(resumed, context(player, player), {}, 2), null);
        assert.equal(S.bandage(resumed, context(player, player), {}), null);
        const second = S.bandage(resumed, context(player, player), {}, 1);
        assert.deepEqual(second.state, {id:'medic', phase:'spent', charges:0, warning:null});
        assert.equal(S.bandage(S.restore(second.state), context(player, player), {}, 0), null);
    }
});

test('self and ally tracks use actual missing HP, half-health boundary and first charge only', () => {
    assert.deepEqual(Object.values(bonuses), [2,4,4,5,4,4]);
    const self = p => S.bandage(start, context(p,p), bonuses, 2);
    assert.equal(self(player).targetHealing, 27);
    assert.equal(self(unit('player',51)).targetHealing, 22);
    assert.equal(self(unit('player',99)).targetHealing, 1);
    assert.equal(self(player).selfHealing, 0);
    const first = S.bandage(start, context(unit('player',98),ally), bonuses, 2);
    assert.equal(first.targetHealing, 22);
    assert.equal(first.selfHealing, 2);
    const second = S.bandage(first.state, context(player,ally), bonuses, 1);
    assert.equal(second.targetHealing, 18);
    assert.equal(second.selfHealing, 4);
    const almostFull = S.bandage(start, context(unit('player',100),unit('friend_2',39,40)), bonuses, 2);
    assert.equal(almostFull.targetHealing, 1);
    assert.equal(almostFull.selfHealing, 0);
});

test('invalid targets, cooldown and inactive battle never consume a bandage', () => {
    for (const target of [undefined,unit('ally',0),unit('player',100),unit('ally',40,40),unit('player',42),unit('ally',41,40)]) {
        assert.equal(S.bandage(start, context(player,target), bonuses, 2), null);
    }
    for (const override of [{battleVisible:false},{cooldownUntil:101},{cooldownUntil:NaN},{patient:unit('player',0)}]) {
        assert.equal(S.bandage(start, {...context(player,ally), ...override}, bonuses, 2), null);
    }
    assert.equal(S.use(start),null);
    assert.equal(S.spend(start),null);
    assert.equal(start.charges,2);
});

test('invalid old or damaged medic data cannot regenerate charges; previous classes restore without charges', () => {
    for (const changes of [{charges:undefined},{charges:1.5},{charges:3},{charges:0},{phase:'armed'},{phase:'spent'}]) {
        assert.equal(S.restore({...start,...changes}),null);
    }
    for (const id of ['assault','sniper','bulwark']) {
        assert.deepEqual(S.restore({id,phase:'ready',warning:null}),S.create(id));
    }
});
