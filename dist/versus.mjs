import {run} from './physics.mjs';
import {highlightPath} from './trick-shots.mjs';

// The roster carries identity and jersey styling only. All seats share
// the same shot planner, timing windows and unrestricted practice solver.
export const roster = [
 ["ember-wave","Ember Wave","#ee4136","#73101f"],
 ["frost-spark","Frost Spark","#188fb4","#142e52"],
 ["mint-vector","Mint Vector","#a7ffdd","#115053",{hand:"right",light:true}],
 ["violet-dash","Violet Dash","#7847af","#3b1466",{hand:"right"}],
 ["copper-drift","Copper Drift","#f29b38","#641e35"],
 ["cobalt-comet","Cobalt Comet","#2786f1","#0d255f"],
 ["neon-orbit","Neon Orbit","#ba64eb","#321655"],
 ["solar-flare","Solar Flare","#eb756a","#59204a"],
 ["lunar-echo","Lunar Echo","#4abac5","#133956"],
 ["pixel-forge","Pixel Forge","#d25681","#40163e"],
 ["static-pulse","Static Pulse","#48bf75","#103b3e"]
].map(([id,name,color,dark,kit])=>Object.freeze({
 id,name,color,dark,...kit,last:name.split(' ').at(-1),
 initials:name[0]+name.split(' ').at(-1)[0]
}));
export const colors=['blue','red'];
export const goal=21;
const player=id=>roster.find(p=>p.id===id);
const points=bag=>bag.status==='in'?3:bag.status==='board'?1:0;
const bySeat=()=>[0,0];

export function createMatch(first,second){
 const seats=[player(first),player(second)];
 if(first===second||seats.some(p=>!p))throw Error('Choose two different players.');
 return {
  seats,score:bySeat(),totals:bySeat(),round:1,starter:0,turn:0,used:bySeat(),
  carry:[],sunk:bySeat(),roundPoints:bySeat(),roundEnd:null,winner:null,
  pending:false,sequence:0
 };
}
export function nextRound(m){
 if(!m.roundEnd||m.winner!==null)return false;
 const starter=m.roundEnd.seat??m.starter;
 Object.assign(m,{round:m.round+1,starter,turn:starter,used:bySeat(),
  carry:[],sunk:bySeat(),roundPoints:bySeat(),roundEnd:null});
 return true;
}
function effectFor(m){
 const current=m.seats[m.turn].id,opponent=m.seats[1-m.turn].id;
 if(current==='frost-spark'&&opponent==='ember-wave'&&m.pending)return 'edge';
 if(current!=='ember-wave'||opponent!=='frost-spark')return null;
 const n=m.totals[m.turn]+1;
 return n%3?null:n%6?'soap':'airmail';
}

// Preparing a path never consumes a bag. Committing the exact prepared
// throw is the only operation that advances the match or awards points.
export function resolveThrow(m,settings,hand){
 if(m.roundEnd)throw Error('Round is over.');
 const seat=m.turn,effect=effectFor(m);
 const input={...settings,team:seat,bagColor:colors[seat]};
 const path=effect?highlightPath(effect,input,hand,m.carry):run('practice',input,hand,m.carry);
 return {seat,effect,path,match:m,sequence:m.sequence};
}
export function commitThrow(m,shot){
 if(shot.match!==m||m.roundEnd||shot.sequence!==m.sequence||shot.seat!==m.turn)return false;
 const {seat,effect,path}=shot;
 const before=m.roundPoints.slice();
 m.sequence++;m.used[seat]++;m.totals[seat]++;
 if(effect==='edge')m.pending=false;
 if(effect==='airmail'||effect==='soap')m.pending=true;
 m.carry=[];
 for(const b of path.final){
  if(b.prop)continue;
  if(b.status==='in')m.sunk[b.team]++;
  if(b.status==='board')m.carry.push(b);
 }
 // Only bags currently on the board still have one provisional point.
 // Knocked-off real bags lose it. Pushed-in real bags get three instead.
 m.roundPoints=m.sunk.map((n,i)=>n*3+m.carry.filter(q=>q.team===i).length);
 shot.delta=m.roundPoints.map((n,i)=>n-before[i]);
 shot.points=points(path.final[0]);
 m.turn=1-seat;
 if(m.used[0]===4&&m.used[1]===4){
  const net=m.roundPoints[0]-m.roundPoints[1];
  const seat=net===0?null:net>0?0:1;
  m.roundEnd={seat,points:Math.abs(net)};
  if(seat!==null){
   m.score[seat]+=m.roundEnd.points;
   if(m.score[seat]>=goal){m.winner=seat;m.pending=false;}
  }
 }
 return true;
}
