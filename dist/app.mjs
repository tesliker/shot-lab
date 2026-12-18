import {readShot,rhythmFor} from './difficulty.mjs';
import {powerAt,delivery,swingPose} from './rhythm.mjs';
let swing=null,plan=null;
import * as T from './three.module.mjs';
import {run,setup,presets,clamp,launchVelocity,targetZ,LOW,HIGH,BALANCED,SLIGHT,BACKLOADED} from './physics.mjs';
import {arena} from './arena.mjs';
import {sound} from './sound.mjs';
import {loadPlayer} from './player.mjs';

const $=id=>document.getElementById(id), canvas=$('court');
const toggler=(el,on)=>el.setAttribute('aria-pressed',String(on));
const drills=[...document.querySelectorAll('[data-shot]')],pips=[...$('pips').children];
const rack={left:4,carry:[],sunk:0};
const counters={triple:[0,0],penguin:[0,0],deep:[0,0],roll:[0,0],short:[0,0],bar:[0,0]};
let celebration=0;
let key='practice',o,player,world,last,playing=null,drag=null,hold=null,nextUid=0,armed=null,coach=-1,paint=0,zoom=.36;
const kits={lab:[3,8],kilo:[5,9],tango:[4,9],alpha:[7,9]};
const gear={slowSpeed:3,fastSpeed:8,bagDesign:'classic',bagColor:'blue',profile:'lab'};
const outfit={jersey:'red',shorts:'charcoal',cap:'none'};
try{const saved=JSON.parse(localStorage.getItem('shot-lab-outfit-v1')||'{}');
 for(const [k,options] of Object.entries({jersey:['blue','red'],shorts:['charcoal','red'],cap:['none','black']}))if(options.includes(saved?.[k]))outfit[k]=saved[k];
}catch{}
const free=()=>key==='practice';
const threwAll=()=>free()&&rack.left===0;
const hasFourBagger=()=>threwAll()&&rack.sunk===4;
function setControls(){
 const busy=!!playing||!!swing||!!hold;
 toggler($('slick'),o.slick);toggler($('stick'),!o.slick);
 shapeSummary();
 $('scoreLabel').textContent='Sliker';
 $('scoreMetric').textContent=free()?'Pts':'Made';
 $('count').textContent=free()?rack.sunk*3+rack.carry.length:counters[key].join(' / ');
 $('pips').hidden=!free();
 $('scoreLabel').setAttribute('aria-label',free()?rack.left+' bags left':'Sliker');
 pips.forEach((p,i)=>p.classList.toggle('used',i>=rack.left));
 $('session').textContent=free()?'Open practice':presets[key].title;
 $('drill').textContent=free()?rack.left+' OF 4 LEFT':drills.find(el=>el.dataset.shot===key).querySelector('strong').textContent;
 $('replay').disabled=!last||busy;
 $('throw').hidden=threwAll();
 $('throw').disabled=!!playing||!player||threwAll();
 $('reset').classList.toggle('mainAction',threwAll());
 $('help').disabled=$('setups').disabled=busy;
 $('outfit').disabled=busy||!player;
 const earned=hasFourBagger();
 $('celebrate').hidden=!earned;
 $('celebrate').disabled=!!playing||!!celebration||!earned;
 for(const id of ['stick','slick','shapeArc','shapeFill','shapeCut','bagKit'])$(id).disabled=busy||threwAll()||!player;
}
function guidance(){
 const nearest=free()&&rack.carry.some(q=>q.status==='board'&&Math.abs(q.x-o.aim)<.37&&q.z>targetZ(o)&&q.z-targetZ(o)<1.35);
 const rollTip=nearest&&o.tilt>=37?'Land just in front of the blocker.':null;
 $('goal').textContent=threwAll()?'Rack complete':plan?plan.name+' · '+plan.release+'% release':'Play the board';
 $('hint').textContent=free()?(threwAll()?'Rerack to clear the board.':rollTip||'Hold for power · Lift, then tap in green'):presets[key].brief;
}
function refresh(clear=true){
 setControls();
 if(!player){guidance();return;}
 if(playing||swing||hold)return;
 player.pose(0,o.aim);const hand=player.hand();
 plan=threwAll()?null:readShot(key,o,hand,free()?rack.carry:null);
 guidance();

 player.pose(-1,o.aim);
 const f=setup(key,o,player.hand(),free()?rack.carry:null);
 f[0].rot=-o.tilt*.006;
 if(threwAll())f[0]=null;
 world.setBags(f);
  const landing={t:launchVelocity(o,hand).time,x:o.aim,z:targetZ(o)};
 world.setGuide(threwAll()?null:o,hand,landing);
 world.draw();
 if(clear){$('result').textContent='';$('shotRead').hidden=true;$('live').textContent='LIVE';}
 $('aimtip').hidden=threwAll()||(!armed&&(!!last||!free()));
}
function rerack(k){
 if(playing)cancelAnimationFrame(playing.callback);
 cancelCelebration();
 cancelThrow();setArmed(null);
 key=k;playing=null;drag=null;last=null;
 o={...presets[k],...gear,cut:0,uid:'bag-'+nextUid++};
 Object.assign(rack,{left:4,carry:[],sunk:0});
 for(const el of drills)toggler(el,el.dataset.shot===key);
 refresh();
}
function shotReadout(path,settings){
 const [bag,...rest]=path.final;
 const t=path.events.find(e=>e.roll),el=$('shotRead');
 let msg='';
 if(t){
  if(bag.status==='in')msg='Caught the blocker and rolled in.';
  else if(bag.status==='board')msg='Caught the blocker. Rolled and stayed on.';
  else msg='Caught the blocker, then carried off.';
 }else if(settings.tilt>=37 && rest.length){
  if(path.events.some(e=>e.chain))msg='Both bags popped up on contact.';
  else if(path.hitCount)msg='Contact, but no roll. Try landing a little shorter.';
  else msg='Missed the blocker. Replay shows where it landed.';
 }
 el.textContent=last.feedback+(msg?' · '+msg:'');el.hidden=false;
}
function finish(){
 const {path:{final:f}}=last;
 const isHole=q=>q.status==='in';
 const down=f.filter(q=>!q.team&&isHole(q)).length;
 let made,msg;
 if(free()){
  made=down>0;
  if(!playing.replay){
   rack.left--;rack.sunk+=down;
   rack.carry=f.filter(q=>q.status==='board');
   o.uid='bag-'+nextUid++;
  }
  if(f[0].stage==='stack')msg='Stacked';
  else if(last.path.events.some(e=>e.roll)&&f[0].status==='board'&&!down)msg='Contact roll · On board';
  else if(down===1)msg='In the hole  ·  +3';
  else if(down>1)msg=down+' in  ·  +'+(down*3);
  else if(f[0].status==='off')msg='Off board';
  else msg=last.path.hitCount?'Contact  ·  On board':'On board';
 }else{
  made=key==='roll'?isHole(f[0])&&f[0].rolledContact&&f[1].status==='board':
   key==='deep'?isHole(f[0])&&isHole(f[1])&&last.path.hitCount>0:
   key==='penguin'?isHole(f[0])&&isHole(f[1])&&f[2].status==='board'&&last.path.events.some(e=>e.chain):
   key==='triple'?isHole(f[3])&&f.slice(1).every(b=>b.hits>0):
   key==='short'?isHole(f[1])&&isHole(f[2]):isHole(f[0])&&isHole(f[1])&&f[2].status==='off';
  if(!playing.replay){counters[key][1]++;if(made)counters[key][0]++;}
  msg=made?({roll:'Contact roll',deep:'Pushed through',penguin:'Penguin',triple:'Triple push',short:'Double push',bar:'Bar soap'})[key]+'  ✓':
   key==='deep'&&isHole(f[1])?'Blocker moved · Try again':f.some(q=>q.team&&isHole(q))?'Red went in':down?down+' in · Try again':f[0].status==='off'?'Off board':'On board';
 }
 if(hasFourBagger())msg='Four-bagger · 12 points';
 if(made&&!playing.replay)sound('win');
 $('result').classList.toggle('made',made);
 $('result').textContent=msg;
 shotReadout(last.path,last.settings);
 playing=null;
 if(free())refresh(false);
 else{setControls();guidance();}

}
function frame(now){
 if(!playing)return;
 const path=last.path;
 const t=playing.offset+Math.max(0,now-playing.start)/1000*(playing.replay?.25:1);
 player.pose(t*last.tempo+last.pose,last.settings.aim);
 if(!playing.replay&&t>.48&&!playing.returned){world.swingView(false);playing.returned=true;}
 if(!playing.released){sound('release');playing.released=true;}
 while(path.events[playing.idx]?.t<=t)sound(path.events[playing.idx++].type);
 world.setBags(path.frames[Math.min(Math.floor(t*120),path.frames.length-1)],path.land,t,playing.replay);
 world.draw();
 if(t*120>=path.frames.length)finish();
 else playing.callback=requestAnimationFrame(frame);
}
function start(replay,shot){
 cancelCelebration();
 if(playing||!player||(replay?!last:threwAll()))return;
 drag=null;setArmed(null);
 if(!replay){
  const {power,tap,style}=shot,before=free()?rack.carry:null;
  const settings={...o,power:clamp(o.power+power.delta+tap.power,50,112),aim:o.aim+tap.aim};
  const pose=swingPose(style.beat+tap.detach,style);
  player.pose(pose,settings.aim);
  const timing=tap.label==='No tap'?'No tap':tap.label+' ('+(tap.error>0?'+':'')+Math.round(tap.error)+' ms)';
  const feedback=style.name+' · '+timing+' · '+(!power.delta?'Power on target':power.delta<0?'Soft':'Hard');
  last={settings,path:run(key,settings,player.hand(),before),before,feedback,pose,tempo:style.tempo};
  $('shotRead').textContent=feedback;
 }
 const offset=replay?Math.max(0,(last.path.land?.t??0)-.25):0;
 // Skip sounds from before the slow-motion window. Otherwise they bunch at replay start.
 const idx=replay?last.path.events.filter(e=>e.t<offset).length:0;
 playing={start:performance.now(),offset,idx,replay,released:replay};
 $('result').textContent='';$('shotRead').hidden=replay;$('aimtip').hidden=true;$('live').textContent=replay?'¼× REPLAY':'LIVE';
 world.setGuide(null);setControls();frame(playing.start);
}
const shapeButtons={arc:$('shapeArc'),tilt:$('shapeFill'),cut:$('shapeCut')};
const cutName=()=>!o.cut?'Flat':o.cut>0?'Right':'Left';
const spinName=()=> cutName()+(o.cut?' '+Math.round(Math.abs(o.cut)*.23)+'°':'');
const activeMode=e=>e.altKey?'tilt':e.shiftKey?'arc':armed;
const shapeStep={arc:3,tilt:6,cut:11};
function gearSummary(){
 $('bagKitLabel').textContent=gear.slowSpeed+' / '+gear.fastSpeed;
 for(const [f,id] of [['profile','bagProfile'],['bagDesign','bagDesign'],['bagColor','bagColor'],['slowSpeed','slowSpeed'],['fastSpeed','fastSpeed']])$(id).value=gear[f];
 $('slowRead').value=gear.slowSpeed;$('fastRead').value=gear.fastSpeed;
}
function changeGear(diff){Object.assign(gear,diff);Object.assign(o,gear);gearSummary();refresh();}
 $('bagKit').onclick=()=>{cancelHold();gearSummary();$('bagDialog').showModal();};
 $('bagProfile').onchange=e=>{const k=e.target.value;const a=kits[k];if(a)changeGear({profile:k,slowSpeed:a[0],fastSpeed:a[1]});else changeGear({profile:'custom'});};
 for(const k of ['slowSpeed','fastSpeed'])$(k).oninput=e=>changeGear({profile:'custom',[k]:Number(e.target.value)});
 for(const k of ['bagDesign','bagColor'])$(k).onchange=e=>changeGear({[k]:e.target.value});
