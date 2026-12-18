import {test} from 'node:test';
import assert from 'node:assert/strict';
import {run,setup,presets,defaultHand,bagFriction,FAST_SPEED,SLOW_SPEED} from '../dist/physics.mjs';
const opt={...presets.practice,uid:'throw',aim:.46,power:71.2,arc:12};
const shot=(override={},carry=[])=>run('practice',{...opt,...override},defaultHand,carry);
const first=(r)=>r.final[0];
test('cut starts after deck impact and directs landing roll left or right',()=>{
 const neutral=shot(),left=shot({cut:-100}),right=shot({cut:100});
 assert.deepEqual(left.land,neutral.land);
 assert.deepEqual(right.land,neutral.land);
 assert.ok(first(left).x>first(neutral).x+.17,'left physically moves toward screen-left');
 assert.ok(first(right).x<first(neutral).x-.17,'right physically moves toward screen-right');
 assert.ok(left.frames.some(f=>f[0].status==='flying'&&f[0].bank===-.2));
 assert.equal(first(left).status,'board');
 assert.equal(first(right).status,'board');
});
test('Stick cuts harder than Slick at the same rated speed',()=>{
 const travel=[];
 for(const slick of [false,true]){
  const opts={fastSpeed:5,slowSpeed:5,slick};
  const a=shot({...opts,cut:-85}),b=shot({...opts,cut:85});
  travel.push(first(a).x-first(b).x);
 }
 assert.ok(travel[0]>.28);
 assert.ok(travel[1]<travel[0]*.25);
});
test('each face has an independent, monotonic 0–9 slide scale',()=>{
 for(const slick of [false,true]){
  const active=slick?'fastSpeed':'slowSpeed',unused=slick?'slowSpeed':'fastSpeed';
  let prev=-1;
  for(let n=0;n<10;n++){
   const opts={slick,[active]:n,power:69.7,aim:-.44,arc:44};
   const p=shot(opts),q=shot({...opts,[unused]: n<5?9:0});
   assert.equal(first(p).status,'board');
   assert.equal(first(p).speed,n);
   assert.equal(first(p).surfaceFriction,bagFriction(n));
   assert.ok(first(p).z>prev);
   assert.equal(first(p).z,first(q).z);
   assert.equal(first(p).x,first(q).x);
   prev=first(p).z;
  }
 }
});
test('matching speeds yield matching straight flight and skid regardless of face',()=>{
 const a=shot({fastSpeed:5,slowSpeed:5,slick:true}),b=shot({fastSpeed:5,slowSpeed:5,slick:false});
 assert.deepEqual(a.land,b.land);
 assert.equal(first(a).x,first(b).x);
 assert.equal(first(a).z,first(b).z);
});
test('carry retains its original face, surface, design and color through later impacts',()=>{
 const common={aim:.46,power:69.7,arc:44,tilt:6,uid:'old',bagDesign:'two-tone',bagColor:'crimson'};
 const a=first(shot({...common,slowSpeed:1,fastSpeed:4}));
 const b=first(shot({...common,slowSpeed:9,fastSpeed:4}));
 assert.equal(a.status,'board');
 assert.equal(b.status,'board');
 // Throw identical next bags at the same positions using the two stored versions of the placed bag.
 const opts={aim:a.x-.245,power:69.4,arc:22,tilt:6,slick:true,fastSpeed:6,slowSpeed:9,bagDesign:'plain',bagColor:'aqua'};
 const run2old=shot(opts,[a]),run2fast=shot(opts,[{...b,x:a.x,y:a.y,z:a.z}]);
 for(const [r,seed] of [[run2old,a],[run2fast,b]]){
  const saved=r.final.find(q=>q.id==='old');
  assert.ok(saved.hits>0);
  for(const k of ['slick','speed','surfaceFriction','fastSpeed','slowSpeed','bagDesign','bagColor']){
   assert.equal(saved[k],seed[k]);
   assert.equal(r.frames.at(-1).find(q=>q.id==='old')[k],seed[k]);
  }
  assert.equal(r.final[0].bagDesign,'plain');
  assert.equal(r.final[0].bagColor,'aqua');
 }
 assert.ok(run2fast.final[1].z>run2old.final[1].z+.2,'formerly laid bag keeps its own skid response');
});
test('saved 3/8 defaults and rigs preserve roll, press, chain, and push patterns',()=>{
 const expected={roll:['in','board'],deep:['in','in'],short:['board','in','in'],bar:['in','in','off'],penguin:['in','in','board']};
 for(const [key,states] of Object.entries(expected)){
  const r=run(key,{...presets[key],cut:0,fastSpeed:FAST_SPEED,slowSpeed:SLOW_SPEED});
  assert.deepEqual(r.final.map(q=>q.status),states);
  if(key==='roll')assert.ok(r.events.some(e=>e.roll));
  if(key==='penguin')assert.ok(r.events.some(e=>e.chain));
 }
 assert.equal(setup('practice',{...opt,slowSpeed:-20,fastSpeed:99},defaultHand)[0].slowSpeed,0);
 assert.equal(setup('practice',{...opt,slowSpeed:-20,fastSpeed:99},defaultHand)[0].fastSpeed,9);
});
