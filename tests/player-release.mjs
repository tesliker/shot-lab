import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as Three from '../dist/three.module.mjs';
import {loadPlayer} from '../dist/player.mjs';
import {run,presets} from '../dist/physics.mjs';

globalThis.self=globalThis;
globalThis.Image=class {
 set src(_){this.width=this.height=1;queueMicrotask(()=>this.onload?.());}
};
globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
globalThis.ProgressEvent=class {constructor(type,detail){this.type=type;Object.assign(this,detail);}};
const fetchURL=globalThis.fetch;
globalThis.fetch=async(url,...args)=>{
 const href=url.url??url;
 return String(href).startsWith('file:')?new Response(await fs.readFile(new URL(href))):fetchURL(url,...args);
};
const scene=new Three.Scene(), athlete=await loadPlayer(Three,scene);
assert.ok(athlete.root.getObjectByName('mixamorigLeftForeArm'));
for(const aim of [-.5,0,.5]){
 const anchor=new Three.Vector3().copy((athlete.pose(0,aim),athlete.hand()));
 assert.ok(anchor.toArray().every(Number.isFinite),'release must be in play');
 assert.ok(anchor.x>1.8&&anchor.x<3.1&&anchor.y>2.4&&anchor.y<3.8&&anchor.z<.5&&anchor.z>-.7,'release stays around the shooting box');
 let last;
 for(let i=0;i<=210;i++){
  athlete.pose(-.9+i*.01,aim);
  const now=athlete.hand().clone();
  assert.ok(!last||now.distanceTo(last)<.75,'hold, release and follow-through must be continuous');
  last=now;
 }
 const f=run('practice',{...presets.practice,aim,power:73.2,uid:'placed'},anchor).final[0];
 assert.equal(f.status,'board');
 if(aim===0){
  const next=run('practice',{...presets.practice,aim,power:77.2,tilt:48,uid:'next'},anchor,[f]);
  assert.ok(next.events.some(e=>e.roll),'roll works from true player release');
  assert.deepEqual(next.final.map(b=>b.status),['in','board']);
 }
}
// Celebration uses its own pose and cannot move the release anchor after resetting.
athlete.pose(0,0);
const before=athlete.hand();
const handBone=athlete.root.getObjectByName('mixamorigRightHand');
const worldPos=()=>handBone.getWorldPosition(new Three.Vector3());
athlete.celebrate(0,0);
const start=worldPos();
athlete.celebrate(.38,0);
const peak=worldPos();
assert.ok(peak.y>start.y+.35,'visible fist-pump lift');
athlete.celebrate(1,0);
assert.ok(worldPos().distanceTo(start)<1e-8,'celebration returns to its idle pose');
athlete.pose(0,0);
assert.ok(before.distanceTo(athlete.hand())<1e-8,'celebration never changes the release');
console.log('Skinned athlete loaded; centered live release rolls over a real blocker.');

// Validate timing on the actual rig, including near misses and a dropped input.
const {delivery,swingPose,sliker}=await import('../dist/rhythm.mjs');
function practiceThrow(time){
 const shot=delivery(time);
 athlete.pose(swingPose(sliker.beat+shot.detach),shot.aim);
 return run('practice',{...presets.practice,power:77.2+shot.power,aim:shot.aim},athlete.hand()).final[0].status;
}
assert.equal(practiceThrow(860),'in');
assert.equal(practiceThrow(929),'in');
assert.notEqual(practiceThrow(null),'in');
athlete.pose(0,0);
const triple=run('triple',presets.triple,athlete.hand());
assert.ok(triple.final.slice(1).every(b=>b.hits>0));
assert.equal(triple.final[3].status,'in');
