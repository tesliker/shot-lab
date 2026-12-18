import assert from 'node:assert/strict';
import {GripTrace,estimate,orientation,FOOT} from '../dist/motion.mjs';
import {Vector3 as V,Quaternion as Q} from '../dist/three.module.mjs';
import {run,presets} from '../dist/physics.mjs';
const up=new V(0,1,0),x=new V(1,0,0),z=new V(0,0,1);
const near=(n,v,e=1e-6)=>assert.ok(Math.abs(n-v)<e,n+' vs '+v);
const source={},wrong={};
const level=new Q().setFromAxisAngle(x,.11);
const sample=(t,speed=8,spin=8)=>({t,pos:new V(.72-.69*t,.94+4.55*t+9*t*t,-.08+speed*t),q:new Q().setFromAxisAngle(up,t*spin).multiply(level)});
function toss(fps,speed=8,spin=8,gain=1){
 const trace=new GripTrace();
 assert.ok(trace.begin(source,sample(-.4,speed,spin)));
 assert.equal(trace.begin(wrong,sample(-.38)),false);
 for(let i=Math.floor(fps*.4)-1;i>0;i--)assert.ok(trace.add(source,sample(-i/fps,speed,spin)));
 assert.equal(trace.release(wrong,sample(0)),null);
 const shot=trace.release(source,sample(0,speed,spin),gain);
 assert.equal(trace.release(source,sample(0)),null);
 assert.ok(!shot.error,shot.error);
 return shot;
}
for(const fps of [60,72,80,90,120,144]){
 const shot=toss(fps);
 near(shot.motion.vz,8/FOOT);near(shot.motion.vx,-.69/FOOT);
 near(shot.motion.vy*FOOT,4.55,.13);near(shot.spin,8);near(shot.tilt,0);
 const fast=toss(fps,9.75,-14);
 near(fast.spin,-14);
 const runShot=q=>run('practice',{...presets.practice,...q},q.hand,[]);
 const a=runShot(shot),b=runShot(fast);
 assert.ok(b.land.z>a.land.z+2);
 near(a.frames[0][0].vx,shot.motion.vx);
 near(a.frames[0][0].spin,8);near(b.frames[0][0].spin,-14);
 assert.ok(b.frames[10][0].yaw-b.frames[0][0].yaw<0&&a.frames[10][0].yaw-a.frames[0][0].yaw>0);
 near(toss(fps,8,8,1.25).speed,shot.speed*1.25);
}
near(orientation(new Q().setFromAxisAngle(x,-Math.PI/4),new Q()).tilt,45);
near(orientation(new Q().setFromAxisAngle(x,Math.PI/5),new Q()).tilt,0);
near(orientation(new Q().setFromAxisAngle(z,.23),new Q()).bank,.23);
near(orientation(level,level).tilt,0);
const g=new GripTrace();
g.begin(source,sample(0));assert.equal(g.add(source,null),false);assert.equal(g.source,null);
g.begin(source,sample(0));assert.equal(g.add(source,sample(.1)),false);assert.equal(g.source,null);
g.begin(source,sample(0));g.cancel();assert.equal(g.release(source,sample(.04)),null);
assert.equal(estimate([sample(0),sample(.01)]),null);
assert.equal(estimate([sample(0),sample(.01),sample(.02,80)]),null);
g.begin(source,sample(0));g.add(source,sample(.012,0));g.add(source,sample(.024,0));
assert.ok(g.release(source,sample(.036,0)).error);
console.log('VR motion, wrist, velocity, loss, impulse rejection, both spin directions, duplicate releases and rate checks passed.');

