import assert from 'node:assert/strict';
import {createMatch,resolveThrow,commitThrow,nextRound,roster,colors} from '../dist/versus.mjs';
import {defaultHand as release,run,presets,setup,Z,HOLE,deck} from '../dist/physics.mjs';

const names=roster.map(p=>p.id),leader='ember-wave',reply='frost-spark';
assert.equal(new Set(names).size,11);
for(const [id,name] of [['mint-vector','Mint Vector'],['violet-dash','Violet Dash']]){
 const p=roster.find(p=>p.id===id);
 assert.equal(p.name,name);assert.equal(p.hand,'right');
}
assert.equal(roster.filter(p=>p.hand==='right').length,2);
assert.equal(roster.find(p=>p.id===reply)?.name,'Frost Spark');
assert.ok(names.includes('cobalt-comet')&&names.includes('neon-orbit'));
assert.throws(()=>createMatch(leader,leader));
assert.throws(()=>createMatch('stranger',leader));
const miss={...presets.practice,cut:55,tilt:48,aim:1.83,power:109,arc:43};
const perfect={...presets.practice,cut:0};
const play=(m,settings=miss,hand=release)=>{
 const sequence=m.sequence;
 const input={...settings,uid:'bag-'+sequence};
 const s=resolveThrow(m,input,hand);
 assert.equal(sequence,m.sequence);
 assert.equal(s.path.final[0].team,m.turn);
 for(const q of s.path.frames[0])assert.ok([q.x,q.y,q.z,q.yaw,q.rot].every(Number.isFinite));
 assert.ok(commitThrow(m,s));
 assert.equal(commitThrow(m,s),false);
 assert.equal(m.sequence,sequence+1);
 assert.ok(m.used.every(n=>n<=4));
 assert.ok(m.roundPoints.every(n=>n<=12));
 return s;
};

// Every ordered pairing, with a deliberately poor release. Compare normal
// outcomes directly to practice, including collisions and team attribution.
let normalGames=0;
for(const a of names)for(const b of names){
 if(a===b||[a,b].every(id=>[leader,reply].includes(id)))continue;
 const m=createMatch(a,b);
 for(let i=0;i<8;i++){
  const s=i===0?{...perfect,power:73.2}:i===1?{...perfect,tilt:48}:i%2?miss:perfect;
  const expected=run('practice',{...s,uid:'bag-'+i,team:m.turn,bagColor:colors[m.turn]},release,m.carry);
  const turn=play(m,s);
  assert.equal(turn.effect,null);
  assert.deepEqual(turn.path.final,expected.final);
  assert.deepEqual(turn.path.events,expected.events);
 }
 assert.ok(m.roundEnd);assert.equal(m.pending,false);normalGames++;
}
assert.equal(normalGames,108);

// Empty board, both orientations. Missed Ember timing, perfect Frost input.
for(const pair of [[leader,reply],[reply,leader]]){
 const m=createMatch(...pair);
 let pending=false,count=0;
 for(let i=0;i<25;i++){
  if(m.roundEnd)assert.ok(nextRound(m));
  const who=m.seats[m.turn].id;
  const should=who===leader?++count%3?null:count%6?'soap':'airmail':pending?'edge':null;
  const shot=play(m,should==='edge'?perfect:miss);
  assert.equal(shot.effect,should);
  if(should==='edge'){
   assert.ok(pending);
   assert.equal(shot.points,0);
   assert.ok(Math.abs(shot.path.land.z-Z)<.05);
   assert.ok(shot.path.final[0].z<Z-.32&&shot.path.final[0].y<.09);
   assert.deepEqual(shot.path.events.map(e=>e.type),['thud','floor']);pending=false;
  }else if(should){
   const f=shot.path.final;
   assert.equal(shot.points,3);
   assert.equal(shot.delta[shot.seat],3);
   assert.ok(f[1].prop&&f[2].prop);
   assert.deepEqual(f.map(q=>q.status),should==='soap'?['in','in','off']:['in','off','off']);
   if(should==='airmail'){
    assert.equal(shot.path.land.z,HOLE);
    assert.ok(f.slice(1).every(b=>b.z>31.06));
   }
   assert.ok(!m.carry.length);
   pending=true;
  }
  assert.equal(m.pending,pending);
 }
 assert.ok(count>=12);
}

