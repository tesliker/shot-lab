// Session-local headset diagnostics. This module cannot send data and never
// retains a pose, controller object, user identifier or absolute timestamp.
export class SessionReview{
 constructor(hand){
  this.hand=hand==='left'?'Left':'Right';
  this.grips=0;this.launches=0;this.finished=0;this.gaps=0;this.reasons=new Map();
  this.last=null;this.elapsed=0;this.intervals=0;this.slowFrames=0;
  this.history=[];this.shortRun=0;
 }
 frame(t){
  const dt=this.last===null?0:t-this.last;this.last=t;
  if(dt<=0||!Number.isFinite(dt))return;
  this.intervals++;this.elapsed+=dt;
  if(dt>33)this.slowFrames++;
 }
 pause(){this.last=null;}
 retry(reason){
  this.reasons.set(reason,(this.reasons.get(reason)||0)+1);
 }
 add({shot,gain,slick,result,zone,spot}){
  this.finished++;
  this.shortRun=zone==='short'?this.shortRun+1:0;
  const hand=shot.rawSpeed.toFixed(1)+' m/s hand';
  const speed=shot.speed.toFixed(1)+' m/s bag';
  const arc=Math.round(shot.arc)+'° release';
  const spin=(shot.spin/(2*Math.PI)).toFixed(1)+' rps';
  const tilt=Math.round(shot.tilt)+'° backload';
  const size=shot.fit?shot.fit.count+' samples in '+Math.round(shot.fit.ms)+' ms':'';
  const heading='Throw '+this.finished+' · '+result+spot;
  const line=[(slick?'Slick':'Stick'),gain+'×',hand,speed,arc,spin,tilt,size].filter(Boolean).join(' · ');
  this.history.unshift({heading,line,gain});this.history.length=Math.min(8,this.history.length);
 }
 report(){
  const rate=this.intervals>=24&&this.elapsed>0?Math.round(1000*this.intervals/this.elapsed):null;
  const count=this.grips+' grip'+(this.grips===1?'':'s')+' · '+this.launches+' launched';
  const missed=[...this.reasons.entries()].map(([reason,n])=>reason+' ×'+n);
  const interrupted=this.launches-this.finished;
  if(interrupted>0)missed.push('Exited during flight ×'+interrupted);
  const gaps=this.gaps+' tracking pause'+(this.gaps===1?'':'s');
  const frames=rate?'~'+rate+' frames/s · '+this.slowFrames+' interval'+(this.slowFrames===1?'':'s')+' over 33 ms':'Frame sample too short';
  const title=this.hand+' hand · '+count+' · '+this.finished+' finished';
  const info=[gaps,frames,...missed].join(' · ');
  const tip=this.gaps||this.reasons.has('Tracking lost')||this.reasons.has('Waiting for tracking')?
   'Keep the controller in view. Try a shorter backswing and check the light in your play area.':
   this.shortRun>=2&&this.history[0]?.gain<1.5?
   'A few tosses came up short. Try one speed setting higher with the same comfortable swing.':
   this.finished===0?'Hold the index trigger through your backswing. Let it go as your hand moves forward.':
   'Compare two swings at a similar speed. Look at release angle, spin and first contact.';
  const text=['Shot Lab · Quest session',title,info,...this.history.map(r=>r.heading+'\n'+r.line)].join('\n');
  return {title,info,tip,text};
 }
}
