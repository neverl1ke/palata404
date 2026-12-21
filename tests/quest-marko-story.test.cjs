const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../quest-engine.js');
const reload = s => E.restore(JSON.parse(JSON.stringify(s)));
const meet = (s, step) => E.apply(s, {type:'marko',step});
const shift = {version:6, room:'B', jobs:{k1:{count:1}, k2:{count:1}, k3:{count:1}}};

test('An old completed shift opens the corridor encounter without requiring tea or adding a reward', () => {
    let s = reload(shift);
    assert.equal(s.klaraTea, false);
    for (const [room, step] of [
        ['B','arrival'], ['nurse','warning'], ['ward406','first'], ['nurse','space'],
        ['B','paper'], ['ward406','carrying'], ['ward406','friends'], ['B','bench'],
        ['nurse','issue'], ['ward406','missing'], ['nurse','asking']
    ]) {
        assert.equal(E.markoStage(s).step, step);
        if (room !== s.room) assert.ok(E.apply(s, {type:'move',room}).ok);
        const before = structuredClone(s);
        assert.deepEqual(meet(s, step), {ok:true,message:''});
        assert.equal(meet(s, step).ok, false);
        assert.deepEqual(s, {...before,marko:E.markoStage(before).next});
        assert.ok(E.supportsSave(s));
        s = reload(s);
    }
    assert.equal(s.marko, 'gone');
    assert.equal(E.markoStage(s).room, null);
    assert.equal(meet(s,'gone').ok, false);
    assert.equal(meet(s,'arrival').ok, false);
});

test('Room, mode, outstanding work, stale replies and active fights guard every meeting', () => {
    const s = reload(shift);
    for (const patch of [{mode:'trip'}, {room:'nurse'}, {battle:'nurse'}, {floor09:{active:true}},
        {jobs:{}}, {jobs:{...shift.jobs,k2:{count:1,active:true}}}]) {
        const other = {...s,...patch};
        assert.equal(meet(other,'arrival').ok, false);
        assert.deepEqual(other, {...s,...patch});
    }
    assert.equal(meet(s,'friends').ok, false);
    assert.equal(E.markoStage(reload({...shift,marko:'__proto__'})).step,'arrival');
    assert.equal(E.markoStage(reload({...shift,marko:'gone',jobs:{}})),null);
    assert.ok(meet(s, 'arrival').ok);
    const trip=reload({...s,mode:'trip',room:'ward404'});
    assert.equal(E.markoStage(trip),null);
    assert.equal(E.markoStage(reload({...trip,mode:'patient'})).step,'warning');
});
