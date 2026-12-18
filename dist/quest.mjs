import {SessionReview} from './session-review.mjs';
import {resultZone} from './feedback.mjs';
import * as T from './three.module.mjs';
import {GripTrace,orientation,FOOT} from './motion.mjs';
import {setup,run,presets,clamp} from './physics.mjs';
import {buildCourt} from './quest-scene.mjs';
import {exampleRelease} from './motion-demo.mjs';
import {sound} from './sound.mjs';

const $=s=>document.getElementById(s),status=$('status'),enter=$('enter');
const gains=[1,1.25,1.5],trace=new GripTrace();
const muted='#a5c9ea',amber='#ffc36b',mint='#6ef7b1';
let renderer,court,session,space,side='left',gain=1,alignment=false,flight=null,slick=false,uid=0;
let rack={left:4,carry:[],sunk:0},buttons=new WeakMap(),review=null,tracking=false;
let title='Hold the left trigger',detail='A or X reracks   /   B or Y recenters',ink=mint;
const pts=()=>rack.sunk*3+rack.carry.length;
function tell(message=title,tip=detail,color=ink){
 title=message;detail=tip;ink=color;
 court.score({left:rack.left,pts:pts(),slick,gain,message,detail,color});
}
function ready(){
 tell('Hold the '+side+' trigger','Set flat at pickup   /   Let go on the upswing',mint);
}
function showBoard(){court.setBags([null,...rack.carry]);}
function reset(){
 trace.cancel();flight=null;court.clearContact();rack={left:4,carry:[],sunk:0};
 showBoard();ready();
}
function abort(message){
 if(!trace.source)return;
 review?.retry(message);trace.cancel();showBoard();tell(message,'No bag used   /   Hold the trigger to retry',amber);
}
function poseFor(frame,source){
 if(!space||!source?.gripSpace||!frame)return null;
 try{return frame.getPose(source.gripSpace,space);}catch{return null;}
}
function sampleTime(frame,fallback){
 const t=frame?.predictedDisplayTime;
 return Number.isFinite(t)&&t>0?t:fallback;
}
const isController=src=>src?.targetRayMode==='tracked-pointer'&&src.gripSpace&&!src.hand;
const active=src=>alignment&&session?.visibilityState==='visible'&&isController(src)&&src.handedness===side;
function haptic(src,level,ms){
 const actuator=src?.gamepad?.hapticActuators?.[0];
 try{actuator?.pulse(level,ms)?.catch(()=>{});}catch{}
}
function pickUp(e){
 const src=e.inputSource;
 if(!active(src)||flight||trace.source||rack.left===0)return;
 review.grips++;
 const sample=court.sample(poseFor(e.frame,src),sampleTime(e.frame,e.timeStamp>0?e.timeStamp:performance.now()));
 if(!sample||!trace.begin(src,sample)){review.retry('Waiting for tracking');tell('Waiting for tracking','Keep the controller in view and try again',amber);return;}
 court.clearContact();haptic(src,.18,24);tell('Release the trigger','Swing underhand   /   Keep the controller in hand',mint);
}
function throwBag(e){
 const src=e.inputSource;
 if(src!==trace.source)return;
 if(!active(src)){abort('Tracking paused');return;}
 const sample=court.sample(poseFor(e.frame,src),sampleTime(e.frame,e.timeStamp>0?e.timeStamp:performance.now()));
 if(!sample){abort('Tracking lost');return;}
 const shot=trace.release(src,sample,gain);
 if(!shot||shot.error){
  review.retry(shot?.error||'Tracking lost');showBoard();tell(shot?.error||'Tracking lost','No bag used   /   Try a smooth forward swing',amber);return;
 }
 const settings={...presets.practice,...shot,slick,uid:'vr-'+uid++};
 const path=run('practice',settings,shot.hand,rack.carry);
 const metrics=shot.speed.toFixed(1)+' m/s   /   '+Math.round(shot.arc)+'° arc   /   '+
   (shot.spin/(Math.PI*2)).toFixed(1)+' rps   /   '+Math.round(shot.tilt)+'° tilt';
 review.launches++;flight={path,metrics,start:sample.t,next:0,src,shot};
 rack.left--;tell('In flight',metrics,muted);sound('release');haptic(src,.34,32);
}
// A selectend without a completed select (input loss, interruption) is not a throw.
function drop(e){if(e.inputSource===trace.source)abort('Grip canceled');}
function finish(){
 const {path,metrics,src,shot}=flight;
 const down=path.final.filter(b=>b.status==='in').length;
 const on=path.final[0].status==='board';
 rack.carry=path.final.filter(b=>b.status==='board');rack.sunk+=down;
 const zone=resultZone(path);
 const result=down===1?'In the hole  +3':down?down+' in the hole  +'+(3*down):on?'On board':zone==='short'?Math.round((27-path.final[0].z)*12)+' in short':zone==='long'?'Long':'Off board';
 if(down){haptic(src,.52,75);sound('win');}
 const depth=path.land?((path.land.z-27)*12):null;
 const spot=depth==null?'':zone==='short'?'':depth>48?' · Beyond deck':depth<0?'':' · '+Math.round(depth)+' in from front';
 review.add({shot,gain,slick,result,zone,spot});
 flight=null;showBoard();
 tell(rack.left?result:pts()+' points   /   A or X reracks',metrics,down?mint:on?muted:amber);
}
function controls(src){
 const pad=src.gamepad;if(!pad||pad.mapping!=='xr-standard')return;
 const prev=buttons.get(src)||{},a=pad.buttons[4]?.pressed,b=pad.buttons[5]?.pressed;
 const y=pad.axes[3]||0,vertical=Math.abs(y)>.76;
 if(!flight&&!trace.source){
  if(a&&!prev.a)reset();
  if(b&&!prev.b){alignment=false;ready();}
  if(vertical&&!prev.vertical){
   gain=gains[clamp(gains.indexOf(gain)-Math.sign(y),0,gains.length-1)];
   $('gain').value=String(gain);tell('Speed scale  '+gain+'×','Hold the '+side+' trigger to throw',muted);
  }
 }
 buttons.set(src,{a,b,vertical});
}
function paint(time,frame){
 if(!frame||!session||!space||session.visibilityState!=='visible')return;
 review.frame(time);
 const viewer=frame.getViewerPose(space);
 if(!viewer){abort('Tracking lost');return;}
 if(!alignment){
  alignment=court.center(viewer,side);
  if(!alignment)return;
 }
 const stamp=sampleTime(frame,time);
 let found=false;
 for(const m of Object.values(court.markers))m.visible=false;
 for(const src of session.inputSources){
  if(!isController(src))continue;
  const pose=poseFor(frame,src),marker=court.markers[src.handedness];
  if(!pose||pose.emulatedPosition||!marker)continue;
  marker.visible=src!==trace.source;
  marker.position.copy(pose.transform.position);marker.quaternion.copy(pose.transform.orientation);
  if(src.handedness===side)found=true;
  controls(src);
  if(src===trace.source){
   const sample=court.sample(pose,stamp);
   const last=trace.samples.at(-1);
   if(last&&sample&&sample.t<last.t&&sample.t>last.t-.035)continue;
   if(!sample||!trace.add(src,sample)){
    review.retry('Tracking lost');trace.cancel();showBoard();tell('Tracking lost','Hold the trigger to try again',amber);continue;
   }
   const angle=orientation(sample.q,trace.neutral);
   const bag=setup('practice',{...presets.practice,slick},sample.pos.clone().divideScalar(FOOT),[])[0];
   Object.assign(bag,{gripped:true,rot:-angle.tilt*Math.PI/180,yaw:angle.yaw,bank:angle.bank,
    gripRotation:sample.q.clone().multiply(trace.neutral.clone().invert())});
   court.setBags([bag,...rack.carry]);
  }
 }
 if(!found&&trace.source){
  if(trace.lostAt==null)review.gaps++;
  if(!trace.suspend(stamp/1000)){
   review.retry('Tracking lost');
   showBoard();tell('Tracking lost','No bag used   /   Hold to retry',amber);
  }else if(tracking){
   showBoard();tell('Tracking paused','Keep holding   /   Bring your hand into view',amber);
  }
 }else if(found&&!tracking&&trace.source)tell('Release the trigger','Keep the controller in your hand',mint);
 if(!flight&&tracking!==found&&!trace.source){
  if(!found)tell('Wake the '+side+' controller','Use the index trigger   /   No bag used',amber);
  else if(rack.left)ready();
 }
 tracking=found;
 if(flight){
  const t=Math.max(0,stamp/1000-flight.start),{path}=flight;
  while(path.events[flight.next]?.t<=t)sound(path.events[flight.next++].type);
  if(120*t>=path.frames.length)finish();
  else court.setBags(path.frames[Math.floor(120*t)],path.land,t);
 }
 renderer.render(court.scene,court.camera);
}
let demoFrame=0,demoPath=null;
function endDemo(){
 cancelAnimationFrame(demoFrame);demoFrame=0;demoPath=null;court.leavePreview();
 $('testShot').disabled=true;
}
function simulate(){
 if(session)return;
 const input={hand:$('hand').value};
 for(const name of ['speed','arc','spin','tilt'])input[name]=Number($(name).value);
 const shot=exampleRelease(input,90,1);
 if(!shot||shot.error){$('trialLine').textContent='Could not read that motion. Adjust speed and try again.';return;}
 const settings={...presets.practice,...shot,slick:false,uid:'demo'};
 const path=run('practice',settings,shot.hand,[]);
 cancelAnimationFrame(demoFrame);demoPath=path;
 const start=performance.now();
 const line=$('trialLine');
 line.textContent='In flight · '+shot.speed.toFixed(1)+' m/s · '+Math.round(shot.arc)+'° release';
 const tick=()=>{
  if(session||demoPath!==path)return;
  const t=(performance.now()-start)*.00072;
  court.preview(path,t);
  if(t*120<path.frames.length){demoFrame=requestAnimationFrame(tick);return;}
  const b=path.final[0],z=path.land?.z??b.z;
  const result=({in:'In the hole',board:'On board',short:'Short',long:'Long',wide:'Off board'})[resultZone(path)];
  const label=document.createElement('b');label.textContent=result;
  line.replaceChildren(label,' · '+(z>0?z.toFixed(1)+' ft down court':'In front of lane')+
     ' · '+(shot.spin/(Math.PI*2)).toFixed(1)+' rps · '+Math.round(shot.tilt)+'° tilt');
  demoFrame=0;
 };
 tick();
}
function demoControls(){
 for(const [name,unit] of Object.entries({speed:' m/s',arc:'°',spin:' rps',tilt:'°'})){
  const range=$(name);
  range.oninput=()=>{
   $(name+'Value').textContent=range.value+unit;
   range.setAttribute('aria-valuetext',range.value+unit);
  };range.oninput();
 }
 $('testShot').disabled=false;$('testShot').onclick=simulate;
}
function showReview(){
 if(!review)return;
 if(trace.source)review.retry('Grip canceled');
 const {title,info,tip,text}=review.report();
 $('reportTitle').textContent=title;$('reportInfo').textContent=info;$('reportTip').textContent=tip;
 $('results').replaceChildren(...review.history.map(({heading,line})=>{
  const item=document.createElement('div'),label=document.createElement('b');
  item.setAttribute('role','listitem');label.textContent=heading;item.append(label,line);return item;
 }));
 const field=$('textReport'),button=$('copy');
 field.value=text;field.hidden=true;button.textContent='Copy results';
 button.onclick=async()=>{
  try{await navigator.clipboard.writeText(text);button.textContent='Copied';}
  catch{field.hidden=false;field.focus();field.select();button.textContent='Select results';}
 };
 $('reviewLink').hidden=$('review').hidden=false;
}
function restore(){
 showReview();
 trace.cancel();session=null;space=null;alignment=false;flight=null;
 renderer.setAnimationLoop(null);renderer.xr.enabled=false;
 tracking=false;$('testShot').disabled=false;enter.disabled=false;enter.textContent='Enter VR';
 status.textContent='VR session ended. Review the results below or enter VR for another rack.';
 reset();court.preview();
}
async function open(){
 if(session)return;
 enter.disabled=true;endDemo();showBoard();
 try{
  const requested=navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor']});
  sound('start');session=await requested;
  side=$('hand').value;gain=Number($('gain').value);alignment=false;tracking=null;buttons=new WeakMap();
  review=new SessionReview(side);$('reviewLink').hidden=$('review').hidden=true;
  $('results').replaceChildren();$('textReport').value='';$('copy').onclick=null;
  reset();renderer.xr.enabled=true;
  renderer.xr.setReferenceSpaceType('local-floor');renderer.xr.setFramebufferScaleFactor(.88);
  // Three restores its framebuffer synchronously on end, then we resume the preview.
  session.addEventListener('end',()=>queueMicrotask(restore),{once:true});
  const current=session;
  await renderer.xr.setSession(current);
  if(!session||current!==session)return;
  space=renderer.xr.getReferenceSpace();
  space.addEventListener('reset',()=>{abort('Recentered');alignment=false;});
  session.addEventListener('selectstart',pickUp);
  session.addEventListener('select',throwBag);
  session.addEventListener('selectend',drop);
  session.addEventListener('squeeze',e=>{
   if(!flight&&!trace.source&&isController(e.inputSource)&&rack.left){
    slick=!slick;tell(slick?'Slick side':'Stick side','Hold the '+side+' trigger to throw',muted);
   }
  });
  session.addEventListener('inputsourceschange',e=>{
   if(trace.source&&Array.from(e.removed).includes(trace.source))abort('Controller disconnected');
  });
  session.addEventListener('visibilitychange',()=>{
   if(session?.visibilityState!=='visible'){review.pause();abort('Grip canceled');}
  });
  renderer.setAnimationLoop(paint);
  status.textContent='VR practice active. Exit from the headset menu.';
 }catch(err){
  if(session)await session.end().catch(()=>{});
  $('testShot').disabled=false;court.preview();enter.disabled=false;status.textContent='Could not start VR. Check headset permissions and floor tracking, then retry. '+err.name;
 }
}
async function init(){
 renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,alpha:false,xrCompatible:true});
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
 court=buildCourt(renderer);showBoard();
 T.DefaultLoadingManager.onLoad=()=>{if(!session&&!demoPath)court.preview();};
 court.preview();demoControls();
 const ok=await navigator.xr?.isSessionSupported('immersive-vr').catch(()=>false);
 if(ok){enter.disabled=false;enter.onclick=open;status.textContent='Ready. Face your play area before entering VR.';}
 else{
  enter.hidden=true;
  status.textContent='Use Test throw here. Immersive play requires a secure connection and WebXR controllers.';
 }
}
init().catch(err=>{status.textContent='WebGL unavailable. Open this page in Quest Browser with hardware acceleration enabled.';console.error(err);});
