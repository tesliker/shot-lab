import {displayFrame} from './roster-view.mjs';
import {loadVisitor,botAim,botTiming} from './match-bot.mjs';
import {createMatch,resolveThrow,commitThrow,nextRound,colors} from './versus.mjs';
import {picker,scoreline,turnLine,showOutcome} from './match-ui.mjs';
import {armReview,boardReview} from './replay.mjs';
import {landingNote} from './feedback.mjs';
import {readShot,rhythmFor} from './difficulty.mjs';
import {powerAt,delivery,swingPose,releaseClock} from './rhythm.mjs';
import {releaseCue,targetColor,verdict} from './release.mjs';
let swing=null,plan=null,cue;
import * as T from './three.module.mjs';
import {run,setup,presets,board,clamp,launchVelocity,targetZ,LOW,HIGH,BALANCED,SLIGHT,BACKLOADED} from './physics.mjs';
import {arena} from './arena.mjs';
import {sound} from './sound.mjs';
import {loadPlayer} from './player.mjs';

const $=id=>document.getElementById(id), canvas=$('court');
const toggler=(el,on)=>el.setAttribute('aria-pressed',String(on));
const drills=[...document.querySelectorAll('[data-shot]')],pips=[...$('pips').children];
const rack={left:4,carry:[],sunk:0};
const counters={triple:[0,0],penguin:[0,0],deep:[0,0],roll:[0,0],short:[0,0],bar:[0,0]};
let celebration=0,warm=null;
let key='practice',o,player,world,last,playing=null,drag=null,hold=null,nextUid=0,coach=-1,paint=0,zoom=.36;
const kits={lab:[3,8],drive:[5,9],glide:[4,9],rush:[7,9]};
const gear={slowSpeed:3,fastSpeed:8,bagDesign:'classic',bagColor:'blue',profile:'lab'};
const outfit={jersey:'red',shorts:'charcoal',cap:'none'};
try{const saved=JSON.parse(localStorage.getItem('shot-lab-outfit-v1')||'{}');
 for(const [k,options] of Object.entries({jersey:['blue','red'],shorts:['charcoal','red'],cap:['none','black']}))if(options.includes(saved?.[k]))outfit[k]=saved[k];
}catch{}
let match=null,savedPractice=null,seatSettings,visitor=null,botMotion=null;
let botTimer=0,shots=[null,null],restoreReplay=null;
const openMatch=picker(startMatch,leaveMatch);
const isBot=()=>!!match&&match.turn===1&&!match.roundEnd;
const actorFor=i=>i?visitor:player;
const currentActor=()=>actorFor(match?.turn);
function showOther(seat,count){
 if(!match)return;
 const i=1-seat,actor=actorFor(i),settings=seatSettings[i];
 count??=4-match.used[i];
 actor.pose(-1,settings.aim,false,{count,handoff:0,tilt:settings.tilt,cut:settings.cut});
 world.rack(actor,settings,count,i,true);
}
function setSeat(){
 const i=match.turn;
 o=seatSettings[i];
 if(isBot())Object.assign(o,botAim(match.carry));
 o.uid='bag-'+nextUid++;
 for(const k of Object.keys(gear))gear[k]=o[k];
 Object.assign(rack,{left:4-match.used[i],carry:match.carry,sunk:match.sunk[i]});
}
function startMatch(a,b){
 if(!player||!visitor||playing||swing||hold||botMotion)return;
 clearTimeout(botTimer);
 endDrag();cancelCelebration();setCoach(-1);restoreRack();
 if(!savedPractice)savedPractice={key,o,last,rack:{...rack},gear:{...gear}};
 match=createMatch(a,b);
 seatSettings=colors.map((bagColor,team)=>({...presets.practice,...savedPractice.gear,bagColor,team,cut:0}));
 player.setCompetitor(match.seats[0]);visitor.setCompetitor(match.seats[1]);
 visitor.show(true);world.paired(true);
 key='practice';last=null;shots=[null,null];
 setSeat();refresh();$('throw').focus({preventScroll:true});
}
function leaveMatch(){
 if(!match||playing||swing||hold||botMotion)return;
 clearTimeout(botTimer);endDrag();setCoach(-1);
 ({key,o,last}=savedPractice);Object.assign(gear,savedPractice.gear);
 Object.assign(rack,savedPractice.rack);
 match=null;savedPractice=null;seatSettings=null;shots=[null,null];
 visitor.show(false);world.paired(false);world.rack(null,null,0,1);
 player.setCompetitor(null);refresh();$('throw').focus({preventScroll:true});
}
function choosePlayers(){
 if(!player||playing||swing||hold||botMotion)return;
 endDrag();cancelCelebration();setCoach(-1);openMatch(match);
}
$('match').onclick=choosePlayers;
function advanceMatch(){
 if(playing||hold||swing||botMotion)return;
 if(match.winner!==null)return startMatch(...match.seats.map(p=>p.id));
 if(!match.roundEnd){
  if(shots[0])start(true,shots[0]);
  return;
 }
 if(nextRound(match)){
  last=null;shots=[null,null];setSeat();refresh();queueBot();
  $('throw').focus({preventScroll:true});
 }
}
function finishMatchThrow(){
 const s=last.matchShot;
 if(!playing.replay&&commitThrow(match,s)){
  shots[s.seat]=last;
  if(s.points===3)sound('win');
  setSeat();
 }
 const reviewed=last;
 if(restoreReplay)last=restoreReplay;
 restoreReplay=null;playing=null;refresh(false);showOutcome(match,reviewed);
 queueBot();
}
function queueBot(){
 clearTimeout(botTimer);
 if(!isBot()||playing||botMotion)return;
 const game=match,seq=game.sequence;
 function beginBot(){
  if(match!==game||seq!==game.sequence||!isBot()||playing||botMotion)return;
  if(document.hidden||coach>=0||document.querySelector('dialog[open]')){
   botTimer=setTimeout(beginBot,360);return;
  }
  const shot=botTiming(plan),startTime=performance.now();
  const releaseAt=shot.style.beat+shot.tap.detach;
  botMotion=shot;setControls();$('live').textContent='BOT';
  function animate(now){
   if(match!==game||botMotion!==shot)return;
   const dt=now-startTime;
   if(dt<430+releaseAt){
    readyPose(swingPose(Math.max(0,dt-430),shot.style),Math.min(1,dt/430));
    world.draw();requestAnimationFrame(animate);
   }else{
    botMotion=null;start(false,shot);
   }
  }
  requestAnimationFrame(animate);
 }
 botTimer=setTimeout(beginBot,last?.matchShot?.effect?2100:1180);
}
const free=()=>key==='practice';
const threwAll=()=>free()&&rack.left===0;
const hasFourBagger=()=>!match&&threwAll()&&rack.sunk===4;
function setControls(){
 const busy=!!playing||!!swing||!!hold||!!botMotion;
 toggler($('slick'),o.slick);toggler($('stick'),!o.slick);
 shapeSummary();
 $('scoreLabel').textContent='Practice';
 $('scoreMetric').textContent=free()?'Pts':'Made';
 $('count').textContent=free()?rack.sunk*3+rack.carry.length:counters[key].join(' / ');
 $('pips').hidden=!free();
 $('scoreLabel').setAttribute('aria-label',free()?rack.left+' bags left':'Practice');
 pips.forEach((p,i)=>p.classList.toggle('used',i>=rack.left));
 $('session').textContent=free()?'Open practice':key==='bar'?'Bar of Soap':presets[key].title;
 $('drill').textContent=free()?rack.left+' OF 4 LEFT':drills.find(el=>el.dataset.shot===key).querySelector('strong').textContent;
 $('replay').disabled=!last||busy&&!playing?.replay;
 replayLabels(playing?.replay?(playing.arm?'arm':'board'):null);
 $('warmup').disabled=!player||busy;
 $('warmup').querySelector('strong').textContent=warm?'End warm-up · W':'Warm up · W';
 $('warmup').querySelector('span').textContent=warm?'Return to your rack':'3 unscored throws · '+presets[key].title;
 $('reset').setAttribute('aria-label',warm?'End warm-up':'Rerack');
 $('reset').querySelector('span').textContent=warm?'Done':'Rerack';
 if(warm){
  $('scoreMetric').textContent='Green';
  $('count').textContent=warm.greens+' / '+warm.reps;
  $('scoreLabel').textContent='Practice';$('scoreLabel').setAttribute('aria-label','Warm-up release score');
  $('pips').hidden=true;
  $('drill').textContent='WARM-UP '+(warm.reps+1)+' / 3';
  $('session').textContent='Warm-up · '+presets[key].title;
 }
 const done=threwAll(),waiting=isBot();
 $('throw').disabled=!!playing||!player||done||waiting;
 if(!hold&&!swing){
  $('throwText').innerHTML=done?'Done<small>4 bags</small>':waiting?'Bot<small>Throwing</small>':'Throw<small>Hold for power</small>';
  $('throw').classList.toggle('done',done||waiting);
 }
 $('reset').classList.toggle('next',done);
 $('help').disabled=$('setups').disabled=busy;
 $('outfit').disabled=busy||!player;
 $('match').disabled=busy||!player||!visitor;
 $('reset').disabled=!!match&&(busy||!match.roundEnd&&!shots[0]);
 scoreline(match,playing?.replay?last?.matchShot?.seat:null);
 const earned=hasFourBagger();
 $('celebrate').hidden=!earned;
 $('celebrate').disabled=!!playing||!!celebration||!earned;
 for(const el of [$('stick'),$('slick'),$('bagKit'),...picks])el.disabled=busy||done||waiting||!player;
}
function guidance(){
 if(match)return turnLine(match,plan);
 const nearest=free()&&rack.carry.some(q=>q.status==='board'&&Math.abs(q.x-o.aim)<.37&&q.z>targetZ(o)&&q.z-targetZ(o)<1.35);
 const rollTip=nearest&&o.tilt>=37?'Land just in front of the blocker.':null;
 $('goal').textContent=threwAll()?'Rack complete':plan?(key==='bar'?'Bar of Soap':plan.name)+' · '+plan.release+'% window':'Play the board';
 $('hint').textContent=free()?(threwAll()?'Rerack to clear the board.':rollTip||'Hold. Lift in green for distance. Tap on the green swing.'):presets[key].brief;
}
const bagCount=()=>free()?rack.left:1;
function readyPose(t,handoff,rest={}){
 const count=bagCount(),actor=currentActor();
 actor.pose(t,o.aim,false,{count,handoff,tilt:o.tilt,cut:o.cut,...rest});
 const f=setup(key,o,actor.displayHand(),free()?rack.carry:null);
 if(!count)f[0]=null;else Object.assign(f[0],actor.held());
 world.setBags(f);
 world.rack(actor,o,count,match?.turn);
}
function refresh(clear=true){
 setControls();
 if(!player){guidance();return;}
 if(playing||swing||hold||botMotion)return;
 if(match)showOther(match.turn);
 const actor=currentActor();
 actor.pose(0,o.aim);const hand=actor.hand();
 plan=threwAll()?null:readShot(key,o,hand,free()?rack.carry:null);
 guidance();

 readyPose(-1,0);
 const landing={t:launchVelocity(o,hand).time,x:o.aim,z:targetZ(o)};
 world.setGuide(threwAll()||isBot()?null:o,actor.displayHand(),landing);
 world.draw();
 if(clear){$('result').classList.remove('signature');$('result').textContent='';$('shotRead').hidden=true;$('live').textContent=warm?'WARM-UP':'LIVE';}
 if(warm)$('hint').textContent='Hold for power · Lift · Tap when the hand turns green.';
 $('aimtip').hidden=threwAll()||isBot()||!!last||!free();
}
// Rehearse against a copy of the existing setup and restore the rack
// and last real replay exactly. A warm-up never writes a play event.
function restoreRack(){
 if(!warm)return;
 Object.assign(rack,warm.saved);last=warm.previous;warm=null;
}
function warmUp(){
 if(match||!player||playing||swing||hold||drag)return;
 if($('setupsDialog').open)$('setupsDialog').close();
 cancelCelebration();setCoach(-1);
 if(warm)restoreRack();
 else{
  warm={saved:{...rack},previous:last,reps:0,greens:0,power:0};last=null;
  if(threwAll())Object.assign(rack,{left:4,carry:[],sunk:0});
 }
 refresh();
}
function rerack(k){
 restoreRack();
 if(playing){cancelAnimationFrame(playing.callback);cue.clear();clearMeter();world.swingView(false);}
 cancelCelebration();
 cancelThrow();
 key=k;playing=null;drag=null;last=null;
 o={...presets[k],...gear,cut:0,uid:'bag-'+nextUid++};
 Object.assign(rack,{left:4,carry:[],sunk:0});
 for(const el of drills)toggler(el,el.dataset.shot===key);
 refresh();
}
function shotReadout(path,settings,note){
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
 if(note)msg=note.next;
 el.textContent=last.feedback+(msg?' · '+msg:'');el.hidden=false;
}
function replayLabels(mode){
 const arm=mode==='arm',button=$('replay');
 $('stage').classList.toggle('reviewing',!!mode);
 $('live').nextElementSibling.textContent=arm?'RELEASE':mode?'LANDING':'COURT 01';
 $('live').textContent=mode?'¼× REPLAY':warm?'WARM-UP':'LIVE';
 const title=arm?'Skip to landing':mode?'End replay':'Replay last throw';
 button.setAttribute('aria-label',title);
 button.title=title+' (R)';
 button.dataset.mode=mode||'';
 button.querySelector('path').setAttribute('d',arm?'M2 3L11 10L2 17Z M12 3H16V17H12Z':mode?'M4 4H16V16H4Z':'M5 2L17 10L5 18Z');
 button.querySelector('span').textContent=arm?'Skip':mode?'End':'Replay';
}
function finish(){
 if(match)return finishMatchThrow();
 const {path:{final:f}}=last;
 const isHole=q=>q.status==='in';
 const down=f.filter(q=>!q.team&&isHole(q)).length;
 let made,msg;
 if(free()){
  made=down>0;
  if(!playing.replay&&!warm){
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
  if(!playing.replay&&!warm){counters[key][1]++;if(made)counters[key][0]++;}
  msg=made?({roll:'Contact roll',deep:'Pushed through',penguin:'Penguin',triple:'Triple push',short:'Double push',bar:'Bar of Soap'})[key]+'  ✓':
   key==='deep'&&isHole(f[1])?'Blocker moved · Try again':f.some(q=>q.team&&isHole(q))?'Red went in':down?down+' in · Try again':f[0].status==='off'?'Off board':'On board';
 }
 if(!warm&&hasFourBagger())msg='Four-bagger · 12 points';
 if(made&&!warm&&!playing.replay)sound('win');
 $('result').classList.toggle('made',made);
 const note=free()?landingNote(last,made):null;
 $('result').textContent=note?.summary||msg;
 shotReadout(last.path,last.settings,note);
 if(warm){
  if(!playing.replay){
   warm.reps++;
   if(last.grade.label==='Perfect')warm.greens++;
   if(!last.powerDelta)warm.power++;
  }
  playing=null;
  const completed=warm.reps===3;
  const title=completed?warm.greens+' / 3 green releases':'Warm-up · '+last.grade.label;
  const summary=completed?'Power '+warm.power+'/3 · '+last.feedback:last.feedback;
  if(completed)restoreRack();
  refresh(false);
  $('result').textContent=title;
  $('result').classList.toggle('made',completed||last?.grade.label==='Perfect');
  $('shotRead').textContent=summary;$('shotRead').hidden=false;
  $('live').textContent=completed?'LIVE':'WARM-UP';
  return;
 }
 playing=null;
 if(free())refresh(false);
 else{
  // Leave the drill outcome on the board until the next throw, while
  // putting one fresh practice bag in the player's free hand.
  player.pose(-1,o.aim,false,{count:1,handoff:0});
  const next=setup(key,o,player.hand(),[])[0];
  world.setBags([Object.assign(next,player.held()),...f.filter(b=>b.status==='board')]);
  world.draw();setControls();guidance();
 }

}
// Reconstruct the hand and spare stack with the original rack, even if
// the player has since changed gear, aim or presets. Never run physics here.
function showRelease(sample){
 const {settings,path,aim,count,style,grade}=last;
 player.pose(sample.pose,aim,false,{count,tilt:settings.tilt,cut:settings.cut,released:sample.separated});
 world.rack(player,settings,count);
 const [first,...rest]=path.frames[0];
 if(sample.separated)world.setBags(displayFrame(last,Math.floor(sample.after*120)));
 else world.setBags([{...first,...player.displayHand(),...player.held(),status:'ready'},...rest]);
 cue.render(sample.ms,style,sample.graded?grade:null,sample.after,true);
 world.draw();
}
function boardCut(now){
 playing.arm=false;playing.start=now;
 cue.clear();world.swingView(false);
 $('stage').classList.remove('throwing');
 replayLabels('board');
 $('goal').textContent='First contact';
 $('hint').textContent=last.path.land&&board(last.path.land.x,last.path.land.z)?'The ring marks where the bag landed.':'Watch where the bag missed the board.';
}
function reviewAction(){
 if(botMotion||hold||swing)return;
 if(!playing?.replay)return start(true);
 cancelAnimationFrame(playing.callback);
 if(!playing.arm)return finish();
 const now=performance.now();boardCut(now);frame(now);
}
function frame(now){
 if(!playing)return;
 if(playing.arm){
  const sample=armReview(last,now-playing.start);
  if(sample){
   showRelease(sample);
   playing.callback=requestAnimationFrame(frame);return;
  }
  boardCut(now);
 }
 const path=last.path;
 const t=playing.offset+Math.max(0,now-playing.start)/1000*(playing.replay?.25:1);
 const actor=actorFor(last.matchShot?.seat);
 actor.pose(t*last.tempo+last.pose,last.aim,false,{count:last.count,released:true});
 world.rack(actor,last.settings,last.count,last.matchShot?.seat);
 if(!playing.replay&&!playing.returned){
  if(t>.48){
   cue.clear();world.swingView(false);playing.returned=true;
   $('stage').classList.remove('throwing');
  }else cue.render(last.stamp,last.style,last.grade,t);
 }
 if(!playing.released){sound('release');playing.released=true;}
 while(path.events[playing.idx]?.t<=t)sound(path.events[playing.idx++].type);
 world.setBags(displayFrame(last,Math.min(Math.floor(t*120),path.frames.length-1)),path.land,t,playing.replay);
 world.draw();
 if(t*120>=path.frames.length)finish();
 else playing.callback=requestAnimationFrame(frame);
}
function start(replay,shot){
 cancelCelebration();
 if(playing||botMotion||!player||(replay?!last:threwAll()))return;
 clearTimeout(botTimer);
 if(replay&&shot){restoreReplay=last;last=shot;}
 const seat=replay?last.matchShot?.seat:match?.turn;
 const actor=actorFor(seat);
 drag=null;
 if(!replay){
  const {power,tap,style}=shot,before=free()?rack.carry:null;
  actor.pose(0,o.aim);
  const settings={...o,referenceHand:actor.hand(),power:clamp(o.power+power.delta+tap.power,50,112),aim:o.aim+tap.aim,arc:clamp(o.arc+tap.arc,9,46)};
  const stamp=style.beat+tap.detach,pose=swingPose(stamp,style),count=bagCount();
  actor.pose(pose,o.aim,false,{count,tilt:o.tilt,cut:o.cut});
  const grade=verdict(tap,style);
  const timing=tap.label==='No tap'?'Missed release · Tap on green':tap.label+' ('+grade.note+')';
  const feedback=style.name+' · '+timing+' · '+(!power.delta?'Power on target':power.delta<0?'Soft':'Hard');
  const matchShot=match?resolveThrow(match,settings,actor.hand()):null;
  const viewShift=actor.displayHand().x-actor.hand().x;
  last={settings,matchShot,viewShift,otherCount:match?4-match.used[1-seat]:0,tapAt:tap.label==='No tap'?null:style.beat+tap.error,powerDelta:power.delta,path:matchShot?.path??run(key,settings,actor.hand(),before),before,feedback,pose,tempo:style.tempo,count,aim:o.aim,stamp,grade,style};
  if(seat!==1)$('stage').classList.add('throwing');
  $('goal').textContent=tap.label==='No tap'?'Missed release':tap.label;
  $('hint').textContent=tap.label==='No tap'?'Tap again when the bag turns green.':grade.note+' · '+Math.round(settings.arc)+'° arc';
  $('shotRead').style.setProperty('--grade',grade.color);
  $('shotRead').textContent=feedback;
  if(seat===1){
   $('goal').textContent=match.seats[1].last+' · Bot throw';
   $('hint').textContent='Watch the red bag.';
   $('shotRead').textContent=style.name+' · '+Math.round(settings.arc)+'° arc';
  }
 }
 const {offset,idx}=replay?boardReview(last.path):{offset:0,idx:0};
 playing={start:performance.now(),offset,idx,replay,released:replay,arm:replay&&seat!==1,returned:seat===1};
 $('result').textContent='';$('shotRead').hidden=replay;$('aimtip').hidden=true;
 if(replay&&match)showOther(seat,last.otherCount);
 if(replay&&seat===1)boardCut(playing.start);
 if(replay&&seat!==1){
  setCoach(-1);cue.prepare(last.aim);world.swingView(true);
  $('stage').classList.add('throwing');
  $('goal').textContent='Release replay';
  $('hint').textContent=last.grade.label==='No tap'?'The hand passed through green without a tap.':last.feedback;
  $('shotRead').style.setProperty('--grade',last.grade.color);
 }
 world.setGuide(null);setControls();frame(playing.start);
}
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
const picks=[...document.querySelectorAll('[data-preset]')];
const keys={Digit1:'low',Digit2:'mid',Digit3:'high',KeyZ:'left',KeyX:'straight',KeyC:'right'};
const tune=()=>({
 low:['arc',LOW],mid:['arc',key==='bar'?19:25],high:['arc',HIGH],
 flat:['tilt',key==='bar'?2:BALANCED],back:['tilt',key==='penguin'?SLIGHT:BACKLOADED],
 left:['cut',-55],straight:['cut',0],right:['cut',55]
});
const activeMode=e=>e.altKey?'tilt':e.shiftKey?'arc':null;
const loaded=()=>o.tilt>=17;
function shapeSummary(){
 const def=tune();
 $('arcValue').textContent=Math.round(o.arc)+'°';
 $('cutValue').textContent=o.cut?Math.round(Math.abs(o.cut)*.23)+'°':'';
 $('bagKitLabel').textContent=gear.slowSpeed+' / '+gear.fastSpeed;
 for(const el of picks){
  const name=el.dataset.preset,[field,value]=def[name];
  const current=field==='tilt'?loaded()===(name==='back'):field==='cut'?Math.sign(o.cut)===Math.sign(value):o[field]===value;
  toggler(el,current);
 }
}
function choose(name){
 if(!canSet())return;
 const [field,value]=tune()[name];
 o[field]=value;refresh();
 coachDid(field==='arc'?1:field==='tilt'?2:3);
}
function canSet(){return player&&!isBot()&&!playing&&!hold&&!swing&&!threwAll();}
function shapeChange(mode,value){
 const prev=o[mode];
 let n=Math.round(value);
 if(mode==='arc')n=clamp(n,9,46);
 else if(mode==='cut')n=clamp(n,-100,100);
 else{
  const {back,flat}=tune();
  n=n>(flat[1]+back[1])*.5?back[1]:flat[1];
 }
 if(prev===n)return false;
 o[mode]=n;
 const amount=Math.round(Math.abs(n)*.23);
 $('shapeToast').textContent=mode==='arc'?'Arc · '+n+'°':mode==='cut'?(n?(n<0?'Cut left ':'Cut right ')+amount+'°':'Straight'):(loaded()?'Backload':'Flat');
 $('shapeToast').hidden=false;queuePaint();
 return true;
}
const lessons=[
 ['Choose a landing spot','Drag the blue circle on Board Cam to aim. The dots show the flight to first contact. You can also use the arrow keys.',null],
 ['Choose an arc','Pick Low, Mid or High with 1, 2 or 3. High drops more steeply. For fine control, hold Shift and drag up or down.','arcGroup'],
 ['Flat or backload','Flat is the starting point for a slide. Backload raises the front edge to roll over a blocker. Press B to switch.','tiltGroup'],
 ['Pick a cut','Choose Left, Straight or Right with Z, X or C. Drag across Cut to fine-tune the angle. Stick catches harder than Slick.','cutGroup'],
 ['Choose a fabric','Stick slows down on the board. Slick carries farther. Press S to flip sides, or G to change gear.','sideGroup'],
 ['Hold, lift, tap','Hold Throw or Space. Lift in green to set distance. If you tapped, tap again in green. Tap as the hand turns green on the forward swing. A wider window gives more time. A late tap adds loft. Replay or R shows your release.','throw']
];
function setCoach(index){
 for(const [,,target] of lessons)if(target)$(target).classList.remove('coachTarget');
 coach=index;const open=index>=0;
 $('coach').hidden=!open;toggler($('help'),open);
 if(!open)return;
 let [title,text,target]=lessons[index];
 if(match&&index===lessons.length-1)text='Hold and lift in green, or tap twice to set distance. Tap again as the hand turns green. The bot throws automatically. Bags score 3 in the hole or 1 on the board. Only the difference counts.';
 if(target)$(target).classList.add('coachTarget');
 $('coachStep').textContent='COURT GUIDE · '+(index+1)+'/'+lessons.length;
 $('coachTitle').textContent=title;$('coachText').textContent=text;
 $('coachNext').textContent=index===lessons.length-1?'Done':'Next ›';
}
const coachDid=(index)=>{if(coach===index)setCoach(coach+1);};
$('coachNext').onclick=()=>setCoach(coach<lessons.length-1?coach+1:-1);
$('coachClose').onclick=()=>setCoach(-1);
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
 drag=null;$('shapeToast').hidden=true;
 $('stage').classList.remove('manipulating');
 if(paint){cancelAnimationFrame(paint);paint=0;refresh();}
}
for(const el of drills)el.onclick=()=>{rerack(el.dataset.shot);$('setupsDialog').close();};
for(const id of ['stick','slick'])$(id).onclick=()=>{o.slick=id==='slick';refresh();coachDid(4);};
for(const el of picks){
 const name=el.dataset.preset,field=tune()[name][0];
 let moved=false;
 el.onclick=e=>{if(!e.detail||!moved)choose(name);moved=false;};
 if(field!=='cut')continue;
 el.onpointerdown=e=>{
  if(!canAim(e))return;
  moved=false;registerDrag(e,el,'cut');
 };
 el.onpointermove=move;
 el.onpointerup=()=>{moved=!!drag?.moved;endDrag();};
 el.onlostpointercapture=endDrag;
 el.onpointercancel=endDrag;
 el.oncontextmenu=e=>e.preventDefault();
}
const meter=$('meter'),button=$('throwText'),track=meter.querySelector('div');
function gauge(style){
 $('needle').style.left='0%';
 meter.hidden=false;
 meter.querySelector('b').textContent='Distance · Lift in green';
 meter.querySelector('small span').textContent=(key==='bar'?'Bar of Soap':style.name)+' · '+style.power+'% window';
 meter.style.setProperty('--target',targetColor(style));
 track.style.setProperty('--lo',60-style.power/2+'%');
 track.style.setProperty('--hi',60+style.power/2+'%');
 button.innerHTML='Lift<small>Set distance</small>';
}
function begin(id,stamp=performance.now()){
 if(hold?.latched)return release(hold.id,stamp,true);
 if(!player||playing||isBot()||hold||threwAll()||drag)return;
 if(paint){cancelAnimationFrame(paint);paint=0;refresh();}
 if(swing){
  if(!swing.tap){
   const {style}=swing;
   const elapsed=swing.clock.read(stamp);
   swing.tap=delivery(elapsed>style.beat+style.late?null:elapsed,style);
   if(elapsed>=style.beat+swing.tap.detach)launch();
   else button.innerHTML='Early<small>Tap on green</small>';
  }
  return;
 }
 if(coach>=0)setCoach(-1);
 sound('start');
 const style=rhythmFor(plan);
 hold={start:stamp,id,style,duration:Math.min(515,.455*style.charge),progress:0,frames:0};
 $('result').textContent='';$('shotRead').hidden=$('aimtip').hidden=true;
 $('stage').classList.add('throwing');gauge(style);setControls();
 world.setGuide(null);world.swingView('exchange');
 cue.prepare(o.aim);
 const tick=()=>{
  if(++hold.frames===2)hold.paintedAt=performance.now();
  const ms=performance.now()-hold.start;
  $('needle').style.left=powerAt(ms,style).phase*100+'%';
  if(hold.progress<1){
   hold.progress=clamp(ms/hold.duration,0,1);
   readyPose(-1,hold.progress);
   world.draw();
  }
  hold.callback=requestAnimationFrame(tick);
 };
 // Paint the meter before the first expensive handoff render.
 hold.callback=requestAnimationFrame(tick);
}
function clearMeter(){
 meter.hidden=true;button.innerHTML='Throw<small>Hold for power</small>';
 $('throw').classList.remove('ready');$('throw').removeAttribute('aria-label');
 $('stage').classList.remove('throwing');
}
function cancelHold(){
 if(!hold)return;
 cancelAnimationFrame(hold.callback);hold=null;world.swingView(false);clearMeter();refresh();
}
function cancelThrow(){
 cancelHold();
 if(!swing)return;
 cancelAnimationFrame(swing.callback);swing=null;world.swingView(false);cue.clear();clearMeter();refresh();
}
function launch(){
 const shot=swing;cancelAnimationFrame(shot.callback);swing=null;
 clearMeter();start(false,shot);
}
function release(id,stamp=performance.now(),lock=false){
 if(!hold||hold.id!==id)return;
 // A quick key press, click or tap must not skip the entire distance
 // phase between paints. Let the next press set it. A sustained hold
 // still locks on lift, without touching speed, timing or grading.
 if(!lock&&(hold.latched||stamp-hold.start<220||stamp<(hold.paintedAt??Infinity)+140)){
  hold.latched=true;
  meter.querySelector('b').textContent='Distance · Tap in green';
  button.innerHTML='Tap<small>Set distance</small>';
  $('goal').textContent='Set distance';
  $('hint').textContent='Tap in green for distance. Tap again on the green swing.';
  return;
 }
 const {style,progress}=hold,power=powerAt(stamp-hold.start,style);
 cancelAnimationFrame(hold.callback);hold=null;
 world.swingView(true);meter.hidden=true;
 button.innerHTML='Tap<small>Release bag</small>';
 $('goal').textContent='Tap on green';
 $('hint').textContent='Tap when the hand turns green.';
 swing={power,style,clock:releaseClock(performance.now(),style),tap:null};
 const tick=()=>{
  const ms=(swing.tap?swing.clock.read:swing.clock.frame)(performance.now());
  const end=style.beat+style.late;
  if(ms>=end&&!swing.tap)swing.tap=delivery(null,style);
  if(swing.tap&&ms>=style.beat+swing.tap.detach)return launch();
  const t=swingPose(ms,style);
  // A short charge can go straight to swing. Complete the handoff
  // during the first part of the backswing without moving the beat.
  readyPose(t,Math.min(1,progress+ms/(style.beat*.28)));
  const ready=Math.abs(ms-style.beat)<=style.window+1e-7;
  const isGreen=ready&&!swing.tap;
  if(isGreen!==$('throw').classList.contains('ready')){
   $('throw').classList.toggle('ready',isGreen);
   if(isGreen)$('throw').setAttribute('aria-label','Tap now to release');
   else $('throw').removeAttribute('aria-label');
  }
  cue.render(ms,style,swing.tap?verdict(swing.tap,style):null);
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
$('throw').onkeydown=e=>{if(e.code==='Enter'){e.preventDefault();if(!e.repeat)begin('Enter',e.timeStamp);}};
$('throw').onkeyup=e=>{if(e.code==='Enter')release('Enter',e.timeStamp);};
$('throw').onclick=e=>{if(e.detail===0&&(!hold||hold.latched)){begin('assist');release('assist');}};
window.addEventListener('blur',cancelThrow);
document.addEventListener('keyup',e=>{if(e.code==='Space')release('Space',e.timeStamp);});
$('replay').onclick=reviewAction;
$('warmup').onclick=warmUp;
$('reset').onclick=()=>{
 if(match)return advanceMatch();
 if(!warm)return rerack(key);
 if(playing){cancelAnimationFrame(playing.callback);playing=null;cue.clear();world.swingView(false);clearMeter();}
 cancelThrow();warmUp();
};
$('audio').onclick=()=>{
 const on=$('audio').getAttribute('aria-pressed')!=='true';
 toggler($('audio'),on);$('audio').setAttribute('aria-label',on?'Mute sound':'Enable sound');
 sound(on?'unmute':'mute');
};
$('help').onclick=()=>{cancelHold();setCoach(coach<0?0:-1);};
$('setups').onclick=()=>{if(match)return leaveMatch();cancelHold();$('setupsDialog').showModal();};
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
 player.pose(-1,0,true);world.rack(player,o,0);world.setGuide(null);world.setBags([]);world.setWardrobe(true);animateFitting();
};
const closet=$('outfitDialog');
let wardrobeFrame=0;
function animateFitting(){
 cancelAnimationFrame(wardrobeFrame);
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const start=performance.now();
 let prev=0;
 function tick(now){
  if(!closet.open)return;
  const elapsed=(now-start)*.001,phase=(elapsed+2.03)%5.44;
  const closeEyes=Math.sin(Math.PI*clamp((phase-4.25)/.21,0,1))**2;
  // Keep blink frames fluid but spend less time rendering while idle.
  if(!document.hidden&&(now-prev>63||closeEyes>.002)){
   prev=now;
   const breath=Math.sin(elapsed*1.68);
   const idle=.67*Math.sin(elapsed*.834)+.3*Math.sin(elapsed*.38);
   player.pose(-1,0,true,{idle,breath,closeEyes});world.draw(true);
  }
  wardrobeFrame=requestAnimationFrame(tick);
 }
 wardrobeFrame=requestAnimationFrame(tick);
}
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
closet.onclose=()=>{cancelAnimationFrame(wardrobeFrame);world.setWardrobe(false);refresh(false);};
for(const k of ['jersey','shorts','cap'])$(k+'Choice').onchange=e=>{outfit[k]=e.target.value;applyOutfit();};
function position(aim,power){
 const x=+clamp(aim,-1.11,1.11).toFixed(3),n=+clamp(power,69.4,99.4).toFixed(2);
 if(x===o.aim&&n===o.power)return false;
 o.aim=x;o.power=n;queuePaint();return true;
}
document.addEventListener('keydown',e=>{
 if(!player||document.querySelector('dialog[open]'))return;
 if(e.code==='KeyR'&&!e.altKey&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey){
  if(last&&!swing&&!hold&&!drag&&(!playing||playing.replay)){
   e.preventDefault();if(!e.repeat)reviewAction();
  }
  return;
 }
 if(playing?.replay&&e.code==='Escape'){
  cancelAnimationFrame(playing.callback);
  if(playing.arm)boardCut(performance.now());
  finish();return;
 }
 if(playing)return;
 if(e.code==='Escape'){
  if(hold||swing)cancelThrow();
  else if(coach>=0)setCoach(-1);
  else endDrag();
  return;
 }
 if(e.metaKey||e.ctrlKey)return;
 if(!match&&e.code==='KeyW'&&!e.altKey&&!e.shiftKey&&!e.repeat){e.preventDefault();warmUp();return;}
 if(e.code==='Space'&&!e.altKey&&(e.target.tagName!=='BUTTON'||e.target.closest('.bar')||swing)){
  e.preventDefault();if(!e.repeat)begin('Space',e.timeStamp);return;
 }
 if(!canSet()||drag)return;
 if(!e.altKey&&!e.shiftKey&&Object.hasOwn(keys,e.code)){
  e.preventDefault();if(!e.repeat)choose(keys[e.code]);return;
 }
 if(!e.altKey&&!e.shiftKey&&!e.repeat){
  if(e.code==='KeyB')choose(loaded()?'flat':'back');
  if(e.code==='KeyS')$(o.slick?'stick':'slick').click();
  if(e.code==='KeyG')$('bagKit').click();
 }
 if(!e.key.startsWith('Arrow'))return;
 const up=e.key==='ArrowUp'||e.key==='ArrowRight';
 const horizontal=e.key==='ArrowRight'||e.key==='ArrowLeft';
 e.preventDefault();
 if(e.altKey){choose(up?'back':'flat');return;}
 if(e.shiftKey){
  const field=horizontal?'cut':'arc';
  if(shapeChange(field,o[field]+(up?1:-1)*(horizontal?4:1)))coachDid(horizontal?3:1);
  $('shapeToast').hidden=true;return;
 }
 if(horizontal)position(o.aim+(up?-.065:.065),o.power);
 else position(o.aim,o.power+(up?1:-1));
 coachDid(0);
});
function canAim(e){return player&&!isBot()&&!playing&&!swing&&!hold&&!threwAll()&&e.isPrimary&&e.button===0;}
function registerDrag(e,el,mode){
 const r=canvas.getBoundingClientRect();
 el.setPointerCapture(e.pointerId);
 drag={id:e.pointerId,mode,x:e.clientX,y:e.clientY,base:o[mode],aim:o.aim,power:o.power,board:e.clientX-r.left>=$('split').offsetLeft,moved:false,changed:false};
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
 if((swing||hold?.latched)&&e.isPrimary&&e.button===0){begin(e.pointerId,e.timeStamp);return;}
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
 T.DefaultLoadingManager.onLoad=()=>{world.invalidate();world.draw();};
 [player,visitor]=await Promise.all([loadPlayer(T,world.scene),loadVisitor(T,world.scene)]);
 cue=releaseCue($('releaseHUD'),player,world.main);
 // Use the venue's existing idle frames. Never move the sampled release,
 // disturb a drill board or compete with a pointer or keyboard input.
 world.onIdle((amount,cycle)=>{
  if(!free()||threwAll()||playing||hold||swing||drag||botMotion||celebration||document.querySelector('dialog[open]'))return;
  readyPose(-1,0,{breath:amount,idle:cycle%3===1?amount:0});
 });
 await applyOutfit();
 const params=new URLSearchParams(location.search);
 if(params.get('mode')==='practice'||params.get('practice')==='1')refresh();
 else startMatch('ember-wave','copper-drift');
 $('loading').hidden=true;

 const observer=new ResizeObserver(()=>{world.resize();world.draw();});observer.observe(canvas);
}catch(error){
 console.error(error);$('loading').textContent='Unable to load court. Reload with WebGL 2 enabled.';
}
