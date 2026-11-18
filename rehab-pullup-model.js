/* Transient hold/release model; durable rewards remain in the profile journal. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PalataPullupModel=api;})(globalThis,function(){
'use strict';
function initial(){return{time:0,held:false,heldFor:0,engaged:false,effort:0,velocity:0,lift:0,reps:0,target:5,phase:'up',motion:'idle',descent:0,complete:false,holds:0};}
function hold(s,pressed){
 const down=pressed===true;
 if(s.held===down||(down&&s.complete))return false;
 s.held=down;s.engaged=down;s.heldFor=0;
 if(down){s.holds++;s.velocity=Math.max(0,s.velocity);}
 else s.velocity=Math.min(0,s.velocity);
 return true;
}
function step(s,seconds){
 if(!Number.isFinite(seconds)||seconds<=0||(s.complete&&s.phase==='complete'))return s;
 // Keep motion consistent at different frame rates without replaying a long
 // background pause as several seconds of exercise.
 let remaining=Math.min(1,seconds);
 while(remaining>1e-9){
  const dt=Math.min(.01,remaining);remaining-=dt;s.time+=dt;
  s.heldFor=s.held&&s.engaged?s.heldFor+dt:0;
  if(s.phase==='down'){
   s.descent=Math.min(1,s.descent+dt/.95);const t=s.descent;
   s.lift=1-t*t*(3-2*t);s.effort=0;s.motion='down';
   if(t>=1){s.phase=s.complete?'complete':'up';s.lift=0;s.velocity=0;s.motion='idle';}
   continue;
  }
  if(s.complete)continue;
  const pulling=s.held&&s.engaged&&s.heldFor>=.1;
  s.effort=Math.max(0,Math.min(1,s.effort+dt*(pulling?4.5:-3)));
  s.velocity+=((pulling?1:-.75)-s.velocity)*(1-Math.exp(-10*dt));
  s.lift=Math.max(0,Math.min(1,s.lift+s.velocity*dt));
  s.motion=s.lift>0?(pulling?'up':'down'):'idle';
  if(s.lift===0&&!pulling)s.velocity=0;
  if(s.lift>=1){
   s.reps=Math.min(s.target,s.reps+1);s.complete=s.reps>=s.target;
   s.phase='down';s.motion='down';s.descent=0;s.effort=0;s.velocity=0;
   // Reaching the target consumes this hold. Releasing and holding again
   // rearms the next repetition, even if the smooth descent is still running.
   s.engaged=false;s.heldFor=0;
  }
 }
 return s;
}
return Object.freeze({initial,hold,step});
});
