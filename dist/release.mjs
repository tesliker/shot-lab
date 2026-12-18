import {swingPose} from './rhythm.mjs';
import {clamp} from './physics.mjs';

export const mint='#48ffa6',ice='#78eaff',amber='#ffae47',red='#ff5c43';
const lerp=(a,b,t)=>a+(b-a)*t;
export const targetColor=style=>style.level===4?'#d5ff56':style.level>=2?'#a4ff77':mint;
export function verdict(tap,style){
 const missed=tap.label==='No tap';
 const perfect=tap.label==='Perfect';
 const near=!missed&&Math.abs(tap.error)<=style.window+65/style.tempo;
 return {label:missed?'No tap':perfect?'Perfect':tap.error<0?'Early':'Late',
  note:missed?'Tap as the bag turns green':(tap.error>0?'+':'')+Math.round(tap.error)+' ms',
  color:perfect?mint:near?amber:red};
}

// Sample actual positions in world space. The same animation clock drives
// the rig, the green sector, grading and the release into the simulation.
export function releaseCue(canvas,player,camera){
 const ctx=canvas.getContext('2d');
 const path=[];
 let aimKey=null,viewScale=null;
 const from=-.46,step=.02,to=.22;
 function prepare(aim){
  if(aim===aimKey&&viewScale===player.root.scale.x)return;
  viewScale=player.root.scale.x;
  aimKey=aim;path.length=0;
  for(let i=0;i<=34;i++){
   player.pose(from+step*i,aim);
   path.push(player.arm());
  }
 }
 let w,h,unit;
 function resize(){
  const ww=canvas.clientWidth,hh=canvas.clientHeight,scale=Math.min(2,devicePixelRatio);
  if(w!==ww||h!==hh){
   w=ww;h=hh;unit=clamp(Math.min(w/570,h/460),.62,1.45);
   canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
   ctx.setTransform(scale,0,0,scale,0,0);
  }
 }
 function project(v){
  const p=v.clone().project(camera);
  return {x:(1+p.x)*w*.5,y:(1-p.y)*h*.5};
 }
 const offset=(p,d)=>({x:p.x+p.nx*d*unit,y:p.y+p.ny*d*unit});
 function line(list,color,width=1,alpha=1,close=false){
  ctx.beginPath();
  for(const p of list)ctx.lineTo(p.x,p.y);
  ctx.globalAlpha=alpha;
  if(close){ctx.closePath();ctx.fillStyle=color;ctx.fill();}
  else {ctx.lineWidth=width*unit;ctx.strokeStyle=color;ctx.stroke();}
  ctx.globalAlpha=1;
 }
 function halo(p,color,size,alpha){
  const radius=size*unit;
  const g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,radius);
  g.addColorStop(0,color);g.addColorStop(.44,color+'63');g.addColorStop(1,color+'00');
  ctx.globalCompositeOperation='lighter';ctx.globalAlpha=alpha;
  ctx.fillStyle=g;ctx.fillRect(p.x-radius,p.y-radius,2*radius,2*radius);
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 }
 function label(text,note,color,pin){
  const f=clamp(unit*20,14,24);
  ctx.font='italic 700 '+f+'px BC, sans-serif';
  const width=Math.max(ctx.measureText(text).width+f*1.6,note?f*7:0);
  const x=clamp(pin.x-16*unit,width/2+6,w-width/2-6);
  const y=Math.min(h-(note?2.49:1.77)*f,Math.max(pin.y+31*unit,h*.777));
  const m=x-width*.5,r=x+width*.5,b=y+f*(note?2.27:1.59);
  line([pin,{x:pin.x-12*unit,y:y-9*unit},{x:x,y:y-9*unit},{x,y}],color,1.25,.9);
  line([{x:m+7,y},{x:r,y},{x:r-7,y:b},{x:m,y:b}],'#05131c',1,.93,true);
  line([{x:m+7,y},{x:r,y}],color,1.4);
  ctx.fillStyle=color;ctx.textBaseline='middle';ctx.textAlign='center';
  ctx.fillText(text,x,y+.79*f);
  if(note){
   ctx.fillStyle='#e7f2f9';
   ctx.font='600 '+Math.max(10,f*.54)+'px system-ui, sans-serif';
   ctx.fillText(note,x,y+1.69*f,width-10);
  }
 }
 function render(ms,style,result=null,age=0,review=false){
  if(!path.length)return;
  canvas.hidden=false;resize();camera.updateMatrixWorld();
  ctx.clearRect(0,0,w,h);
  const samples=path.map(({center})=>project(center));
  // Put the ribbon just outside the moving bag. Positive offsets always
  // point down and away from the athlete on the returning sweep.
  function at(t){
   const a=clamp((t-from)/step,0,samples.length-1);
   const i=Math.min(samples.length-2,Math.floor(a)),p=samples[i],q=samples[i+1];
   const prev=samples[Math.max(0,i-1)],next=samples[Math.min(samples.length-1,i+2)];
   const vx=next.x-prev.x,vy=next.y-prev.y,len=Math.max(.01,Math.hypot(vx,vy));
   return {x:lerp(p.x,q.x,a-i),y:lerp(p.y,q.y,a-i),nx:vy/len,ny:-vx/len};
  }
  const a=swingPose(style.beat-style.window,style),b=swingPose(style.beat+style.window,style);
  const t=swingPose(ms,style),inTime=t>=a-1e-9&&t<=b+1e-9;
  const target=targetColor(style),hot=result?.color||(inTime?mint:t>b?amber:ice);
  const curve=(l,r,d,n=48)=>Array.from({length:n+1},(_,i)=>offset(at(lerp(l,r,i/n)),d));
  const band=(l,r,d1,d2,color,alpha)=>line([...curve(l,r,d1),...curve(l,r,d2).reverse()],color,1,alpha,true);
  const fade=result?clamp(1-age/.355,0,1):clamp((t+1)*1.98,.33,1);
  ctx.save();
  ctx.lineJoin=ctx.lineCap='round';
  if(fade>.01){
   band(from,to,17,43,'#00121f',.54*fade);
   for(const d of [16,24,32,43])line(curve(from,to,d),ice,d===43?1.65:.82,(d===43?.74:.43)*fade);
   for(let j=0;j<=34;j++){
    const p=at(from+step*j);
    line([offset(p,j%4===0?17:32),offset(p,43)],ice,j%4===0?1.4:.8,.6*fade);
   }
   band(a-.018,a,18,43,amber,.66*fade);band(b,b+.018,18,43,amber,.66*fade);
   band(a,b,0,44,target,.21*fade);
   band(a,b,18,43,target,.83*fade);
   for(const mark of [a,b]){
    const p=at(mark);
    line([offset(p,-4),offset(p,48)],target,1.6,.95*fade);
   }
   line(curve(a,b,42,12),'#edfff9',2.5,fade);
   if(t>=from){
    const here=at(t);
    line(curve(from,Math.min(t,to),29),hot,2.4,fade);
    const end=offset(here,52);
    line([offset(here,0),end],'#00151f',5.7,fade);
    line([offset(here,0),end],'#fff',2.7,fade);
    halo(end,hot,13,.6*fade);
   }
  }
  const arm=player.arm(),wrist=project(arm.wrist),elbow=project(arm.elbow),hand=project(arm.center);
  const tip=project(arm.tip);
  if(fade>0){
   halo(hand,hot,inTime||result?54:35,(result||inTime?.74:.37)*fade);
   halo(tip,hot,21,.59*fade);halo(wrist,hot,27,.32*fade);
   const vx=wrist.x-elbow.x,vy=wrist.y-elbow.y;
   const len=Math.max(1,Math.hypot(vx,vy));
   for(let j=1;j<=5;j++){
    const x=elbow.x+vx*j/6,y=elbow.y+vy*j/6;
    const d=unit*(8-j*.68)/len;
    line([{x:x+vy*d,y:y-vx*d},{x:x-vy*d,y:y+vx*d}],hot,1.16,j*.125*fade);
   }
   ctx.strokeStyle=hot;ctx.lineWidth=1.85*unit;ctx.globalAlpha=.98*fade;
   for(let i=0;i<4;i++){
    ctx.beginPath();ctx.arc(hand.x,hand.y,22*unit,i*Math.PI/2+.31,i*Math.PI/2+1.27);ctx.stroke();
   }
   ctx.globalAlpha=1;
  }
  label(result?result.label.toUpperCase():review?(inTime?'GREEN':'RELEASE ZONE'):inTime?'TAP NOW':t>b?'TAP TO THROW':t<from?'WAIT FOR GREEN':'TAP IN GREEN',
   review&&result?.label==='No tap'?'Window passed':result?.note||'',result?hot:inTime?mint:t>b?amber:t<from?ice:target,offset(at(0),48));
  ctx.restore();
  player.glow(hot,(result?.88:inTime?1.25:.34)*fade);
 }
 function clear(){canvas.hidden=true;player.glow(ice,0);}
 return {prepare,render,clear};
}
