const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../quest-engine.js');
// This browser module also registers a global. Keep it local to the v12 tests
// so suites running without process isolation can still test a missing floor.
function loadFloor(t) {
    const previous = globalThis.PalataFloor09Progress;
    const api = require('../floor09-progress.js');
    globalThis.PalataFloor09Progress = api;
    t.after(() => {
        if (previous === undefined) delete globalThis.PalataFloor09Progress;
        else globalThis.PalataFloor09Progress = previous;
    });
    return api;
}
const reload = s => E.restore(JSON.parse(JSON.stringify(s)));
const meet = (s, step, evidence) => E.apply(s, {type:'marko',step,...(evidence === undefined ? {} : {evidence})});
const write = (s, step, ids) => E.apply(s, {type:'markoWord',step,ids});
const visit = (s, room) => E.apply(s, {type:'markoVisit',room});
const shift = {version:6, room:'B', jobs:{k1:{count:1}, k2:{count:1}, k3:{count:1}}};
const finalClue = ['puzzled','askWord','bargain','errand','dispatch','rounds','lights','callback','answer','medical'];
const solved = {
    errand: {clue:'quarters'},
    rounds: {rubbing:63},
    lights: {offset:0,source:'406'},
    callback: {line:'831',beat:'..|.'},
    answer: {testimony:'name'}
};

test('An old completed shift opens the corridor encounter without requiring tea or adding a reward', () => {
    let s = reload(shift);
    assert.equal(s.klaraTea, false);
    for (const [room, step, issue] of [
        ['B','arrival'], ['nurse','warning'], ['ward406','first'], ['nurse','space'],
        ['B','paper'], ['ward406','delivery'], ['nurse','pause'], ['ward406','carrying'],
        ['ward406','puzzle1',1], ['ward406','friends'], ['B','bench'], ['B','seat'], ['B','signal'],
        ['B','missed'], ['nurse','where'], ['B','absence'], ['ward406','dazed'], ['B','tea'], ['ward406','ease'],
        ['nurse','issue'], ['ward406','second'], ['ward406','puzzle2',2], ['ward406','reply'],
        ['B','walk'], ['ward406','trust'], ['B','tomorrow'], ['ward406','lastPaper'],
        ['ward406','puzzle3',3], ['ward406','puzzled'], ['nurse','askWord'], ['doctor','bargain'],
        ['collector','errand'], ['doctor','dispatch'], ['903','rounds'], ['906','lights'], ['906','callback'],
        ['doctor','answer'], ['doctor','medical',3], ['ward406','missing'], ['ward404','overnight'], ['nurse','asking']
    ]) {
        if (step === 'rounds') {
            assert.equal(E.markoStage(s).room, 'stairs');
            assert.ok(E.apply(s, {type:'move',room:'stairs'}).ok);
            assert.ok(visit(s, '901').ok);
        }
        if (step === 'answer') {
            assert.ok(visit(s, '901').ok);
            assert.ok(visit(s, 'stairs').ok);
        }
        const stage = E.markoStage(s);
        assert.equal(stage.step, step);
        assert.equal(stage.room, room);
        assert.equal(stage.issue, issue);
        if (s.markoVisit) {
            if (room !== s.markoVisit) assert.ok(visit(s,room).ok);
        } else if (room !== s.room) assert.ok(E.apply(s, {type:'move',room}).ok);
        const before = structuredClone(s);
        if (finalClue.includes(step)) assert.deepEqual(s.markoWords, [1,2,3,4]);
        else assert.equal(Object.hasOwn(s,'markoWords'), false);
        if (issue) {
            const answers = step === 'medical' ? [[1,2,3,4,5]] : [[3],[3,1],[2,1,3],[1,2,3,4]];
            for (const ids of answers) {
                assert.equal(meet(s, step).ok, false);
                assert.deepEqual(write(s, step, ids), {ok:true,message:''});
                assert.ok(E.supportsSave(s));
                s = reload(s);
                assert.deepEqual(s, {...before,markoWords:ids});
            }
        }
        assert.deepEqual(meet(s, step, solved[step]), {ok:true,message:''});
        assert.equal(meet(s, step, solved[step]).ok, false);
        const expected = {...before,marko:stage.next};
        if (step === 'puzzle3') expected.markoWords = [1,2,3,4];
        if (step === 'answer') expected.markoTestimony = 'name';
        if (step === 'medical') delete expected.markoWords;
        if (step === 'missing') delete expected.markoTestimony;
        assert.deepEqual(s, expected);
        assert.ok(E.supportsSave(s));
        s = reload(s);
    }
    assert.equal(s.marko, 'gone');
    assert.equal(E.markoStage(s).room, null);
    assert.equal(meet(s,'gone').ok, false);
    assert.equal(meet(s,'arrival').ok, false);
});

