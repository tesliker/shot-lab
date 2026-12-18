import assert from 'node:assert/strict';
import {powerAt,delivery,swingPose,standardBeat} from '../dist/rhythm.mjs';
assert.equal(powerAt(750).delta,0);
assert.equal(powerAt(1750).delta,0);
assert.ok(powerAt(200).delta<0&&powerAt(1200).delta>0);
assert.equal(swingPose(0),-1);
assert.equal(swingPose(standardBeat.beat),0);
for(const ms of [-46,0,46])assert.equal(delivery(860+ms).label,'Perfect');
assert.ok(delivery(790).aim<0&&delivery(930).aim>0);
assert.equal(delivery(null).label,'No tap');
assert.ok(delivery(null).aim>delivery(1040).aim);
assert.equal(delivery(80).detach,standardBeat.earliest);
assert.equal(delivery(725,{...standardBeat,beat:725}).label,'Perfect');

import {readShot,rhythmFor} from '../dist/difficulty.mjs';
import {presets,run,setup} from '../dist/physics.mjs';
const expected={practice:18,deep:12,roll:8,short:6,triple:4,penguin:4,bar:6};
for(const [key,width] of Object.entries(expected)){
 const plan=readShot(key,presets[key]);
 assert.equal(plan.release,width,key);
 const slow=rhythmFor(plan,()=>0),fast=rhythmFor(plan,()=>1);
 assert.ok(slow.beat>fast.beat&&slow.charge>fast.charge);
 for(const style of [slow,fast]){
  assert.equal(swingPose(style.beat,style),0);
  assert.equal(delivery(style.beat,style).label,'Perfect');
  assert.equal(powerAt(style.charge*.6,style).delta,0);
  assert.ok(Math.abs(style.window*200/(style.beat+style.late)-width)<1e-6);
  for(const sign of [-1,1]){
   assert.equal(delivery(style.beat+sign*(style.window-.01),style).label,'Perfect');
   assert.notEqual(delivery(style.beat+sign*(style.window+.01),style).label,'Perfect');
   assert.notEqual(powerAt(style.charge*(.6+sign*(style.powerBand+.001)),style).delta,0);
  }
 }
}
const carry=setup('triple',presets.triple).slice(1);
const original=structuredClone(carry);
for(let n=0;n<=3;n++){
 const plan=readShot('practice',presets.triple,undefined,carry.slice(0,n));
 assert.equal(plan.count,n);
 assert.equal(plan.release,[18,12,6,4][n]);
}
assert.equal(readShot('practice',{...presets.triple,aim:.93},undefined,carry).count,0);
assert.deepEqual(carry,original);
const line=run('triple',presets.triple);
assert.ok(line.hitCount>3&&line.final[3].status==='in');
console.log('Checked all release bands, tempo bounds, off-line aim and slick pushes across 0–3 bags.');
