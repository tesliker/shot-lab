// Player colors and initials are generated locally from fictional fixtures.
export function homeShirt(T,blue=false){
 return jersey(T,{last:'Practice',initials:'SL',color:blue?'#2362a9':'#ee4136',dark:blue?'#132d61':'#80152a'});
}
function jersey(T,p){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
 const c=canvas.getContext('2d');
 const grad=c.createLinearGradient(0,0,1024,1024);
 const edge=p.light?'#d5dce5':p.dark;
 grad.addColorStop(0,edge);grad.addColorStop(.39,p.color);grad.addColorStop(1,edge);
 c.fillStyle=grad;c.fillRect(0,0,1024,1024);
 c.save();c.transform(1,-.35,0,1,0,0);
 for(let i=0;i<1450;i+=91){
  c.fillStyle=p.light?'#9babc223':'#03122d2b';c.fillRect(0,i,1024,39);
  c.fillStyle='#f8ffff37';c.fillRect(0,i+41,1024,3);
 }
 c.restore();
 for(let i=0;i<1024;i+=4){c.fillStyle='#04142417';c.fillRect(0,i,1024,1);}
 c.fillStyle=edge;
 for(const x of [0,755])c.fillRect(x,0,269,1024);
 c.fillStyle=p.hand==='right'?'#ffffff':'#e1f4ff';
 for(const x of [248,769])c.fillRect(x,0,p.hand==='right'?18:7,1024);
 if(p.hand==='right'){
  for(const x of [0,883])for(const y of [301,710])c.fillRect(x,y,141,22);
 }
 const mark=(text,x,y,size,width,flipped=false)=>{
  c.save();c.translate(x,y);if(flipped)c.rotate(Math.PI);
  if(p.hand==='right')c.scale(-1,1);
  c.font='italic 700 '+size+'px BC, sans-serif';
  c.textAlign='center';c.textBaseline='middle';
  c.lineWidth=6;c.lineJoin='round';c.strokeStyle=p.light?'#ffffff':p.dark;c.fillStyle=p.light?p.dark:'#f4fbff';
  c.strokeText(text,0,0,width);c.fillText(text,0,0,width);c.restore();
 };
 mark(p.last.toUpperCase(),512,360,p.light?78:59,224,true);
 mark('SHOT LAB',512,286,31,168,true);
 mark(p.initials,512,197,72,150,true);
 mark('SHOT LAB',512,625,65,248);
 mark(p.last.toUpperCase(),512,682,31,188);
 for(const x of [155,869])mark(p.initials,x,522,40,84);
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.flipY=false;t.anisotropy=8;
 return t;
}
export function uniformSwitcher(T,hat,wardrobe){
 const maps=new Map();
 let saved=null;
 return p=>{
  if(!p&&!saved)return;
  if(!saved)saved={hat:hat.visible,shirt:wardrobe.jersey.map(({m})=>m.map),
    pants:wardrobe.shorts.map(({m})=>({map:m.map,color:m.color.clone()}))};
  if(p&&!maps.has(p.id))maps.set(p.id,jersey(T,p));
  for(const [i,{m}] of wardrobe.jersey.entries()){
   m.map=p?maps.get(p.id):saved.shirt[i];m.needsUpdate=true;
  }
  for(const [i,{m}] of wardrobe.shorts.entries()){
   m.map=p?null:saved.pants[i].map;
   if(p)m.color.set(p.dark);else m.color.copy(saved.pants[i].color);
   m.needsUpdate=true;
  }
  hat.visible=p?true:saved.hat;
  if(!p)saved=null;
 };
}