test("The doctor's door is locked in patient mode only on the day of the missed meeting", () => {
    for (const marko of ['missed','where','absence']) {
        const s = reload({...shift,marko,allSectionsUnlocked:true});
        assert.equal(E.roomAvailable(s,'doctor'), false);
        assert.ok(!E.destinations(s).includes('doctor'));
        assert.ok(E.destinations(s).includes('ward407'));
        assert.equal(E.apply(s,{type:'move',room:'doctor'}).ok, false);
        assert.equal(s.room,'B');
        assert.notEqual(reload({...s,room:'doctor'}).room,'doctor');

        assert.ok(E.apply(s,{type:'switch'}).ok);
        assert.ok(E.apply(s,{type:'move',room:'doctor'}).ok);
        assert.ok(E.actions(s).some(a => a.id === 'boss:doctor'));
        assert.ok(E.apply(s,{type:'switch'}).ok);
        assert.notEqual(s.room,'doctor');
        assert.equal(E.roomAvailable(s,'doctor'),false);
        assert.equal(E.markoStage(s).step,marko);
    }
    for (const marko of ['signal','dazed','bargain','gone']) {
        const s = reload({...shift,marko});
        assert.ok(E.apply(s,{type:'move',room:'doctor'}).ok);
        assert.ok(E.actions(s).some(a => a.id === 'accept:d1'));
    }
});

test('The medical word cannot be entered before completing the errands or away from the doctor', () => {
    for (const marko of ['puzzle3', ...finalClue]) {
        const s = reload({...shift,marko,markoWords:[1,2,3,4]});
        assert.equal(s.marko,marko);
        s.room = marko === 'medical' ? 'ward406' : E.markoStage(s).room;
        const before = structuredClone(s);
        assert.equal(write(s,marko,[1,2,3,4,5]).ok,false);
        assert.equal(write(s,'medical',[1,2,3,4,5]).ok,false);
        assert.equal(meet(s,'medical').ok,false);
        assert.deepEqual(s,before);
    }
    const s = reload({...shift,marko:'puzzle3',room:'ward406'});
    assert.equal(write(s,'puzzle3',[5]).ok,false);
    assert.equal(meet(s,'missing').ok,false);
});

test('Resuming the errands restores the four known words without solving the last one', () => {
    for (const marko of finalClue) {
        for (const markoWords of [undefined,[1,2,3],[1,2,3,4,4],[1,2,3,4,'5']]) {
            const s = reload({...shift,room:'doctor',marko,markoWords});
            assert.equal(s.marko,marko);
            assert.deepEqual(s.markoWords,[1,2,3,4]);
            assert.equal(meet(s,'medical').ok,false);
        }
    }
    const early = reload({...shift,room:'doctor',marko:'answer',markoWords:[1,2,3,4,5]});
    assert.ok(meet(early,'answer',solved.answer).ok);
    assert.equal(meet(early,'medical').ok,false);
    assert.ok(write(early,'medical',[1,2,3,4,5]).ok);
});