import {examplePose,exampleRelease} from '../dist/motion-demo.mjs';
// Independent analytical inputs include a curved upswing with known terminal
// angle, both wrists and a range of frame cadences and pitch/spin states.
let seed=61182;
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296-.5);
for(const rate of [45,50,60,72,80,90,100,120,144]){
 for(const hand of ['left','right'])for(const spin of [-2,0,1.7])for(const tilt of [0,41]){
  const x=exampleRelease({speed:9.24,hand,arc:34,spin,tilt},rate);
  near(x.rawSpeed,9.24,.005);near(x.arc,34,.01);near(x.tilt,tilt,.05);
  near(x.spin,spin*2*Math.PI,.015);
  assert.equal(Math.sign(x.motion.vx),hand==='left'?-1:1);
 }
 for(const noise of [.001,.004]){
  let dv=0,da=0;
  for(let i=0;i<55;i++){
   const g=new GripTrace();
   for(let f=-12;f<=0;f++){
    const t=(f+(f?rand()*.3:0))/rate,p=examplePose(t,{speed:9.24,arc:34});
    p.pos.add(new V(rand(),rand(),rand()).multiplyScalar(noise));
    if(f===-12)g.begin(source,p);
    else if(f)g.add(source,p);
    else{
     const shot=g.release(source,p);
     assert.ok(!shot.error);dv+=Math.abs(shot.speed-9.24);da+=Math.abs(shot.arc-34);
    }
   }
  }
  assert.ok(dv/55<noise*40&&da/55<noise*240,'bounded average error on irregular, noisy pose traces');
 }
}
g.begin(source,sample(-.4));g.add(source,sample(-.38));
assert.ok(g.suspend(-.37));assert.ok(g.suspend(-.19));
assert.equal(g.samples.length,0);
for(let j=-6;j<0;j++)assert.ok(g.add(source,sample(j/90)));
near(g.release(source,sample(0)).motion.vz,8/FOOT);
g.begin(source,sample(0));g.suspend(.01);assert.ok(g.release(source,sample(.025)).error);
g.begin(source,sample(0));g.suspend(.01);assert.equal(g.suspend(.4),false);assert.equal(g.source,null);
console.log('Pendulum release, 108 clean and 990 noisy swings, temporary occlusion, prolonged tracking loss and stale releases passed.');
// Browser release events can arrive between predicted display frames.
// Generate acceleration independently of the fixed-pace demo generator.
let errors={v:0,arc:0,spin:0},runs=0;
for(const rate of [60,72,80,90,100,120,144])for(const offset of [-.024,-.016,-.006,0,.004,.007])for(const accel of [-9,0,12])for(const spin of [-10,0,12]){
 const angle=.52,r=.79,speed=8.82,bank=.24;
 const initial=new Q().setFromAxisAngle(x,.12);
 const start=new Q().setFromAxisAngle(z,bank);
 const pose=t=>{
  const a=angle+(speed*t+accel*.5*t*t)/r;
  const q=start.clone().multiply(new Q().setFromAxisAngle(up,spin*t)).multiply(initial);
  return {pos:new V(.64,1.15-r*(Math.cos(a)-Math.cos(angle)),r*(Math.sin(a)-Math.sin(angle))),t,q};
 };
 const trace=new GripTrace();
 const time=i=>i/rate-offset;
 const first=pose(time(-17));
 trace.begin(source,{...first,q:initial});
 for(let i=-16;i<=0;i++)trace.add(source,pose(time(i)));
 const shot=trace.release(source,pose(0),1);
 assert.ok(shot&&!shot.error,JSON.stringify([shot,rate,offset,accel]));
 errors.v=Math.max(errors.v,Math.abs(shot.speed-speed));
 errors.arc=Math.max(errors.arc,Math.abs(shot.arc-angle*180/Math.PI));
 errors.spin=Math.max(errors.spin,Math.abs(shot.spin-spin));
 assert.ok(shot.motion.releaseRotation.angleTo(start)<1e-5,'wrist rotation continuous at detach');
 runs++;
}
assert.ok(errors.v<.08&&errors.arc<.25&&errors.spin<.01,JSON.stringify(errors));
for(const dt of [0,.001,.004,.009,.012]){
 const trace=new GripTrace();
 trace.begin(source,examplePose(-.4,{speed:9.3,arc:34}));
 for(let i=-35;i<=0;i++)trace.add(source,examplePose(i/90,{speed:9.3,arc:34}));
 const duplicate={...examplePose(0,{speed:9.3,arc:34}),t:dt};
 const shot=trace.release(source,duplicate);
 near(shot.speed,9.3,.01);near(shot.arc,34,.025);
}
console.log(runs+' accelerated release events and five repeated poses passed. Worst absolute error '+JSON.stringify(errors));
