'use strict';

// Explicit pre-upgrade save fixture. Fresh acceptance in the active build
// uses r5; these tests exercise the contract already issued by v9/v10.
const assert = require('node:assert/strict');
const E = require('../quest-engine.js');
const Work = require('../quest-job-model.js');

function loadIssuedV4(state, id, count = 0) {
    assert.ok(['k2', 'd1'].includes(id));
    const raw = JSON.parse(JSON.stringify(state));
    raw.version = 10;
    raw.room = E.jobs[id].giver;
    const work = id === 'd1' ? {
        order: 'd1:' + (count + 1),
        initial: Object.fromEntries(['ward407', 'ward408'].map(room => [
            room,
            {
                condition: raw.world.callEquipment[room].condition,
                revision: raw.world.callEquipment[room].revision
            }
        ]))
    } : {};
    const issued = {revision: 4, active: true, count, startTrip: raw.trip, variant: count % 3, done: {}, work};
    raw.jobs[id] = {...issued, ...Work.restore(id, issued)};
    assert.equal(E.supportsSave(raw), true, 'the old fixture must be recognized as a supported v10 save');
    const restored = E.restore(raw);
    assert.equal(restored.jobs[id].revision, 4);
    Object.assign(state, restored);
    return state.jobs[id];
}

// Before Klara's orders became single-use, a v11 save could already contain
// the next linen order alongside the last reviewed bed (or just an old count).
function issuedLinenRepeat(state) {
    const raw = JSON.parse(JSON.stringify(state));
    const count = raw.jobs.k2.count;
    assert.ok(count > 0 && !raw.jobs.k2.active);
    raw.version = 11;
    raw.room = 'nurse';
    raw.jobs.k2 = {
        revision: 5, active: true, count, startTrip: raw.trip, variant: count % 3, done: {},
        work: {
            selected: [], shortageNoted: false, reserveGranted: false, selectedReserve: [],
            selectedPiece: null, placed: [], preparationStarted: false,
            draftScene: {required: false, phase: 'pending', method: null, spread: false, windowState: 'open'}
        }
    };
    raw.interactions['job:linen'] = raw.interactions['job:deliver'] = 0;
    assert.equal(E.supportsSave(raw), true);
    const restored = E.restore(raw);
    assert.deepEqual(restored.jobs.k2, raw.jobs.k2);
    return restored;
}

module.exports = {loadIssuedV4, issuedLinenRepeat};
