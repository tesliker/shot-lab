// The animation clock and meter share the same player-specific release beat.
export const standardBeat={beat:860,window:46,late:190,earliest:-105};
export function powerAt(ms,{charge=1250,powerBand=.07}={}){
 const phase=1-Math.abs(Math.max(0,ms)/charge%2-1);
 const error=phase-.60;
 return {phase,delta:Math.sign(error)*Math.max(0,Math.abs(error)-powerBand-1e-10)*26};
}
export function delivery(ms,style=standardBeat){
 const missed=ms==null;
 const error=missed?style.late:ms-style.beat;
 const drift=Math.sign(error)*Math.min(1,Math.max(0,Math.abs(error)-style.window-1e-7)/(240/(style.tempo??1)));
 const label=missed?'No tap':!drift?'Perfect':Math.abs(error)<=style.window+65/(style.tempo??1)?(error<0?'Slightly early':'Slightly late'):(error<0?'Early':'Late');
 // A late hand lifts the trajectory, while the entire green remains calibrated.
 const arc=missed||!drift?0:drift*(drift<0?4:8);
 return {label,error,arc,aim:missed?.94:drift*(.43+.42*Math.abs(drift)),power:missed?12:drift*6,detach:Math.max(style.earliest,Math.min(style.late,error))};
}
export function swingPose(ms,style=standardBeat){
 const d=ms-style.beat;
 return Math.max(-1,d/style.beat);
}

// With a narrow target, two consecutive display frames can straddle
// the entire green window. Only in that case, render its opening pose
// now and keep measuring from there. Widths, pace and grading stay fixed.
// Inputs already queued before the delayed frame keep their original time.
export function releaseClock(start,style){
 const open=style.beat-style.window,close=style.beat+style.window;
 let shown=false,adjustedAt=Infinity,delay=0;
 const read=time=>Math.max(0,time-start-(time>=adjustedAt?delay:0));
 function frame(time){
  const elapsed=read(time);
  if(shown||elapsed<open-1e-7)return elapsed;
  shown=true;
  if(elapsed<=close+1e-7)return elapsed;
  adjustedAt=time;delay=elapsed-open;
  return open;
 }
 return {frame,read};
}