// A throw can be prepared and discarded without changing state. A stale
// duplicate and a throw from the previous match cannot affect a rematch.
const m=createMatch(leader,reply);
for(let i=0;i<4;i++)play(m);
const stale=resolveThrow(m,{...miss,uid:'abandoned'},release);
assert.equal(stale.effect,'soap');assert.equal(m.pending,false);
assert.deepEqual(m.totals,[2,2]);
const actual=play(m);assert.equal(actual.effect,'soap');
assert.equal(commitThrow(m,stale),false);
const restarted=createMatch(leader,reply);
assert.equal(commitThrow(restarted,stale),false);
assert.equal(restarted.pending,false);assert.deepEqual(restarted.totals,[0,0]);
assert.ok(m.pending);
const cached=structuredClone(actual.path);
const rep=play(m,perfect);assert.equal(rep.effect,'edge');
assert.deepEqual(actual.path,cached);
assert.equal(play(m).effect,null);assert.equal(play(m).effect,null);
assert.deepEqual(m.score,[3,0]);
assert.equal(nextRound(m),true);assert.equal(nextRound(m),false);
assert.deepEqual(m.used,[0,0]);assert.deepEqual(m.totals,[4,4]);

// A reply queued on the last throw of an inning survives the break,
// even when Ember won the inning and has honors in the next one.
function nearEnd(score){
 const end=createMatch(reply,leader);
 end.used=[4,3];end.totals=[12,11];end.turn=1;end.score=[0,score];
 assert.equal(play(end).effect,'airmail');
 return end;
}
const boundary=nearEnd(0);
assert.ok(boundary.pending);assert.ok(nextRound(boundary));
assert.equal(play(boundary).effect,null);assert.ok(boundary.pending);
assert.equal(play(boundary,perfect).effect,'edge');assert.equal(boundary.pending,false);
const end=nearEnd(18);
assert.equal(end.winner,1);assert.equal(end.pending,false);
assert.equal(nextRound(end),false);assert.throws(()=>resolveThrow(end,perfect,release));

// Real bags can be scored or dislodged. Nonparticipants survive unchanged.
function bag(team,id,x,z){
 return {...setup('practice',perfect,release,[])[0],id,team,x,y:deck(z)+.079,z,stage:'slide',status:'board',bagColor:colors[team]};
}
for(const seat of [0,1])for(const n of [3,6]){
 const game=createMatch(...(seat?[reply,leader]:[leader,reply]));
 game.turn=seat;game.totals[seat]=n-1;
 const other=1-seat;
 const untouched=bag(seat,'keep',.81,27.34);
 game.carry=[bag(n===3?seat:other,'a',-.48,29.57),bag(other,'b',.4,30.07),untouched];
 game.roundPoints=[0,1].map(i=>game.carry.filter(q=>q.team===i).length);
 const s=play(game);
 assert.equal(s.delta[seat],n===3?5:3);
 assert.equal(s.delta[other],n===3?-1:-2);
 assert.deepEqual(game.carry,[untouched]);
 const following=play(game,perfect);assert.equal(following.effect,'edge');
 assert.deepEqual(game.carry,[untouched]);
}

// Check both extreme detachment poses and shot types at each camera frame.
for(const count of [3,6])for(const hand of [{x:2.66,y:3.74,z:.99},{x:2.23,y:2.81,z:-1.6}]){
 const game=createMatch(leader,reply);game.totals[0]=count-1;
 const s=play(game,{...miss,cut:-100,tilt:48,arc:9,power:50},hand);
 const a=s.path.frames[0][0];assert.deepEqual([a.x,a.y,a.z],[hand.x,hand.y,hand.z]);
 for(const frame of s.path.frames){
  assert.ok(frame.every(q=>[q.x,q.y,q.z,q.rot,q.yaw].every(Number.isFinite)));
 }
 assert.equal(s.points,3);
}
console.log('All 110 ordered matchups passed, including both seats, 3/6/9/12, board scoring, cancellation, stale throws, replay and round boundaries.');
