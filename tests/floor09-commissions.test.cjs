'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const F = require('../floor09-progress.js');
require('../floor09-commissions.js');
function inRoom(room) {
    const floor = F.enter(F.initial(),'trip').state;
    return F.apply(floor,'patient','move:' + room).state;
}

test('older active and inactive v1 records gain two untouched optional tasks', () => {
    for (const floor of [F.initial(),inRoom('906')]) {
        const legacy = structuredClone(floor);
        delete legacy.commissions; delete legacy.story;
        const restored = F.restore(legacy);
        assert.deepEqual(restored, floor);
        assert.deepEqual(PalataFloor09Commissions.journal(F.view(restored,'patient')), []);
    }
    for (const invalid of [null,[],{},false,{fixator:1}, {fixator:-1,metronome:0},
        {fixator:0,metronome:'1'}, {fixator:0,metronome:4}, {fixator:.5,metronome:1},
        {fixator:0,metronome:0,other:0}]) {
        assert.equal(F.restore({...inRoom('903'),commissions:invalid}),null);
    }
});
for (const [giver,room,steps] of [
    ['fixator','903',['accept','split','seat']],
    ['metronome','906',['accept','listen','pattern-1101']]
]) {
    test(giver + ' task requires room, Patient mode and all three persisted steps in order', () => {
        let floor = inRoom(room);
        const start = structuredClone(floor);
        const action = name => 'commission:'+giver+':'+name;
        const apply = (state,name) => F.apply(state,'patient',action(name));
        for (const input of [steps[1],steps[2],steps[0]+':extra','washer','pattern-1110']) assert.equal(apply(floor,input).ok,false);
        assert.equal(F.apply(floor,'trip',action(steps[0])).ok,false);
        assert.equal(apply(inRoom('901'),steps[0]).ok,false);
        assert.equal(apply(F.initial(),steps[0]).ok,false);
        assert.deepEqual(floor, start);
        for (const [i,input] of steps.entries()) {
            const result = apply(floor,input);
            assert.equal(result.ok,true); assert.equal(result.reward,undefined);
            assert.equal(floor.commissions[giver],i);
            floor = F.restore(JSON.parse(JSON.stringify(result.state)));
            assert.equal(floor.commissions[giver],i+1);
            assert.equal(apply(floor,input).ok,false);
            assert.equal(PalataFloor09Commissions.journal(F.view(floor,'patient'))[0].id,'commission-'+giver);
        }
        assert.deepEqual(F.view(floor,'trip').gates,F.view(start,'trip').gates);
        assert.deepEqual({...floor,commissions:start.commissions},start);
    });
}
test('duet track needs both completed jobs, remembers correct reel across reload and pays only with the forecast', () => {
    const a = inRoom('912');
    const action = (state,id) => F.apply(state,'patient','commission:duo:'+id);
    assert.equal(action(a,'accept').ok,false);
    const legacy = {...a,commissions:{fixator:3,metronome:3}};
    assert.deepEqual(F.restore(legacy).commissions,{...legacy.commissions,duo:0});
    assert.equal(F.restore({...a,commissions:{fixator:3,metronome:2,duo:1}}),null);
    let floor = action(legacy,'accept').state;
    assert.equal(action(floor,'signal').ok,false);
    floor = F.restore(action(floor,'pressure').state);
    assert.equal(action(floor,'pressure').ok,false);
    const finish = action(floor,'signal');
    assert.equal(finish.ok,true);
    assert.equal(finish.state.commissions.duo,3);
    assert.equal(finish.reward,undefined);
    assert.equal(action(finish.state,'signal').ok,false);
    assert.deepEqual(F.view(finish.state,'trip').gates,F.view(a,'trip').gates);
});
