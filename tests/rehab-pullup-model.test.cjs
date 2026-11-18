const{test}=require('node:test'),a=require('node:assert/strict'),P=require('../rehab-pullup-model.js');
function advance(s,seconds,frame=1/120){for(let left=seconds;left>1e-9;left-=frame)P.step(s,Math.min(frame,left));return s;}
function rep(s,frame=1/120){const before=s.reps;P.hold(s,true);for(let i=0;i<Math.ceil(2/frame)&&s.reps===before;i++)P.step(s,frame);a.equal(s.reps,before+1);a.equal(s.phase,'down');P.hold(s,false);advance(s,1,frame);return s;}
test('one sustained hold raises to the target and starts a controlled automatic descent',()=>{
 const s=P.initial();P.hold(s,true);advance(s,.65);a.ok(s.lift>.3&&s.lift<.7);a.equal(s.motion,'up');a.equal(s.reps,0);
 advance(s,.65);a.equal(s.reps,1);a.equal(s.phase,'down');const top=s.lift;advance(s,.2);a.ok(s.lift<top);a.ok(s.lift>0);advance(s,1);a.equal(s.lift,0);a.equal(s.phase,'up');
});
test('holding continuously cannot repeat automatically; release rearms the next repetition',()=>{
 const s=P.initial();P.hold(s,true);advance(s,12);a.equal(s.reps,1);a.equal(s.lift,0);a.equal(s.held,true);a.equal(s.engaged,false);
 a.equal(P.hold(s,true),false);advance(s,2);a.equal(s.reps,1);P.hold(s,false);rep(s);a.equal(s.reps,2);
});
test('idle time and repeated quick clicks never replace a deliberate hold',()=>{
 const idle=P.initial();advance(idle,60);a.equal(idle.reps,0);a.equal(idle.lift,0);
 const clicks=P.initial();for(let i=0;i<500;i++){P.hold(clicks,true);advance(clicks,.04);P.hold(clicks,false);advance(clicks,.04);}a.equal(clicks.reps,0);a.equal(clicks.lift,0);
});
test('an incomplete hold lowers smoothly and cannot erase completed repetitions',()=>{
 const s=rep(P.initial());P.hold(s,true);advance(s,.65);const height=s.lift;a.ok(height>.3);P.hold(s,false);advance(s,.1);a.ok(s.lift<height);a.ok(s.lift>0);a.equal(s.reps,1);
 advance(s,1);a.equal(s.lift,0);a.equal(s.reps,1);a.equal(s.complete,false);rep(s);a.equal(s.reps,2);
});
test('a deliberate next hold can be prepared during descent after releasing',()=>{
 const s=P.initial();P.hold(s,true);advance(s,1.3);a.equal(s.reps,1);a.equal(s.phase,'down');P.hold(s,false);advance(s,.2);P.hold(s,true);advance(s,1);
 a.equal(s.reps,1);a.equal(s.phase,'up');a.ok(s.lift>0);advance(s,1.2);a.equal(s.reps,2);
});
test('five holds finish one set, return to hanging, and stay capped',()=>{
 const s=P.initial();for(let i=0;i<5;i++)rep(s);a.equal(s.holds,5);a.equal(s.reps,5);a.equal(s.complete,true);a.equal(s.phase,'complete');a.equal(s.lift,0);
 const before=JSON.stringify(s);a.equal(P.hold(s,true),false);P.step(s,NaN);P.step(s,-1);advance(s,10);a.equal(JSON.stringify(s),before);
});
test('holding is frame-rate independent and key repeat cannot increase the accepted holds',()=>{
 const slow=P.initial(),fast=P.initial();for(const s of[slow,fast]){a.equal(P.hold(s,true),true);for(let i=0;i<100;i++)a.equal(P.hold(s,true),false);a.equal(s.holds,1);}
 advance(slow,.8,1/30);advance(fast,.8,1/144);a.ok(Math.abs(slow.lift-fast.lift)<.012);a.equal(slow.reps,0);a.equal(fast.reps,0);
});
