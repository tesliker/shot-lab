// All samples use the level court's axes (+Z downrange, +X left), metres,
// seconds and radians. Only the final hand-off to the simulation uses feet.
import {Vector3 as V,Quaternion as Q} from './three.module.mjs';
import {clamp} from './physics.mjs';
export const FOOT=.3048;
const deg=180/Math.PI,up=new V(0,1,0);
const vectorOK=v=>v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z);
export function orientation(q,neutral){
 const d=q.clone().multiply(neutral.clone().invert()).normalize();
 const n=up.clone().applyQuaternion(d);
 // Lifting the front edge slopes the cover back. Side lean is separate
 // from vertical wrist twist, so a flat spinner remains flat.
 const pitch=clamp(Math.atan2(-n.z,Math.max(.12,n.y)),-.16,.91);
 const bank=clamp(Math.asin(clamp(-n.x,-1,1)),-.4,.4);
 const facing=new V(0,0,1).applyQuaternion(d);
 return {tilt:clamp(pitch*deg,0,52),bank,yaw:Math.atan2(facing.x,facing.z),normal:n,rotation:d};
}
export function angularRate(prev,next,dt){
 const dq=next.clone().multiply(prev.clone().invert()).normalize();
 const sign=dq.w<0?-1:1,axis=new V(dq.x,dq.y,dq.z).multiplyScalar(sign);
 const size=axis.length();
 return size<1e-7?new V():axis.multiplyScalar(2*Math.atan2(size,Math.abs(dq.w))/size/dt);
}
// A pendulum follows an arc. A position average returns the direction
// halfway through that arc, which under-reports the upward release angle.
// Fit the circle through the endpoints and the intervening samples. Scale
// its terminal tangent by arc length and the measured change in pace.
function tangent(recent,duration){
 const first=recent[0],last=recent.at(-1);
 const chord=last.pos.clone().sub(first.pos),length=chord.length();
 if(length<.09)return null;
 const along=chord.divideScalar(length),curve=new V();
 let denom=0;
 const measures=[];
 for(const p of recent.slice(1,-1)){
  const rel=p.pos.clone().sub(first.pos),x=rel.dot(along);
  if(x<0||x>length)return null;
  const sag=rel.addScaledVector(along,-x),d=x*(length-x)-sag.lengthSq();
  curve.addScaledVector(sag,d);denom+=d*d;
  measures.push({x,sag,u:(p.t-first.t)/duration});
 }
 if(denom<1e-10||curve.lengthSq()<1e-12)return null;
 const h=.5*denom/curve.length(),half=Math.atan2(length*.5,h);
 if(half<.105||half>.78)return null;
 curve.normalize();
 let acceleration=0,weight=0,residual=0;
 for(const {x,sag,u} of measures){
  const height=sag.dot(curve),span=x-length*.5;
  const phase=(Math.atan2(span,h+height)+half)/(2*half);
  const w=u*(1-u);
  acceleration+=w*(u-phase);weight+=w*w;
  const expected=Math.sqrt(Math.max(0,h*h+x*(length-x)))-h;
  residual+=sag.distanceToSquared(curve.clone().multiplyScalar(expected));
 }
 if(weight<.002||residual>measures.length*.007**2)return null;
 const pace=1+clamp(acceleration/weight,-.28,.28);
 const speed=length/duration*half/Math.sin(half)*pace;
 return {v:along.multiplyScalar(Math.cos(half)).addScaledVector(curve,-Math.sin(half)).multiplyScalar(speed),
  weight:clamp((half-.105)/.121,0,1)};
}

