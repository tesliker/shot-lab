import {boardCam} from './quest-board.mjs';
import {ribbonMap} from './court-mark.mjs';
import * as T from './three.module.mjs';
import {court,boards,bags,bleachers} from './arena.mjs';
import {FOOT} from './motion.mjs';

// A single-pass binocular scene. All game assets stay in feet under one
// rigid floor anchor; WebXR owns both eye matrices and the tracking space.
export function buildCourt(renderer){
 const scene=new T.Scene(),stage=new T.Group();
 scene.background=new T.Color(0x080f1e);
 scene.fog=new T.FogExp2(0x080f1e,.028);
 stage.scale.setScalar(FOOT);stage.rotation.y=Math.PI;scene.add(stage);
 const camera=new T.PerspectiveCamera(72,1,.035,60);
 const ambient=new T.HemisphereLight(0xf7f9ff,0xad8792,1.38);
 const sun=new T.DirectionalLight(0xfff3e5,2.18);
 sun.position.set(-5,12,4);stage.add(ambient,sun);
 court(stage);boards(stage);
 const drawBags=bags(stage),panel=boardCam(stage);
 const setBags=(frame,land,t,replay=false)=>{
  drawBags(frame,land,t,replay);panel.display(frame,land,t);
 };
 const basic=(color,extra={})=>new T.MeshBasicMaterial({color,...extra});
 function block(w,h,d,x,y,z,mat){
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);stage.add(mesh);return mesh;
 }
 const rail=basic(0x111b2a),blue=basic(0x54e2ff),red=basic(0xf14534);
 block(110,.08,108,0,-.055,13,rail);
 const panelTex=ribbonMap(T);
 panelTex.colorSpace=T.SRGBColorSpace;panelTex.wrapS=T.RepeatWrapping;panelTex.repeat.set(5,1);
 const labSign=basic(0xb6bfbb,{map:ribbonMap(T)});
 const ribbon=basic(0xabb6c4,{map:panelTex,side:T.DoubleSide});
 for(const side of [-1,1]){
  block(.22,2.1,52,side*8.6,1.04,13,rail);
  block(.24,.04,52,side*8.6,2.1,13,red);
  const banner=new T.Mesh(new T.PlaneGeometry(51.8,1.87),ribbon);
  banner.position.set(side*8.47,1.02,13);banner.rotation.y=-side*Math.PI/2;stage.add(banner);
  const sign=new T.Mesh(new T.PlaneGeometry(10.4,1.88),labSign);
  sign.position.set(side*8.45,1.02,3.13);sign.rotation.y=-side*Math.PI/2;stage.add(sign);
  block(1.7,.06,58,side*9,11,14,rail);
  block(.12,.07,48,side*8.25,10.9,14,blue);
  block(12,.08,.14,side*6,1.50,39,red);
  // Narrow strips around the box give a stable position reference.
  block(1.45,.012,.06,side*2.3,.01,-3.66,blue);
 }
 // The XR render omits postprocessing and keeps two rows of instanced fans.
 // A single instanced bank supplies the same light rhythm in both eyes.
 bleachers(stage,true);
 const seats=basic(0x0b1220),lamp=basic(0xe1f5ff,{toneMapped:false});
 const fixtures=new T.InstancedMesh(new T.BoxGeometry(.80,.145,.21),lamp,52);
 const transform=new T.Object3D();let lightCount=0;
 function fixture(x,y,z,a){
  transform.position.set(x,y,z);transform.rotation.y=a;transform.updateMatrix();
  fixtures.setMatrixAt(lightCount++,transform.matrix);
 }
 for(const sign of [-1,1]){
  for(let i=0;i<9;i++)for(let k=0;k<2;k++)
   fixture(sign*8.2,10.73,-8+i*5.85+k,Math.PI*.5);
  block(.25,22,77,sign*20,10,13,seats);
  block(.32,.105,62,sign*18.6,6.06,14,red);
  block(.21,.16,62,sign*18.6,6.42,14,rail);
  for(let i=0;i<8;i++)fixture(sign*(.99+i*2.14),10.73,39,0);
  block(.12,10.85,.17,sign*7.28,5.37,36,rail);
  block(.045,5.72,.18,sign*8.43,6.76,34.08,blue);
 }
 stage.add(fixtures);
 block(44,22,.24,0,10,49,seats);block(44,22,.24,0,10,-13,seats);
 block(44,.4,80,0,19,18,seats);
 block(39,.16,.24,0,10.86,39,rail);
 const steel=basic(0x273347);
 const beams=new T.InstancedMesh(new T.BoxGeometry(1,1,1),steel,42);
 let beamCount=0;
 for(let i=0;i<7;i++){
  const z=-9+8.43*i;
  for(const y of [14.7,15.35]){
   transform.rotation.set(0,0,0);transform.position.set(0,y,z);transform.scale.set(39,.115,.14);transform.updateMatrix();
   beams.setMatrixAt(beamCount++,transform.matrix);
  }
  for(const s of [-1,1]){
   transform.rotation.z=s*.21;transform.position.set(11.45*s,13.46,z);transform.scale.set(.12,3.21,.12);transform.updateMatrix();
   beams.setMatrixAt(beamCount++,transform.matrix);
   transform.rotation.z=-s*.21;transform.position.set(10.8*s,13.46,z);transform.updateMatrix();
   beams.setMatrixAt(beamCount++,transform.matrix);
  }
 }
 stage.add(beams);
 block(17.12,5.88,.27,0,6.76,34.19,rail);
 block(18,.06,.08,0,10.47,-10,blue);
 const signTex=ribbonMap(T);
 signTex.colorSpace=T.SRGBColorSpace;
 const end=new T.Mesh(new T.PlaneGeometry(14,4.67),basic(0xd6e5ef,{map:signTex}));
 end.position.set(0,6,-12);stage.add(end);

 const hud=document.createElement('canvas');hud.width=1536;hud.height=512;
 const ctx=hud.getContext('2d'),tex=new T.CanvasTexture(hud);
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const screen=new T.Mesh(new T.PlaneGeometry(16.8,5.6),basic(0xffffff,{map:tex,toneMapped:false}));
 screen.rotation.y=Math.PI;screen.position.set(0,6.76,34);stage.add(screen);
 const badge=new T.Mesh(new T.PlaneGeometry(2.9,.9667),screen.material);
 badge.rotation.set(-Math.PI/2,Math.PI,0,'YXZ');
 badge.position.set(0,.022,7.8);stage.add(badge);
 function score({left=4,pts=0,slick=false,gain=1,message='Hold the trigger',detail='Face the board  /  Swing underhand',color='#66eaf7'}){
  ctx.fillStyle='#0a1323';ctx.fillRect(0,0,1536,512);
  ctx.textAlign='center';ctx.textBaseline='middle';
  const line=(s,y,size,ink='#fff')=>{ctx.fillStyle=ink;ctx.font='italic 800 '+size+'px sans-serif';ctx.fillText(s,768,y,1460);};
  line('NO LOVE    /    '+left+' LEFT    /    '+pts+' PTS',78,70,'#f7fbff');
  ctx.fillStyle=color;ctx.fillRect(48,137,1440,6);
  line(message,219,102,color);
  line(detail,327,57,'#eef8ff');
  line((slick?'SLICK':'STICK')+'     /     '+gain+'× SPEED     /     A or X   RERACK',444,52,'#a6b7cb');
  tex.needsUpdate=true;
 }
 score({});
 const markers={};
 for(const side of ['left','right']){
  const grip=new T.Group();
  const body=new T.Mesh(new T.CapsuleGeometry(.017,.072,4,12),new T.MeshStandardMaterial({color:0x424f65,roughness:.55}));
  body.rotation.x=-.4;grip.add(body);
  const ring=new T.Mesh(new T.TorusGeometry(.033,.003,5,28),side==='left'?blue:red);
  ring.position.set(0,.032,-.014);ring.rotation.x=-1.23;grip.add(ring);
  scene.add(grip);grip.visible=false;markers[side]=grip;
 }
 const inverse=new T.Quaternion();
 function center(pose,side){
  const {position:p,orientation:q}=pose.transform;
  const front=new T.Vector3(0,0,-1).applyQuaternion(q);front.y=0;
  if(front.length()<.25)return false;
  front.normalize();
  stage.rotation.y=Math.atan2(front.x,front.z);
  inverse.copy(stage.quaternion).invert();
  const origin=new T.Vector3(side==='left'?2:-2,0,-1.46).multiplyScalar(FOOT).applyQuaternion(stage.quaternion);
  stage.position.set(p.x,0,p.z).sub(origin);panel.show(side);stage.updateMatrixWorld(true);return true;
 }
 function sample(pose,time){
  if(!pose||pose.emulatedPosition)return null;
  const map=v=>v?new T.Vector3().copy(v).applyQuaternion(inverse):null;
  const pos=new T.Vector3().copy(pose.transform.position).sub(stage.position).applyQuaternion(inverse);
  return {t:time/1000,pos,q:new T.Quaternion().copy(pose.transform.orientation).premultiply(inverse),
    v:map(pose.linearVelocity),w:map(pose.angularVelocity)};
 }
 // Browser-only viewing cameras. The headset always uses its own live
 // viewer pose, and never inherits a camera pan or a replay cut.
 const cam=new T.PerspectiveCamera(40,renderer.domElement.width/renderer.domElement.height,.04,60);
 const ghost=new T.InstancedMesh(new T.SphereGeometry(.033,6,5),basic(0x67dcff,{toneMapped:false}),32);
 ghost.frustumCulled=false;ghost.visible=false;stage.add(ghost);
 const stamp=new T.Matrix4();
 function preview(path=null,t=0){
  panel.hide();stage.position.set(0,0,0);stage.rotation.y=Math.PI;
  for(const m of Object.values(markers))m.visible=false;
  cam.aspect=renderer.domElement.width/renderer.domElement.height;
  ghost.visible=!!path;
  if(!path){
   cam.fov=40;cam.position.set(1.1,1.77,2.55);cam.lookAt(0,.62,-3.2);
  }else{
   const index=Math.min(Math.floor(Math.max(0,t)*120),path.frames.length-1);
   const contact=(path.land?.t??1);
   const close=t>contact*.61;
   const {x,z}=path.land||path.final[0];
   const targetZ=clampToLane(z)*FOOT;
   if(close){
    cam.fov=41;cam.position.set(1.57,2.15,-targetZ+1.54);
    cam.lookAt(-x*FOOT*.5,.24,-targetZ-.18);
   }else{
    cam.fov=53;cam.position.set(.36,1.34,2.54);cam.lookAt(0,1.13,-3.6);
   }
   let n=0;
   for(let i=0;i<Math.min(index,contact*120)&&n<32;i+=Math.max(2,Math.ceil(contact*120/32))){
    const b=path.frames[i][0];
    ghost.setMatrixAt(n++,stamp.makeTranslation(b.x,b.y,b.z));
   }
   ghost.count=n;ghost.instanceMatrix.needsUpdate=true;
   setBags(path.frames[index],path.land,t,true);
  }
  cam.updateProjectionMatrix();renderer.render(scene,cam);
 }
 function clampToLane(z){return Math.max(5,Math.min(33,z));}
 function leavePreview(){ghost.visible=false;}
 return {camera,scene,stage,markers,center,sample,setBags,score,preview,leavePreview,clearContact:panel.clear};
}
