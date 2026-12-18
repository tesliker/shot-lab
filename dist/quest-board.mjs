import * as T from './three.module.mjs';
import {board,HOLE} from './physics.mjs';

// A stationary screen near the side rail, never a camera attached to
// the user's face. The board image is static. Only four small quads and
// a first-contact marker move, so this needs no extra offscreen render.
export function boardCam(stage){
 const panel=new T.Group();panel.visible=false;stage.add(panel);
 const ui=(w,h)=>{
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return {ctx:canvas.getContext('2d'),map};
 };
 const material=(map,color=0xffffff)=>new T.MeshBasicMaterial({map,color,toneMapped:false,transparent:true,alphaTest:.35});
 const plane=(width,height,mat,z)=>{
  const m=new T.Mesh(new T.PlaneGeometry(width,height),mat);m.position.z=z;panel.add(m);return m;
 };
 const plate=ui(384,768),p=plate.ctx;
 const unit=1.22;
 const M=unit/128;
 plane(384*M,768*M,material(plate.map),0);
 function paint(){
  p.clearRect(0,0,384,768);
  p.fillStyle='#0b131e';p.fillRect(1,2,382,764);
  p.strokeStyle='#435061';p.lineWidth=4;p.strokeRect(2,2,380,764);
  p.fillStyle='#67dff8';p.fillRect(2,4,380,6);
  p.textAlign='center';p.textBaseline='middle';
  p.fillStyle='#f5faff';p.font='italic 900 47px sans-serif';p.fillText('BOARD CAM',192,69,324);
  p.fillStyle='#d3bb98';p.fillRect(64,128,256,512);
  p.beginPath();p.arc(192,384+(29-HOLE)*128,32,0,Math.PI*2);p.fillStyle='#121015';p.fill();
  p.lineWidth=3;p.strokeStyle='#704325';p.stroke();
  p.strokeStyle='#586677';p.lineWidth=3;
  for(let i=0;i<=16;i++)for(const side of [-1,1]){
   p.beginPath();p.moveTo(192+side*138,128+32*i);p.lineTo(192+side*(i%4===0?161:147),128+32*i);p.stroke();
  }
  p.fillStyle='#72e0ff';p.font='italic 700 34px sans-serif';p.fillText('FIRST TOUCH',214,701,250);
  p.beginPath();p.arc(58,701,14,0,Math.PI*2);p.lineWidth=5;p.strokeStyle='#72e0ff';p.stroke();
  plate.map.needsUpdate=true;
 }
 paint();
 const cover=ui(128,128),ctx=cover.ctx;
 ctx.beginPath();ctx.roundRect(5,5,118,118,18);
 ctx.fillStyle='#56cde5';ctx.fill();ctx.strokeStyle='#122e43';ctx.lineWidth=8;ctx.stroke();
 ctx.fillStyle='#0f2840';ctx.font='italic 1000 62px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('NL',64,68);
 const face=material(cover.map);
 const markers=Array.from({length:4},(_,i)=>plane(unit*.50,unit*.50,face,.01+.002*i));
 for(const m of markers)m.visible=false;
 const ring=new T.Mesh(new T.RingGeometry(.137,.17,32),new T.MeshBasicMaterial({color:0x52edff,toneMapped:false}));
 ring.position.z=.04;ring.visible=false;panel.add(ring);
 function locate(mesh,point){
  mesh.position.x=-unit*point.x;mesh.position.y=unit*(point.z-29);
 }
 function display(frame,land,t){
  for(let i=0;i<4;i++){
   const b=frame[i],m=markers[i];
   m.visible=!!b&&b.status==='board'&&board(b.x,b.z);
   if(m.visible){locate(m,b);m.rotation.z=b.yaw||0;}
  }
  if(land){
   ring.visible=t>=land.t&&board(land.x,land.z);
   if(ring.visible)locate(ring,land);
  }
 }
 function show(hand){
  panel.visible=true;
  const s=hand==='left'?1:-1;
  panel.position.set(s*6.63,5.57,14.8);
  panel.rotation.y=Math.PI+s*.297;
  ring.visible=false;
 }
 return {show,hide(){panel.visible=false;},clear(){ring.visible=false;},display};
}