test('Doctor errands require their own evidence in the right room and patient mode', () => {
    for (const [marko,room,invalid] of [
        ['errand','collector',[{clue:'hour'}, {clue:['quarters']}, solved.rounds]],
        ['rounds','903',[{rubbing:0}, {rubbing:62}, {rubbing:127}, {rubbing:'63'}, solved.lights]],
        ['lights','906',[{offset:1,source:'406'}, {offset:'0',source:'406'}, {offset:0,source:406},
            {offset:0,source:'407'}, {offset:0}, {source:'406'}, solved.callback]],
        ['callback','906',[{line:'831'}, {beat:'..|.'}, {line:'222',beat:'..|.'},
            {line:831,beat:'..|.'}, {line:'831',beat:'.|..'}, solved.answer]],
        ['answer','doctor',[{testimony:'other'}, {testimony:['name']}, solved.errand]]
    ]) {
        const onReferral = room === '903' || room === '906';
        const s = reload({...shift,marko,room:onReferral?'stairs':room,jobs:{...shift.jobs,d1:{active:true}}});
        if (onReferral) {
            assert.ok(visit(s,'901').ok);
            assert.equal(meet(s,marko,solved[marko]).ok,false);
            assert.ok(visit(s,room).ok);
        }
        const before = structuredClone(s);
        for (const evidence of [undefined,null,false,1,'',[],{},...invalid]) {
            assert.equal(meet(s,marko,evidence).ok,false,marko + ' ' + JSON.stringify(evidence));
            assert.deepEqual(s,before);
        }
        for (const patch of [{room:'ward406'}, {mode:'trip'}, {battle:'doctor'}, {floor09:{active:true}}]) {
            const other = {...s,...patch};
            assert.equal(meet(other,marko,solved[marko]).ok,false);
            assert.deepEqual(other,{...before,...patch});
        }
        assert.ok(meet(s,marko,solved[marko]).ok);
        assert.deepEqual(s.jobs,before.jobs);
        assert.deepEqual(s.world,before.world);
    }
});

test('The referral is a patient-only route via 901, never a bypass to regular floor 9', t => {
    const F9 = loadFloor(t);
    const s = reload({...shift,marko:'rounds',room:'stairs'});
    const before = structuredClone(s);
    for (const patch of [{room:'doctor'}, {mode:'trip'}, {battle:'doctor'}, {floor09:{active:true}},
        {jobs:{}}, {marko:'dispatch'}, {marko:'answer'}, {marko:'medical'}, {marko:'gone'}]) {
        const other = {...s,...patch};
        assert.equal(visit(other,'901').ok,false);
        assert.deepEqual(other,{...before,...patch});
    }
    for (const room of ['903','906','A','B','stairs',901]) assert.equal(visit(s,room).ok,false);
    assert.equal(meet(s,'rounds',solved.rounds).ok,false);
    assert.deepEqual(s,before);
    assert.ok(visit(s,'901').ok);
    for (const room of ['906','907','912','913','C','doctor','__proto__',903,['903']]) {
        assert.equal(visit(s,room).ok,false);
    }
    assert.deepEqual(s,{...before,markoVisit:'901'});
    assert.ok(visit(s,'A').ok);
    assert.ok(visit(s,'903').ok);
    for (const event of [{type:'switch'}, {type:'move',room:'ward406'}, {type:'unlockAll'},
        {type:'action',id:'descend'}, {type:'interact',id:'stairsPatient',choice:'sign'},
        {type:'markoVisit',room:'stairs'}, {type:'markoVisit',room:'906'}]) {
        assert.equal(E.apply(s,event).ok,false);
    }
    assert.deepEqual(s,{...before,markoVisit:'903'});
    assert.ok(visit(s,'901').ok);
    assert.ok(visit(s,'stairs').ok);
    assert.deepEqual(s,before);
    assert.equal(F9.enter(F9.initial(),'patient').ok,false);
});

