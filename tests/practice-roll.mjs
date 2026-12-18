import assert from 'node:assert/strict';
import * as current from '../dist/physics.mjs';
const block = current.run('practice',{...current.presets.practice,power:73.2,uid:'first'}).final[0];
assert.equal(block.status,'board','first throw makes real practice carry, not seeded');
const throw2=(model,settings={})=>model.run('practice',{...model.presets.practice,power:73.2,tilt:48,uid:'second',...settings},model.defaultHand,[block]);
const next=throw2(current);
assert.equal(next.final[0].status,'in');
assert.equal(next.final[1].status,'board');
const hit=next.events.find(x=>x.roll);
assert.ok(next.frames.slice(Math.ceil(hit.t*120)).some(([a,b])=>a.z>b.z&&a.y>b.y+.10&&a.stage==='hop'));
assert.ok(Math.abs(next.final[1].z-block.z)<.05);
for(const o of [{tilt:6},{aim:.75},{arc:46,power:69.4},{power:65,slick:true}]){
 const r=throw2(current,o);
 assert.ok(!r.events.some(x=>x.roll),JSON.stringify(o)+' cannot be auto-rolled');
}
for(const grip of [true,false]){
 const r=throw2(current,{tilt:24,slick:grip});
 assert.ok(r.events.find(x=>x.roll));
 assert.notEqual(r.final[0].status,'off');
}
const stick=throw2(current,{tilt:48,slick:false}),slick=throw2(current,{tilt:48,slick:true});
assert.ok(slick.final[0].z-stick.final[0].z>.2, 'slick still carries farther at this aim');
for(const [name,outcomes] of Object.entries({roll:['in','board'],deep:['in','in'],short:['board','in','in'],bar:['in','in','off'],penguin:['in','in','board']})){
 const r=current.run(name,current.presets[name]);
 assert.deepEqual(r.final.map(q=>q.status),outcomes);
 if(name==='penguin')assert.ok(r.events.some(e=>e.chain),'Penguin must still be contact-chain');
 if(name==='deep')assert.ok(r.land.z<27.40&&r.frames.every(f=>f[0].stage!=='hop'),'low push stable');
}
console.log('Practice place→roll, 4 negative controls, Slick/Stick, and all 5 fixtures passed.');

// Cross a useful range of real, first-throw blockers without making rolls automatic.
for (const slick of [false,true]) {
 let tried=0, rolled=0, retained=0, offAfterRoll=0;
 for (const power of [71.2,72.2,73.2,74.2,75.2,76.2]) {
  for (const aim of [-.14,0,.14]) {
   const first=current.run('practice',{...current.presets.practice,aim,power,uid:'placed'}).final[0];
   assert.equal(first.status,'board');
   for (const dx of [-.22,-.10,0,.10,.22]) for (const short of [.25,.4,.55,.7,.85]) for (const arc of [12,19,25]) {
    tried++;
    const next=current.run('practice',{...current.presets.practice,uid:'next',aim:first.x+dx,
     power:74+(first.z-short-27.58)/.139,arc,tilt:48,slick},current.defaultHand,[first]);
    const event=next.events.find(e=>e.roll);
    if(!event)continue;
    rolled++;
    if(next.final[0].status==='off')offAfterRoll++;
    else if(next.frames.some(([a,b])=>a.stage==='hop'&&a.z>=b.z+.075&&a.y>=b.y+.075))retained++;
   }
  }
 }
 assert.ok(rolled>tried*.55 && rolled<tried*.85,'center and landing still matter');
 assert.ok(retained>rolled*.70,'most rolls should cross and stay in play');
 assert.ok(offAfterRoll<rolled*.035,'well-placed rolls should rarely carry off');
 console.log({side:slick?'Slick':'Stick',tried,rolled,crossedAndKept:retained,offAfterRoll});
}
