// All distances in feet. Fixed time step: both cameras use the same cached state.
// Soft bags are modelled with a deformable contact radius and separate friction
// regimes, not a full cloth / granular solver. No shot has a prescribed outcome.
export const Z=27,HOLE=30.25,STEP=1/240;
const G=32.174, DEG=Math.PI/180;
export const LOW=12,HIGH=34,BALANCED=6,SLIGHT=24,BACKLOADED=48;
export const presets={
 roll:{title:"Contact roll",brief:"Land short. Touch the red bag and tumble over it.",aim:.08,power:75.5,arc:LOW,tilt:BACKLOADED,slick:false,block:[[0,28.70,1]]},
 deep:{title:"Deep blocker",brief:"Land near the front and drive through the deep block.",aim:.15,power:70.25,arc:LOW,tilt:BALANCED,slick:true,block:[[0,29.50,1]]},
 triple:{title:"Push three",brief:"Move all three blues and sink the far one.",aim:0,power:74,arc:LOW,tilt:BALANCED,slick:true,block:[[0,28.60,0],[0,29.07,0],[0,29.54,0]]},
 short:{title:"Push two",brief:"Two short bags in your lane. Drive the whole line through.",aim:.09,power:81,arc:25,tilt:BALANCED,slick:true,block:[[.08,28.87,0],[.04,29.36,0]]},
 bar:{title:"Bar soap",brief:"Slide under the red bag. Push both blues in, leave red out.",aim:.06,power:83,arc:19,tilt:2,slick:true,block:[[0,29.76,0],[.015,29.77,1]]},
 penguin:{title:"Penguin",brief:"Drive blue into the red blocker so both blues hop over it.",aim:.05,power:70.24,arc:LOW,tilt:SLIGHT,slick:true,block:[[.04,28.62,0],[.04,29.10,1]]},
 practice:{title:"Open practice",brief:"Four bags. Play the board you leave yourself.",aim:0,power:77.2,arc:LOW,tilt:BALANCED,slick:false,block:[]}
};
export const board=(x,z)=>Math.abs(x)<=1.065&&z>=26.95&&z<=31.06;
export const deck=z=>.31+(z-Z)*.1725;
export const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export const defaultHand={x:2.464,y:3.024,z:-.188};
export const targetZ=o=>27.58+(o.power-74)*.139;
// Speed measures skid on a common scale. The old 3/8 defaults keep the same response.
export const FAST_SPEED=8,SLOW_SPEED=3;
export const readSpeed=(value,fallback)=>Number.isFinite(value)?clamp(Math.round(value),0,9):fallback;
export function bagFriction(speed){
 if(speed===SLOW_SPEED)return 8.9;
 if(speed===FAST_SPEED)return 5.55;
 return 8.9*Math.pow(5.55/8.9,(speed-SLOW_SPEED)/(FAST_SPEED-SLOW_SPEED));
}
function faceTraits(o){
 const slick=!!o.slick,fastSpeed=readSpeed(o.fastSpeed,FAST_SPEED),slowSpeed=readSpeed(o.slowSpeed,SLOW_SPEED);
 const speed=slick?fastSpeed:slowSpeed;
 return {slick,fastSpeed,slowSpeed,speed,surfaceFriction:bagFriction(speed),
  cut:Number.isFinite(o.cut)?clamp(o.cut,-100,100):0,
  ...(typeof o.bagDesign==='string'?{bagDesign:o.bagDesign}:null),
  ...(typeof o.bagColor==='string'?{bagColor:o.bagColor}:null)};
}
function turnOnDeck(q,angle){
 if(!angle)return;
 const {vx,vz}=q,c=Math.cos(angle),s=Math.sin(angle);
 q.vx=vx*c+vz*s;q.vz=vz*c-vx*s;
}
export function setup(key,o,hand=defaultHand,carry=null){
 const face=faceTraits(o);
 const b=carry||presets[key].block.map(([x,z,team],i)=>({id:"seed-"+i,slick:team===1, surfaceFriction:7.15,bank:0,x,y:deck(z)+.079+(key==="bar"&&i===1?.14:0),z,vx:0,vy:0,vz:0,rot:0,spin:0,yaw:i?-.12:.16,stage:key==="bar"&&i===1?"stack":"slide",team,status:"board",hits:0,...(key==="bar"&&i===1?{baseId:"seed-0",stackDX:.015,stackDZ:.01}:null)}));
 return [{id:o.uid||"current",...face,bank:face.cut*.002,x:hand.x,y:hand.y,z:hand.z,vx:0,vy:0,vz:0,rot:0,spin:0,yaw:0,stage:"air",team:o.team===1?1:0,status:"ready",hits:0},...b.map(q=>({...q,vx:0,vy:0,vz:0,hits:0,edgeTime:0}))];
}
export function launchVelocity(o,a){
 const range=targetZ(o),d=range-a.z,deg=o.arc*DEG,dh=a.y-(board(o.aim,range)?deck(range)+.079:0);
 // The meter sets pace at the player's reference pose. Preserve that pace
 // when the moving hand detaches a few frames either side of the beat.
 // Snap the change in flight time to whole solver steps so the fraction
 // of a step at impact is stable. No collision or result is preselected.
 if(o.referenceHand){
  const ref=o.referenceHand,nominal=launchVelocity({...o,referenceHand:null},ref);
  const t=nominal.time+STEP*Math.round((ref.z-a.z)/nominal.vz/STEP);
  return {vx:(o.aim-a.x)/t,vz:d/t,vy:.5*G*t-dh/t,time:t};
 }
 const vz=d*Math.sqrt(.5*G/(d*Math.tan(deg)+dh)), t=d/vz;
 return {vx:(o.aim-a.x)/t,vz,vy:vz*Math.tan(deg),time:t}
}
export function run(key,o,hand=defaultHand,carry=null,record=true){
 const s=setup(key,o,hand,carry),a=s[0],vel=o.motion||launchVelocity(o,a);
 const byId=new Map(s.map(q=>[q.id,q]));
 Object.assign(a,vel,{rot:-o.tilt*DEG,yaw:vel.yaw??.14,spin:vel.spin??11.5,status:'flying',rollBias:clamp((o.tilt-17)/31,0,1),rolledContact:false});
 const frames=[],events=[];let hitCount=0,land=null,idle=0;
 // Both fabrics use the same 0–9 speed curve on straight shots. The Slick/Stick choice
 // independently controls edge bite. At speeds 3 and 8, the old coefficients are exact.
 const speedBlend=(a.speed-SLOW_SPEED)/(FAST_SPEED-SLOW_SPEED);
 const foreBase=a.speed===FAST_SPEED?.252:a.speed===SLOW_SPEED?.145:.145+.107*speedBlend;
 const foreFlat=a.speed===FAST_SPEED?.105:a.speed===SLOW_SPEED?.005:.005+.100*speedBlend;
 const sideBase=a.speed===FAST_SPEED?.205:a.speed===SLOW_SPEED?.146:.146+.059*speedBlend;
 // Cut is an edge reaction; a slicker surface sheds lateral grip without reversing roll behavior.
 const edgeGrip=(a.slick?.095:1)*clamp(.80+.042*(9-a.speed),.80,1.16);
 // A spinning cover resists wobble, with a small signed edge kick on a tipped bag.
 // Keep measured VR flight separate from the mouse game's calibrated spin.
 const spinBias=o.motion?clamp(a.spin/25,-1,1)*Math.abs(a.bank)*.082:0;
 const edgeAngle=(-a.cut*.00078+spinBias)*edgeGrip;
 for(let step=0;step<1440;step++){
  const t=step*STEP;
  if(record&&step%2===0)frames.push(s.map(q=>({...q})));
  for(let i=0;i<s.length;i++){
   const q=s[i];if(q.stage==='done')continue;
   if(q.stage==='stack'){
    const base=byId.get(q.baseId);
    if(!base){q.stage='hop';q.vy=-.4;q.rollRate=0;continue;}
    if(base.stage!=='slide'||Math.hypot(base.vx,base.vz)>.65){
     // An advancing lower bag acts like a ramp under the upper one.
     q.stage='hop';q.vz=base.vz*.78;q.vx=base.vx*.8;
     q.rollRate=8;q.vy=Math.min(6.3,1.32+.69*Math.abs(base.vz));q.spin=6;
     base.vz*=.78;
    }else{q.x=base.x+q.stackDX;q.z=base.z+q.stackDZ;q.y=base.y+.137;continue;}
   }
   q.x+=q.vx*STEP;q.z+=q.vz*STEP;q.yaw+=q.spin*STEP;
   if(q.stage==='hole'){
    q.y+=q.vy*STEP;q.vy-=G*STEP;q.rot+=STEP*3.5;
    if(q.y<.08){q.stage='done';q.status='in';}continue;
   }
   const on=board(q.x,q.z),height=on?deck(q.z):0, dist=Math.hypot(q.x,q.z-HOLE);
   const fall=()=>{q.stage='hole';q.vz=(HOLE-q.z)*3;q.vx=-q.x*3;q.vy=-1.95;q.status='in';q.spin=2;events.push({type:'sink',t,i});};
   if(q.stage==='air'||q.stage==='hop'){
    const before=q.y;
    q.y+=q.vy*STEP;q.vy-=G*STEP;
    if(key==="practice"&&q.stage==='air'&&i===0&&q.vy<0&&o.tilt<24){
     // Press into a stationary bag only when landing centrally enough to keep the balance.
     const base=s.find(b=>b!==q&&b.stage==='slide'&&b.status==='board'&&
      before>=b.y+.135&&q.y<=b.y+.135&&Math.hypot(b.x-q.x,b.z-q.z)<.18&&Math.hypot(b.vx,b.vz)<.23);
     if(base){
      land={t,x:q.x,z:q.z};
      events.push({type:'thud',t,i});
      Object.assign(q,{stage:'stack',baseId:base.id,stackDX:q.x-base.x,stackDZ:q.z-base.z,
       y:base.y+.137,vy:0,vx:0,vz:0,spin:0,rot:0,status:'board'});
      continue;
     }
    }
    if(q.stage==='hop')q.rot+=STEP*q.rollRate;
    if(q.y<=height+.079&&q.vy<=0){
     const first=i===0&&land===null;
     if(first)land={t,x:q.x,z:q.z};
     if(on&&dist<.223){fall();continue;}
     q.y=height+.079;
     if(!on){q.stage='done';q.status='off';q.spin=0;q.rot=0;events.push({type:'floor',t,i});continue;}
     const speed=Math.abs(q.vy);q.status='board';
     if(first){
      const roll=q.rollBias, flat=clamp((25-o.arc)/13,0,1);
      const grip=Math.max(.055,foreBase+foreFlat*flat);
      q.vz*=grip+.023*roll;
      q.vx*=sideBase+.025*roll;
      turnOnDeck(q,edgeAngle);
      q.edgeTime=edgeAngle?.19:0;
      q.vy=speed*(.038*(1-flat)+roll*(.120+.048*(1-flat)));
      q.spin*=.3;
      // Back-loading initiates a pitching motion on contact, independently of launch height.
      q.rollRate=roll>0?10.4+q.vz*.62:0;
      q.stage=q.vy>1.05?'hop':'slide';
      if(q.stage==='slide')q.vy=0;
      events.push({type:'thud',t,i});
     }else{
      if(q.singleRoll&&i===0){
       // Compress and settle after tumbling off a blocker, rather than carrying flight speed into a second long slide.
       const cushion=q.speed===FAST_SPEED?.51:q.speed===SLOW_SPEED?.66:.66-.15*speedBlend;
       const settle=cushion*clamp((31.06-q.z)/.79,.39,1);
       q.vz*=settle;q.vx*=settle;
      }
      q.vy=0;q.stage='slide';q.spin*=.3;q.rot=0;events.push({type:'touch',t,i});
     }
    }
   }else{
    if(!on){q.stage='air';q.vy=-.35;continue;}
    q.y=height+.079;
    q.rot*=Math.max(0,1-STEP*21);
    if(dist<.209||dist<.241&&Math.hypot(q.vx,q.vz)<1.4){fall();continue;}
    const v=Math.hypot(q.vx,q.vz);
    if(v>.005){
     const friction=q.surfaceFriction??(key==='practice'?bagFriction(q.slick?FAST_SPEED:SLOW_SPEED):7.15);
     if(i===0&&q.edgeTime>0){
      // The edge straightens as fill settles; stop bending on impact with another bag.
      const remaining=q.edgeTime/.19;
      turnOnDeck(q,edgeAngle*remaining*8.1*STEP*clamp(v/2,0,1));
      q.edgeTime=Math.max(0,q.edgeTime-STEP);
     }
     q.bank=(q.bank||0)*Math.max(0,1-STEP*15);
     const f=Math.max(0,1-friction*STEP/v);q.vx*=f;q.vz*=f;q.spin*=.97;
    }
    else{q.vx=q.vz=q.spin=0;q.bank=0;}
   }
  }
  for(let i=0;i<s.length;i++)for(let j=i+1;j<s.length;j++){
   const a=s[i],b=s[j];
   if([a,b].some(q=>q.stage==='done'||q.stage==='hole'||q.stage==='stack'))continue;
   if(key==='practice'&&[a,b].some(q=>q.stage==='air'&&q.y>deck(q.z)+.13&&q.vy> -5))continue;
   const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),dy=Math.abs(a.y-b.y-.1725*(a.z-b.z));
   const min=.455-.075*Math.min(1,dy/.16);
   if(d>=min||dy>.158||d<.001)continue;
   if(a.singleRoll&&a.stage==='hop'&&a.rollBaseId===b.id&&a.y>b.y+.073)continue;
   const nx=dx/d,nz=dz/d,approach=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;
   if(approach>0){
    if(i===0&&(approach>.27||b.vz>.27))a.edgeTime=0;
    // In a tight three-bag chain the front bag is braced by the opponent's bag.
    // Compress that line with some pitch and enough forward pace to let the two blues fold and hop.
    // Only contact starts the motion; once airborne, both bags follow the usual solver.
    const pressingChain=i===0&&land&&a.rollBias>.12&&!a.rolledContact&&approach>7.8&&
       a.stage==='slide'&&b.team===a.team&&b.stage==='slide'&&dz>.28&&Math.abs(dx)<.20;
    const brace=pressingChain&&s.find(c=>c!==a&&c!==b&&c.team!==a.team&&c.stage==='slide'&&
       c.z-b.z>.33&&c.z-b.z<.59&&Math.abs(c.x-b.x)<.22&&Math.abs(c.x-a.x)<.33);
    if(brace){
     const tilt=a.rollBias,drive=approach;
     const lift=clamp(2.32+drive*.23+tilt*.8,0,6.0);
     Object.assign(b,{stage:'hop',vy:lift,vz:.44*drive,vx:a.vx*.22-.14*dx,
       rot:-.48,rollRate:13+tilt*12,spin:b.spin*.4});
     Object.assign(a,{stage:'hop',vy:lift+.51,vz:.46*drive,vx:a.vx*.46,
       rot:Math.min(-.42,a.rot),rollRate:15+tilt*13,spin:a.spin*.4,rolledContact:true});
     b.y+=.141;a.y+=.116;
     brace.vz+=.033*drive;brace.vx+=.033*drive*nx;
     hitCount+=2;a.hits++;b.hits+=2;brace.hits++;
     events.push({type:'hit',t,i,chain:true,friendly:b.id,brace:brace.id});
     continue;
    }
    // A leading edge can catch a stationary bag, converting some forward motion into pitch and lift.
    // Only the back-loaded throw can do it, and only while the edge actually closes through the obstacle.
    if(i===0&&a.rollBias>.075&&!a.rolledContact&&land&&
       dz>.22&&Math.abs(dx)<.31&&approach>1.65&&b.stage==='slide'&&
       a.status==='board'&&a.z<30.23&&b.status==='board'){
     const transfer=Math.min(1.04,(.076+.031*(1-a.rollBias))*approach);
     b.vx+=transfer*nx;b.vz+=transfer*nz;
     a.y=Math.max(a.y,b.y+.052);
     a.vy=1.68+.455*clamp(approach,0,5.6)+.38*a.rollBias;
     // Soft fill wraps the top edge. The flight keeps a fraction of momentum,
     // while the bag deforms more on a solid, better-centered hit.
     const centering=clamp(1-Math.abs(dx)*2.9,0,1);
     const seal=.50+.23*centering;
     const runway=clamp((30.0-b.z)/1.20,.18,1);
     a.vz=Math.min(a.vz*seal,(a.speed===FAST_SPEED?5.15:a.speed===SLOW_SPEED?5.47:5.47-.32*speedBlend)*(.83+.17*runway));
     a.vx=a.vx*.64-.04*nx;
     a.singleRoll=true; a.rollBaseId=b.id;
     a.rot=Math.max(-.45,a.rot);
     a.rollRate=(Math.PI*2-a.rot)*G/(2*a.vy);
     a.spin*=.30;a.stage='hop';a.rolledContact=true;
     hitCount++;a.hits++;b.hits++;events.push({type:'hit',t,i,roll:true});
     // Resolve initial overlap by standing on the rim. The ballistic continuation can still stall or miss.
     a.z-=Math.max(0,min-d)*.20;
     continue;
    }
    const impulse=approach*.56;
    a.vx-=impulse*nx;a.vz-=impulse*nz;b.vx+=impulse*nx;b.vz+=impulse*nz;
    if(approach>.27){hitCount++;a.hits++;b.hits++;b.spin+=nx*impulse*1.5;events.push({type:'hit',t,i});}
   }
   const sep=(min-d)*.32;a.x-=nx*sep;a.z-=nz*sep;b.x+=nx*sep;b.z+=nz*sep;
  }
  idle=s.every(q=>q.stage==='done'||q.stage==='stack'||q.stage==='slide'&&Math.hypot(q.vx,q.vz)<.02)?idle+1:0;
  if(idle>51)break;
 }
 return {frames,hitCount,land,events,final:s.map(q=>({...q})),points:s[0].status==='in'?3:s[0].status==='board'?1:0};
}
