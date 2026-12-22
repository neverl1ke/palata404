const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function fixture() {
    const summary = { replaceChildren() { this.values = []; }, append(...values) { this.values.push(...values); } };
    const cases = {};
    const api = vm.createContext({
        window: {}, document: { getElementById: () => summary, createElement: () => ({}) },
        escapeHTML: value => value,
        staffArchiveState: { cases, processedRaids: {} }
    });
    for (const file of ['staff-archive-data.js', 'night-call.js']) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), api);
    }
    vm.runInContext('function staffCaseConfig(id) {return STAFF_ARCHIVE_CASES[id]}', api);
    return { story: api.window.PalataNightCall, archive: api.staffArchiveState, cases, summary };
}

test('staff memories respect individual saved wins and never edit documents or pity', () => {
    const { story, cases, archive } = fixture();
    assert.equal(story.observations('doctor'), '');
    assert.equal(story.record('floor09-duo'), null);
    for (const boss of ['nurse','doctor']) {
        const entry = cases[boss] = { victories: 0, documents: {}, misses: 23 };
        const lines = new Set();
        for (const n of [0,1,2,3,4,5,6,41]) {
            entry.victories = n;
            const snapshot = JSON.stringify(archive);
            const r = story.record(boss);
            assert.equal(r.notes.length, Math.min(5,n));
            if (n) lines.add(r.notes.at(-1));
            assert.equal(r.found, 0);
            assert.equal(r.available, 2);
            assert.equal((story.observations(boss).match(/<li>/g)||[]).length, Math.min(5,n));
            assert.equal(JSON.stringify(archive), snapshot);
        }
        assert.equal(lines.size, 5);
        assert.match(story.record(boss).question, /свідчень/);
    }
    cases.nurse.documents = {'001-02':1,'001-03':2};
    assert.match(story.record('nurse').question, /деталі/);
    assert.equal(story.record('doctor').found, 0);
});

test('only a credited win shows an excerpt, with no duplicate and no sixth reward', () => {
    const { story, cases, archive, summary } = fixture();
    const result = { boss:{id:'nurse'}, battleId:'one' };
    cases.nurse={victories:1,documents:{},misses:1};
    story.summary(result);
    assert.equal(summary.hidden,true);
    archive.processedRaids.one = {bossId:'nurse'};
    story.summary(result);
    story.summary(result);
    assert.equal(summary.hidden,false);
    assert.equal(summary.values.length,2);
    assert.equal(summary.values[1],story.record('nurse').notes[0]);
    cases.nurse.victories=6;
    story.summary(result);
    assert.equal(summary.hidden,true);
    assert.equal(summary.values.length,0);
});
