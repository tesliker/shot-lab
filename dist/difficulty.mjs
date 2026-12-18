import {run} from './physics.mjs';
import {standardBeat} from './rhythm.mjs';

// Widths are percentages of one sweep, never chances of a made shot.
// The tempo bounds grow with the number of contacts and the skill required.
const tiers=[
 {release:18,power:20,pace:0.97,variation:.04},
 {release:12,power:15,pace:1.04,variation:.06},
 {release:8,power:12,pace:1.12,variation:.08},
 {release:6,power:10,pace:1.20,variation:.10},
 {release:4,power:8,pace:1.30,variation:.12}
];

export function readShot(key,o,hand,carry){
 // Solve the lined-up shot with the selected fabric, cut, arc and carry.
 // Count distinct bags, not repeated impacts on the same blocker.
 const path=run(key,o,hand,carry,false);
 const count=path.final.slice(1).filter(b=>b.hits>0).length;
 const chain=path.events.some(e=>e.chain);
 const roll=o.tilt>=37||path.events.some(e=>e.roll);
 let level=0,name='Slide';
 if(count){level=count===1?1:count===2?3:4;name=count+'-bag push';}
 if(Math.abs(o.cut)>=25&&!count){level=1;name='Cut';}
 if(roll){level=Math.max(2,level);name='Roll';}
 if(chain||key==='penguin'){level=4;name='Penguin';}
 if(key==='bar'){level=3;name='Bar soap';}
 if(count>=3){level=4;name='3-bag push';}
 return {...tiers[level],level,name,count};
}

// Sample once per attempt so the target never changes under the player's thumb.
export function rhythmFor(shot,random=Math.random){
 const speed=()=>shot.pace*(1+(2*random()-1)*shot.variation);
 const tempo=speed(),beat=standardBeat.beat/tempo,late=standardBeat.late/tempo;
 return {...shot,beat,late,tempo,earliest:standardBeat.earliest/tempo,
  window:(beat+late)*shot.release/200,charge:1250/speed(),powerBand:shot.power/200};
}
