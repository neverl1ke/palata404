const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../quest-engine.js');

const remember = (s, step) => E.apply(s, {type: 'klara', step});
const reload = s => E.restore(JSON.parse(JSON.stringify(s)));

test('Klara remembers meeting and reading independently of orders, receipts and rewards', () => {
  let s = E.initial();
  assert.ok(E.apply(s, {type: 'move', room: 'nurse'}).ok);
  assert.equal(s.klara, '');
  const actions = E.actions(s);
  for (const [step, klara] of [['met', 'met'], ['met', 'met'], ['seen', 'seen'], ['met', 'seen'], ['seen', 'seen']]) {
    const before = {...structuredClone(s), klara};
    const result = remember(s, step);
    assert.ok(result.ok);
    assert.equal(result.reward, undefined);
    assert.deepEqual(s, before);
    s = reload(s);
    assert.equal(s.klara, klara);
    assert.deepEqual(E.actions(s), actions);
  }
});

test('Reading implies meeting, but invalid steps and other rooms or modes leave no trace', () => {
  const s = {...E.initial(), room: 'nurse'};
  for (const patch of [{room: 'ward404'}, {mode: 'trip'}, {battle: 'nurse'}, {floor09: {active: true}}]) {
    for (const step of ['met', 'seen']) {
      const other = {...s, ...patch};
      assert.equal(remember(other, step).ok, false);
      assert.deepEqual(other, {...s, ...patch});
    }
  }
  assert.equal(remember(s, 'unknown').ok, false);
  assert.equal(s.klara, '');
  assert.ok(remember(s, 'seen').ok);
  assert.equal(reload(s).klara, 'seen');
});

test('Legacy nurse orders imply a meeting only, never a viewed extract', () => {
  for (const [jobs, expected] of [[{}, ''], [{d1: {active: true}}, ''], [{k2: {active: true}}, 'met'], [{k3: {count: 1}}, 'met']]) {
    const raw = {version: 6, jobs, transaction: 9};
    assert.ok(E.supportsSave(raw));
    const restored = reload(raw);
    assert.equal(restored.klara, expected);
    assert.equal(restored.transaction, 9);
    assert.equal(reload(restored).klara, expected);
  }
  assert.equal(reload({...E.initial(), klara: 'unknown'}).klara, '');
});

test('Returning to the post remembers only an actual conversation and survives a reload', () => {
  let s = {...E.initial(), room:'nurse'};
  assert.equal(remember(s, 'return').ok, false);
  assert.ok(remember(s, 'seen').ok);
  assert.ok(E.apply(s, {type:'move',room:'ward404'}).ok);
  assert.equal(remember(s, 'return').ok, false);
  assert.ok(E.apply(s, {type:'move',room:'nurse'}).ok);
  assert.equal(s.klaraReturns, 0);
  for (const count of [1,2,3]) {
    const before = {...structuredClone(s), klaraReturns:count};
    assert.ok(remember(s, 'return').ok);
    assert.deepEqual(s, before);
    s = reload(s);
    assert.equal(s.klaraReturns,count);
  }
  assert.equal(reload({version:6,klara:'seen',jobs:{k1:{count:1}}}).klaraReturns,1);
  assert.equal(reload({...s,klaraReturns:-3}).klaraReturns,0);
});

test('Klara shares tea once after all three hand-ins, without a bonus or an automatic trigger', () => {
  let s = reload({version:6, room:'nurse', jobs:{k1:{count:1}, k2:{count:1}}});
  assert.equal(remember(s, 'tea').ok, false);
  s = reload({...s, jobs:{...s.jobs, k3:{count:1}}});
  assert.equal(s.klaraTea, false);
  for (const patch of [{room:'ward404'}, {mode:'trip'}, {battle:'nurse'}, {floor09:{active:true}}]) {
    const other = {...s, ...patch};
    assert.equal(remember(other, 'tea').ok, false);
    assert.deepEqual(other, {...s, ...patch});
  }
  const before = structuredClone(s);
  assert.deepEqual(remember(s, 'tea'), {ok:true, message:''});
  assert.deepEqual(s, {...before, klaraTea:true});
  assert.ok(E.supportsSave(s));
  s = reload(s);
  assert.equal(s.klaraTea, true);
  const after = structuredClone(s);
  assert.equal(remember(s, 'tea').ok, false);
  assert.deepEqual(s, after);
});
