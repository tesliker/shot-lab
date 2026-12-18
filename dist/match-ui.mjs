import {roster} from './versus.mjs';

const $=id=>document.getElementById(id);
const byId=id=>roster.find(p=>p.id===id);
const seats=[...document.querySelectorAll('.seat')];
const rows=[...document.querySelectorAll('.competitor')];
const dialog=$('matchDialog');
const teamNames=['blue','red'];

function jersey(p){
 return `<svg viewBox="0 0 80 68" width="64" height="56" aria-hidden="true" focusable="false">
  <path fill="${p.dark}" d="M28 3 9 10 1 30l14 7 4-7v35h42V30l4 7 14-7-8-20L52 3q-12 14-24 0Z"/>
  <path fill="${p.color}" d="M28 3 9 10 4 23l13 7 5-15 4 39 32-18 1-21 5 15 12-7-5-13L52 3Q40 22 28 3Z"/>
  <path fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="2.5" d="m4 26 12 6M27 5q13 19 26 0m12 27 12-6M20 59l40-20"/>
  <path fill="none" stroke="${p.color}" stroke-width="3" d="m20 62 40-20"/>
  <text x="40" y="39" text-anchor="middle" fill="${p.light?p.dark:'white'}" stroke="${p.light?'white':p.dark}" stroke-width="2.4" paint-order="stroke" style="font:italic 700 21px BC,sans-serif">${p.initials}</text>
 </svg>`;
}
export function picker(start,exit){
 let active=0,selection=[null,null],editing=false;
 const cards=roster.map(p=>{
  const b=document.createElement('button');
  b.type='button';b.dataset.player=p.id;
  b.setAttribute('aria-label',p.name);
  b.innerHTML=jersey(p)+'<span><small>'+p.name.slice(0,-p.last.length-1)+'</small><strong>'+p.last+'</strong></span><i aria-hidden="true"></i>';
  b.onclick=()=>{
   const alternate=1-active;
   if(selection[alternate]===p.id)selection[alternate]=selection[active];
   selection[active]=p.id;
   active=alternate;
   render();
  };
  $('matchRoster').append(b);
  return b;
 });
 function render(){
  const complete=selection.every(Boolean);
  seats.forEach((button,i)=>{
   const name=byId(selection[i])?.last||'Pick a player';
   button.querySelector('strong').textContent=name;
   button.setAttribute('aria-pressed',String(i===active));
  });
  cards.forEach(button=>{
   const i=selection.indexOf(button.dataset.player);
   button.setAttribute('aria-pressed',String(i!==-1));
   if(i===-1)delete button.dataset.seat;
   else button.dataset.seat=i;
   button.querySelector('i').textContent=i<0?'':i===0?'YOU':'BOT';
  });
  $('swapSeats').disabled=!complete;
  $('startMatch').disabled=!complete;
  $('startMatch').textContent=editing?'Start new match':'Start match';
  $('pickStatus').textContent=selection.map((id,i)=>(i?'Bot ':'You ')+(byId(id)?.name||'unselected')).join('. ')+
   (complete?'. Match ready.':'. Pick player '+(active+1)+'.');
 }
 seats.forEach((b,i)=>b.onclick=()=>{active=i;render();});
 $('swapSeats').onclick=()=>{selection.reverse();render();};
 $('startMatch').onclick=()=>{dialog.close();start(...selection);};
 $('returnPractice').onclick=()=>{dialog.close();exit();};
 return m=>{
  editing=!!m;
  selection=m?m.seats.map(p=>p.id):[null,null];active=0;
  $('returnPractice').hidden=!editing;
  render();dialog.showModal();dialog.scrollTop=0;
 };
}
export function scoreline(m,replaySeat){
 document.body.classList.toggle('versus',!!m);
 $('matchScore').hidden=!m;
 $('outfit').hidden=!!m;
 $('setups').textContent=m?'Practice':'Setups';
 $('match').textContent='Players';
 $('bagColor').disabled=!!m;
 if(!m){$('reset').removeAttribute('title');return;}
 const seat=replaySeat??(m.roundEnd?m.winner:m.turn);
 $('session').textContent=m.seats.map(p=>p.last).join(' vs ');
 $('roundName').textContent=m.winner!==null?'Final':'Round '+m.round;
 rows.forEach((row,i)=>{
  const left=4-m.used[i],p=m.seats[i];
  row.classList.toggle('active',i===seat);
  row.querySelector('strong').textContent=p.last+(i?' · BOT':'');
  row.querySelector('b').textContent=m.roundPoints[i];
  row.querySelector('em').textContent=m.score[i];
  row.querySelectorAll('.pips i').forEach((pip,j)=>pip.classList.toggle('used',j>=left));
  row.setAttribute('aria-label',p.name+', '+teamNames[i]+', '+left+' bags left, '+m.roundPoints[i]+' this round, '+m.score[i]+' in game'+(i===seat&&!m.roundEnd?', throwing':''));
 });
 const action=m.winner!==null?'Rematch':m.roundEnd?'Next round':'My replay';
 $('reset').setAttribute('aria-label',action);
 $('reset').querySelector('span').textContent=action;
 $('reset').title=m.roundEnd?action:'Watch your most recent throw';
}
export function turnLine(m,plan){
 if(m.roundEnd){
  const {seat,points}=m.roundEnd;
  $('goal').textContent=m.winner!==null?m.seats[m.winner].last+' wins!':seat===null?'Round tied':m.seats[seat].last+' +'+points;
  $('hint').textContent=m.winner!==null?'Final score · '+m.score.join(' – '):'Round score · '+m.roundPoints.join(' – ');
 }else{
  $('goal').textContent=(m.turn?'Bot · ':'You · ')+m.seats[m.turn].last+' · Bag '+(m.used[m.turn]+1)+'/4';
  $('hint').textContent=m.turn?'The bot throws automatically.':(m.sequence===0?'Hold. Lift in green for distance. Tap on the green swing.':(plan?plan.name+' · '+plan.release+'% window · ':'')+'Hold, lift, then tap in green.');
 }
}
const labels={soap:'Bar of Soap!',airmail:'And Two!',edge:'Front board · Off!'};
const notes={soap:'Two through the hole. Top bag off the back.',airmail:'Airmail in. Two bags off the back.',edge:'Caught the front edge and dropped.'};
export function showOutcome(m,last){
 const {seat,points,effect,delta}=last.matchShot;
 const title=m.seats[seat].last;
 const result=$('result');
 result.classList.toggle('made',points===3);
 result.classList.toggle('signature',!!effect);
 result.textContent=title+' · '+(labels[effect]||(points===3?'In the hole':points?'On board':'Off board'));
 const summary=$('shotRead');
 const changes=delta.map((v,i)=>v?m.seats[i].last+' '+(v>0?'+':'')+v:'').filter(Boolean).join(' · ');
 summary.style.setProperty('--grade',effect?(points?'#6af6c4':'#ff8b6d'):last.grade.color);
 summary.textContent=m.roundEnd?$('hint').textContent:
  effect?notes[effect]+(changes?' '+changes:''):(seat?'Bot · ':'')+last.feedback+(changes?' · '+changes:'');
 summary.hidden=false;
}
