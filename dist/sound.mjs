// Short synthesized Foley, tuned as cloth/wood impact rather than arcade beeps.
let ctx, main, muted=false, noise, next=0;
const shapes={
 release:{len:.13,noise:[850,1.1,.023,.012],tones:[]},
 thud:{len:.22,noise:[880,.85,.094,.012],tones:[[108,69,.075,.074,'sine'],[198,125,.031,.055,'triangle'],[319,230,.012,.047,'sine']]},
 touch:{len:.14,noise:[655,.8,.041,.008],tones:[[148,105,.026,.052,'sine'],[240,180,.008,.044,'sine']]},
 hit:{len:.095,noise:[1520,.7,.075,.006],tones:[[182,133,.024,.038,'triangle']]},
 sink:{len:.26,noise:[575,.72,.074,.015],tones:[[143,70,.07,.107,'sine'],[255,92,.029,.061,'triangle']]},
 floor:{len:.17,noise:[515,.60,.092,.009],tones:[[77,46,.059,.064,'sine']]},
 win:{len:.22,noise:[780,.6,.014,.054],tones:[]},
};
const rand32=()=>{let m=0x94b17133;return ()=>{m^=m<<13;m^=m>>>17;m^=m<<5;return (m>>>0)/2147483648-1}};
function init(){
 const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC||muted)return;
 if(!ctx){
   ctx=new AC();main=ctx.createGain();main.gain.value=.74;
   const limit=ctx.createDynamicsCompressor();limit.threshold.value=-14;limit.ratio.value=4;limit.attack.value=.005;limit.release.value=.13;
   main.connect(limit).connect(ctx.destination);
   noise=ctx.createBuffer(1,Math.round(ctx.sampleRate*.32),ctx.sampleRate);
   const a=noise.getChannelData(0),r=rand32();let x=0;
   for(let i=0;i<a.length;i++){x=.67*x+.33*r();a[i]=x;}
 }
 if(ctx.state==='suspended')ctx.resume().catch(()=>{});
}
function envelope(g,t,vol,attack,decay){
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+attack);
 g.gain.exponentialRampToValueAtTime(.0001,t+attack+decay);
}
export function sound(type, strength=1){
 if(type==='mute'){muted=true;if(main)main.gain.setTargetAtTime(.0001,ctx.currentTime,.012);return;}
 if(type==='unmute'){muted=false;init();if(main)main.gain.setTargetAtTime(.74,ctx.currentTime,.012);return;}
 if(type==='start'){init();return;}
 const p=shapes[type];if(!p||!ctx||muted||ctx.state!=='running')return;
 const t=ctx.currentTime;if(type==='hit'&&t<next)return;
 if(type==='hit')next=t+.032;
 const scale=Math.min(1.13,Math.max(.25,Number(strength)||1));
 if(p.noise){
   const [hz,q,gain,attack]=p.noise;
   const source=ctx.createBufferSource();source.buffer=noise;
   const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=hz;f.Q.value=q;
   const g=ctx.createGain();envelope(g,t,gain*scale,attack,p.len*.72);
   source.connect(f).connect(g).connect(main);source.start(t);source.stop(t+p.len);
 }
 for(const [f1,f2,vol,dec,wave] of p.tones){
   const o=ctx.createOscillator(),g=ctx.createGain();o.type=wave;o.frequency.setValueAtTime(f1,t);o.frequency.exponentialRampToValueAtTime(f2,t+dec);
   envelope(g,t,vol*scale,.004,dec);o.connect(g).connect(main);o.start(t);o.stop(t+dec+.009);
 }
}
