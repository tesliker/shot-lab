import {GLTFLoader} from './assets/GLTFLoader.mjs';
import {makeCap} from './wardrobe-assets.mjs';

// Art-directed camo rubber clogs, attached to the existing animated foot rig.
function fitClogs(T,avatar,get){
  const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');
  ctx.fillStyle='#474e3a';ctx.fillRect(0,0,256,256);
  let x=811;const rng=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
  const fills=['#272d23','#586046','#77714f','#373e2b','#7c704f','#222820'];
  for(let k=0;k<170;k++){ctx.fillStyle=fills[k%fills.length];const u=rng()*256,v=rng()*256,sz=6+rng()*36;
    ctx.beginPath();for(let i=0;i<8;i++){const p=i*Math.PI*.25,r=sz*(.52+rng()*.51);ctx.lineTo(u+Math.cos(p)*r,v+Math.sin(p)*r*.61);}ctx.fill();}
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;
  const camo=new T.MeshStandardMaterial({map,roughness:.86,color:0xe3edda});
  const sole=new T.MeshStandardMaterial({color:0x222923,roughness:.97});
  const sock=new T.MeshStandardMaterial({color:0x19191b,roughness:1});
  function pill(parent,size,pos,material){
    const m=new T.Mesh(new T.SphereGeometry(1,24,14),material);m.scale.set(...size);m.position.set(...pos);
    m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
  }
  function ovalSole(parent){
    const sh=new T.Shape();sh.moveTo(-.042,-.09);sh.bezierCurveTo(-.069,-.07,-.074,.12,-.060,.168);
    sh.bezierCurveTo(-.050,.198,.052,.204,.067,.167);sh.bezierCurveTo(.078,.122,.065,-.059,.041,-.088);sh.closePath();
    const g=new T.ExtrudeGeometry(sh,{depth:.020,bevelEnabled:true,bevelThickness:.004,bevelSize:.005,bevelSegments:2,curveSegments:14,steps:1});
    g.rotateX(Math.PI/2);
    const m=new T.Mesh(g,sole);m.position.y=-.075;parent.add(m);m.castShadow=true;return m;
  }
  avatar.updateMatrixWorld(true);
  for(const s of ['Left','Right']){
    const bone=get(s+'Foot'), q=bone.getWorldQuaternion(new T.Quaternion()), front=new T.Group();
    bone.add(front);front.quaternion.copy(q.invert());
    ovalSole(front);
    pill(front,[.067,.034,.100],[0,-.063,.103],camo);
    pill(front,[.050,.023,.115],[0,-.058,.033],sock);
    pill(front,[.067,.045,.082],[0,-.038,.119],camo);
    // Recesses follow the domed toe box instead of floating on a decal card.
    for(let n=0;n<3;n++)for(let i=-1;i<=1;i++){
      const zz=.079+n*.035+(i?.006:0), xx=i*.029;
      const f=1-(xx/.067)**2-((zz-.119)/.082)**2;
      if(f<.15)continue;
      const dot=pill(front,[.0085,.0018,.009],[xx,-.038+.045*Math.sqrt(f)+.0007,zz],sole);
      dot.rotation.z=-i*.17;dot.rotation.x=(zz-.119)*4;
    }
    const strap=new T.CatmullRomCurve3([new T.Vector3(-.064,-.049,.068),new T.Vector3(-.047,-.04,-.044),new T.Vector3(0,-.026,-.059),new T.Vector3(.047,-.04,-.044),new T.Vector3(.064,-.049,.068)]);
    const heel=new T.Mesh(new T.TubeGeometry(strap,24,.009,8,false),camo);heel.castShadow=true;front.add(heel);
    for(const k of [-1,1])pill(front,[.004,.009,.009],[k*.064,-.049,.068],sole);
  }
}

