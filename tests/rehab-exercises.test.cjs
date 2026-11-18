const {test}=require('node:test');const assert=require('node:assert/strict');const M=require('../rehab-exercise-model.js');
function advance(s,seconds){for(let t=0;t<seconds-1e-9;t+=1/120)M.step(s,Math.min(1/120,seconds-t));}
test('rope needs ten correctly timed unique clicks, never timer-only completion',()=>{const s=M.initial('rope');M.start(s);advance(s,20);assert.equal(s.count,0);assert.equal(s.done,false);for(let i=0;i<10;i++){while(!(s.time/M.PERIOD%1>=.86&&s.time/M.PERIOD%1<.93&&Math.floor(s.time/M.PERIOD)!==s.cycle))M.step(s,1/120);assert.equal(M.press(s),true);const count=s.count;M.press(s);assert.equal(s.count,count);}advance(s,1.5);assert.equal(s.count,10);assert.equal(s.ropeSettling,false);assert.equal(s.done,true);});
test('incomplete bench attempts do not count; five held full cycles return to rack',()=>{const s=M.initial('bench');M.start(s);advance(s,.9);M.press(s);advance(s,.4);M.release(s);advance(s,1);assert.equal(s.count,0);for(let i=0;i<5;i++){M.press(s);advance(s,1.8);assert.equal(s.phase,'top');M.release(s);advance(s,1.8);assert.equal(s.count,i+1);}advance(s,.9);assert.equal(s.stage,'rack');assert.equal(s.done,true);});
test('bench does not count repeated holds at the top and release is required',()=>{const s=M.initial('bench');M.start(s);advance(s,.9);M.press(s);advance(s,5);assert.equal(s.count,0);assert.equal(s.lift,1);M.release(s);advance(s,2);assert.equal(s.count,1);assert.equal(s.lift,0);});
test('rope changes the pace between earned groups and a missed turn never removes jumps',()=>{
 const s=M.initial('rope');M.start(s);
 function jump(){
  for(let i=0;i<300;i++){
   if(M.ropeInWindow(s)&&Math.floor(s.time/M.PERIOD)!==s.cycle){assert.ok(M.press(s));return;}
   M.step(s,1/120);
  }
  assert.fail('A fresh turn never reached the marked zone');
 }
 assert.equal(M.ropeTempo(s.count).id,'steady');
 jump();jump();jump();
 assert.equal(M.ropeTempo(s.count).id,'slow');
 advance(s,.5);
 assert.equal(M.press(s),false);
 assert.equal(s.count,3);
 assert.equal(s.misses,1);
 jump();jump();jump();
 assert.equal(M.ropeTempo(s.count).id,'return');
 for(let i=0;i<4;i++)jump();
 assert.equal(s.count,10);
 assert.equal(s.done,true);
});
test('an early bench release lowers fully and leaves earlier reps credited',()=>{
 const s=M.initial('bench');M.start(s);advance(s,.9);
 M.press(s);advance(s,1.8);M.release(s);advance(s,1.8);
 assert.equal(s.count,1);
 M.press(s);advance(s,.5);M.release(s);
 assert.equal(s.phase,'retry');
 assert.equal(M.press(s),false);
 advance(s,1);
 assert.equal(s.phase,'ready');
 assert.equal(s.lift,0);
 assert.equal(s.count,1);
 assert.equal(M.press(s),true);
});
