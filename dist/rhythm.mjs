// The animation clock and meter share the same player-specific release beat.
export const sliker={beat:860,window:46,late:190,earliest:-105};
export function powerAt(ms,{charge=1250,powerBand=.07}={}){
 const phase=1-Math.abs(Math.max(0,ms)/charge%2-1);
 const error=phase-.60;
 return {phase,delta:Math.sign(error)*Math.max(0,Math.abs(error)-powerBand-1e-10)*26};
}
export function delivery(ms,style=sliker){
 const missed=ms==null;
 const error=missed?style.late:ms-style.beat;
 const drift=Math.sign(error)*Math.min(1,Math.max(0,Math.abs(error)-style.window)/(240/(style.tempo??1)));
 const label=missed?'No tap':!drift?'Perfect':Math.abs(error)<110?(error<0?'Slightly early':'Slightly late'):(error<0?'Early':'Late');
 return {label,error,aim:missed?.94:drift*(.43+.42*Math.abs(drift)),power:missed?12:drift*6,detach:Math.max(style.earliest,Math.min(style.late,error))};
}
export function swingPose(ms,style=sliker){
 const d=ms-style.beat;
 return d<=0?Math.max(-1,d/style.beat):d*.00058*(style.tempo??1);
}
