import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as Three from '../dist/three.module.mjs';
import {loadPlayer} from '../dist/player.mjs';
import {run,presets} from '../dist/physics.mjs';

globalThis.self=globalThis;
// Stub the browser-only WebP feature probe. Geometry comes from the actual model.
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

// The starter rig has fixed trousers and a skinned jersey.
const materials=new Set();
athlete.root.traverse(node=>{if(node.isSkinnedMesh&&node.visible)materials.add(node.material?.name)});
for(const name of ['Trousers','Top_tee','Skin_tee'])assert.ok(materials.has(name),name);

// Validate timing on the actual rig, including near misses and a dropped input.
const {delivery,swingPose,standardBeat}=await import('../dist/rhythm.mjs');
function practiceThrow(time){
 const shot=delivery(time);
 athlete.pose(swingPose(standardBeat.beat+shot.detach),shot.aim);
 return run('practice',{...presets.practice,power:77.2+shot.power,aim:shot.aim},athlete.hand()).final[0].status;
}
assert.equal(practiceThrow(860),'in');
assert.equal(practiceThrow(929),'in');
assert.notEqual(practiceThrow(null),'in');
athlete.pose(0,0);
const triple=run('triple',presets.triple,athlete.hand());
assert.ok(triple.final.slice(1).every(b=>b.hits>0));
assert.equal(triple.final[3].status,'in');

// Arm, handoff and rack constraints in court space. No renderer or FPS assumptions.
for(let count=1;count<=4;count++){
 let previous;
 for(let i=0;i<=100;i++){
  athlete.pose(-1,0,false,{count,handoff:i/100});
  const stack=athlete.stack(),{wrist}=athlete.arm(),center=athlete.hand();
  assert.equal(stack.length,count-1);
  if(i===0&&count>1){
   const bottom=stack[0].pos,top=stack.at(-1).pos;
   assert.ok(center.x<1 && center.y>top.y && top.y>=bottom.y);
   assert.ok(Math.abs(center.x-bottom.x)<.04);
  }
  if(i===100)assert.ok(center.x>2.3&&center.distanceTo(wrist)<.38);
  if(previous)assert.ok(center.distanceTo(previous)<.23,'No discontinuity in the handoff');
  previous=center;
 }
}
athlete.pose(-1,0,false,{count:0,handoff:0});
assert.equal(athlete.stack().length,0);
for(let t of [-.53,-.24,0,.22]){
 athlete.pose(t);const {center,wrist,shoulder}=athlete.arm();
 assert.ok(center.distanceTo(wrist)<.35);
 assert.ok(wrist.distanceTo(shoulder)<1.81);
 if(t===-.53)assert.ok(wrist.z<shoulder.z-1);
 if(t===.22)assert.ok(wrist.y>3.94 && wrist.z>shoulder.z+1.38);
}

const {readShot,rhythmFor}=await import('../dist/difficulty.mjs');
const expected={practice:'i',roll:'ib',triple:'bbbi',short:'bii',deep:'ii',penguin:'iib',bar:'iio'};
for(const [key,settings] of Object.entries(presets)){
 athlete.pose(0,settings.aim);const ref=athlete.hand();
 const plan=readShot(key,settings,ref);
 for(const phase of [0,.5,1]){
  const style=rhythmFor(plan,()=>phase);
  for(let i=-30;i<=30;i++){
   const ms=style.beat+style.window*i/30;
   const tap=delivery(ms,style);
   assert.equal(tap.label,'Perfect');
   assert.equal(tap.arc,0);
   athlete.pose(swingPose(ms,style),settings.aim);
   const point=athlete.hand(),r=run(key,{...settings,referenceHand:ref},point);
   const trace=r.frames[0][0];
   for(const k of ['x','y','z'])assert.equal(trace[k],point[k]);
   assert.equal(r.final.map(b=>b.status[0]).join(''),expected[key],key+' at '+i);
   if(key==='roll')assert.ok(r.events.some(e=>e.roll));
  }
  assert.ok(delivery(style.beat+style.window+25,style).arc>0);
  assert.ok(delivery(style.beat-style.window-25,style).arc<0);
 }
}
console.log('Checked all four bag transfers and 1,281 actual green-window releases across seven presets.');

// The second athlete translates the existing throw rig across the lane.
// Verify the release, grip and every spare move together without drift.
const {loadVisitor,botAim,botTiming}=await import('../dist/match-bot.mjs');
const visitor=await loadVisitor(Three,scene);
visitor.show(true);
const offset=new Three.Vector3(-3.72,0,0);
for(const count of [4,3,2,1,0])for(const t of [-1,-.6,-.1,0,.08,.45,1.2]){
 const cfg={count,handoff:t===-1?0:1,released:t>=0};
 for(const rig of [athlete,visitor])rig.pose(t,.17,false,cfg);
 assert.ok(athlete.hand().add(offset).distanceTo(visitor.hand())<1e-6);
 assert.equal(visitor.stack().length,athlete.stack().length);
 visitor.stack().forEach(({pos},i)=>assert.ok(pos.distanceTo(athlete.stack()[i].pos.clone().add(offset))<1e-6));
}
let seed=447263;
const random=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
const outcomes=new Set();
for(let n=0;n<120;n++){
 const settings={...presets.practice,...botAim([],random),team:1,bagColor:'red'};
 visitor.pose(0,settings.aim);settings.referenceHand=visitor.hand();
 const plan=readShot('practice',settings,settings.referenceHand,[]);
 const {style,tap,power}=botTiming(plan,random);
 visitor.pose(swingPose(style.beat+tap.detach,style),settings.aim);
 const hand=visitor.hand();
 const final=run('practice',{...settings,aim:settings.aim+tap.aim,arc:settings.arc+tap.arc,
  power:settings.power+power.delta+tap.power},hand,[],false).final[0];
 assert.equal(final.team,1);
 assert.equal(final.bagColor,'red');
 outcomes.add(final.status);
}
assert.deepEqual([...outcomes].sort(),['board','in','off']);
console.log('Opposite lane release, every spare and 120 seeded bot throws passed.');
