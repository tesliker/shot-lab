import {badge,ribbonMap} from './court-mark.mjs';
import {broadcastLens,houseLights} from './lens.mjs';
import {fans} from './assets/bleachers.mjs';
import * as T from './three.module.mjs';
import {board,deck,launchVelocity,clamp} from './physics.mjs';
const v=(...p)=>new T.Vector3(...p);
const pitch=Math.atan(.1725),PI=Math.PI;
const textureLoader=new T.TextureLoader();
function texture(src,repeat=1,ry=1,linear=false){
 const tex=textureLoader.load(src);
 tex.colorSpace=linear?T.NoColorSpace:T.SRGBColorSpace;tex.anisotropy=linear?4:8;
 if(repeat!==1||ry!==1){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(repeat,ry);}
 return tex;
}
const solid=(color,o)=>new T.MeshStandardMaterial({color,...o});
const light=(color,o)=>new T.MeshBasicMaterial({color,...o});
function mesh(root,geo,material,x=0,y=0,z=0){
 const m=new T.Mesh(geo,material);root.add(m);m.position.set(x,y,z);return m;
}
function flat(obj,mat,w,h,...args){return mesh(obj,new T.PlaneGeometry(w,h),mat,...args);}
function box(obj,mat,w,h,d,...args){return mesh(obj,new T.BoxGeometry(w,h,d),mat,...args);}
function fade(){
 const can=document.createElement('canvas');can.width=can.height=128;
 const ctx=can.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
 for(const [stop,c] of [[0,1],[.5,.8],[.74,.32],[1,0]])g.addColorStop(stop,'rgba(255,255,255,'+c+')');
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128);return new T.CanvasTexture(can);
}
const blur=fade();
function shade(root,w,d,x,y,z,opacity){
 const q=flat(root,light(0x02020b,{transparent:true,map:blur,opacity,depthWrite:false}),w,d,x,y,z);
 q.rotation.x=-PI*.5;return q;
}
// Chamfer milled into the real geometry. The playing plane, board envelope and
// six-inch cup remain aligned with the original physics and board camera.
function deckMesh(len){
 const cupZ=len*.8125, shape=new T.Shape(), segments=64;
 const outline=(r,inset)=>{
  const out=[],corners=[[1-r-inset,r+inset,-PI*.5],[1-r-inset,len-r-inset,0],[-1+r+inset,len-r-inset,PI*.5],[-1+r+inset,r+inset,PI]];
  for(const [x,y,start] of corners)for(let i=0;i<=6;i++){
   const a=start+i*PI/12;out.push(new T.Vector2(x+Math.cos(a)*r,y+Math.sin(a)*r));
  }
  return out;
 };
 const cup=r=>Array.from({length:segments},(_,i)=>new T.Vector2(r*Math.cos(-i*2*PI/segments),cupZ+r*Math.sin(-i*2*PI/segments)));
 const trace=(path,points)=>{points.forEach(({x,y},i)=>i?path.lineTo(x,y):path.moveTo(x,y));path.closePath();};
 const outside=outline(.048,.019),inside=cup(.263);
 trace(shape,outside);const hole=new T.Path();trace(hole,inside);shape.holes.push(hole);
 const face=new T.ShapeGeometry(shape,segments),uv=face.attributes.uv,pos=face.attributes.position;
 for(let k=0;k<pos.count;k++)uv.setXY(k,(1-pos.getX(k))/2,pos.getY(k)/len);
 const wall=(rings,depths,colors)=>{
  const xyz=[],rgb=[],idx=[],n=rings[0].length;
  for(let j=0;j<rings.length;j++){
   const c=new T.Color(colors[j]);rings[j].forEach(({x,y})=>{xyz.push(x,y,depths[j]);rgb.push(c.r,c.g,c.b);});
   if(j)for(let i=0;i<n;i++){
    const o=(j-1)*n+i,b=(j-1)*n+(i+1)%n;
    idx.push(o,b,o+n,b,b+n,o+n);
   }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geometry.setIndex(idx);geometry.computeVertexNormals();return geometry;
 };
 const edge=wall([outside,outline(.061,.006),outline(.067,0),outline(.067,0),outline(.066,.001),outline(.060,.007)],
  [0,.006,.020,.038,.051,.069],[0xbaa986,0xb69772,0x927455,0xb09773,0xa88b64,0x715740]);
 const router=wall([inside,cup(.255),cup(.25),cup(.25),cup(.254)],
  [0,.005,.015,.051,.067],[0xb99a71,0xad8a60,0x886746,0x614731,0x544031]);
 return {face,edge,router};
}
export function boards(scene){
 const wood=solid(0xb99770),ply=solid(0x6d4a30),ink=solid(0x111216),cap=solid(0xa3a8ad,{metalness:.36});
 const top=new T.MeshPhysicalMaterial({
  color:0xb77246,normalMap:texture('./assets/lacquer-normal.png',13,11,true),
  normalScale:new T.Vector2(.26,.24),roughness:.43,clearcoat:.46,clearcoatRoughness:.25,side:T.DoubleSide
 });
 const edgePaint=solid(0xffffff,{vertexColors:true,roughness:.43,side:T.DoubleSide});
 const len=4/Math.cos(pitch);
 const {face,edge,router}=deckMesh(len);
 const unit=new T.Group(),slope=new T.Group();
 unit.add(slope);slope.rotation.x=PI*.5-pitch;slope.position.y=.31;
 const lid=mesh(slope,face,top);
 lid.castShadow=lid.receiveShadow=true;
 for(const border of [edge,router]){
  const m=mesh(slope,border,edgePaint);m.castShadow=m.receiveShadow=true;
 }
 for(const dir of [-1,1]){
  box(slope,wood,.087,len,.192,.926*dir,len/2,.164);
  box(slope,ply,.006,len,.025,.971*dir,len/2,.202);
  box(slope,ink,.006,.95,.132,.973*dir,len*.35,.16);
  box(unit,wood,.097,.81,.24,.805*dir,.405,3.74).rotation.x=.105;
  box(unit,ink,.105,.055,.24,.805*dir,.028,3.70);
  const bolt=mesh(slope,new T.CylinderGeometry(.04,.04,.014,18),cap,.97*dir,len-.25,.151);
  bolt.rotation.z=PI*.5;
 }
 for(const z of [.05,1.86,len-.05])box(slope,wood,1.77,.10,.192,0,z,.165);
 box(unit,wood,1.52,.18,.1,0,.32,3.75);
 // Dark pinhole and ambient occlusion below the rim.
 shade(unit,.92,.97,0,.011,3.25,.93);
 shade(unit,3.15,6.3,0,.002,1.83,.85);
 shade(unit,2.88,1.04,0,.004,.15,.51);
 const near=unit.clone();near.rotation.y=PI;scene.add(near);
 unit.position.z=27;scene.add(unit);return near;
}
// Four baked poses on tiered benches. Seasonal clothing colors and coarse ambient
// bounce are per instance; only the cheapest geometry moves. No painted-flat crowd.
export function bleachers(scene,vr=false) {
 const data=fans.map(()=>[]), benches=[], steps=[],rails=[];
 const palette=[0xb23c3e,0x274361,0x255f94,0xe1dccb,0xab856d,0x376e64,0x7e5462,0x454956,0x787887,0x24293a,0x898e9b,0xc76935];
 const guestEvent=ix=>[7.25+((ix*31)%29)*.19,((ix*137)%83)*.137,(ix%2?-1:1)*(.55+((ix*37)%51)/100)];
 let guest=0;
 let seed=97346;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const stage=solid(0x121723,{roughness:.76}), trimMat=solid(0x3b4654,{metalness:.2,roughness:.72});
 const q=new T.Object3D(),up=v(0,1,0);
 const element=(list,w,h,d,x,y,z,r=0)=>{
  q.position.set(x,y,z);q.scale.set(w,h,d);q.rotation.set(0,r,0);q.updateMatrix();
  list.push(q.matrix.clone());
 };
 for(const side of [-1,0,1]){
  for(let row=0;row<(vr?2:4);row++){
   const y=row*1.14,x=side*(11.9+3.16*row),z=side?13.7:41.25+3.16*row;
   const len=side?48:23+row*6,count=Math.floor(len/1.98);
   box(scene,stage,side?3.28:len,1.46+y,side?len:3.28,x,.69+y/2,z);
   box(scene,trimMat,side?.11:len,.088,side?len:.11,x-side*1.62,y+1.43,z-(side?0:1.62));
   for(const k of [-1,1]){
    const d=k*len/4;
    element(benches,len*.43,.15,.82,x+(side?0:d),y+1.69,z+(side?d:0),side?-side*PI/2:0);
   }
   for(let step=0;step<2;step++){
    const u=1.53-step*1.47;
    element(steps,2.03,.44+step*.57,1.49,x-side*u,y+.56+step*.28,z-(side?0:u),side?-side*PI/2:0);
   }
   if(side){
    for(const inout of [-1,1]){
     element(rails,.047,1.36,.047,x,y+2.12,z+inout*1.16);
     if(row!==3){
      const from=v(x,y+2.73,z+inout*1.16),to=v(x+side*3.16,y+3.87,z+inout*1.16);
      const d=to.clone().sub(from);
      q.position.copy(from).addScaledVector(d,.5);q.scale.set(.045,d.length(),.045);
      q.quaternion.setFromUnitVectors(up,d.normalize());q.updateMatrix();rails.push(q.matrix.clone());
     }
    }
   }
   for(let i=0;i<count;i++){
    const off=(i-(count-1)/2)*1.98+(row%2?.28:0);
    if(Math.abs(off)<1.51||rand()<.058)continue;
    q.position.set(x+(side?0:off)+(.38*rand()-.19),y+1.78+rand()*.15,z+(side?off:0)+(.25*rand()-.125));
    q.rotation.set(0,(side?-side*PI*.5+side*off*.019:PI+off*.027)+(rand()-.5)*.51,0);
    const f=3.00+rand()*.47;q.scale.set(f*(.88+rand()*.25),f,f);q.updateMatrix();
    const tint=new T.Color(palette[Math.floor(rand()*palette.length)]);
    // A few raised hands up front; more reserved poses elsewhere.
    const k=row>0&&rand()<.5?(rand()<.5?0:3):Math.floor(rand()*4);
    data[k].push([q.matrix.clone(),tint,.80-.10*row+rand()*.22,rand()*6.28,guestEvent(guest++)]);
   }
  }
 }
 for(const [mats,mat] of [[benches,stage],[steps,trimMat],[rails,trimMat]]){
  const furniture=new T.InstancedMesh(new T.BoxGeometry(1,1,1),mat,mats.length);
  mats.forEach((m,i)=>furniture.setMatrixAt(i,m));furniture.layers.set(vr?0:1);scene.add(furniture);
 }
 const tick={value:0};
 const material=new T.MeshLambertMaterial({map:texture('./assets/bleachers.webp?v=9'),color:vr?0x52627a:0xa8b7cf});
 material.onBeforeCompile=shader=>{
  shader.uniforms.audienceClock=tick;
  shader.vertexShader='attribute float shirt;attribute float dimmer;attribute float seatPhase;attribute vec3 seatEvent;uniform float audienceClock;\n'+shader.vertexShader
   .replace('#include <color_vertex>','#include <color_vertex>\n vColor.xyz=mix(vec3(1.),instanceColor.xyz,shirt)*dimmer;')
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    float sway=smoothstep(.11,.83,position.y);
    float t=mod(audienceClock+seatEvent.y,seatEvent.x);
    // Single, eased seat shift; offsets ensure no synchronized bobbing.
    float glance=smoothstep(0.,.28,t)*(1.-smoothstep(.65,1.12,t))*seatEvent.z;
    float face=smoothstep(.56,.83,position.y);
    transformed.x+=.007*sway*sin(seatPhase+audienceClock*.79)+(.056*face+.064*sway)*glance;
    transformed.z+=.012*sway*cos(seatPhase+audienceClock*.69)+.079*sway*abs(glance);
    transformed.y-=.027*face*abs(glance);
    `);
 };
 fans.forEach(([p,u,c,idx],i)=>{
  const g=new T.BufferGeometry();g.setIndex(idx);
  g.setAttribute('position',new T.Float32BufferAttribute(p.map(x=>x/10000),3));
  g.setAttribute('uv',new T.Float32BufferAttribute(u.map(x=>x/65535),2));
  g.setAttribute('shirt',new T.Float32BufferAttribute(c,1));g.computeVertexNormals();
  g.setAttribute('dimmer',new T.InstancedBufferAttribute(new Float32Array(data[i].map(x=>x[2])),1));
  g.setAttribute('seatPhase',new T.InstancedBufferAttribute(new Float32Array(data[i].map(x=>x[3])),1));
  g.setAttribute('seatEvent',new T.InstancedBufferAttribute(new Float32Array(data[i].flatMap(x=>x[4])),3));
  const people=new T.InstancedMesh(g,material,data[i].length);
  data[i].forEach(([mat,col],n)=>{people.setMatrixAt(n,mat);people.setColorAt(n,col);});
  people.name='Grandstand '+i;people.layers.set(vr?0:1);scene.add(people);
 });
 return time=>{tick.value=time;};
}
// Modular sports tiles. Grid, drainage lattice, contrasting pitch boxes,
// center crest and lane lines live on one continuous, mipmapped playing surface.
export function court(scene){
 const c=document.createElement('canvas'); c.width=1280;c.height=3200;
 const ctx=c.getContext('2d'),R=80;
 const stripe=(x,z,w,h,col)=>{ctx.fillStyle=col;ctx.fillRect((8+x)*R,(33.5-z-h)*R,w*R,h*R)};
 stripe(-8,-6.5,16,40,'#22293a');
 stripe(-6,-6.5,12,40,'#ba252c');
 stripe(-4,-6.5,8,40,'#384558');
 stripe(-1,-6.5,2,40,'#2a3346');
 for(let s of [-1,1]){
  for(const z of [-4,27]){
   stripe(s>0?1:-4,z,3,4,'#bd2634');
   stripe(s>0?1:-4,z,3,.0625,'#f3ede4');
   stripe(s>0?1:-4,z+3.9375,3,.0625,'#f3ede4');
  }
  for(let x of [1,3.96])stripe(s*x-.03,-4,.06,35,'#f6f3e7');
  stripe(s*6-.03,-6.5,.06,40,'#f3ede4');
  ctx.save();ctx.translate((8+5*s)*R,20*R);ctx.rotate(s*PI*.5);
  ctx.font='italic 800 89px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff6ec';ctx.fillText('N O   L O V E     /     S H O T   L A B',0,0);ctx.restore();
 }
 ctx.save();ctx.translate(8*R,20*R);
 ctx.fillStyle='#222b3b';ctx.strokeStyle='#f1eee6';ctx.lineWidth=6;
 ctx.beginPath();ctx.arc(0,0,2.98*R,0,2*PI);ctx.fill();ctx.stroke();
 ctx.strokeStyle='#d54041';ctx.lineWidth=14;ctx.beginPath();ctx.arc(0,0,2.78*R,0,2*PI);ctx.stroke();
 ctx.scale(3.12,3.12);ctx.translate(-66,-37);ctx.fillStyle='#f8f4eb';
 ctx.fill(new Path2D('M0 74L21 0H44L60 41L72 0H92L71 74H48L32 34L21 74Z M78 74L99 0H119L103 54H132L126 74Z'));ctx.restore();
 for(const z of [4.75,22.25]){
  ctx.save();ctx.translate(640,(33.5-z)*R);if(z>10)ctx.rotate(PI);
  badge(ctx,0,0,.88);ctx.restore();
 }
 for(let i=0;i<16;i++)for(let j=0;j<40;j++){
  const x=i*R,y=j*R;
  ctx.fillStyle=(i+j)%2?'rgba(0,0,23,.045)':'rgba(255,255,255,.023)';ctx.fillRect(x,y,R,R);
  ctx.strokeStyle='rgba(0,0,10,.43)';ctx.lineWidth=1.1;ctx.strokeRect(x,y,R,R);
  ctx.strokeStyle='rgba(255,255,255,.15)';ctx.lineWidth=.8;ctx.strokeRect(x+1.1,y+1.1,R-2.2,R-2.2);
  ctx.fillStyle='rgba(0,0,10,.20)';
  for(let u=2.5;u<R;u+=5)for(let k=2.5;k<R;k+=5)ctx.fillRect(x+u-1.1,y+k-1.1,2.2,2.2);
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
 const floor=flat(scene,solid(0xffffff,{map,normalMap:texture('./assets/tile-normal.png',32,80,true),normalScale:new T.Vector2(.31,.35),roughness:.61,metalness:.025}),16,40,0,-.003,13.5);
 floor.rotation.set(-PI*.5,PI,0,'YXZ');floor.receiveShadow=true;
}
function stands(scene,stage){
 const moveCrowd=bleachers(scene);court(stage);
 const floor=solid(0x141924,{roughness:.8});
 const ground=flat(scene,floor,120,118,0,-.013,10);ground.rotation.x=-PI*.5;ground.receiveShadow=true;
 const black=solid(0x0e121a),metal=solid(0x363c49,{metalness:.34,roughness:.52});
 const ribbon=light(0xb5b4bc,{map:ribbonMap(T),toneMapped:false});
 const labSign=light(0xcad3cf,{map:ribbonMap(T),toneMapped:false});
 const strips=light(0xff4222), led=light(0xf1faff);
 const sign=light(0xfdfdfd,{map:ribbonMap(T),toneMapped:false});
 box(scene,black,75,30,.2,0,15,56);
 // The reverse camera needs an end line as well as the side seating.
 box(scene,black,34,19,.2,0,9.5,-16);
 box(scene,black,17,2.52,.3,0,1.26,-10.7);
 flat(scene,ribbon,14.4,2.13,0,1.24,-10.53);
 for(const x of [-1,1]){
  box(scene,strips,16,.036,.06,x*7.8,2.46,-10.47);
  box(scene,metal,.19,11,.25,x*5.7,5.52,-15.4);
  for(const y of [4.27,4.45,7.8])box(scene,y===4.27?strips:metal,16,.055,.08,x*7.95,y,-15.1);
 }
 const lamp=light(0xe7f3ff,{transparent:true,map:blur,opacity:.25,blending:T.AdditiveBlending,depthWrite:false});
 for(const side of [-1,1]){
  box(scene,black,.2,30,92,side*24,15,14);
  for(const z of [-5,7,19,31,43]){
   box(scene,metal,.25,13.1,.30,side*22.3,6.54,z);
  }
  for(let h of [7.9,8.07,12.75]){
   box(scene,h===8.07?metal:strips,.04,.075,63,side*23,h,14);
   box(scene,h===8.07?metal:strips,23,.075,.04,side*11.5,h,54);
  }
  for(let i=0;i<5;i++){
   const x=side*8.36,z=-5.7+i*10;
   box(scene,black,.24,2.02,9.98,x,1.01,z);
   flat(scene,i===1||i===3?labSign:ribbon,9.82,1.84,side*8.23,1.00,z).rotation.y=-side*PI*.5;
   box(scene,metal,.29,.072,9.96,x,2.055,z);
   box(scene,strips,.025,.034,9.77,side*8.205,1.95,z);
   shade(scene,2.4,13,x,.005,z,.87);
  }
  for(let i=0;i<2;i++){
   const x=side*(5.25+i*10.55);
   box(scene,black,10.45,2.25,.22,x,1.125,38.3);
   flat(scene,ribbon,10.34,1.95,x,1.125,38.18).rotation.y=PI;
   box(scene,strips,10.35,.045,.025,x,2.13,38.14);
  }
  for(let j=0;j<4;j++){
   const x=side*9.4,z=j*12+3;
   box(scene,metal,.21,.14,11.95,x,10.35,z);
   box(scene,led,.24,.08,6,x,10.21,z);
   for(let k=0;k<3;k++){
    const bulb=new T.Sprite(lamp);bulb.scale.set(2.65,2.65,1);bulb.position.set(x,10,z+k*1.82-1.8);scene.add(bulb);
   }
  }
 }
 // Suspended jumbotron and a pair of aluminum lighting trusses.
 box(scene,black,13.4,4.55,.46,0,9.65,41);
 flat(scene,sign,13.16,4.39,0,9.65,40.75).rotation.y=PI;
 box(scene,strips,13.3,.052,.33,0,7.37,40.9);
 for(let i=-1;i<=1;i+=2){
  const x=6.94*i;
  for(let j=-1;j<=1;j+=2)box(scene,metal,.068,14,.065,x+.20*j,7,41);
  for(let j=0;j<22;j++)box(scene,metal,.038,.76,.05,x,.31+.62*j,41).rotation.z=j%2?.58:-.58;
 }
 for(const i of [-13,-10,-7,-4,-1,1,4,7,10,13]){
  const bulb=new T.Sprite(lamp);bulb.scale.set(4,4,1);bulb.position.set(i,13.05,40.88);scene.add(bulb);
  box(scene,led,.99,.2,.055,i,13.05,40.95);
 }
 // Court markings, inlaid tape and light pools.
 for(const z of [.02,26.98])for(const dir of [-1,1]){const m=flat(stage,solid(0xeae9df),2.3,.048,dir*2.18,.001,z);m.rotation.x=-PI*.5;m.receiveShadow=true;}
 for(const [x,z] of [[1.4,-1],[0,14],[0,29]]){
  const mat=light(0xc3caff,{transparent:true,opacity:.046,map:blur,blending:T.AdditiveBlending,depthWrite:false});
  flat(stage,mat,17,17,x,.003,z).rotation.x=-PI*.5;
 }
 shade(stage,3.1,2.95,1.8,.007,-1.19,.42);
 return moveCrowd;
}
function bagGeometry(){
 const N=34,positions=[],index=[],uv=[];
 // Densify near seams without multiplying the entire mesh resolution.
 const lane=u=>.45*u+.55*Math.sin(u*PI*.5);
 for(let side=0;side<2;side++){
  for(let i=0;i<=N;i++)for(let j=0;j<=N;j++){
   const a=lane(2*j/N-1),b=lane(2*i/N-1);
   // Tensioned canvas cover around a softly squared fill. A pinched edge,
   // perimeter welting and radial puckers keep the corners from reading as a towel.
   const r=Math.max(Math.abs(a),Math.abs(b)),crease=Math.exp(-(((r-.934)/.034)**2));
   const puff=Math.max(0,(1-a**4)*(1-b**4))**.385;
   const x=.251*a*Math.sqrt(1-.225*b**8)+.0011*Math.cos(13*b)*r;
   const z=.251*b*Math.sqrt(1-.225*a**8)+.0011*Math.sin(15*a)*r;
   const wrinkle=.0016*r**3*(Math.sin(a*22+b*12)+Math.sin(b*28-a*14))+
    .0024*Math.cos(8*a+4*b)*Math.sin(b*5+a*2)*puff;
   const depth=.009+.068*puff-.0048*crease+wrinkle;
   const y=(side?1:-1)*depth-.015*a**4*b**4+.002*r*Math.sin(6*b+3*a);
   positions.push(x,y,z);uv.push(.5+(side?-a:a)*.5,.5+b*.5);
   if(i*j){const n=positions.length/3-1;
    if(side)index.push(n,n-N-1,n-1,n-1,n-N-1,n-N-2);
    else index.push(n,n-1,n-N-1,n-1,n-N-2,n-N-1);}
  }
 }
 const K=(N+1)**2;
 for(let i=0;i<N;i++)for(const [a,b] of [[i,i+1],[K-1-i,K-2-i],[(i+1)*(N+1),i*(N+1)],[N+i*(N+1),N+(i+1)*(N+1)]])index.push(a,a+K,b,b,a+K,b+K);
 const geom=new T.BufferGeometry();
 const count=N*N*6;geom.addGroup(0,count,0);geom.addGroup(count,count,1);
 geom.addGroup(count*2,index.length-count*2,2);
 geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(index);geom.computeVertexNormals();return geom;
}
export function bags(scene){
 const geom=bagGeometry();
 // Each side is physical: with the fast side down, the slower cloth is on top.
 // Outboard seam follows the underside; printed indicator calls out the actual contact side.
 const weave=texture('./assets/weave-normal.png',9,9,true);
 const palettes={
  blue:{slick:'#23c5e8',stick:'#053758',hi:'#a6f2fa',low:'#081a32',mid:'#1c536d'},
  red:{slick:'#f5415e',stick:'#70152b',hi:'#ffe5db',low:'#31121c',mid:'#a53d53'},
  teal:{slick:'#12c3a6',stick:'#085449',hi:'#e1fff3',low:'#09271f',mid:'#168b76'},
  white:{slick:'#eedecb',stick:'#626672',hi:'#ffffff',low:'#172536',mid:'#b3b9bf'},
 };
 const skins=new Map();
 function makeSkin(design,C){
  function face(fast){
   const c=document.createElement('canvas');c.width=c.height=512;
   const pen=c.getContext('2d');
   const ink=fast?C.low:'#fcf4e7', fabric=fast?C.slick:C.stick;
   pen.fillStyle=fabric;pen.fillRect(0,0,512,512);
   if(design==='stripe'){
    pen.save();pen.translate(256,256);pen.rotate(-.29);pen.translate(-256,-256);
    pen.fillStyle=C.low;pen.globalAlpha=.90;pen.fillRect(0,99,512,213);
    pen.globalAlpha=.79;pen.fillStyle=fast?C.hi:C.mid;
    pen.fillRect(0,79,512,12);pen.fillRect(0,318,512,19);
    pen.restore();
   }else if(design==='split'){
    pen.beginPath();pen.moveTo(0,0);pen.lineTo(514,0);pen.lineTo(0,451);pen.closePath();
    pen.fillStyle=C.low;pen.globalAlpha=.78;pen.fill();
    pen.globalAlpha=.87;pen.fillStyle=fast?C.hi:C.mid;pen.beginPath();
    pen.moveTo(0,449);pen.lineTo(512,0);pen.lineTo(512,29);pen.lineTo(0,470);pen.closePath();pen.fill();pen.globalAlpha=1;
   }
   pen.lineWidth=18;pen.strokeStyle='rgba(0,8,28,.095)';
   for(let k=-5;k<25;k++){pen.beginPath();pen.moveTo(k*43,0);pen.lineTo(k*43-210,512);pen.stroke()}
   const corners=pen.createRadialGradient(254,253,106,254,253,362);
   corners.addColorStop(0,'rgba(0,0,0,0)');corners.addColorStop(1,'rgba(22,16,16,.28)');
   pen.fillStyle=corners;pen.fillRect(0,0,512,512);
   pen.lineWidth=6;pen.setLineDash([]);pen.strokeStyle='rgba(9,12,20,.58)';pen.beginPath();pen.roundRect(15,15,482,482,39);pen.stroke();
   pen.strokeStyle='rgba(233,224,200,.70)';pen.lineWidth=2.3;pen.setLineDash([6.5,3.6]);pen.beginPath();pen.roundRect(23,23,466,466,44);pen.stroke();
   pen.strokeStyle='rgba(16,14,18,.33)';pen.lineWidth=2.5;pen.setLineDash([]);pen.beginPath();pen.roundRect(30,30,452,452,46);pen.stroke();
   // Force the graphic to contrast with dark stripes and split colors alike.
   const textInk=design==='classic'?ink:'#fcf4e7';
   badge(pen,256,72,.41);
   pen.save();pen.translate(89,119);pen.scale(2.48,2.48);
   const logo=new Path2D('M0 74L21 0H44L60 41L72 0H92L71 74H48L32 34L21 74Z M78 74L99 0H119L103 54H132L126 74Z');
   if(design!=='classic'){pen.lineWidth=3.5;pen.strokeStyle=C.low;pen.stroke(logo);}
   pen.fillStyle=textInk;pen.fill(logo);pen.restore();
   pen.textAlign='center';pen.textBaseline='middle';pen.font='italic 900 50px sans-serif';
   if(design!=='classic'){pen.lineWidth=6;pen.strokeStyle=C.low;pen.strokeText(fast?'STICK ↓':'SLICK ↓',256,381);}
   pen.fillStyle=textInk;pen.fillText(fast?'STICK ↓':'SLICK ↓',256,381);
   const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
   return solid(0xffffff,{map,normalMap:weave,normalScale:new T.Vector2(fast?.25:.52,fast?.31:.58),side:T.DoubleSide,roughness:fast?.61:.94});
  }
  const stick=face(false),slick=face(true);
  return [[stick,slick,solid(C.stick,{side:T.DoubleSide})],
          [slick,stick,solid(C.slick,{side:T.DoubleSide})]];
 }
 function skin(q){
  const color=Object.hasOwn(palettes,q.bagColor)?q.bagColor:q.team===1?'red':'blue';
  const design=q.bagDesign==='stripe'||q.bagDesign==='split'?q.bagDesign:'classic';
  const key=design+'/'+color;
  if(!skins.has(key))skins.set(key,makeSkin(design,palettes[color]));
  return skins.get(key)[q.slick?1:0];
 }
 // Up to eight live bags plus two temporary setup bags.
 const parts=Array.from({length:10},()=>{
  const bag=mesh(scene,geom,skin({team:0}));
  bag.castShadow=true;bag.receiveShadow=true;bag.rotation.order='XZY';
  return {bag,shadow:shade(scene,.84,.84,0,0,0,.81)};
 });
 // During slow-motion only, leave a small footprint at actual first impact.
 // It does not follow the bag or imply that the aim was the actual landing.
 const footprint=mesh(scene,new T.RingGeometry(.167,.203,36),light(0x83edff,{transparent:true,opacity:.5,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
 footprint.renderOrder=4;footprint.visible=false;
 const spinAxis=new T.Vector3(0,1,0),spinQ=new T.Quaternion();
 function animate(frame,land,t,replay=false){
  const dt=land&&Number.isFinite(t)?t-land.t:-1;
  footprint.visible=replay&&dt>=0&&dt<.48&&board(land.x,land.z);
  if(footprint.visible){
   footprint.position.set(land.x,deck(land.z)+.012,land.z);
   footprint.rotation.x=-PI/2-pitch;
   footprint.material.opacity=.58*(1-dt/.48);
   footprint.scale.setScalar(1+dt*.22);
  }
  parts.forEach(({bag,shadow},i)=>{
   const q=frame[i];bag.visible=shadow.visible=!!q;
   if(!q)return;
   const on=board(q.x,q.z),ground=on?deck(q.z):0;
   const dy=Math.max(0,q.y-ground-.08);
   bag.material=skin(q);
   bag.position.set(q.x,q.y,q.z);
   const impact=i===0&&land&&t>=land.t?Math.exp(-(t-land.t)*24):0;
   const through=q.stage==='hole'||q.status==='in';
   const resting=q.stage==='slide'||q.stage==='stack';
   const held=q.status==='ready';
   const lean=held?-.28+(q.rot||0)*.74:resting?-pitch+(q.rot||0):q.rot;
   bag.rotation.set(q.gripped?q.rot:lean,q.gripped?q.yaw:held?.25:q.yaw,(q.bank||0)+(q.gripped?0:held?.025:resting?0:.024*Math.cos(2*q.yaw)));
   if(q.gripRotation)bag.quaternion.copy(q.gripRotation);
   // Keep the exact wrist attitude on the first free frame. Spin around
   // the tilted cover normal, with no wobble from rotating the bank axis.
   else if(q.releaseRotation&&q.stage==='air'&&q.status==='flying'&&dt<0){
    bag.quaternion.copy(q.releaseRotation).multiply(spinQ.setFromAxisAngle(spinAxis,q.yaw-q.initialYaw));
   }
   bag.scale.set(through?.76:1+.12*impact,1-.35*impact,through?.98:1+.1*impact);
   if(held)bag.scale.set(.99,.98,1);
   shadow.visible=!through&&dy<3;
   shadow.position.set(q.x,ground+.009,q.z);shadow.rotation.x=-PI/2-(on?pitch:0);
   shadow.material.opacity=(on?.40:.62)*(1-Math.min(1,dy*.40));
   shadow.scale.setScalar(1+dy*.3);
  });
 }
 // Separate display copies can't collide with the simulation or score.
 const spareSets=[[],[]];
 animate.visitorBags=spareSets[1];
 animate.rack=(player,face,count,seat=0,waiting=false)=>{
  const spares=spareSets[seat],pile=player?player.stack().slice():[];
  if(waiting&&count)pile.push({pos:player.displayHand(),yaw:player.held().yaw});
  for(let i=0;i<4;i++){
   const item=pile[i];
   if(!spares[i]&&item){
    const m=mesh(scene,geom,skin(face));m.castShadow=m.receiveShadow=true;
    m.scale.y=.94;spares[i]=m;
   }
   const bag=spares[i];
   if(!bag)continue;
   bag.visible=count>0&&!!item;
   if(bag.visible){
    bag.position.copy(item.pos);bag.rotation.y=item.yaw;
    bag.material=skin(face);
   }
  }
 };
 return animate;
}
function guide(scene){
 const group=new T.Group();scene.add(group);
 const paint=light(0x8efbff,{transparent:true,opacity:.89,depthTest:false,depthWrite:false});
 const dull=light(0x162d32,{transparent:true,opacity:.85,depthTest:false,depthWrite:false});
 const reticle=new T.Group();group.add(reticle);
 const ring=(inner,outer,mat,order)=>{const r=mesh(reticle,new T.RingGeometry(inner,outer,64),mat);r.renderOrder=order;};
 ring(.115,.167,dull,11);ring(.126,.156,paint,12);ring(0,.025,paint,12);
 const nodes=[],sphere=new T.SphereGeometry(1,8,6);
 for(let i=0;i<32;i++){
  const point=mesh(group,sphere,light(0x6dfaff,{transparent:true,opacity:.78+i/160,toneMapped:false}));
  point.scale.setScalar(.024+.045*i/32);point.layers.set(1);nodes.push(point);
 }
 return function(o,hand,land){
  group.visible=!!o;if(!o)return;
  const v0=launchVelocity(o,hand);
  const {x,z}=land;const on=board(x,z);
  reticle.rotation.x=-PI/2-(on?pitch:0);
  reticle.position.set(x,on?deck(z)+.018:.012,z);
  nodes.forEach((p,i)=>{
   const t=land.t*(i+1)/33;p.position.set(hand.x+t*v0.vx,hand.y+t*v0.vy-16.087*t*t,hand.z+t*v0.vz);
  });
 };
}
// Tiny prefiltered reflection rig painted as analytic luminous panels, not an
// extra texture download or a per-frame panorama bake. Gameplay remains rasterized.
function studioReflections(renderer){
 const size=128;
 const room=new T.Scene();room.background=new T.Color(0x111923);
 const panel=(color,intensity,w,h,x,y,z)=>{
  const m=new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(intensity),side:T.DoubleSide,toneMapped:false});
  const a=flat(room,m,w,h,x,y,z);a.lookAt(0,0,0);
 };
 panel(0xfff4e5,4.65,5,3,-4,6,-4);panel(0xe0edff,3.00,3.6,4.2,3,5,3);
 panel(0xc9e3ff,1.9,7,.64,-9,2,6);panel(0xff4435,1.35,5,.65,8,3,4);
 panel(0xf3dfb5,1.1,4,.65,0,8,8);
 const cube=new T.WebGLCubeRenderTarget(size,{type:T.HalfFloatType,generateMipmaps:false,depthBuffer:false});
 const camera=new T.CubeCamera(.10,25,cube);
 // PMREM is one-time, before the two camera scissors are enabled.
 camera.update(renderer,room);
 const pmrem=new T.PMREMGenerator(renderer),filtered=pmrem.fromCubemap(cube.texture);
 pmrem.dispose();cube.dispose();
 room.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
 return filtered.texture;
}
export function arena(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NeutralToneMapping ?? T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.16;
 // Use real device/driver hints, not the viewport width, which would punish newer phones.
 const lowBudget=(navigator.deviceMemory>0&&navigator.deviceMemory<=4)||
  (navigator.hardwareConcurrency>0&&navigator.hardwareConcurrency<=4)||renderer.capabilities.maxTextureSize<4096;
 const shadowRes=lowBudget?512:1024;
 const reflection=!lowBudget&&renderer.extensions.has('EXT_color_buffer_float')?studioReflections(renderer):null;
 renderer.autoClear=false;renderer.setScissorTest(true);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.shadowMap.autoUpdate=false;
 const scene=new T.Scene();scene.fog=new T.FogExp2(0x091024,.009);
 scene.environment=reflection;
 const main=new T.PerspectiveCamera(39,1,.045,110),close=new T.PerspectiveCamera(34,1,.12,19);
 main.layers.enable(1);
 const sun=new T.DirectionalLight(0xfff3e2,1.67);sun.position.set(-4,10,-2);sun.target.position.set(0,0,1);scene.add(sun,sun.target);
 sun.castShadow=true;sun.shadow.bias=-.00009;sun.shadow.normalBias=.014;sun.shadow.radius=3;
 Object.assign(sun.shadow.camera,{left:-6,right:6,bottom:-5,top:5,near:.1,far:23});sun.shadow.camera.updateProjectionMatrix();
 sun.shadow.mapSize.set(shadowRes,shadowRes);
 scene.add(new T.HemisphereLight(0xe4edff,0xbba29a,.92));
 const kicker=new T.DirectionalLight(0xc1d8ff,.69);kicker.position.set(3,3,8);scene.add(kicker);
 const rim=new T.PointLight(0xffb882,10,9,2);rim.position.set(4.2,5,1.77);scene.add(rim);
 // Two banks of ceiling lights produce real directional glints on the textured tiles.
 for(let x of [-1,1]){
  const lamp=new T.PointLight(x>0?0xffefe3:0xcee1ff,47,16,2);
  lamp.position.set(x*5.7,8.5,x>0?25.2:5.1);scene.add(lamp);
 }
 // Close-cam gets its own map: the first map only covers the throwing side.
 const boardLight=new T.DirectionalLight(0xffefe2,1.27);
 boardLight.position.set(-3.8,10.8,25.9);boardLight.target.position.set(0,0,28.9);
 boardLight.castShadow=true;boardLight.shadow.mapSize.set(shadowRes,shadowRes);
 boardLight.shadow.bias=-.00007;boardLight.shadow.normalBias=.01;
 Object.assign(boardLight.shadow.camera,{left:-3,right:3,bottom:-3,top:3,near:.1,far:20});
 boardLight.shadow.camera.updateProjectionMatrix();
 scene.add(boardLight,boardLight.target);
 // The venue has its own cool exposure. Court fixtures light the athlete
 // without lifting the audience or washing out the distant board camera.
 const house=new T.Scene();
 house.background=new T.Color(0x0b111d);house.fog=new T.FogExp2(0x101e32,.018);
 const backlight=new T.DirectionalLight(0xc6daff,1.04);
 backlight.position.set(-5,9,5);
 house.add(new T.HemisphereLight(0xc7daff,0x806d7a,1.03),backlight);
 const advanceCrowd=stands(house,scene),homeBoard=boards(scene);
 houseLights(house);
 const lens=broadcastLens(renderer,house,lowBudget);
 const keyLight=new T.SpotLight(0xfff4dc,66,14,.59,.65,2);
 keyLight.position.set(5.8,8.8,2.5);keyLight.target.position.set(1.9,2.3,-1.25);
 const edgeLight=new T.SpotLight(0xb2d8ff,84,14,.63,.75,2);
 edgeLight.position.set(-1.5,7.2,-4.7);edgeLight.target.position.set(1.9,3,-1.3);
 scene.add(keyLight,keyLight.target,edgeLight,edgeLight.target);

 const setBags=bags(scene),setGuide=guide(scene);
 let w,h,s,zoom=.36,paired=false,wardrobe=false,angle=.18,portrait=false,swing=false;
 let foreground=null;
 const singleView=()=>swing&&matchMedia('(max-width:680px) and (orientation:portrait)').matches;
 function setZoom(value){
  if(Number.isFinite(value))zoom=clamp(value,0,1);
  const n=clamp((1.35-s/h)/.74,0,1);
  foreground=null;
  if(wardrobe){
   const radius=portrait?3.75:10.6, cy=portrait?5.04:2.92;
   main.aspect=(w<900&&w<=innerHeight?w:s)/h;
   main.fov=2*Math.atan(Math.max(portrait?1.04:3.43,(portrait?.85:1.78)/main.aspect)/radius)*180/PI;
   main.position.set(1.86+radius*Math.sin(angle),cy+(portrait?.38:1.10),-1.25+radius*Math.cos(angle));
   main.lookAt(1.86,cy,-1.25);
   main.updateProjectionMatrix();return zoom;
  }
  main.aspect=(singleView()?w:s)/h;
  const right=swing&&scene.getObjectByName('No Love | skinned broadcast athlete')?.scale.x<0;
  if(swing==='exchange'){
   const d=9.6;
   main.fov=2*Math.atan(Math.max(2.72,2.24/main.aspect)/d)*180/PI;
   main.position.set(1.86+(right?-d:d)*.285,4.9,-1.1+d*.959);
   main.lookAt(1.86,3.39,-1.10);main.updateProjectionMatrix();return zoom;
  }
  if(swing){
   // The right-hand close-up looks through the opposite lane. Keep the
   // visitor and spare bags on court, outside this one camera pass.
   if(right)foreground=[scene.getObjectByName('Opposite lane'),...setBags.visitorBags];
   const d=10.6;
   main.fov=2*Math.atan(Math.max(2.83,2.76/main.aspect)/d)*180/PI;
   main.position.set(right?1.72-d*.968:2+d*.968,3.78,-1.31+d*.25);
   main.lookAt(right?1.52:2.2,3.48,-1.31);
   main.updateProjectionMatrix();return zoom;
  }
  const q=zoom-.36,near=clamp(q/.64,0,1),fp=T.MathUtils.smoothstep(zoom,.84,1);
  const narrow=clamp((.70-main.aspect)/.27,0,1)*(1-fp);
  main.fov=Math.max(40+6*n,2*Math.atan(.156/main.aspect)*180/PI)-13*q-7*fp;
  const z=-12.04-1.25*n+(q<0?12*q:near*(10.74+1.25*n));
  main.position.set(-.075+.79*n+1.215*narrow+fp*(1.885-.79*n),5.12-.75*q+.75*fp,z);
  main.lookAt(.15+.50*narrow+fp*(-.15),1.79+n*.10+.75*near-.85*fp,13+10*fp);
  if(paired&&zoom<.835){
   const wide=1-T.MathUtils.smoothstep(zoom,.36,.78);
   main.fov+=Math.max(0,2*Math.atan(.307/main.aspect)*180/PI-main.fov)*wide;
   main.position.x*=1-wide;
   main.lookAt((.15+.50*narrow)*(1-wide),1.79+n*.10+.75*near,13);
  }
  main.updateProjectionMatrix();return zoom;
 }
 function resize(){
  w=canvas.clientWidth;h=canvas.clientHeight;s=document.getElementById('split').offsetLeft;
  renderer.setPixelRatio(Math.min(lowBudget?1.3:2,devicePixelRatio,Math.sqrt((lowBudget?1600000:2950000)/(w*h))));
  renderer.setSize(w,h,false);
  main.aspect=s/h;
  setZoom(zoom);
  close.aspect=(w-s)/h;
  close.position.set(0,7.92,26.33);close.lookAt(0,.665,28.88);
  close.fov=2*Math.atan(Math.max(4.66,2.72/close.aspect)/(2*7.67))*180/PI;
  close.updateProjectionMatrix();
 }
 let atRest=null,watch=0;
 let painted=false,lastGameDraw=-Infinity,inView=true,idleStart=0,nextIdle=performance.now()+1800;
 const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
 const idleAllowed=!lowBudget&&!reduceMotion.matches;
 function draw(ambient=false){
  const now=performance.now();
  if(ambient!==true)lastGameDraw=now;
  advanceCrowd(reduceMotion.matches?0:now*.001);
  const player=!wardrobe&&!swing&&zoom>.835&&scene.getObjectByName('No Love | skinned broadcast athlete');
  if(player)player.visible=false;
  if(wardrobe){
   const width=w<900&&w<=innerHeight?w:s;
   renderer.setScissor(0,0,w,h);renderer.clear();
   lens.render(main,width,h,portrait?'portrait':'wardrobe',ambient);
   renderer.shadowMap.needsUpdate=true;
   renderer.render(scene,main);painted=true;return;
  }
  const hidden=foreground?.filter(o=>o?.visible);
  hidden?.forEach(o=>{o.visible=false;});
  lens.render(main,singleView()?w:s,h,swing?'swing':'court',ambient);
  if(!ambient||atRest&&idleStart&&!swing)renderer.shadowMap.needsUpdate=true;
  renderer.render(scene,main);
  hidden?.forEach(o=>{o.visible=true;});
  if(player)player.visible=true;
  if(singleView()){painted=true;return;}
  renderer.setClearColor(0x10151e);renderer.setScissor(s,0,w-s,h);renderer.setViewport(s,0,w-s,h);renderer.clear();renderer.render(scene,close);
  painted=true;
 }
 if(idleAllowed){
  if('IntersectionObserver' in window){
   const observer=new IntersectionObserver(([d])=>{inView=d.isIntersecting;},{threshold:.1});
   observer.observe(canvas);
  }
  function crowdIdle(){
   if(!canvas.isConnected)return true;
   const now=performance.now();
   if(!painted||!inView||document.hidden||now-lastGameDraw<320||reduceMotion.matches){idleStart=0;return false;}
   if(!idleStart&&now>=nextIdle){idleStart=now;watch++;}
   if(!idleStart)return false;
   if(now-idleStart<920){
    const t=performance.now();
    if(!swing&&!wardrobe&&zoom<.835)atRest?.(Math.sin(PI*(now-idleStart)/920)**2,watch);
    draw(true);
    // An expensive idle frame means this device already has enough to do.
    if(performance.now()-t>32){idleStart=0;nextIdle=now+7500;}
   }
   else{idleStart=0;nextIdle=now+1450+Math.random()*1100;}
   return false;
  }
  // Pause on blur/hidden, never request additional input animation frames.
  const id=setInterval(()=>{if(crowdIdle())clearInterval(id);},100);
 }
 const picker=new T.Raycaster(),surface=new T.Plane(v(0,1,-.1725),27*.1725-.31);
 function pick(x,y){
  if(x<s)return null;
  picker.setFromCamera({x:(x-s)*2/(w-s)-1,y:1-y*2/h},close);
  return picker.ray.intersectPlane(surface,v());
 }
 resize();return {scene,main,onIdle:fn=>{atRest=fn;},invalidate:()=>lens.invalidate(),rack:setBags.rack,setBags,setGuide,draw,pick,resize,setZoom,paired(on){paired=on;setZoom();},swingView(on){swing=on;setZoom()},orbit(delta,closeUp=portrait){angle+=delta;portrait=closeUp;setZoom();draw()},setWardrobe(on){angle=.18;portrait=false;wardrobe=!!on;homeBoard.visible=!wardrobe;setZoom();draw();}};
}