test('Old errands resume on referral without overwriting normal progress or trapping a visit after reload', t => {
    const F9 = loadFloor(t);
    const floor09 = F9.initial();
    Object.assign(floor09.notes,{plan:true,examination:true,anchor:true});
    Object.assign(floor09.preparation.AB,{cleared:true,tested:true});
    floor09.clears.fixator = floor09.story.fixator = true;
    floor09.commissions.metronome = 2;
    for (const [marko,room] of [['rounds','ward407'],['lights','B']]) {
        for (const save of [reload(shift),{...reload(shift),version:12,floor09,flags:{exit:true,unlockB:true,unlockC:true}}]) {
            let s = reload({...save,room,marko,markoWords:[1,2,3,4]});
            assert.equal(s.version,save.version);
            assert.equal(s.marko,marko);
            assert.equal(meet(s,marko,solved[marko]).ok,false);
            assert.equal(E.markoStage(s).room,'stairs');
            assert.ok(E.apply(s,{type:'move',room:'stairs'}).ok);
            const before = structuredClone(s);
            function travelTo(id) {
                assert.ok(visit(s,id).ok);
                assert.ok(E.supportsSave(s));
                const restored = reload(s);
                assert.deepEqual(restored,s);
                assert.equal(restored.markoVisit,id==='stairs'?undefined:id);
                s=restored;
            }
            travelTo('901');
            if (marko==='rounds') {
                travelTo('903');
                assert.ok(meet(s,'rounds',solved.rounds).ok);
            }
            travelTo('B');
            travelTo('906');
            assert.ok(meet(s,'lights',solved.lights).ok);
            travelTo('901');
            travelTo('stairs');
            assert.deepEqual(s,{...before,marko:'callback'});
            assert.ok(E.apply(s,{type:'move',room:'ward406'}).ok);
            assert.equal(E.markoStage(s).room,'stairs');
            assert.ok(E.apply(s,{type:'move',room:'stairs'}).ok);
            travelTo('901');
            travelTo('906');
            assert.ok(meet(s,'callback',solved.callback).ok);
            s=reload(s);
            assert.equal(s.markoVisit,'906');
            assert.equal(meet(s,'answer',solved.answer).ok,false);
            travelTo('901');
            travelTo('stairs');
            assert.equal(visit(s,'901').ok,false);
            // The optional return to 406 is an ordinary visit to section B on floor 10.
            assert.deepEqual(s,{...before,visited:{...before.visited,B:true},marko:'answer'});
            assert.equal(E.markoStage(s).room,'doctor');
        }
    }
});

test('Invalid referral locations are discarded without losing the existing quest or the ordinary floor', t => {
    const F9 = loadFloor(t);
    const s = reload({...shift,marko:'rounds',room:'stairs'});
    const active = {...s,version:12,flags:{...s.flags,exit:true},floor09:{...F9.initial(),active:true}};
    for (const patch of [{room:'ward407'}, {mode:'trip'}, {marko:'dispatch'}, {marko:'gone'}, active]) {
        const raw = {...s,...patch};
        assert.deepEqual(reload({...raw,markoVisit:'901'}),reload(raw));
    }
    for (const markoVisit of ['906','912','stairs','C','__proto__',901,['901'],{},null]) {
        assert.deepEqual(reload({...s,markoVisit}),s);
    }
});

test('Each testimony survives solving the last word and expires on leaving the empty ward', () => {
    for (const testimony of ['name','silent','sound']) {
        let s = reload({...shift,marko:'answer',room:'doctor'});
        assert.ok(meet(s,'answer',{testimony}).ok);
        s = reload(s);
        assert.equal(s.marko,'medical');
        assert.equal(s.markoTestimony,testimony);
        assert.deepEqual(s.markoWords,[1,2,3,4]);
        assert.ok(write(s,'medical',[1,2,3,4,5]).ok);
        assert.ok(meet(s,'medical').ok);
        s = reload(s);
        assert.equal(s.marko,'missing');
        assert.equal(s.markoTestimony,testimony);
        assert.ok(E.apply(s,{type:'move',room:'ward406'}).ok);
        assert.ok(meet(s,'missing').ok);
        assert.equal(s.marko,'overnight');
        assert.equal(Object.hasOwn(s,'markoTestimony'),false);
    }
    for (const marko of ['medical','missing']) {
        for (const markoTestimony of [undefined, false, 'other', ['name']]) {
            const s = reload({...shift,marko,markoTestimony});
            assert.equal(s.marko,marko);
            assert.equal(Object.hasOwn(s,'markoTestimony'),false);
        }
    }
    for (const marko of ['answer','overnight','asking','gone']) {
        const s = reload({...shift,marko,markoTestimony:'sound'});
        assert.equal(Object.hasOwn(s,'markoTestimony'),false);
    }
});

test('Visiting Marko or reading the newspaper cannot advance the story from 406', () => {
    for (const marko of [...finalClue.slice(1), 'overnight', 'asking', 'gone']) {
        const s = reload({...shift,room:'ward406',marko});
        assert.equal(s.marko,marko);
        const before = structuredClone(s);
        for (const step of ['revisit','proof',marko]) {
            assert.equal(meet(s,step,solved[step]).ok,false);
        }
        assert.deepEqual(s,before);
    }
});

