// The solver always sees the calibrated release. A right-handed guest
// reflects the same rig, hand guide and spare bags in their own lane.
export function rosterView(actor){
 const {root}=actor,scale=root.scale.x;
 let right=false;
 const mirror=point=>{point.x=2*root.position.x-point.x;return point;};
 const reflect=draw=>(...args)=>{
  if(!right)return draw(...args);
  root.scale.x=scale;root.updateMatrixWorld(true);
  draw(...args);
  root.scale.x=-scale;root.updateMatrixWorld(true);
  // Each pose supplies fresh joint positions. The renderer also uses
  // the wrist here to place the green release cue and its glow.
  for(const point of Object.values(actor.arm()))mirror(point);
 };
 return {
  ...actor,pose:reflect(actor.pose),celebrate:reflect(actor.celebrate),
  setCompetitor(p){
   actor.setCompetitor(p);
   right=p?.hand==='right';
   root.scale.x=right?-scale:scale;
   root.updateMatrixWorld(true);
  },
  displayHand:()=>right?mirror(actor.hand()):actor.hand(),
  stack:()=>right?actor.stack().map(s=>({pos:mirror(s.pos.clone()),yaw:-s.yaw})):actor.stack()
 };
}

// Give the live and replay cameras the same release point. Fade the
// lateral difference to zero before the bag reaches the court. Never
// write into the solved frames or touch a bag already on the board.
export function displayFrame(shot,index){
 const frame=shot.path.frames[index],bag=frame?.[0];
 if(!shot.viewShift||bag?.stage!=='air'||bag.z>=26)return frame;
 const start=shot.path.frames[0][0];
 const x=bag.x+shot.viewShift*(26-bag.z)/(26-start.z);
 return [{...bag,x},...frame.slice(1)];
}