export async function loadPlayer(T,scene){
  const data=await new GLTFLoader().loadAsync(new URL('./assets/ethan-casual.glb',import.meta.url).href);
  const root=new T.Group(), avatar=data.scene;root.name='No Love | skinned broadcast athlete';
  root.position.set(1.86,.006,-1.24);root.scale.setScalar(3.24);root.add(avatar);scene.add(root);
  avatar.traverse(o=>{if(!o.isMesh)return;if(['Outfit_formal','Outfit_original','Shoes','Skin_formal','Skin_original','Skin_shirt','Top_shirt'].includes(o.name))o.visible=false;o.castShadow=o.receiveShadow=true;o.frustumCulled=false;});
  const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const get=n=>avatar.getObjectByName('mixamorig'+n);
  if(typeof document!=='undefined')fitClogs(T,avatar,get);
  const names=['Hips','Spine','Spine1','Spine2','Neck','Head',
    ...['Left','Right'].flatMap(s=>['Arm','ForeArm','Hand','UpLeg','Leg','Foot'].map(b=>s+b))];
  const fingers=['Index','Middle','Ring','Pinky','Thumb'];
  for(const side of ['Left','Right'])for(const d of fingers)for(let z=1;z<=3;z++)names.push(side+'Hand'+d+z);
  const rest=new Map(names.map(n=>{const b=get(n);return [b,{q:b.quaternion.clone(),p:b.position.clone()}];}));
  const world=o=>o.getWorldPosition(vec());
  root.updateMatrixWorld(true);
  const middle=get('LeftHandMiddle1'), handB=get('LeftHand');
  const handAxis=middle.position.clone().normalize();
  const lowerDirection=get('LeftHand').position.clone().normalize();
  const localUp=vec(0,1,0);
  // Contact points for a compact stagger. The analytical leg solves keep the heels planted as the hips load.
  const leftFoot=world(get('LeftFoot')).add(vec(.09,0,.37));
  const rightFoot=world(get('RightFoot')).add(vec(-.14,0,-.24));
  const fwd=(bone,axis)=>axis.clone().applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()));
  const curlAxes=new Map();
  // Determine curl in the bind hand instead of assuming the skeleton's
  // finger-node local axes mirror across both sides.
  for(const side of ['Left','Right']){
    const palm=get(side+'Hand'), mid=get(side+'HandMiddle1'), index=get(side+'HandIndex1');
    const back=world(get(side+'ForeArm')), m=world(mid), i=world(index), origin=world(palm);
    const normal=m.clone().sub(origin).cross(i.clone().sub(origin)).normalize().multiplyScalar(side==='Left'?1:-1);
    for(const d of fingers)for(let k=1;k<=3;k++){
      const finger=get(side+'Hand'+d+k), parent=finger.parent;
      const next=k<3?get(side+'Hand'+d+(k+1)):null;
      const line=next?world(next).sub(world(finger)).normalize():world(finger).sub(world(parent)).normalize();
      let axis=line.clone().cross(normal).normalize();
      if(axis.lengthSq()<.2)axis=m.clone().sub(back).cross(normal).normalize();
      // Positive bend draws the finger pad toward the bag-facing side.
      curlAxes.set(finger,axis.applyQuaternion(finger.getWorldQuaternion(new T.Quaternion()).invert()).normalize());
    }
  }
  const plantedFoot=(side,goal,yaw)=>{
    const q=get(side+'Foot').getWorldQuaternion(new T.Quaternion());
    q.premultiply(new T.Quaternion().setFromAxisAngle(localUp,yaw));
    return {goal,q};
  };
  // Left foot is forward; the trailing foot opens for the left-handed swing.
  const feet={
    Left:plantedFoot('Left',leftFoot,.083),
    Right:plantedFoot('Right',rightFoot,-.226),
  };
  const wardrobe={jersey:[],shorts:[]};
  const uncached=new Map(), cloth=[];
  avatar.traverse(o=>{
    if(!o.isMesh)return;
    const maps=Array.isArray(o.material)?o.material:[o.material];
    for(const m of maps){
      if(m.name==='Private short hair')m.color.multiplyScalar(1.35);
      if(m.name==='Top_tee')wardrobe.jersey.push({m,original:m.map});
      if(m.name==='Trousers'){
        wardrobe.shorts.push({m,original:m.map});
        if(o.morphTargetInfluences?.length===2)cloth.push(o.morphTargetInfluences);
      }
    }
  });
  const texture=(file)=>{
    if(!uncached.has(file))uncached.set(file,new T.TextureLoader().loadAsync(new URL('./assets/'+file,import.meta.url).href).then(tex=>{
      tex.colorSpace=T.SRGBColorSpace;tex.flipY=false;tex.anisotropy=4;return tex;
    }).catch(e=>{uncached.delete(file);throw e;}));
    return uncached.get(file);
  };
  let lastOutfit=0;
  const hat=typeof document==='undefined'?null:makeCap(T,avatar,get('Head'));
  if(hat)hat.visible=false;
  async function setOutfit(o){
    if(typeof document==='undefined')return;
    const turn=++lastOutfit;
    const [tee,pants]=await Promise.all([
      null,
      o.shorts==='red'?texture('shorts-red.webp'):null
    ]);
    if(turn!==lastOutfit)return;
    for(const [list,map] of [[wardrobe.jersey,tee],[wardrobe.shorts,pants]])for(const {m,original} of list){
      m.map=map||original;if(list===wardrobe.jersey)m.color.set(o.jersey==='blue'?0x5d94cd:0xbc5149);m.needsUpdate=true;
    }
    if(hat)hat.visible=o.cap==='black';
  }
  let grip=vec(2.45,2.72,0);
  function bend(n,axis,angle){get(n).rotateOnWorldAxis(axis,angle);}
  function rotateWorldBoneTo(b,c,goal){
    const origin=world(b),current=world(c).sub(origin).normalize(), desired=goal.clone().sub(origin).normalize();
    const v=new T.Quaternion().setFromUnitVectors(current,desired);
    const q=b.parent.getWorldQuaternion(new T.Quaternion());
    b.quaternion.premultiply(q.clone().invert().multiply(v).multiply(q)).normalize();
    b.updateWorldMatrix(false,true);
  }
  function ik(side,first,second,third,end,pole){
    const a=get(side+first), b=get(side+second), c=get(side+third);
    const p0=world(a), k=world(b), e=world(c), l=k.distanceTo(p0), m=e.distanceTo(k);
    const line=end.clone().sub(p0);
    const d=T.MathUtils.clamp(line.length(),Math.abs(l-m)+.001,l+m-.003);
    const direction=line.normalize(), perpendicular=pole.clone().sub(p0);
    perpendicular.addScaledVector(direction,-perpendicular.dot(direction)).normalize();
    const along=(l*l+d*d-m*m)/(2*d), offset=Math.sqrt(Math.max(0,l*l-along*along));
    const kGoal=p0.clone().addScaledVector(direction,along).addScaledVector(perpendicular,offset);
    const eGoal=p0.clone().addScaledVector(direction,d);
    rotateWorldBoneTo(a,b,kGoal);rotateWorldBoneTo(b,c,eGoal);
  }
  function worldOrientation(b,q){const p=b.parent.getWorldQuaternion(new T.Quaternion()).invert();b.quaternion.copy(p.multiply(q));b.updateWorldMatrix(false,true);}
  const ease=(a,b,t)=>{const u=T.MathUtils.clamp((t-a)/(b-a),0,1);return u*u*(3-2*u);};
  function articulations(t){
    const hold=1-ease(-.058,.066,t);
    const settle=ease(.39,.86,t);
    for(const side of ['Left','Right']){
      for(const d of fingers)for(let k=1;k<=3;k++){
        const b=get(side+'Hand'+d+k);
        const baseAngle=({Index:.36,Middle:.45,Ring:.52,Pinky:.57,Thumb:.24})[d];
        const curl=side==='Left'?(.09+hold*.84+settle*.10):(.31+.42*(1-ease(-.89,-.57,t))-.09*ease(-.25,.18,t));
        b.rotateOnAxis(curlAxes.get(b),(k===1?1.0:k===2?.86:.57)*baseAngle*curl);
      }
    }
  }
  const keys=[
    [-1, 2.93,2.85,-.54, .04,0],
    [-.72,2.98,2.76,-1.22,.046,0],
    [-.47,2.94,3.20,-2.81,.09,-.07],
    [-.22,2.96,2.56,-1.68,.14,-.02],
    [0,2.45,2.72,0,.14,.13],
    [.18,2.52,4.02,.58,.14,.19],
    [.36,2.50,4.65,.32,.097,.16],
    [.67,2.66,3.40,-.39,.06,.06],
    [1.0,2.93,2.85,-.54,.04,0],
  ];
  function sample(t){
    if(t<=keys[0][0])return keys[0].slice(1);
    for(let i=1;i<keys.length;i++)if(t<=keys[i][0]){
      const a=keys[i-1],b=keys[i], f=(t-a[0])/(b[0]-a[0]);
      // Cubic, continuous through the instant the bag leaves the hand.
      const p=keys[Math.max(0,i-2)], q=keys[Math.min(keys.length-1,i+1)],d=b[0]-a[0],v=f*f,w=v*f;
      return a.slice(1).map((x,j)=>{j++;const y=b[j],g=(y-p[j])/(b[0]-p[0]),h=(q[j]-x)/(q[0]-a[0]);return (2*w-3*v+1)*x+(w-2*v+f)*d*g+(-2*w+3*v)*y+(w-v)*d*h});
    }return keys.at(-1).slice(1);
  }
  // Two small hem morphs lag the athlete's weight shift; waistband stays put.
  function moveCloth(t,celebration=0){
    const gather=ease(-.88,-.52,t)*(1-ease(-.38,-.12,t));
    const sweep=ease(-.23,.08,t)*(1-ease(.40,.91,t));
    const rebound=ease(.10,.23,t)*(1-ease(.51,.94,t))*Math.sin((t-.10)*18);
    const pump=Math.sin(Math.PI*celebration)**2*Math.sin(14*celebration);
    for(const weights of cloth){
      weights[0]=.13+.32*gather+.36*sweep+.18*rebound+.21*pump;
      weights[1]=-.47*gather+.65*sweep+.39*rebound+.25*pump;
    }
  }
  const headBind=get('Head').getWorldQuaternion(new T.Quaternion());
  function pose(t=-1,aim=0,modeling=false) {
    moveCloth(t);
    const [x,y,z,sink,forward]=sample(t);
    rest.forEach(({q,p},bone)=>{bone.quaternion.copy(q);bone.position.copy(p);});
    const load=t<0?Math.max(0,Math.sin(Math.PI*(t+1))):0;
    const hit=t>=0&&t<.7?Math.sin(Math.PI*t/.7):0;
    const gather=ease(-.91,-.50,t)*(1-ease(-.30,-.047,t));
    const transfer=ease(.001,.245,t)*(1-ease(.46,.89,t));
    const hips=get('Hips');
    // Hips dip over the trailing leg in the gather, then settle over the lead.
    // These offsets are deliberately zero at the existing bag-release frame.
    hips.position.x+=(-.086*gather+.074*transfer)/3.24;
    hips.position.y-=(sink+.060*gather+.022*transfer)/3.24;
    hips.position.z+=(forward-.039*gather+.071*transfer)/3.24;
    // Hips, chest and shoulder follow the swing rather than pinwheeling in isolation.
    bend('Hips',vec(1,0,0),-.045-.07*load);
    bend('Spine',vec(1,0,0),.11+.16*load);
    bend('Spine1',localUp,-.04-.13*load+.10*hit);
    bend('Spine2',vec(0,0,1),-.04-.14*load+.06*hit);
    bend('Head',vec(1,0,0),-.06-.11*load);
    // Subtle target-led gaze, keeping the same head transform at release.
    bend('Head',localUp,-.12*ease(-.86,-.42,t)*(1-ease(-.23,-.015,t))+.105*ease(.045,.24,t)*(1-ease(.39,.82,t)));
    bend('Neck',vec(1,0,0),.055*ease(-.83,-.63,t)*(1-ease(-.37,-.01,t)));

    root.updateMatrixWorld(true);
    // Stabilize the gaze on the far board while the torso loads.
    const gaze=new T.Quaternion().setFromEuler(new T.Euler(modeling?.045:.14+.025*load,modeling?0:-.06,.018*load));
    worldOrientation(get('Head'),gaze.multiply(headBind));
    for(const s of ['Left','Right']){
      const foot=feet[s];
      const lead=s==='Left';
      const pole=vec(foot.goal.x+(lead?.074:-.22),1.66+(lead?.045:0),foot.goal.z+.94);
      ik(s,'UpLeg','Leg','Foot',foot.goal,pole);
      worldOrientation(get(s+'Foot'),foot.q);
    }
    // Keep the free hand outside the jersey, sweeping into
    // counterbalance as the throwing hand loads past the back hip.
    const guide=1-ease(-.96,-.57,t);
    const recover=ease(.04,.32,t)*(1-ease(.47,.86,t));
    ik('Right','Arm','ForeArm','Hand',vec(.78+.10*guide+.08*recover,2.84+.36*load+.07*guide,-.82+.56*load-.12*guide-.52*recover),
      vec(.33+.30*guide,3.70,-1.26-.18*recover));
    const right=get('RightHand');
    const down=vec(.06,-1,.22+.57*load).normalize();
    const rq=right.getWorldQuaternion(new T.Quaternion());
    const axis=get('RightHandMiddle1').position.clone().normalize().applyQuaternion(rq);
    worldOrientation(right,rq.premultiply(new T.Quaternion().setFromUnitVectors(axis,down)));
    if(modeling){
      ik('Left','Arm','ForeArm','Hand',vec(2.83,2.91,-.93),vec(3.18,3.5,-1.44));
      const q=handB.getWorldQuaternion(new T.Quaternion());
      const dir=handAxis.clone().applyQuaternion(q);
      worldOrientation(handB,q.premultiply(new T.Quaternion().setFromUnitVectors(dir,down)));
      articulations(.5);return;
    }
    const aimShift=Math.max(-.5,Math.min(.5,Number(aim)||0))*.15;
    // Ease through the wrist-turn instead of switching the forward axis
    // mid-swing; t=0 keeps the exact v8 orientation used for bag physics.
    const toFront=T.MathUtils.lerp(.34,.94,ease(-.51,-.25,t));
    const handForward=vec(-.11+aimShift,.06+.52*hit,toFront).normalize();
    const settled=(1-ease(-.94,-.76,t));
    const loadT=ease(-.77,-.55,t)*(1-ease(-.36,-.065,t));
    const late=ease(.34,.58,t)*(1-ease(.59,.91,t));
    const gripGoal=vec(x+aimShift+.014*settled+.027*loadT,y-.045*loadT-.12*late,z-.073*loadT+.13*late);
    const wristTarget=gripGoal.clone().addScaledVector(handForward,-.225).add(vec(0,-.085,0));
    ik('Left','Arm','ForeArm','Hand',wristTarget,vec(3.85-.81*loadT,2.68,-1.72-1.44*loadT));
    const currentAxis=handAxis.clone().applyQuaternion(handB.getWorldQuaternion(new T.Quaternion())).normalize();
    let wristQ=handB.getWorldQuaternion(new T.Quaternion());
    wristQ.premultiply(new T.Quaternion().setFromUnitVectors(currentAxis,handForward));
    // Palm stays horizontal through the release, with continual wrist orientation into follow-through.
    const palmNormal=vec(1,.10,0);
    const nominalNormal=lowerDirection.clone().cross(handAxis).normalize();
    if(nominalNormal.lengthSq()>.2) {
      const n=nominalNormal.applyQuaternion(wristQ);
      const perp=v=>v.clone().addScaledVector(handForward,-v.dot(handForward)).normalize();
      const a=perp(n),b=perp(palmNormal.clone().lerp(localUp, .8-.15*hit));
      const angle=Math.atan2(handForward.dot(a.clone().cross(b)),a.dot(b));
      wristQ.premultiply(new T.Quaternion().setFromAxisAngle(handForward,angle*.68));
    }
    worldOrientation(handB,wristQ);
    articulations(t);
    grip=world(handB).addScaledVector(handForward,.225).add(vec(0,.085,0));
  }
  function celebrate(progress,aim=0){
    pose(-1,aim);
    moveCloth(-1,progress);
    const lift=ease(.02,.29,progress)*(1-ease(.64,1,progress));
    const accent=.19*Math.sin(Math.PI*ease(.29,.69,progress));
    bend('Spine1',localUp,.15*lift);
    bend('Spine2',vec(1,0,0),-.12*lift);
    bend('Head',vec(1,0,0),.13*lift);
    root.updateMatrixWorld(true);
    const f=get('RightHand'), start=world(f);
    const target=start.clone().lerp(vec(.79,4.3+accent,-.66),lift);
    ik('Right','Arm','ForeArm','Hand',target,vec(.26,3.73,-1.52));
    for(const d of fingers)for(let k=1;k<=3;k++){
      const joint=get('RightHand'+d+k);
      joint.rotateOnAxis(curlAxes.get(joint),lift*(k===1?.64:k===2?.72:.5)*(d==='Thumb'?.62:1));
    }
    root.updateMatrixWorld(true);
  }
  pose();
  return {pose,celebrate,setOutfit,hand:()=>grip.clone(),root};
}
