import {loadPlayer} from './player.mjs';
import {HIGH,LOW,BALANCED} from './physics.mjs';
import {rhythmFor} from './difficulty.mjs';
import {delivery} from './rhythm.mjs';

// Shoot from the opposite lane. The original rig solves in its own lane's
// coordinates, so translate the whole group and its free bags together.
export async function loadVisitor(T,scene){
 const lane=new T.Group();
 lane.name='Opposite lane';lane.visible=false;
 scene.add(lane);
 const actor=await loadPlayer(T,lane);
 actor.root.name='Visiting athlete';
 const offset=new T.Vector3(-3.72,0,0);
 return {
  ...actor,
  show(on){lane.visible=on;},
  pose(...args){
   lane.position.set(0,0,0);lane.updateMatrixWorld(true);
   actor.pose(...args);
   lane.position.copy(offset);lane.updateMatrixWorld(true);
  },
  hand:()=>actor.hand().add(offset),
  displayHand:()=>actor.displayHand().add(offset),
  stack:()=>actor.stack().map(item=>({...item,pos:item.pos.clone().add(offset)}))
 };
}

// Only choose an aim point, height and release error. Both players use
// the same trajectory, contact and scoring code. No opponent ratings.
export function botAim(carry,random=Math.random){
 const blocked=carry.some(q=>Math.abs(q.x)<.39&&q.z>27.6&&q.z<29.95);
 const high=random()<(blocked?.66:.16);
 return {aim:(high?-.015:-.078)+(random()+random()-1)*.52,
  arc:high?HIGH:LOW,tilt:BALANCED,cut:0,slick:false,
  power:high?92.12:78.4};
}
export function botTiming(plan,random=Math.random){
 const style=rhythmFor(plan,random);
 const delta=(random()+random()-1)*(plan.name==='Slide'?4.1:3.1);
 const tap=delivery(style.beat+(random()+random()-1)*129/style.tempo,style);
 return {power:{delta},tap,style};
}
