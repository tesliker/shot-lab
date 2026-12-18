import {run,setup,presets,deck,clamp,HOLE,Z} from './physics.mjs';

const hz=120,g=32.174;
const ease=x=>{const u=clamp(x,0,1);return u*u*(3-2*u);};
const mix=(a,b,k)=>a+(b-a)*k;
const propsFor=(key,o,carry)=>{
 const blocked=new Set(carry.flatMap(q=>q.stage==='stack'?[q.id,q.baseId]:[]));
 const rest=carry.slice();
 const teams=key==='soap'?[o.team,1-o.team]:[1-o.team,1-o.team];
 const pair=teams.map((team,i)=>{
  // Prefer a loose real bag over a prop. Never pull a base from an
  // unrelated stack. Stand-ins disappear and cannot award points.
  const eligible=rest.filter(q=>q.team===team&&!blocked.has(q.id)).sort((a,b)=>b.z-a.z);
  const bag=eligible[0];
  if(bag)rest.splice(rest.indexOf(bag),1);
  return bag||{id:'prop-'+i,prop:true,team,bagColor:team?'red':'blue',bagDesign:'stripe',slick:i===1};
 });
 return {pair,rest};
};

// Use the calibrated two-layer drill solve for the slide and the collision.
// Blend out the release-hand offset before first contact so even a very late
// detach starts in the actual hand and retains the entire collision sequence.
function soap(o,hand){
 const path=run('bar',{...presets.bar,uid:o.uid});
 const origin=path.frames[0][0];
 const delta={x:hand.x-origin.x,y:hand.y-origin.y,z:hand.z-origin.z};
 for(let i=0;i<path.frames.length;i++){
  const q=path.frames[i][0],k=1-ease(i/(hz*(path.land.t-.05)));
  for(const key of ['x','y','z'])q[key]+=delta[key]*k;
  q.rot+=k*(presets.bar.tilt-o.tilt)*Math.PI/180;q.bank=k*o.cut*.002;
 }
 return path;
}

// A direct flight at the hole or the face of the front rail. The bag
// continues below the hole or tips back to the floor after first contact.
function flight(o,hand,edge){
 const [a]=setup('practice',o,hand,[]);
 const contact=edge?.97:1.37;
 const target={x:edge?.15:0,z:edge?Z-.035:HOLE,y:edge?deck(Z)+.041:deck(HOLE)+.108};
 const frames=[],events=[{t:contact,i:0,type:edge?'thud':'hit'}];
 if(edge)events.push({t:contact+.28,i:0,type:'floor'});
 else events.push({t:contact+.022,i:0,type:'sink'},
   {t:contact+.378,i:1,type:'floor'},{t:contact+.410,i:2,type:'floor'});
 const duration=contact+(edge?.68:.82);
 for(let n=0;n<=Math.ceil(duration*hz);n++){
  const t=n/hz,d=t-contact,u=clamp(t/contact,0,1);
  const q={...a,stage:'air',status:'flying',rot:-o.tilt*Math.PI/180*(1-ease(u)),
   yaw:.14+Math.min(t,contact)*11.5,bank:o.cut*.002*(1-ease(u)),
   x:mix(hand.x,target.x,u),y:mix(hand.y,target.y,u)+.5*g*t*Math.max(0,contact-t),z:mix(hand.z,target.z,u)};
  if(d>=0&&edge){
   const k=Math.min(.28,d);
   q.z-=1.78*k;q.x+=.45*k;q.rot=-.21-2.9*Math.min(1,d/.28);
   q.y=Math.max(.078,target.y+3.46*k-.5*g*k*k);
   if(d>=.28)Object.assign(q,{stage:'done',status:'off',rot:-Math.PI,y:.078});
  }else if(d>=0){
   q.y=Math.max(.064,q.y-2.18*d-.5*g*d*d);q.rot=3.8*Math.min(d,.2);
   q.status='in';q.stage=q.y<=.064?'done':'hole';
  }
  const frame=[q];
  if(!edge)for(const sign of [-1,1]){
   const k=Math.min(Math.max(0,d),sign<0?.378:.410);
   const z=HOLE+.327;
   const down=deck(z)+.079;
   const h=down+(sign<0?3.42:4.02)*k-.5*g*k*k;
   const done=h<=.078;
   frame.push({x:sign*(.228+.87*k),z:z+(sign<0?3.54:3.16)*k,y:Math.max(.078,h),
    rot:done?0:-k*12.4,yaw:sign*(.10+7.1*k),bank:done?0:sign*k,
    stage:done?'done':d>0?'hop':'slide',status:done?'off':'board',hits:d>0?1:0});
  }
  frames.push(frame);
 }
 return {frames,final:frames.at(-1),events,hitCount:edge?0:2,points:edge?0:3,land:{t:contact,x:target.x,z:target.z}};
}
function identity(q){
 const {id,prop,team,bagColor,bagDesign,slick}=q;
 return {id,prop,team,bagColor,bagDesign,slick};
}
export function highlightPath(key,o,hand,carry){
 const edge=key==='edge';
 const path=key==='soap'?soap(o,hand):flight(o,hand,edge);
 const {pair,rest}=edge?{pair:[],rest:carry}:propsFor(key,o,carry);
 const selected=pair.map(identity);
 const thrown=identity({...o,id:o.uid});
 // Leave all unrelated bag positions intact. During staging, ease loose
 // props and real participants into place before the throw reaches them.
 for(let i=0;i<path.frames.length;i++){
  const frame=path.frames[i];
  Object.assign(frame[0],thrown);
  const k=ease(i/(hz*.33));
  pair.forEach((initial,j)=>{
   const q=frame[j+1];Object.assign(q,selected[j]);
   if(k<1&&!initial.prop){
    for(const v of ['x','y','z'])q[v]=mix(initial[v],q[v],k);
    q.y+=Math.sin(Math.PI*k)*.16;
   }
  });
  frame.push(...rest);
 }
 path.final=path.frames.at(-1);
 return path;
}