test('Reporting the recording, getting the answer and asking Klara cannot skip their prerequisites', () => {
    for (const [marko, room, step] of [
        ['errand','doctor','dispatch'], ['dispatch','doctor','answer'], ['rounds','doctor','answer'],
        ['lights','doctor','answer'], ['callback','doctor','answer'], ['missing','nurse','asking'], ['overnight','nurse','asking']
    ]) {
        const s = reload({...shift,marko,room});
        assert.equal(s.marko,marko);
        const before = structuredClone(s);
        assert.equal(meet(s,step,solved[step]).ok,false);
        assert.deepEqual(s,before);
    }
});

test('Previous saves resume at their named meeting, including the empty ward', () => {
    for (const step of ['arrival','warning','first','space','paper','carrying','friends',
        'bench','signal','issue','tomorrow','missing','asking','gone']) {
        const s = reload({...shift,marko:step,markoWords:[1,2,3,4]});
        assert.equal(E.markoStage(s).step, step);
        assert.equal(Object.hasOwn(s,'markoWords'), false);
        assert.equal(write(s, step, [1]).ok, false);
    }
    // Saves at or past the doctor's answer must not rewind to the new errands.
    for (const [marko, room, next] of [
        ['answer','doctor','medical'], ['medical','doctor','missing'],
        ['missing','ward406','overnight'], ['asking','nurse','gone']
    ]) {
        const markoWords = marko === 'medical' ? [1,2,3,4,5] : [1,2,3,4];
        const s = reload({...shift,room,marko,markoWords});
        assert.ok(meet(s,marko,solved[marko]).ok);
        assert.equal(s.marko,next);
    }
});

test('Word events cannot skip, replace, repeat or cross issues, locations or game modes', () => {
    const s = reload({...shift,room:'ward406',marko:'puzzle2',markoWords:[1,3]});
    const before = structuredClone(s);
    for (const ids of [null,1,'123',[],[1],[1,3],[3,1],[1,2,4],[1,2,3,4],[1,3,3],
        [1,3,'2'],[1,3,1.5],[1,3,0],[1,3,5],[1,3,,]]) {
        assert.equal(write(s, 'puzzle2', ids).ok, false);
        assert.deepEqual(s, before);
    }
    assert.equal(write(s,'puzzle1',[1,3,2]).ok, false);
    for (const patch of [{room:'B'}, {mode:'trip'}, {battle:'doctor'}, {floor09:{active:true}}, {jobs:{}}]) {
        const other = {...s,...patch};
        assert.equal(write(other,'puzzle2',[1,3,2]).ok, false);
        assert.deepEqual(other, {...before,...patch});
    }
    const trip = reload({...s,room:'ward404',mode:'trip'});
    assert.equal(E.markoStage(trip),null);
    const resumed = reload({...trip,room:'ward406',mode:'patient'});
    assert.deepEqual(resumed.markoWords, [1,3]);
    const answers = [1,3,2];
    assert.ok(write(resumed, 'puzzle2', answers).ok);
    answers.push(4);
    assert.equal(meet(resumed, 'puzzle2').ok, false);
    assert.deepEqual(resumed.markoWords,[1,3,2]);
});

test('Malformed crossword data cannot finish a puzzle or break the rest of a save', () => {
    for (const markoWords of [false, '1234', {length:4}, [1,2,3,3], [1,2,3,0], [1,2,3,'4'], [1,2,3,4,5]]) {
        const s=reload({...shift,room:'ward406',marko:'puzzle1',markoWords});
        assert.equal(s.marko,'puzzle1');
        assert.equal(Object.hasOwn(s,'markoWords'),false);
        assert.equal(meet(s,'puzzle1').ok,false);
        assert.equal(write(s,'puzzle1',[4]).ok,true);
    }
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

test('The stair sign and the physician referral are independent on the same landing', () => {
    const s = reload({...shift,marko:'rounds',room:'stairs'});
    assert.ok(E.actions(s).some(a => a.id === 'stairsPatient'));
    for (const choice of ['sign','mark'])
        assert.ok(E.apply(s,{type:'interact',id:'stairsPatient',choice}).ok);
    assert.equal(s.flags.stairsSeen,true);
    assert.ok(visit(s,'901').ok);
    assert.ok(visit(s,'stairs').ok);
    assert.equal(s.marko,'rounds');
    assert.equal(s.flags.exit,false);
});
