import {Z,HOLE} from './physics.mjs';

// Use the bag's actual resting place. A miss on the floor, a high block
// and a blocker that stopped a push are three different things to coach.
export function resultZone(path){
 const bag=path.final[0];
 if(bag.status==='in')return 'in';
 if(bag.status==='board')return 'board';
 if(bag.z<Z-.05)return 'short';
 if(bag.z>31.06)return 'long';
 return 'wide';
}
const inches=ft=>Math.max(1,Math.round(12*ft))+' in';
export function landingNote({path,settings,grade,powerDelta},made){
 const bag=path.final[0],zone=resultZone(path);
 if(made||grade.label==='No tap'||path.hitCount||bag.stage==='stack')return null;
 if(zone==='short')return {summary:inches(Z-bag.z)+' short of board',
  next:powerDelta<0?'Lift in green for more power.':grade.label==='Early'?'Tap a little later.':'Aim farther up the board.'};
 if(zone==='long')return {summary:'Off the back',next:powerDelta>0?'Lift in green for less power.':'Aim closer to the front.'};
 if(zone==='board'&&Math.abs(bag.x)<.39&&bag.z<HOLE-.31){
  const next=powerDelta<0?'Lift in green for more power.':
   !settings.slick&&settings.arc>=21?'Try Low or Slick for more slide.':'Aim farther up the board.';
  return {summary:inches(HOLE-bag.z)+' short of hole',next};
 }
 return null;
}
