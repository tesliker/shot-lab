// Lab fixtures model grip poses over time. They enter exactly the same
// release estimator as the headset and never use the mouse aim assist.
import {Vector3,Quaternion} from './three.module.mjs';
import {GripTrace} from './motion.mjs';
const rad=Math.PI/180;
const axisX=new Vector3(1,0,0),axisY=new Vector3(0,1,0);
export function examplePose(t,{hand='left',speed=9.1,arc=34,spin=1,tilt=0}={}){
 const side=hand==='left'?1:-1;
 const radius=.77,theta=arc*rad;
 const omega=speed/radius;
 // Accelerate out of a short backswing, with a constant angular speed
 // over the last 72 ms. Change wrist pitch before applying the twist.
 const back=Math.max(0,-t-.072);
 const a=theta+omega*(t>=-.072?t:-.072-.145*(1-Math.exp(-back/.145)));
 const df=radius*(Math.sin(a)-Math.sin(theta))/Math.hypot(1,.084);
 const wrist=Math.min(1,Math.max(0,(t+.22)/.125));
 const yaw=2*Math.PI*spin*Math.max(0,t+.126);
 const pos=new Vector3(side*(.75-df*.084),.953+radius*(Math.cos(theta)-Math.cos(a)),-.045+df);
 const q=new Quaternion().setFromAxisAngle(axisX,-tilt*rad*wrist)
  .multiply(new Quaternion().setFromAxisAngle(axisY,yaw));
 return {t,pos,q};
}
export function exampleRelease(input,rate=90,gain=1){
 const grip=new GripTrace(),controller={};
 const first=-Math.round(rate*.42);
 grip.begin(controller,examplePose(first/rate,input));
 for(let i=first+1;i<0;i++)grip.add(controller,examplePose(i/rate,input));
 return grip.release(controller,examplePose(0,input),gain);
}
