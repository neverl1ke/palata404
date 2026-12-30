'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const D=require('../diagnostic-story.js');
const C=require('../lower-catalog.js');
const R=require('../lower-route.js');
const P=require('../lower-progress.js');
const saved = () => ({version:12,mode:'patient',floor09:{room:'901',active:true,clears:{duo:true}}});

test('912 is the only prerequisite for recovering the paper; no spoilers or duplicate records',()=>{
    for(const ending of [null,'window','sound']) {
        const s=saved();
        s.floor09.story={knocksEnding:ending};
        s.floor09.clears.duo=false;
        assert.equal(D.action(s),null);
        assert.deepEqual(D.context(s).notes,[]);
        s.floor09.clears.duo=true;
        assert.ok(D.valid(s));
        assert.equal(D.stage(s),'filed');
        assert.match(D.action(s),/підкладку/);
        assert.equal(D.directoryBlocked(s),false);
        s.diagnostic='legacy-read';
        assert.equal(D.stage(s),'read');
        assert.equal(D.directoryBlocked(s),false);
        s.diagnostic='read';
        assert.equal(D.directoryBlocked(s),true);
        assert.match(D.action(s),/сестрою/);
        assert.equal(D.context(s).notes.length,1);
        s.diagnostic='sealed';
        assert.match(D.action(s),/801/);
        s.mode='trip';
        assert.doesNotMatch(D.action(s),/801/);
        s.floor09.room='912';
        assert.equal(D.action(s),null);
        s.floor09Battle={};
        s.diagnostic='filed';
        assert.equal(D.action(s),null);
        s.diagnostic='unknown';
        assert.equal(D.valid(s),false);
    }
});
test('known knocks and the disappearance are distinct milestones',()=>{
    const tape=R.floors[8].rooms.find(r=>r.id==='810');
    const exit=R.floors[8].rooms.find(r=>r.id==='812');
    for(const [marko,known,gone] of [[undefined,false,false],['first',false,false],['walk',true,false],
        ['medical',true,false],['missing',true,false],['asking',true,true],['gone',true,true]]) {
        const story=D.context({...saved(),marko});
        assert.equal(story.known,known);
        assert.equal(story.gone,gone);
        assert.equal(tape.story({tape:true},{},'patient',story).text.includes('Марко'),known);
        assert.equal(exit.story({complete:true},{},'trip',story).text.includes('Марка'),gone);
    }
});
test('existing route and boss ledger reconstruct one case even without any trophies',()=>{
    const s=saved();
    s.lower=P.enter(P.initial(),'8');
    assert.equal(D.stage(s),'sealed');
    assert.equal(D.context(s).notes.length,2);
    Object.keys(s.lower.routes[8].steps).forEach(k=>s.lower.routes[8].steps[k]=true);
    for (const b of C.bosses){
        assert.match(b.art.patient,/patient\.webp$/);
        assert.ok(b.archiveNote.includes('404'));
        s.lower.ledger[b.id].wins.normal=1;
    }
    const notes=D.context(s).notes;
    assert.equal(new Set(notes.map(([title])=>title)).size,8);
    for(const b of C.bosses)s.lower.ledger[b.id].wins.normal++;
    assert.deepEqual(D.context(JSON.parse(JSON.stringify(s))).notes,notes);
    assert.equal(R.floors[7],undefined);
});
test('812 keeps the approval anonymous in the scene and in the restored case file',()=>{
    const exit=R.floors[8].rooms.find(r=>r.id==='812');
    const s=saved();
    s.lower=P.enter(P.initial(),'8');
    assert.ok(!D.context(s).notes.some(([title])=>title.startsWith('812')));
    s.lower.routes[8].steps.complete=true;
    const restored=JSON.parse(JSON.stringify(s));
    const entries=D.context(restored).notes.filter(([title])=>title.startsWith('812'));
    assert.equal(entries.length,1);
    for(const text of [entries[0][1], ...['patient','trip'].map(mode=>
        exit.story(restored.lower.routes[8].steps,{},mode,D.context(restored)).text)]) {
        assert.match(text,/404/);
        assert.match(text,/Віза є, але підпис нерозбірливий/);
        assert.doesNotMatch(text,/головн\p{L}*\s+лікар/iu);
    }
});
