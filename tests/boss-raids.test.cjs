'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const raids = require('../boss-raids.js');

test('difficulty scales from each original value and old wins unlock only tier II', () => {
    assert.deepEqual(raids.tiers.map(({ id }) => raids.scale(120, id, 'hp')), [120, 156, 192]);
    assert.deepEqual(raids.tiers.map(({ id }) => raids.scale(12, id, 'damage')), [12, 14, 16]);
    assert.deepEqual(raids.progress(undefined, 'nurse', 6), { wins: 6, cleared: 1, dry: 0 });
});

test('the 21st attempt raises the shared chance by one point and a drop resets it', () => {
    const missing = ['shirt', 'pants', 'sneakers'];
    const dry = { wins: 19, cleared: 1, dry: 19 };
    const twentieth = raids.record(dry, 1, missing, () => 0.055);
    assert.deepEqual(twentieth, { next: { wins: 20, cleared: 1, dry: 20 }, item: null });
    assert.equal(raids.chance(2, twentieth.next.dry), 9);
    assert.equal(raids.chance(3, twentieth.next.dry), 13);
    assert.equal(raids.chance(1, 1000), 100);
    const twentyFirst = raids.record(twentieth.next, 1, missing, () => 0.055);
    assert.deepEqual(twentyFirst, { next: { wins: 21, cleared: 1, dry: 0 }, item: 'sneakers' });
    let calls = 0;
    const roll = () => { calls++; return 0; };
    const secondDrop = raids.record(twentyFirst.next, 2, ['shirt', 'pants'], roll);
    assert.equal(secondDrop.item, 'shirt');
    assert.equal(secondDrop.next.cleared, 2);
    assert.equal(calls, 1);
    assert.equal(raids.record(secondDrop.next, 2, [], roll).item, null);
    assert.equal(calls, 1);
    assert.equal(raids.rollForRaid('same-checkpoint'), raids.rollForRaid('same-checkpoint'));
});

test('legacy outfits and individually awarded items stack only permanent, fixed bonuses', () => {
    const context = vm.createContext({});
    const file = path.join(__dirname, '..', 'outfit-access.js');
    vm.runInContext(fs.readFileSync(file, 'utf8'), context);
    const outfit = context.PalataOutfitAccess;
    let access = outfit.normalize({ unlocked: ['burgundy', 'slate', 'olive'] });
    assert.equal(outfit.collection('olive', access).count, 1);
    assert.equal(outfit.collection('burgundy', access).count, 3);
    assert.equal(outfit.bonuses(access).accuracy, 1);
    assert.equal(outfit.bonuses(access).maxEnergy, 0);
    assert.equal(outfit.bonuses(access).damage, 5);
    access = outfit.awardPiece(access, 'gear-sand-shirt');
    assert.equal(outfit.collection('sand', access).count, 1);
    assert.equal(outfit.bonuses(access).maxHp, 0);
    access = outfit.awardPiece(access, 'gear-sand-pants');
    access = outfit.awardPiece(access, 'gear-sand-sneakers');
    const stats = { maxHp: 100, maxEnergy: 100, outfitAccess: access };
    outfit.applyVitals(stats);
    assert.equal(stats.maxHp, 102);
    outfit.applyVitals(stats);
    assert.equal(stats.maxHp, 102);
    assert.equal(raids.damage(50, 1, outfit.bonuses(access).damage), 55);
    assert.equal(raids.damage(10000, 2, outfit.bonuses(access).damage), 20005);
});
