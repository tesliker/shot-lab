// Original vector lettering in the colors of the player's jersey.
// Rasterize once on the same courtside textures as the lane, in both views.
export function badge(ctx,x,y,scale=1){
 ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
 ctx.scale(1.94,1.31);ctx.translate(-66,-37);
 const logo=new Path2D('M0 74L21 0H44L60 41L72 0H92L71 74H48L32 34L21 74Z M78 74L99 0H119L103 54H132L126 74Z');
 ctx.lineJoin='round';ctx.strokeStyle='#0d1321';ctx.lineWidth=9;ctx.stroke(logo);
 ctx.fillStyle='#fcf8ef';ctx.fill(logo);ctx.restore();
}
export function ribbonMap(T){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=192;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#0d1019';ctx.fillRect(0,0,1024,192);
 for(let x=0;x<550;x+=34){
  ctx.fillStyle='rgba(250,82,43,.085)';ctx.beginPath();ctx.moveTo(x-80,192);
  ctx.lineTo(x+18,0);ctx.lineTo(x+25,0);ctx.lineTo(x-73,192);ctx.fill();
 }
 badge(ctx,245,94,1.23);
 ctx.save();ctx.transform(1,0,-.18,1,0,0);
 ctx.fillStyle='#f3f1eb';ctx.font='900 82px sans-serif';ctx.textBaseline='middle';ctx.fillText('SHOT LAB',487,102,479);
 ctx.restore();
 for(let i=0;i<192;i+=4){ctx.fillStyle='#09091625';ctx.fillRect(0,i,1024,1);}
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 return map;
}
