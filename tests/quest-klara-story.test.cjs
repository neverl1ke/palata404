const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../quest-engine.js');
const N = require('../quest-navigation.js');
const {nextOperation} = require('./quest-workbench-solver.cjs');
const {loadIssuedV4} = require('./quest-issued-v4.cjs');

function apply(s, event) {
  const result = E.apply(s, event);
  assert.ok(result.ok, result.message);
  return result;
}
function move(s, room) {
  if (s.room !== room) apply(s, {type:'move', room});
}
function blocked(s, id) {
  const before = structuredClone(s);
  assert.ok(!E.actions(s).some(a => a.id === id));
  assert.equal(E.apply(s, {type:'action', id}).ok, false);
  assert.deepEqual(s, before);
}
function reload(s) {
  assert.ok(E.supportsSave(s));
  return E.restore(JSON.parse(JSON.stringify(s)));
}
function solve(s, room, id) {
  move(s, room);
  for (let step = 0; step < 32; step++) {
    const board = E.workbench(s, id);
    if (!board && step) return;
    assert.ok(board, id);
    const {op, value} = nextOperation(board);
    assert.ok(!apply(s, {type:'work', id, op, value}).reward);
  }
  assert.fail(id);
}

test('Klara issues one order at a time and ends the story after three distinct hand-ins', () => {
  let s = E.initial();
  move(s, 'nurse');
  const ids = ['k1','k2','k3'];
  const work = [[['procedure','job:tag']], [['linen','job:linen'],['ward406','job:deliver']], [['procedure','job:copies']]];
  for (const [completed, id] of ids.entries()) {
    assert.deepEqual(E.klaraStory(s), {ids, completed, total:3, active:[], next:id, finished:false});
    for (const other of ids.filter(k => k !== id)) blocked(s, 'accept:' + other);
    apply(s, {type:'action', id:'accept:' + id});
    assert.deepEqual(E.klaraStory(s).active, [id]);
    assert.equal(E.klaraStory(s).next, null);
    if (id === 'k1') {
      for (const guide of [E.guide(s, 'k3'), N.guide(E, s, 'k3')]) {
        assert.ok(guide.locked && guide.text.includes(E.jobs.k1.title));
        assert.equal(guide.room, 'procedure');
      }
    }
    for (const [room, job] of work[completed]) solve(s, room, job);
    if (id === 'k2') {
      apply(s, {type:'action', id:'job:pickupLinen'});
      move(s, 'linen');
      apply(s, {type:'action', id:'job:laundry'});
    }
    move(s, 'nurse');
    s = reload(s);
    assert.equal(E.klaraStory(s).completed, completed);
    if (id !== 'k3') blocked(s, 'accept:' + ids[completed + 1]);
    const claim = apply(s, {type:'action', id:'claim:' + id});
    assert.deepEqual(claim.reward, {kind:'job', job:id, id:id + ':1', ...E.payouts[id]});
    s = reload(s);
    blocked(s, 'claim:' + id);
  }
  assert.deepEqual(E.klaraStory(s), {ids, completed:3, total:3, active:[], next:null, finished:true});
  for (const id of ids) blocked(s, 'accept:' + id);
  assert.ok(N.guide(E, s, 'k2').complete);
  assert.ok(s.world.linen406.prepared && s.world.linen406.reviewed);
});

test('Old simultaneous orders can be claimed out of sequence, then resume at the first missing job', () => {
  const s = reload({version:6, room:'nurse', flags:{unlockB:true}, cargo:['copies','delivery'], jobs:{
    k2:{active:true, count:4, done:{linen:true, deliver:true}},
    k3:{active:true, count:0, done:{copies:true}}
  }});
  assert.deepEqual(E.klaraStory(s).active, ['k2','k3']);
  blocked(s, 'accept:k1');
  apply(s, {type:'action', id:'claim:k3'});
  blocked(s, 'accept:k1');
  assert.equal(apply(s, {type:'action', id:'claim:k2'}).reward.id, 'k2:5');
  assert.equal(E.klaraStory(s).completed, 2);
  assert.equal(E.klaraStory(reload(s)).next, 'k1');
  assert.ok(!s.world.linen406);
  move(s, 'doctor');
  apply(s, {type:'action', id:'accept:d3'});
  const bed = E.workbench(s, 'job:baseline').options.find(option => option.id === 'bed406');
  assert.equal(bed.available, false);
  assert.match(bed.reason, /Стара заявка.*табличку в коридорі A/);
  apply(s, {type:'work', id:'job:baseline', op:'chooseSubject', value:'signA'});
  assert.equal(N.guide(E, s, 'd3').room, 'A');
});

test('An old repeat still gets its reserve and legacy 407/408 service remains available after closure', () => {
  let s = E.initial();
  s.jobs = {k1:{count:1}, k3:{count:1}};
  s.flags = {unlockB:true, unlockC:true};
  for (const room of ['ward407','ward408']) s.world.callEquipment[room].condition = 'noResponse';
  loadIssuedV4(s, 'd1');
  loadIssuedV4(s, 'k2', 1);
  assert.equal(E.klaraStory(s).finished, false);
  move(s, 'linen');
  apply(s, {type:'work', id:'job:linen', op:'noteShortage'});
  s = reload(s);
  assert.equal(N.guide(E, s, 'k2').room, 'nurse');
  solve(s, 'nurse', 'job:linenReserve');
  solve(s, 'linen', 'job:linen');
  solve(s, 'ward406', 'job:deliver');
  move(s, 'nurse');
  apply(s, {type:'action', id:'claim:k2'});
  assert.ok(E.klaraStory(s).finished);
  blocked(s, 'accept:k2');
  for (const n of [407,408]) solve(s, 'ward' + n, 'job:bell' + n);
  solve(s, 'doctor', 'job:callReview');
  for (const n of [407,408]) {
    solve(s, 'nurse', 'job:callService' + n);
    solve(s, 'ward' + n, 'job:callRetest' + n);
  }
  assert.ok(E.ready(reload(s), 'd1'));
  move(s, 'doctor');
  apply(s, {type:'action', id:'claim:d1'});
  apply(s, {type:'action', id:'accept:d3'});
  const options = E.workbench(s, 'job:baseline').options;
  for (const id of ['bed406','call407']) assert.ok(options.find(item => item.id === id).available);
});
