// Neutral-model-sized six-panel athletic cap, attached to the existing
// skinned head bone (no new rig, original hair mesh remains available).
export function makeCap(T,avatar,head){
  const cap = new T.Group();cap.name='No Love cap';
  // Geometry is modeled against the rig in its bind pose, metres and +Z-forward.
  // Convert model axes to bone-local exactly rather than assuming bone axes.
  avatar.updateWorldMatrix(true,true);
  const neutral=new T.Matrix4().copy(head.matrixWorld).invert().multiply(avatar.matrixWorld);
  cap.matrix.copy(neutral);cap.matrixAutoUpdate=false;
  head.add(cap);
  const make=(geo,mat,name)=>{
    const m=new T.Mesh(geo,mat);m.name=name;
    m.castShadow=m.receiveShadow=true;cap.add(m);return m;
  };
  const cloth = new T.MeshStandardMaterial({color:0x263045,roughness:.86,side:T.DoubleSide});
  const piping = new T.MeshStandardMaterial({color:0x171d2a,roughness:1});
  const under = new T.MeshStandardMaterial({color:0x263142,roughness:.92,side:T.DoubleSide});
  const thread = new T.MeshStandardMaterial({color:0x38465e,roughness:1});
  const eyelet = new T.MeshStandardMaterial({color:0x1b2333,roughness:.84});
  function grid(rows,cols,point,flip=false){
    const xyz=[],uv=[],idx=[];
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const a=i/rows,b=j/cols,o=i*(cols+1)+j;
      xyz.push(...point(a,b));uv.push(b,a);
      if(i&&j){
        const last=o-cols-1;
        if(flip)idx.push(o,o-1,last,last,o-1,last-1);
        else idx.push(o,last,o-1,last,last-1,o-1);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setIndex(idx);geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();return geo;
  }
  // Front panels stay tall, the back follows the arc of the occiput.
  const rim=p=>1.713+Math.max(0,Math.cos(p))*.042+Math.abs(Math.sin(p))*.009;
  const section=(a,t)=>{const p=t*2*Math.PI,r=Math.max(.001,Math.cos(a*Math.PI*.5));
    const peak=a**.70*.109;
    const xx=Math.sin(p)*.116*r*(1+.012*Math.cos(p*6));
    const zz=(Math.cos(p)*.127-.018)*r;
    return [xx,rim(p)+peak+(1-r)*(1.749-rim(p)),zz];
  };
  make(grid(14,48,section),cloth,'Six-panel structured crown');
  // Pre-curved, underlaid visor. The seam cord catches a soft side highlight.
  const visor=(s,t)=>{const x=(t-.5)*2,w=1-.16*s,z=.096+.101*s-.034*x*x*s;
    return [.104*x*w,1.756-.014*s-.021*x*x,z-.026*x*x];};
  const visorGeo=grid(8,20,visor);make(visorGeo,cloth,'Curved twill visor');
  const lower=visorGeo.clone();lower.translate(0,-.003,0);make(lower,under,'Visor underside');
  const lace=(points,r,m,name)=>make(new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length-1,r,5,false),m,name);
  const vs=(s,t)=>new T.Vector3(...visor(s,t)).add(new T.Vector3(0,-.0014,0));
  lace(Array.from({length:19},(_,i)=>vs(1,i/18)),.0022,piping,'Visor edge');
  for(const s of [.68,.81,.91])lace(Array.from({length:15},(_,i)=>vs(s,i/14).add(new T.Vector3(0,.0019,0))),.00055,thread,'Stitch channel');
  for(const angle of [0,1/6,2/6,3/6,4/6,5/6]){
    const ps=Array.from({length:9},(_,i)=>new T.Vector3(...section(.12+i*.102,angle)));
    lace(ps,.00065,thread,'Panel seam');
    const k=make(new T.SphereGeometry(.0019,7,5),eyelet,'Embroidered eyelet');
    k.position.set(...section(.45,angle+.045));k.scale.set(1,1,.73);
  }
  const top=make(new T.SphereGeometry(.0060,10,6),piping,'Wrapped button');
  top.position.set(0,1.858,0);top.scale.y=.53;
  if(typeof document!=='undefined'){
    const c=document.createElement('canvas');c.width=256;c.height=128;
    const ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);
    ctx.lineWidth=3;ctx.strokeStyle='#080b15';ctx.fillStyle='#f6f1df';
    ctx.font='italic 900 78px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.strokeText('NL',128,65);ctx.fillText('NL',128,65);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const patch=new T.MeshStandardMaterial({map,roughness:.99,transparent:true,alphaTest:.35,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,side:T.DoubleSide});
    const logo=grid(9,16,(a,b)=>{
      const a1=.64-.29*a;
      const theta=(b-.5)*.112;
      const xyz=section(a1,theta);
      xyz[2]+= .0014;
      return xyz;
    },true);
    // The front arc is locally curved, so the embroidery cannot float beside it.
    make(logo,patch,'Shot Lab front embroidery').castShadow=false;
  }
  return cap;
}