// Fit the derivative at the end of a short moving window. Using a quadratic
// (instead of a net displacement) keeps the upswing on a pendulum throw.
// A local line is more stable with sparse data. Timestamps are not frame IDs.
export function estimate(samples){
 const last=samples.at(-1);
 if(!last)return null;
 const recent=samples.filter(a=>a.t>=last.t-.066);
 if(recent.length<3||last.t-recent[0].t<.012)return null;
 const duration=last.t-recent[0].t;
 let sx=0,sy=0,xx=0,xy=0,yy=0,n=0;
 const offsets=new V(),posX=new V(),posY=new V();
 const omega=new V(),deviceV=new V(),deviceW=new V();
 let spinWeights=0,vWeights=0,wWeights=0;
 for(let i=0;i<recent.length;i++){
  const p=recent[i],x=(p.t-last.t)/duration,y=x*x;
  const diff=p.pos.clone().sub(last.pos);
  n++;sx+=x;sy+=y;xx+=x*x;xy+=x*y;yy+=y*y;
  offsets.add(diff);posX.addScaledVector(diff,x);posY.addScaledVector(diff,y);
  const wt=Math.exp(x*3);
  if(vectorOK(p.v)&&p.v.length()<20&&p.v.lengthSq()>.001){deviceV.addScaledVector(p.v,wt);vWeights+=wt;}
  if(vectorOK(p.w)&&p.w.length()<72&&p.w.lengthSq()>.001){deviceW.addScaledVector(p.w,wt);wWeights+=wt;}
  if(i>0){
   const a=recent[i-1],dt=p.t-a.t;
   if(dt<=0||dt>.04||p.pos.distanceTo(a.pos)>.026+17*dt)return null;
   const rate=angularRate(a.q,p.q,dt);
   if(rate.length()>80)return null;
   omega.addScaledVector(rate,wt*dt);spinWeights+=wt*dt;
  }
 }
 xx-=sx*sx/n;xy-=sx*sy/n;yy-=sy*sy/n;
 posX.addScaledVector(offsets,-sx/n);posY.addScaledVector(offsets,-sy/n);
 const v=posX.clone().multiplyScalar(1/(xx*duration));
 const det=xx*yy-xy*xy;
 if(n>=3&&duration>=.026&&det>.002){
  const end=posX.multiplyScalar(yy).addScaledVector(posY,-xy).multiplyScalar(1/(det*duration));
  if(end.distanceTo(v)<5)v.lerp(end,.92);
 }
 const fit=tangent(recent,duration);
 if(fit&&fit.v.distanceTo(v)<4)v.lerp(fit.v,fit.weight);
 if(vWeights>0){
  deviceV.divideScalar(vWeights);
  if(vectorOK(last.v)&&last.v.distanceTo(v)<2.4&&last.v.length()>.3)v.lerp(last.v,.64);
  else if(!fit&&deviceV.distanceTo(v)<2.2)v.lerp(deviceV,.18);
 }
 omega.divideScalar(spinWeights);
 if(wWeights>0){
  deviceW.divideScalar(wWeights);
  if(deviceW.distanceTo(omega)<10)omega.lerp(deviceW,.5);
 }
 if(!vectorOK(v)||!vectorOK(omega)||v.length()>16)return null;
 return {v,omega,fit:{count:recent.length,ms:duration*1000}};
}

export class GripTrace{
 constructor(){this.cancel();}
 cancel(){this.samples=[];this.neutral=null;this.source=null;this.lostAt=null;}
 suspend(t){
  if(!this.source)return false;
  this.lostAt??=t;
  // A hidden backswing must never be differentiated across the gap.
  // Keep the original flat reference briefly, require fresh release data.
  this.samples.length=0;
  if(!Number.isFinite(t)||t-this.lostAt>.35){this.cancel();return false;}
  return true;
 }
 begin(source,sample){
  if(this.source||!source||!sample)return false;
  this.neutral=sample.q.clone();this.source=source;
  return this.add(source,sample);
 }
 add(source,s){
  if(!this.source||source!==this.source)return false;
  const last=this.samples.at(-1);
  if(!s||(this.lostAt!=null&&s.t-this.lostAt>.35)||!vectorOK(s.pos)||!vectorOK(s.q)||!Number.isFinite(s.q.w)||!Number.isFinite(s.t)||
     (last&&s.t-last.t>.09)){this.cancel();return false;}
  if(last&&s.t<last.t-.002)return false;
  if(last&&s.t-last.t<.0015)this.samples.pop();
  this.lostAt=null;this.samples.push(s);
  while(this.samples.length>1&&s.t-this.samples[0].t>.14)this.samples.shift();
  return true;
 }
 release(source,sample,gain=1){
  if(!this.source||source!==this.source)return null;
  // A predicted display frame can be later than the timestamp of the
  // physical trigger edge. Discard predictions after the edge instead of
  // moving the release pose to the future, which would distort the pace.
  const end=this.samples.at(-1);
  if(sample&&end){
   if(sample.t<end.t-.035){this.cancel();return {error:'Tracking lost'};}
   while(this.samples.length&&this.samples.at(-1).t>sample.t+.00005)this.samples.pop();
   // Some browsers deliver the same tracking pose again with a slightly
   // newer event timestamp. Do not invent a zero-speed final segment.
   const p=this.samples.at(-1);
   if(p&&sample.t-p.t<.016&&vectorOK(sample.pos)&&vectorOK(sample.q)&&
      p.pos.distanceToSquared(sample.pos)<1e-10&&p.q.angleTo(sample.q)<1e-4)sample=p;
  }
  if(!sample||!this.add(source,sample)){this.cancel();return {error:'Tracking lost'};}
  const rate=estimate(this.samples),held=orientation(sample.q,this.neutral);
  this.cancel();
  if(!rate)return {error:'Hold through the swing'};
  if(rate.v.z<.65||rate.v.length()<1)return {error:'Swing forward to throw'};
  const v=rate.v.clone().multiplyScalar(clamp(gain,1,1.65));
  const spin=clamp(rate.omega.dot(held.normal),-45,45);
  const arc=Math.atan2(v.y,Math.hypot(v.x,v.z))*deg;
  return {
   hand:sample.pos.clone().divideScalar(FOOT),
   fit:rate.fit,rawSpeed:rate.v.length(),speed:v.length(),spin,tilt:held.tilt,arc,cut:held.bank/.004,
   motion:{vx:v.x/FOOT,vy:v.y/FOOT,vz:v.z/FOOT,spin,yaw:held.yaw,bank:held.bank,releaseRotation:held.rotation,initialYaw:held.yaw}
  };
 }
}
