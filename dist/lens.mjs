import * as T from './three.module.mjs';

// The subjects, home board and flight path are rendered at full resolution.
// Only the venue goes through the lens texture so silhouettes never bleed
// out onto the seats. The camera stays fixed through a swing, reusing it.
export function broadcastLens(renderer,house,lowBudget){
 const hdr=!lowBudget&&renderer.extensions.has('EXT_color_buffer_float');
 const target=new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:T.UnsignedByteType,
  minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false});
 const lens=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const uniforms={plate:{value:target.texture},radius:{value:new T.Vector2()},dim:{value:1}};
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms,depthWrite:false,depthTest:false,
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
   varying vec2 vUv;
   uniform sampler2D plate;
   uniform vec2 radius;
   uniform float dim;
   void main(){
    // Low discrepancy samples across the iris, in linear light.
    vec3 sum=texture2D(plate,vUv).rgb;
    vec2 ray=vec2(1.,0.);
    for(int i=0;i<16;i++){
     ray=mat2(-.73737,.67549,-.67549,-.73737)*ray;
     vec2 uv=vUv+radius*ray*sqrt((float(i)+.5)/16.);
     sum+=texture2D(plate,uv).rgb;
    }
    vec2 q=vUv-.5;
    vec3 c=sum*(dim/17.)*(1.-.8*dot(q,q));
    gl_FragColor=vec4(c+vec3(.0015,.003,.006),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 }));
 quad.frustumCulled=false;lens.add(quad);
 const view=new T.Matrix4(),projection=new T.Matrix4();
 let valid=false;
 return {
  invalidate(){valid=false},
  render(camera,w,h,mode,animate){
   camera.updateMatrixWorld();
   const strong=mode!=='court',scale=strong?.38:lowBudget?.56:.72;
   const tw=Math.max(1,Math.round(w*scale)),th=Math.max(1,Math.round(h*scale));
   if(!valid||animate||tw!==target.width||th!==target.height||!view.equals(camera.matrixWorld)||!projection.equals(camera.projectionMatrix)){
    view.copy(camera.matrixWorld);projection.copy(camera.projectionMatrix);
    target.setSize(tw,th);
    renderer.setRenderTarget(target);
    renderer.clear();
    // In the orbit camera the nearest spectators can be between the
    // viewfinder and the player. Clip only those from the venue pass.
    const near=camera.near;
    if(mode==='wardrobe'){camera.near=8;camera.updateProjectionMatrix();}
    renderer.render(house,camera);
    if(camera.near!==near){camera.near=near;camera.updateProjectionMatrix();}
    renderer.setRenderTarget(null);
    valid=true;
   }
   const radius=mode==='portrait'?.017:strong?.0115:.004;
   uniforms.radius.value.set(radius*h/w,radius);
   uniforms.dim.value=strong?.68:.87;
   renderer.setScissor(0,0,w,h);renderer.setViewport(0,0,w,h);
   renderer.clear();renderer.render(lens,screen);
  }
 };
}

// Small banks of fixtures give specular rolls and highlights a visible source.
export function houseLights(house){
 const c=document.createElement('canvas');c.width=c.height=128;
 const pen=c.getContext('2d'),g=pen.createRadialGradient(64,64,0,64,64,64);
 for(const [t,a] of [[0,1],[.055,.96],[.09,.4],[.19,.16],[.55,.029],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+a+')');
 pen.fillStyle=g;pen.fillRect(0,0,128,128);
 const bloom=new T.CanvasTexture(c);
 const geometry=new T.PlaneGeometry(1,1);
 const lamps=[];
 function lamp(x,y,z,size,hex,intensity){
  const mat=new T.SpriteMaterial({map:bloom,color:new T.Color(hex).multiplyScalar(intensity),transparent:true,
    fog:false,depthWrite:false,blending:T.AdditiveBlending});
  const obj=new T.Sprite(mat);obj.scale.set(size,size,1);obj.position.set(x,y,z);house.add(obj);
  lamps.push(obj);
 }
 const rail=new T.MeshBasicMaterial({color:0x394358});
 for(let side of [-1,1]){
  for(const z of [-7.4,-1.6,4.2,10,15.8,21.6,27.4,33.2]){
   const x=side*12.3;
   const brace=new T.Mesh(geometry,rail);brace.rotation.y=-side*Math.PI/2;
   brace.position.set(x,7.32,z);brace.scale.set(2.8,.12,1);house.add(brace);
   for(const off of [-.62,-.34,.34,.62])lamp(x-side*.2,7.41,z+off,1.86,off>0?0xe3eeff:0xffeed7,1.05);
   lamp(x-side*.25,7.42,z,6,0x86bbff,.21);
   lamp(side*10.38,2.2,z,1.7,0xff4d26,1.8);
  }
 }
 for(let i=-4;i<=4;i++){
  const x=i*3.3;
  lamp(x,8.65,-15,3.4,0xe2eeff,1.16);
  lamp(x,8.2,39.6,3,0xbcdcff,1.34);
 }
}
