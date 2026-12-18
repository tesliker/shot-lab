import assert from 'node:assert/strict';
import {readShot,rhythmFor} from '../dist/difficulty.mjs';
import {delivery,swingPose} from '../dist/rhythm.mjs';
import {armReview,boardReview} from '../dist/replay.mjs';
import {presets,run} from '../dist/physics.mjs';

let cases=0;
for(const [key,setup] of Object.entries(presets)){
 const plan=readShot(key,setup);
 for(const r of [0,.5,1]){
  const style=rhythmFor(plan,()=>r);
  for(const tapAt of [null,32,style.beat-style.window,style.beat,style.beat+style.window,style.beat+style.late-2]){
   const tap=delivery(tapAt,style),stamp=style.beat+tap.detach;
   const shot={stamp,tapAt,style},lock=4*(stamp-style.beat*.52);
   const start=armReview(shot,0);
   assert.ok(Math.abs(start.pose+.48)<1e-9);
   assert.equal(start.graded,tapAt===32);
   assert.equal(armReview(shot,lock-1).separated,false);
   const still=armReview(shot,lock);
   assert.ok(still.separated&&still.graded);
   assert.equal(still.pose,swingPose(stamp,style));
   assert.deepEqual(armReview(shot,lock+230),still);
   const after=armReview(shot,lock+460);
   assert.ok(Math.abs(after.after-.05)<1e-9);
   assert.ok(Math.abs(after.pose-(still.pose+.05*style.tempo))<1e-9);
   assert.equal(armReview(shot,lock+701),null);cases++;
  }
 }
 const path=run(key,setup);
 const before=structuredClone(path);
 const {offset,idx}=boardReview(path);
 assert.equal(offset,Math.max(0,(path.land?.t??0)-.25));
 assert.deepEqual(path.events.slice(idx),path.events.filter(e=>e.t>=offset));
 assert.deepEqual(path,before);
}
console.log(cases+' arm replays and all board cuts passed.');