const fillName=()=>o.tilt>=37?'Back-loaded':o.tilt>=17?'Slight':'Balanced';
function shapeSummary(){
 $('arcValue').textContent=Math.round(o.arc)+'°';
 $('fillValue').textContent=fillName();
 $('cutValue').textContent=spinName();
 $('bagKitLabel').textContent=gear.slowSpeed+' / '+gear.fastSpeed;
 shapeButtons.cut.setAttribute('aria-label','Bag cut: '+spinName());
 $('iconCut').setAttribute('transform','rotate('+(o.cut*.23)+' 12 9)');
 shapeButtons.arc.setAttribute('aria-label','Arc '+Math.round(o.arc)+' degrees');
 shapeButtons.tilt.setAttribute('aria-label','Backload: '+fillName());
 $('iconArc').setAttribute('d','M2 13Q10 '+(10-o.arc*.47)+' 23 14');
 $('iconBag').setAttribute('transform','rotate('+(-o.tilt*.89)+' 12 9)');
 $('iconFill').setAttribute('cx',11.6-o.tilt*.102);
}
const mobile=()=>matchMedia('(pointer: coarse), (max-width:680px)').matches;
const lessons=[
 ['Pick where it lands','Drag the blue landing target on Board Cam. Watch the dotted path follow.',null],
 ['Raise or flatten the arc', 'Hold Shift and drag up or down. You can also drag the Arc control.','shapeArc'],
 ['Move the weight back','Hold Alt / Option and drag up or down. Or drag Backload. Slight adds a little weight at the back.','shapeFill'],
 ['Tilt the bag across its width','Drag Cut left or right. A gripping face catches the board more and can cut harder.','shapeCut'],
 ['Choose the bag side','Stick grips the board. Slick slides farther. Try switching sides at the same landing spot.','slick'],
 ['Time your release','Hold Throw to build power. Lift in green to start Sliker’s swing. Tap the same button as his hand swings forward into green. The release percentage shows how much of the bar is green. Pushes and rolls move faster and leave less room.','throw']
];
function setCoach(index){
 for(const [,,target] of lessons)if(target)$(target).classList.remove('coachTarget');
 coach=index;const open=index>=0;
 $('coach').hidden=!open;toggler($('help'),open);
 if(!open){try{localStorage.setItem('shot-lab-direct-guide','seen');}catch{}return;}
 let [title,text,target]=lessons[index];
 if(index===1&&mobile())text='Drag the Arc control up or down, or tap it then drag on the court.';
 if(index===2&&mobile())text='Drag Backload up or down, or tap it then drag on the court. Slight moves a little weight back.';
 if(target)$(target).classList.add('coachTarget');
 $('coachStep').textContent='COURT GUIDE · '+(index+1)+'/'+lessons.length;
 $('coachTitle').textContent=title;$('coachText').textContent=text;
 $('coachNext').textContent=index===lessons.length-1?'Done':'Next ›';
}
const coachDid=(index)=>{if(coach===index)setCoach(coach+1);};
$('coachNext').onclick=()=>setCoach(coach<lessons.length-1?coach+1:-1);
$('coachClose').onclick=()=>setCoach(-1);
function setArmed(mode){
 armed=mode;
 for(const k of ['arc','tilt','cut'])toggler(shapeButtons[k],mode===k);
 $('stage').classList.toggle('manipulating',!!mode);
 $('aimtip').textContent=mode?(mode==='arc'?'Drag up/down for arc':mode==='cut'?'Drag left/right for cut':'Drag up/down to shift fill'):'Drag the target to aim';
 if(mode)$('aimtip').hidden=false;
}
function shapeChange(mode,value){
 let n=Math.round(value),snap;
 if(mode==='arc'){n=clamp(n,9,46);snap=[LOW,19,25,HIGH];}
 else if(mode==='cut'){n=clamp(n,-100,100);snap=[0];}
 else{n=clamp(n,BALANCED,52);snap=[BALANCED,SLIGHT,BACKLOADED];}
 for(const k of snap){if(Math.abs(n-k)<=1){n=k;break;}}
 if(o[mode]===n)return false;
 o[mode]=n;
 $('shapeToast').textContent=mode==='arc'?'Arc · '+n+'°':mode==='cut'?'Cut · '+spinName():'Fill · '+fillName();
 $('shapeToast').hidden=false;
 queuePaint();
 return true;
}
function queuePaint(){
 if(paint)return;
 paint=requestAnimationFrame(()=>{paint=0;refresh();});
}
function endDrag(){
 if(!drag)return;
 if(drag.changed){
  if(drag.mode==='arc')coachDid(1);
  else if(drag.mode==='tilt')coachDid(2);
  else if(drag.mode==='cut')coachDid(3);
  else coachDid(0);
 }
 if(drag.wasArmed&&drag.changed)setArmed(null);
 drag=null;$('shapeToast').hidden=true;
 $('stage').classList.toggle('manipulating',!!armed);
 if(paint){cancelAnimationFrame(paint);paint=0;refresh();}
}
for(const el of drills)el.onclick=()=>{rerack(el.dataset.shot);$('setupsDialog').close();};
for(const id of ['stick','slick'])$(id).onclick=()=>{o.slick=id==='slick';refresh();coachDid(4);};
for(const [mode,el] of Object.entries(shapeButtons)){
 let suppressClick=false;
 el.onpointerdown=e=>{
  if(!canAim(e))return;
  suppressClick=false;registerDrag(e,el,mode);
 };
 el.onpointermove=move;
 el.onpointerup=()=>{suppressClick=!!drag?.moved;endDrag();};
 el.onlostpointercapture=endDrag;
 el.onpointercancel=endDrag;
 el.oncontextmenu=e=>e.preventDefault();
 el.onclick=()=>{
  if(suppressClick){suppressClick=false;return;}
  setArmed(armed===mode?null:mode);
  if(!armed)refresh();
 };
 el.onkeydown=e=>{
  if(!e.key.startsWith('Arrow')||playing||threwAll())return;
  e.preventDefault();e.stopPropagation();setArmed(mode);
  const up=e.key==='ArrowUp'||e.key==='ArrowRight';
  if(shapeChange(mode,o[mode]+(up?1:-1)*shapeStep[mode]))coachDid(mode==='arc'?1:mode==='tilt'?2:3);
  $('shapeToast').hidden=true;
 };
}
const meter=$('meter'),button=$('throwText'),track=meter.querySelector('div');
function gauge(timing,style){
 meter.hidden=false;
 const width=timing?style.release:style.power;
 meter.querySelector('b').textContent=style.name+' · '+(timing?'Tap':'Lift')+' in green';
 meter.querySelector('small span').textContent=(timing?'Release ':'Power ')+width+'%';
 meter.style.setProperty('--target',style.level===4?'#daff41':style.level>=2?'#99eb62':'#23dba6');
 const [left,right]=meter.querySelectorAll('small i');
 left.textContent=timing?'Early':'Soft';
 right.textContent=timing?'Late':'Hard';
 const center=timing?100*style.beat/(style.beat+style.late):60;
 track.style.setProperty('--lo',center-width/2+'%');
 track.style.setProperty('--hi',center+width/2+'%');
 button.innerHTML=timing?'Tap<small>Release bag</small>':'Lift<small>Set power</small>';
}
function begin(id,stamp=performance.now()){
 if(!player||playing||hold||threwAll()||drag)return;
 if(swing){
  if(!swing.tap){
   const {style}=swing;
   const elapsed=Math.max(0,stamp-swing.start);
   swing.tap=delivery(elapsed>style.beat+style.late?null:elapsed,style);
   if(elapsed>=style.beat+swing.tap.detach)launch();
   else meter.querySelector('b').textContent='Early';
  }
  return;
 }
 if(coach>=0)setCoach(-1);
 setArmed(null);sound('start');hold={start:stamp,id,style:rhythmFor(plan)};
 $('result').textContent='';$('shotRead').hidden=$('aimtip').hidden=true;
 $('stage').classList.add('throwing');gauge(false,hold.style);setControls();
 const tick=()=>{
  $('needle').style.left=powerAt(performance.now()-hold.start,hold.style).phase*100+'%';
  hold.callback=requestAnimationFrame(tick);
 };
 tick();
}
function clearMeter(){
 meter.hidden=true;button.innerHTML='Throw<small>Hold for power</small>';
 $('throw').classList.remove('ready');
 $('stage').classList.remove('throwing');
}
function cancelHold(){
 if(!hold)return;
 cancelAnimationFrame(hold.callback);hold=null;clearMeter();refresh();
}
function cancelThrow(){
 cancelHold();
 if(!swing)return;
 cancelAnimationFrame(swing.callback);swing=null;world.swingView(false);clearMeter();refresh();
}
function launch(){
 const shot=swing;cancelAnimationFrame(shot.callback);swing=null;
 clearMeter();start(false,shot);
}
function release(id,stamp=performance.now()){
 if(!hold||hold.id!==id)return;
 const {style}=hold,power=powerAt(stamp-hold.start,style);
 cancelAnimationFrame(hold.callback);hold=null;
 world.setGuide(null);world.swingView(true);gauge(true,style);
 swing={power,style,start:performance.now(),tap:null};
 const tick=()=>{
  const ms=performance.now()-swing.start,end=style.beat+style.late;
  if(ms>=end&&!swing.tap)swing.tap=delivery(null,style);
  if(swing.tap&&ms>=style.beat+swing.tap.detach)return launch();
  const t=swingPose(ms,style);
  player.pose(t,o.aim);
  const bags=setup(key,o,player.hand(),free()?rack.carry:null);
  bags[0].rot=-o.tilt*(.006+.011*clamp(1+t*6,0,1));
  world.setBags(bags);
  $('needle').style.left=100*ms/end+'%';
  $('throw').classList.toggle('ready',Math.abs(ms-style.beat)<=style.window);
  world.draw();swing.callback=requestAnimationFrame(tick);
 };
 tick();
}
$('throw').onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return;
 $('throw').setPointerCapture(e.pointerId);begin(e.pointerId,e.timeStamp);
};
$('throw').onpointerup=e=>release(e.pointerId,e.timeStamp);
$('throw').onpointercancel=cancelHold;
$('throw').oncontextmenu=e=>e.preventDefault();
$('throw').onkeydown=e=>{if(e.code==='Enter'){e.preventDefault();if(!e.repeat)begin('Enter');}};
$('throw').onkeyup=e=>{if(e.code==='Enter')release('Enter');};
$('throw').onclick=e=>{if(e.detail===0&&!hold){begin('assist');release('assist');}};
window.addEventListener('blur',cancelThrow);
document.addEventListener('keyup',e=>{if(e.code==='Space')release('Space');});
$('replay').onclick=()=>start(true);
$('reset').onclick=()=>rerack(key);
$('audio').onclick=()=>{
 const on=$('audio').getAttribute('aria-pressed')!=='true';
 toggler($('audio'),on);$('audio').setAttribute('aria-label',on?'Mute sound':'Enable sound');
 sound(on?'unmute':'mute');
};
$('help').onclick=()=>{cancelHold();setCoach(coach<0?0:-1);};
$('setups').onclick=()=>{cancelHold();$('setupsDialog').showModal();};
function cancelCelebration(){
 if(!celebration)return;
 cancelAnimationFrame(celebration);celebration=0;
}
$('celebrate').onclick=()=>{
 if(playing||celebration||!hasFourBagger())return;
 const then=performance.now();
 const draw=now=>{
  const progress=(now-then)/1250;
  if(progress>=1){celebration=0;refresh(false);return;}
  player.celebrate(Math.max(0,progress),o.aim);
  world.draw();celebration=requestAnimationFrame(draw);
 };
 celebration=requestAnimationFrame(draw);setControls();
};
let outfitUpdate=0, appliedOutfit={jersey:'red',shorts:'charcoal',cap:'none'};
async function applyOutfit(){
 const revision=++outfitUpdate;
 if(!player?.setOutfit)return;
 try{
  $('outfitStatus').textContent='Applying outfit…';
  await player.setOutfit({...outfit});
  if(revision!==outfitUpdate)return;
  appliedOutfit={...outfit};
  if($('outfitDialog').open)try{localStorage.setItem('shot-lab-outfit-v1',JSON.stringify(outfit));}catch{}
  $('outfitStatus').textContent='';if(closet.open)world.draw();else refresh(false);
 }catch{
  if(revision===outfitUpdate){
   Object.assign(outfit,appliedOutfit);
   for(const k of ['jersey','shorts','cap'])$(k+'Choice').value=outfit[k];
   $('outfitStatus').textContent='Could not load that outfit. The last outfit is still on.';
  }
 }
}
$('outfit').onclick=()=>{
 cancelHold();cancelCelebration();refresh(false);
 for(const k of ['jersey','shorts','cap'])$(k+'Choice').value=outfit[k];
 $('outfitDialog').showModal();
 $('portrait').textContent='Face view';
 player.pose(-1,0,true);world.setGuide(null);world.setBags([]);world.setWardrobe(true);
};
const closet=$('outfitDialog');
let spin=null;
closet.onpointerdown=e=>{
 const r=closet.getBoundingClientRect();
 if(e.target!==closet||(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom))return;
 spin={id:e.pointerId,x:e.clientX};closet.setPointerCapture(e.pointerId);
};
closet.onpointermove=e=>{
 if(spin?.id!==e.pointerId)return;
 world.orbit((spin.x-e.clientX)*6.28/Math.min(innerWidth,740));spin.x=e.clientX;
};
closet.onlostpointercapture=()=>spin=null;
$('spinLeft').onclick=()=>world.orbit(-Math.PI/4);
$('spinRight').onclick=()=>world.orbit(Math.PI/4);
$('portrait').onclick=()=>{
 const close=$('portrait').textContent==='Face view';
 world.orbit(0,close);$('portrait').textContent=close?'Full body':'Face view';
};
closet.onclose=()=>{world.setWardrobe(false);refresh(false);};
for(const k of ['jersey','shorts','cap'])$(k+'Choice').onchange=e=>{outfit[k]=e.target.value;applyOutfit();};
function position(aim,power){
 const x=+clamp(aim,-1.11,1.11).toFixed(3),n=+clamp(power,69.4,99.4).toFixed(2);
 if(x===o.aim&&n===o.power)return false;
 o.aim=x;o.power=n;queuePaint();return true;
}
document.addEventListener('keydown',e=>{
 if(!player||playing||document.querySelector('dialog[open]'))return;
 if(e.code==='Escape'){if(hold||swing){cancelThrow();return;}if(coach>=0)setCoach(-1);else if(armed){setArmed(null);refresh();}return;}
 if(e.metaKey||e.ctrlKey)return;
 if(e.code==='Space'&&!e.altKey&&(e.target.tagName!=='BUTTON'||e.target.id==='throw'||e.target.closest('.face'))){
  e.preventDefault();if(!e.repeat)begin('Space');return;
 }
 if(hold||swing||threwAll()||!e.key.startsWith('Arrow'))return;
 const mode=activeMode(e);
 const up=e.key==='ArrowUp'||e.key==='ArrowRight';
 e.preventDefault();
 if(mode){
  if(shapeChange(mode,o[mode]+(up?1:-1)*shapeStep[mode]))coachDid(mode==='arc'?1:mode==='tilt'?2:3);
  $('shapeToast').hidden=true;return;
 }
 if(e.key==='ArrowRight'||e.key==='ArrowLeft')position(o.aim+(e.key==='ArrowRight'?-.065:.065),o.power);
 else position(o.aim,o.power+(e.key==='ArrowUp'?1:-1));
 coachDid(0);
});
function canAim(e){return player&&!playing&&!swing&&!hold&&!threwAll()&&e.isPrimary&&e.button===0;}
function registerDrag(e,el,mode){
 const r=canvas.getBoundingClientRect();
 el.setPointerCapture(e.pointerId);
 drag={id:e.pointerId,mode,x:e.clientX,y:e.clientY,base:o[mode],aim:o.aim,power:o.power,wasArmed:!!mode&&el===canvas&&armed===mode,board:e.clientX-r.left>=$('split').offsetLeft,moved:false,changed:false};
 $('stage').classList.toggle('manipulating',!!mode);
}
function move(e){
 if(!drag||playing||drag.id!==e.pointerId)return;
 if(drag.mode){
  const dy=drag.mode==='cut'?e.clientX-drag.x:drag.y-e.clientY;
  if(Math.abs(dy)<4&&!drag.moved)return;
  drag.moved=true;
  const step=drag.mode==='cut'?1.45:drag.mode==='arc'?.34:.53;
  let changed=shapeChange(drag.mode,drag.base+dy*step);
  drag.changed ||= changed;
  return;
 }
 const c=canvas.getBoundingClientRect();
 const p=drag.board&&world.pick(Math.max($('split').offsetLeft,e.clientX-c.left),e.clientY-c.top);
 const x=p?p.x:drag.aim-(e.clientX-drag.x)*2.24/(c.width*.52);
 const power=p?74+(p.z-27.58)/.139:drag.power-(e.clientY-drag.y)*55/c.height;
 drag.changed = position(x,power)||drag.changed;
}
canvas.onpointerdown=e=>{
 if(!canAim(e))return;
 const mode=activeMode(e);
 registerDrag(e,canvas,mode);
 if(!mode)move(e);
};
canvas.onpointermove=move;
canvas.onpointerup=endDrag;
canvas.onlostpointercapture=endDrag;
function zoomBy(d){
 if(!world?.setZoom)return;
 zoom=clamp(zoom+d,0,1);
 world.setZoom(zoom);world.draw();
 $('zoomOut').disabled=zoom===0;$('zoomIn').disabled=zoom===1;
}
$('zoomIn').onclick=()=>zoomBy(.15);
$('zoomOut').onclick=()=>zoomBy(-.15);
canvas.addEventListener('wheel',e=>{
 if(!world?.setZoom||e.ctrlKey||e.metaKey||e.altKey||
 e.clientX-canvas.getBoundingClientRect().left>=$('split').offsetLeft||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
 e.preventDefault();
 zoomBy(-clamp(e.deltaY*(e.deltaMode===1?16:1),-110,110)*.00165);
},{passive:false});
rerack('practice');
try{
 world=arena(canvas);
 T.DefaultLoadingManager.onLoad=()=>world.draw();
 player=await loadPlayer(T,world.scene);
 await applyOutfit();
 refresh();$('loading').hidden=true;
 try{if(!localStorage.getItem('shot-lab-direct-guide'))setCoach(0);}catch{}
 const observer=new ResizeObserver(()=>{world.resize();world.draw();});observer.observe(canvas);
}catch(error){
 console.error(error);$('loading').textContent='Unable to load court. Reload with WebGL 2 enabled.';
}
