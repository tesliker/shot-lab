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
import {loadVisitor} from '../dist/match-bot.mjs';
import {roster} from '../dist/versus.mjs';
import {displayFrame} from '../dist/roster-view.mjs';
const scene=new Three.Scene();
const select=id=>roster.find(r=>r.id===id);
const actors=[await loadPlayer(Three,scene),await loadVisitor(Three,scene)];
actors[1].show(true);
let checks=0, views=0;
for(const [seat,actor] of actors.entries()){
 const center=seat?-1.86:1.86;
 const wrist=actor.root.getObjectByName('mixamorigLeftHand');
 // The real rig is used without a GPU. Compare every release and held
 // spare in both lanes, including repeated returns to practice.
 for(const aim of [-.5,0,.5])for(const t of [-1,-.52,-.06,0,.08,.31]){
  actor.setCompetitor(null);
  const pose=()=>actor.pose(t,aim,false,{count:4,handoff:t===-1?0:1});
  pose();
  const original=actor.hand(),stock=actor.stack(),wrist0=wrist.getWorldPosition(new Three.Vector3());
  const opts={...presets.practice,uid:'guest',team:seat,aim};
  const stockPath=run('practice',opts,original);
  for(const id of ['mint-vector','violet-dash','cobalt-comet','frost-spark','ember-wave',null]){
   const entry=select(id),mirrored=entry?.hand==='right';
   actor.setCompetitor(entry);pose();
   const expected=x=>mirrored?2*center-x:x;
   assert.deepEqual(actor.hand(),original);
   assert.equal(actor.root.scale.x<0,mirrored);
   const actual=wrist.getWorldPosition(new Three.Vector3());
   assert.ok(Math.abs(expected(wrist0.x)-actual.x)<1e-9);
   assert.ok(Math.abs(actual.y-wrist0.y)+Math.abs(actual.z-wrist0.z)<1e-9);
   assert.ok(Math.abs(actor.displayHand().x-expected(original.x))<1e-9);
   assert.equal(actor.stack().length,stock.length);
   actor.stack().forEach(({pos},i)=>assert.ok(Math.abs(pos.x-expected(stock[i].pos.x))<1e-9));
   const path=run('practice',opts,actor.hand());
   const shot={path,viewShift:actor.displayHand().x-actor.hand().x};
   for(let i=0;i<path.frames.length;i++){
    const frame=displayFrame(shot,i);
    if(!mirrored||frame[0].stage!=='air'||frame[0].z>=26)assert.equal(frame,path.frames[i]);
    if(i===0)assert.ok(Math.abs(frame[0].x-actor.displayHand().x)<1e-9);
    if(mirrored)views++;
   }
   assert.deepEqual(path,stockPath);
   checks++;
  }
 }
}
console.log(checks+' calibrated throws and '+views+' mirrored frames matched in both lanes. Original rigs restored.');
