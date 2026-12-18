import assert from 'node:assert/strict';
import {delivery,releaseClock} from '../dist/rhythm.mjs';
import {rhythmFor,readShot} from '../dist/difficulty.mjs';
import {presets} from '../dist/physics.mjs';

let cases=0,recovered=0;
const start=12000;
for(const [key,settings] of Object.entries(presets)){
 const plan=readShot(key,settings);
 for(const fps of [24,30,45,60,90,120]){
  const framePeriod=1000/fps;let skipped=0;
  for(let i=0;i<=100;i++){
   const style=rhythmFor(plan,()=>i*.01);
   const first=style.beat-style.window,last=style.beat+style.window;
   for(let j=0;j<100;j++){
    const phase=framePeriod*j*.01;
    const nextFrame=Math.ceil((first-phase)/framePeriod)*framePeriod+phase;
    const clock=releaseClock(start,style);
    const t=start+nextFrame;
    assert.equal(clock.frame(t-framePeriod),t-framePeriod-start);
    const draw=clock.frame(t);
    assert.equal(delivery(draw,style).label,'Perfect');
    assert.equal(delivery(clock.read(t),style).label,'Perfect');
    if(nextFrame>last+1e-7){
     skipped++;recovered++;
     assert.equal(draw,first);
     assert.equal(clock.read(t-1),t-1-start);
     assert.equal(delivery(clock.read(t+2*style.window-.02),style).label,'Perfect');
     assert.notEqual(delivery(clock.read(t+2*style.window+.02),style).label,'Perfect');
    }else assert.equal(draw,t-start);
    // The correction is one-off, and does not slow subsequent motion.
    assert.ok(Math.abs(clock.frame(t+50)-draw-50)<1e-6);
    if(draw===first)assert.notEqual(delivery(clock.read(t+2*style.window+2),style).label,'Perfect');
    assert.ok(clock.frame(t+350)>style.beat+style.late);
    cases++;
   }
  }
  if(key==='triple'&&fps===30)assert.equal(skipped,457);
  if(fps>=45||key==='practice')assert.equal(skipped,0);
 }
}
const style=rhythmFor(readShot('practice',presets.practice),()=>.5);
const stalled=releaseClock(start,style);
stalled.frame(start+100);
const after=stalled.frame(start+1250);
assert.equal(after,style.beat-style.window);
assert.ok(stalled.frame(start+1650)>style.beat+style.late);
assert.equal(delivery(null,style).label,'No tap');
console.log(cases+' frame alignments passed. '+recovered+' skipped windows restored. Normal frames unchanged.');
