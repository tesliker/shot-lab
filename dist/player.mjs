import {rosterView} from './roster-view.mjs';
import {uniformSwitcher,homeShirt} from './match-uniform.mjs';
import {GLTFLoader} from './assets/GLTFLoader.mjs';
import {makeCap} from './wardrobe-assets.mjs';


export async function loadPlayer(T,scene){
  const data=await new GLTFLoader().loadAsync(new URL('./assets/ethan-casual.glb',import.meta.url).href);
  const root=new T.Group(), avatar=data.scene;root.name='Shot Lab | starter athlete';
  root.position.set(1.86,.006,-1.24);root.scale.setScalar(3.24);root.add(avatar);scene.add(root);
  // The generic rig ships several clothes on the same skeleton.
  const extras=new Set(['Outfit_formal','Outfit_original','Skin_formal','Skin_original','Skin_shirt','Top_shirt']);
  avatar.traverse(o=>{
    if(!o.isMesh)return;
    if(extras.has(o.name))o.visible=false;
    o.castShadow=o.receiveShadow=true;o.frustumCulled=false;
  });
  const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const get=n=>avatar.getObjectByName('mixamorig'+n);
  const names=['Hips','Spine','Spine1','Spine2','Neck','Head',
    ...['Left','Right'].flatMap(s=>['Arm','ForeArm','Hand','UpLeg','Leg','Foot'].map(b=>s+b))];
  const fingers=['Index','Middle','Ring','Pinky','Thumb'];
  for(const side of ['Left','Right'])for(const d of fingers)for(let z=1;z<=3;z++)names.push(side+'Hand'+d+z);
  const rest=new Map(names.map(n=>{const b=get(n);return [b,{q:b.quaternion.clone(),p:b.position.clone()}];}));
  const world=o=>o.getWorldPosition(vec());
  root.updateMatrixWorld(true);
  const handB=get('LeftHand');
  const localUp=vec(0,1,0);
  // Contact points for a compact stagger. The analytical leg solves keep the heels planted as the hips load.
  const leftFoot=world(get('LeftFoot')).add(vec(.09,0,.37));
  const rightFoot=world(get('RightFoot')).add(vec(-.14,0,-.24));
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
  // The pulse is evaluated after skinning, so the colored light stays
  // on the left forearm and fingers from pickup through follow-through.
  const pulse={wrist:{value:vec()},color:{value:new T.Color(0)}};
  function attachPulse(material){
    material.onBeforeCompile=shader=>{
      shader.uniforms.uWrist=pulse.wrist;
      shader.uniforms.uPulse=pulse.color;
      shader.vertexShader='uniform vec3 uWrist; varying float vGrip;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nvec3 armPosition=(modelMatrix * vec4(transformed,1.)).xyz;\nvGrip=step(0.,position.x)*(1.-smoothstep(.16,1.01,distance(armPosition,uWrist)));');
      shader.fragmentShader='uniform vec3 uPulse; varying float vGrip;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uPulse*vGrip*(.56+.7*pow(1.-abs(normal.z),2.));');
    };
  }
  function glow(color,strength){
    if(armState.wrist)pulse.wrist.value.copy(armState.wrist);
    pulse.color.value.set(color).multiplyScalar(strength);
  }
  const wardrobe={jersey:[],shorts:[]};
  const uncached=new Map();
  avatar.traverse(o=>{
    if(!o.isMesh)return;
    const maps=Array.isArray(o.material)?o.material:[o.material];
    for(const m of maps){
      if(m.name==='Skin_tee')attachPulse(m);
      if(m.name==='Top_tee'){
        m.normalScale.multiplyScalar(.49);m.color.set(0xffffff);
        if(typeof document!=='undefined'){m.map=homeShirt(T);}
        wardrobe.jersey.push({m,original:m.map});
      }
      if(m.name==='Trousers'){
        wardrobe.shorts.push({m,original:m.map});
      }
    }
  });
  const texture=(file)=>{
    if(!uncached.has(file))uncached.set(file,new T.TextureLoader().loadAsync(new URL('./assets/'+file,import.meta.url).href).then(tex=>{
      tex.colorSpace=T.SRGBColorSpace;tex.flipY=false;tex.anisotropy=4;return tex;
    }).catch(e=>{uncached.delete(file);throw e;}));
    return uncached.get(file);
  };
  let lastOutfit=0,blueJersey;
  const hat=typeof document==='undefined'?null:makeCap(T,avatar,get('Head'));
  if(hat)hat.visible=false;
  const setCompetitor=hat?uniformSwitcher(T,hat,wardrobe):()=>{};
  async function setOutfit(o){
    if(typeof document==='undefined')return;
    const turn=++lastOutfit;
    const [tee,pants]=await Promise.all([
      o.jersey==='blue'?(blueJersey??=homeShirt(T,true)):null,
      o.shorts==='red'?texture('shorts-red.webp'):null
    ]);
    if(turn!==lastOutfit)return;
    for(const [list,map] of [[wardrobe.jersey,tee],[wardrobe.shorts,pants]])for(const {m,original} of list){
      m.map=map||original;m.needsUpdate=true;
    }
    if(hat)hat.visible=o.cap==='black';
  }
  let grip=vec(2.45,2.72,0);
  function bend(n,axis,angle){
    const bone=get(n);
    const parent=bone.parent.getWorldQuaternion(new T.Quaternion()).invert();
    bone.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis.clone().applyQuaternion(parent),angle));
  }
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
  function articulations(side,holding,opened=0){
    for(const d of fingers)for(let k=1;k<=3;k++){
      const joint=get(side+'Hand'+d+k);
      // The imported hand already has a curl. Flatten the pads under the
      // cover, leave the thumb outside it, then open into the follow-through.
      const base={Index:.02,Middle:.04,Ring:.08,Pinky:.1,Thumb:0}[d];
      if(d==='Thumb'&&k===1)joint.rotateOnAxis(unitX,.365*holding);
      const pad=d==='Thumb'?.071:-.105+.36*base;
      const curl=T.MathUtils.lerp(base,pad,holding)-opened*(d==='Thumb'?.08:.13);
      joint.rotateOnAxis(curlAxes.get(joint),curl*(k===1?1:k===2?.8:.55));
    }
  }
  const unitX=vec(1,0,0),unitZ=vec(0,0,1);
  const mix=T.MathUtils.lerp;
  function handRotation(forward,palm){
    const x=forward.clone().normalize(),z=x.clone().cross(palm).normalize(),y=z.clone().cross(x);
    return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
  }
  function arm(side,target,pole,orient,hold,spread=0){
    ik(side,'Arm','ForeArm','Hand',target,pole);
    const fore=get(side+'ForeArm'),hand=get(side+'Hand');
    // Distribute pronation over the forearm so the wrist doesn't pinch shut.
    const axis=world(hand).sub(world(fore)).normalize();
    const delta=orient.clone().multiply(hand.getWorldQuaternion(new T.Quaternion()).invert());
    const rot=2*Math.atan2(axis.dot(vec(delta.x,delta.y,delta.z))*Math.sign(delta.w),Math.abs(delta.w));
    const twist=new T.Quaternion().setFromAxisAngle(axis,rot*.54);
    worldOrientation(fore,twist.multiply(fore.getWorldQuaternion(new T.Quaternion())));
    worldOrientation(hand,orient);
    articulations(side,hold,spread);
  }
  const palmOffset=(q,reach=.272,height=.113)=>vec(reach,height,.053).applyQuaternion(q);
  const relaxed=side=>handRotation(vec(side*.075,-1,.14),vec(-side,.04,.23));
  // The pendulum angle is measured from the calibrated release, in radians.
  // The bag pauses behind the hip, accelerates through bottom dead center
  // and travels up toward the board in one continuous sweep.
  const keys=[
    [-1,.36,.058,-.01],
    [-.76,-.38,.076,-.062],
    [-.53,-1.29,.113,-.146],
    [-.43,-1.30,.126,-.148],
    [-.26,-1.03,.149,-.10],
    [-.13,-.596,.166,-.070],
    [0,0,.157,-.045],
    [.17,.842,.138,.017],
    [.325,1.19,.094,.044],
    [.444,1.13,.07,.049],
    [.69,.45,.057,.012],
    [.94,.14,.058,-.010]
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
  const headBind=get('Head').getWorldQuaternion(new T.Quaternion());
  let releaseShoulder=null,pile=[],held={},armState={};
  const aimAnchor=a=>vec(2.46401549+.13066774*a+.000586*a*a,3.02419810-.00450485*a+.00303958*a*a,-.18842293+.003493*a-.002354*a*a);
  function pose(t=-1,aim=0,modeling=false,{count=4,handoff=1,tilt=6,cut=0,released=false,idle=0,breath=0}={}) {
    const [sweep,sink,forward]=sample(t);
    rest.forEach(({q,p},bone)=>{bone.quaternion.copy(q);bone.position.copy(p);});
    const gather=ease(-.96,-.53,t)*(1-ease(-.36,-.018,t));
    const transfer=ease(-.29,.18,t)*(1-ease(.43,.89,t));
    const follow=ease(0,.235,t)*(1-ease(.44,.89,t));
    const settle=ease(.37,.89,t);
    const reach=ease(.01,.46,handoff)*(1-ease(.54,.99,handoff));
    const meet=ease(.05,.48,handoff);
    const take=ease(.47,.60,handoff);
    const hips=get('Hips');
    hips.position.x+=(-.078*gather+.07*transfer)/3.24;
    hips.position.y-=(modeling?.024:sink+.036*gather+.02*transfer+.025*reach)/3.24;
    hips.position.z+=(modeling?0:forward-.025*reach)/3.24;
    // Bone axes differ from court axes. Apply the dip and shoulder turn
    // in court space; keep the feet planted and head looking down the lane.
    bend('Hips',unitX,modeling?.025:.038+.047*gather);
    bend('Spine',unitX,modeling?.031+.012*breath:.057+.095*gather+.083*transfer+.1*reach-.014*breath);
    bend('Spine1',localUp,modeling?0:.027+.19*gather-.14*follow);
    bend('Spine2',unitZ,modeling?0:-.019-.076*gather-.049*transfer);
    root.updateMatrixWorld(true);
    const gaze=new T.Quaternion().setFromEuler(new T.Euler(modeling?.062+.019*idle:.135+.04*gather+.21*reach+.072*idle,modeling?.045*idle:-.069-.104*idle,modeling?.012*breath:.018*gather));
    worldOrientation(get('Head'),gaze.multiply(headBind));
    for(const s of ['Left','Right']){
      const foot=feet[s],lead=s==='Left';
      const pole=vec(foot.goal.x+(lead?.074:-.22),1.66+(lead?.045:0),foot.goal.z+.94);
      ik(s,'UpLeg','Leg','Foot',foot.goal,pole);
      worldOrientation(get(s+'Foot'),foot.q);
    }
    const leftIdle=vec(2.86,2.92,-.972),rightIdle=vec(.845,2.92,-1.012);
    pile=[];held={};
    if(modeling){
      arm('Right',rightIdle,vec(.58,3.58,-1.5),relaxed(-1),0);
      arm('Left',leftIdle,vec(3.16,3.58,-1.5),relaxed(1),0);
      return;
    }
    const shoulder=world(get('LeftArm'));
    if(!releaseShoulder)releaseShoulder=shoulder.clone();
    // The right palm supports the entire rack. As the hands meet at the
    // waist, only the uppermost bag changes parents. All poses are absolute
    // so cancellation and slow-motion playback don't consume another bag.
    const leftInRack=Math.max(count-1,0),spacing=.122;
    const handover=vec(1.795,3.53,-.105);
    const carrying=leftInRack>0?1:count?1-ease(.53,.98,handoff):0;
    const stackBase=vec(.559+.142*gather,3.516+.08*gather-.071*follow+.018*breath,-.523+.089*gather-.27*follow);
    stackBase.lerp(handover,reach);
    const rightGrip=handRotation(vec(-.72+1.70*reach,0,.755-.46*reach),localUp);
    const restingRight=rightIdle.clone().add(vec(-.02,.016,-.27));
    const rightTarget=restingRight.lerp(stackBase.clone().sub(palmOffset(rightGrip)),carrying);
    const rightQ=relaxed(-1).slerp(rightGrip,carrying);
    arm('Right',rightTarget,vec(.95-.53*reach,3.12,-1.53),rightQ,carrying);
    const base=world(get('RightHand')).add(palmOffset(rightQ));
    function stackPoint(i){
      return base.clone().add(vec([0,.012,-.01,0][i],i*spacing,[0,-.009,.016,0][i]));
    }
    for(let i=0;i<leftInRack;i++)pile.push({pos:stackPoint(i),yaw:[-.26,.086,-.179][i]});
    // Slide the top bag toward the receiving fingertips. The leading edge
    // lifts first, leaving a pocket above the next cover for the flat palm.
    const lip=ease(.22,.456,handoff)*(1-ease(.61,.77,handoff));
    const top=stackPoint(leftInRack).add(vec(.147*lip,.05*lip,.022*lip));
    const meetAt=handover.clone().add(vec(.275,leftInRack*spacing+.078,.018));
    const receive=handRotation(vec(-.945,0,.335),localUp);
    const receiveAt=meetAt.clone().sub(palmOffset(receive,.208,.106));
    // Anchor the new rig to the previously tuned mouse game's exact target.
    const a=T.MathUtils.clamp(aim,-.5,.5);
    const ahead=vec(-.102+.132*a,.013,1);
    const atRelease=handRotation(ahead,vec(0,1,-.013));
    const zero=aimAnchor(a).sub(palmOffset(atRelease)).sub(releaseShoulder);
    const angle=Math.atan2(zero.z,-zero.y)+sweep;
    const far=ease(-.95,-.60,t)*(1-ease(-.39,-.012,t));
    const ready=1-ease(-.97,-.64,t);
    const clearance=ease(-.91,-.6,t)*(1-ease(-.20,-.028,t));
    const reachX=zero.x+.305*ready+.40*clearance+.096*follow;
    const radius=Math.min(Math.sqrt(Math.max(.01,1.79**2-reachX**2)),
      Math.hypot(zero.y,zero.z)+.092*far+.05*follow-.165*ready);
    const end=shoulder.clone().add(vec(reachX,-Math.cos(angle)*radius,Math.sin(angle)*radius));
    const power=ease(.513,1,handoff);
    const down=Math.min(1.38,-Math.atan(.013)+Math.max(0,-sweep)*.967-.345*follow+.09*ready);
    const direction=vec(ahead.x-.10*ready,-Math.sin(down),Math.cos(down));
    const toss=handRotation(direction,vec(0,Math.cos(down),Math.sin(down)));
    const leftTarget=leftIdle.clone().lerp(receiveAt,meet).lerp(end,power).lerp(leftIdle,settle);
    // Clear the outside seam on the approach, then lift before separating
    // the hands. Otherwise the fingertips pass through the second bag.
    leftTarget.y+=.186*ease(.21,.384,handoff)*(1-ease(.385,.472,handoff))
      +.18*ease(.50,.617,handoff)*(1-ease(.63,.818,handoff));
    leftTarget.x+=.068*ease(.27,.386,handoff)*(1-ease(.382,.48,handoff));
    const leftQ=relaxed(1).slerp(receive,meet).slerp(toss,power).slerp(relaxed(1),settle);
    const pole=shoulder.clone().add(vec(.61,-Math.sin(angle),-Math.cos(angle)));
    pole.lerp(vec(3.24,3.68,-1.48),1-power*(1-settle));
    const open=ease(-.052,.07,t)*(1-settle);
    arm('Left',leftTarget,pole,leftQ,meet*(1-ease(.005,.12,t)),open);
    const wrist=world(handB);
    const leftCenter=wrist.clone().add(palmOffset(leftQ,mix(.228,.272,power),mix(.097,.113,power)));
    grip=leftCenter.clone();
    if(!released&&take<1&&count>0){
      grip=top.clone().lerp(leftCenter,take);
      grip.y+=.026*Math.sin(take*Math.PI);
    }
    const load=tilt*Math.PI/180;
    const pitch=mix(0,down-load*(.21+.79*ease(-.15,0,t)),power);
    held={gripped:true,rot:pitch,yaw:mix(.09,.14,power),bank:cut*.002*power+.204*lip*(1-take)};
    armState={shoulder,elbow:world(get('LeftForeArm')),wrist,tip:world(get('LeftHandMiddle3')),center:grip.clone()};
  }
  function celebrate(progress,aim=0){
    pose(-1,aim,false,{count:0,handoff:0});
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
  pose(0);pose();
  return rosterView({pose,celebrate,setOutfit,setCompetitor,glow,hand:()=>grip.clone(),stack:()=>pile,held:()=>held,arm:()=>armState,root});
}
